/**
 * Extensible JSON Language Pack Registry & Runtime Loader.
 *
 * Adding a new language (e.g. ja, ko, zh-TW):
 *   1. Drop locales/<code>.json matching the key schema of locales/en.json.
 *   2. Add 1 entry to locales/manifest.json.
 *
 * Intentionally does NOT read/write localStorage so arriving at the Welcome Page
 * without ?lang= always resets cleanly to the browser default for the next participant.
 */

export const LANGUAGE_SWITCHER_ENABLED = false;
export const LOCKED_LOCALE = "zh-CN";

const FALLBACK_MANIFEST = {
  fallbackLocale: "en",
  locales: [
    {
      code: "zh-CN",
      label: "简中",
      nativeName: "简体中文",
      matchPrefixes: ["zh"],
      file: "locales/zh-CN.json",
    },
    {
      code: "en",
      label: "EN",
      nativeName: "English",
      matchPrefixes: ["en"],
      file: "locales/en.json",
    },
  ],
};

function normalizeTag(tag) {
  return String(tag || "")
    .trim()
    .toLowerCase()
    .replace(/_/g, "-");
}

function matchLocaleCode(rawTag, locales) {
  const normalized = normalizeTag(rawTag);
  if (!normalized) return null;

  // 1. Exact code match (e.g. "zh-cn" -> "zh-CN", "en" -> "en")
  for (const entry of locales) {
    if (normalizeTag(entry.code) === normalized) {
      return entry.code;
    }
  }

  // 2. Prefix match (e.g. "zh-tw" / "zh-hk" / "zh-hans" -> "zh-CN", "en-us" -> "en")
  const primarySubtag = normalized.split("-")[0];
  for (const entry of locales) {
    const prefixes = Array.isArray(entry.matchPrefixes)
      ? entry.matchPrefixes
      : [normalizeTag(entry.code).split("-")[0]];
    for (const prefix of prefixes) {
      const normPrefix = normalizeTag(prefix);
      if (
        normalized === normPrefix ||
        normalized.startsWith(`${normPrefix}-`) ||
        primarySubtag === normPrefix
      ) {
        return entry.code;
      }
    }
  }

  return null;
}

export function resolveInitialLocale(manifest, searchString, navigatorObj) {
  const locales = Array.isArray(manifest?.locales) ? manifest.locales : [];
  const fallback = LANGUAGE_SWITCHER_ENABLED
    ? manifest?.fallbackLocale || "en"
    : LOCKED_LOCALE;

  // Priority 1: explicit ?lang= query parameter (always honored, even when switcher UI is hidden)
  try {
    const params = new URLSearchParams(searchString || "");
    const queryLang = params.get("lang");
    if (queryLang) {
      const matched = matchLocaleCode(queryLang, locales);
      return matched || fallback;
    }
  } catch {
    // Ignore malformed query strings
  }

  // When switcher UI is disabled, omit browser locale detection and default to LOCKED_LOCALE
  if (!LANGUAGE_SWITCHER_ENABLED) {
    return LOCKED_LOCALE;
  }

  // Priority 2: browser language preferences (navigator.languages -> navigator.language)
  const candidates = [];
  if (navigatorObj) {
    if (Array.isArray(navigatorObj.languages)) {
      candidates.push(...navigatorObj.languages);
    }
    if (navigatorObj.language) {
      candidates.push(navigatorObj.language);
    }
  }

  for (const candidate of candidates) {
    const matched = matchLocaleCode(candidate, locales);
    if (matched) {
      return matched;
    }
  }

  // Priority 3: fallback ("en")
  return fallback;
}

export function lookupKey(messages, dottedKey) {
  if (!messages || typeof dottedKey !== "string") return undefined;
  const parts = dottedKey.split(".");
  let current = messages;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return current;
}

export class I18nManager {
  constructor() {
    this.manifest = FALLBACK_MANIFEST;
    this.activeLocale = LANGUAGE_SWITCHER_ENABLED ? "en" : LOCKED_LOCALE;
    this.cache = new Map();
    this.messages = {};
    this.listeners = new Set();
  }

  async init() {
    this.manifest = await this._fetchManifest();
    const initial = resolveInitialLocale(
      this.manifest,
      window.location.search,
      window.navigator
    );
    await this._applyLocale(initial);
    return this.activeLocale;
  }

  async _fetchManifest() {
    try {
      const res = await fetch("./locales/manifest.json", {
        cache: "no-cache",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data?.locales) || data.locales.length === 0) {
        throw new Error("Invalid locale manifest");
      }
      return data;
    } catch {
      return FALLBACK_MANIFEST;
    }
  }

  _findEntry(code) {
    const locales = this.manifest.locales || [];
    return (
      locales.find((item) => item.code === code) ||
      locales.find((item) => item.code === this.manifest.fallbackLocale) ||
      locales[0]
    );
  }

  async _loadPack(code) {
    if (this.cache.has(code)) {
      return this.cache.get(code);
    }

    const entry = this._findEntry(code);
    if (!entry || typeof entry.file !== "string") {
      return {};
    }

    // Only allow relative locale JSON paths inside locales/
    if (!/^locales\/[A-Za-z0-9_-]+\.json$/.test(entry.file)) {
      return {};
    }

    const res = await fetch(`./${entry.file}`, { cache: "no-cache" });
    if (!res.ok) {
      throw new Error(`Failed to load ${entry.file}: HTTP ${res.status}`);
    }
    const json = await res.json();
    this.cache.set(entry.code, json);
    return json;
  }

  async setLocale(requestedCode) {
    if (!LANGUAGE_SWITCHER_ENABLED) {
      return;
    }
    await this._applyLocale(requestedCode);
  }

  async _applyLocale(requestedCode) {
    const entry = this._findEntry(requestedCode);
    const targetCode = entry ? entry.code : LOCKED_LOCALE;

    let loaded;
    try {
      loaded = await this._loadPack(targetCode);
    } catch {
      const fallbackCode = this.manifest.fallbackLocale || "en";
      loaded =
        targetCode !== fallbackCode
          ? await this._loadPack(fallbackCode).catch(() => ({}))
          : {};
    }

    this.activeLocale = targetCode;
    this.messages = loaded;
    this._applyDocumentBindings();

    for (const listener of this.listeners) {
      listener(this.activeLocale, this.messages);
    }
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  t(key, fallback = "") {
    const val = lookupKey(this.messages, key);
    return typeof val === "string" ? val : fallback;
  }

  getRaw(key) {
    return lookupKey(this.messages, key);
  }

  _applyDocumentBindings() {
    document.documentElement.lang = this.activeLocale;

    const title = this.t("meta.title");
    if (title) {
      document.title = title;
    }

    const desc = this.t("meta.description");
    if (desc) {
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) {
        metaDesc.setAttribute("content", desc);
      }
    }

    const textNodes = document.querySelectorAll("[data-i18n]");
    for (const el of textNodes) {
      const key = el.getAttribute("data-i18n");
      const translated = this.t(key);
      if (translated) {
        el.textContent = translated;
      }
    }

    const ariaNodes = document.querySelectorAll("[data-i18n-aria]");
    for (const el of ariaNodes) {
      const key = el.getAttribute("data-i18n-aria");
      const translated = this.t(key);
      if (translated) {
        el.setAttribute("aria-label", translated);
      }
    }
  }

  /**
   * Renders the language switcher strictly using createElement + textContent.
   * Uses a sleek segmented pill for <= 3 locales and scales automatically to a
   * clean dropdown select when more languages are added to locales/manifest.json.
   */
  renderSwitcher(container) {
    if (!container) return;
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }

    if (!LANGUAGE_SWITCHER_ENABLED) {
      container.hidden = true;
      return;
    }
    container.hidden = false;

    const locales = this.manifest.locales || [];
    if (locales.length <= 3) {
      const group = document.createElement("div");
      group.className = "lang-pill-group";
      group.setAttribute("role", "group");

      for (const locale of locales) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "lang-pill-btn";
        btn.textContent = locale.label || locale.code;
        btn.setAttribute(
          "aria-pressed",
          locale.code === this.activeLocale ? "true" : "false"
        );
        btn.setAttribute(
          "title",
          locale.nativeName || locale.label || locale.code
        );
        btn.addEventListener("click", () => {
          if (locale.code !== this.activeLocale) {
            void this.setLocale(locale.code);
          }
        });
        group.appendChild(btn);
      }

      container.appendChild(group);
      return;
    }

    // Scalable dropdown for 4+ locales
    const wrap = document.createElement("div");
    wrap.className = "lang-select-wrap";

    const select = document.createElement("select");
    select.className = "lang-select";
    select.setAttribute(
      "aria-label",
      this.t("header.langSwitcherAria", "Language")
    );

    for (const locale of locales) {
      const opt = document.createElement("option");
      opt.value = locale.code;
      opt.textContent = `${locale.label} · ${locale.nativeName || locale.code}`;
      opt.selected = locale.code === this.activeLocale;
      select.appendChild(opt);
    }

    select.addEventListener("change", (ev) => {
      void this.setLocale(ev.target.value);
    });

    const chevron = document.createElement("span");
    chevron.className = "lang-select-chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.textContent = "▾";

    wrap.appendChild(select);
    wrap.appendChild(chevron);
    container.appendChild(wrap);
  }
}
