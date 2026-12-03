/**
 * Welcome Page main controller.
 * Wires runtime config, JSON language packs, accessible CTA links,
 * Cloud Run cold-start frosted launch overlay, and live canvases.
 * All DOM updates use textContent and createElement only.
 */

import { buildChallengeHref, loadRuntimeConfig } from "./config.js";
import { I18nManager } from "./i18n.js";
import { CanvasStageManager } from "./canvases.js";

const CHALLENGE_ORDER = ["video", "dino", "ticket"];
const COLD_START_HINT_DELAY_MS = 1500;
const NAVIGATE_PAINT_DELAY_MS = 60;

function renderPills(container, pillList) {
  if (!container) return;
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }
  if (!Array.isArray(pillList)) return;

  for (const label of pillList) {
    if (typeof label !== "string" || !label.trim()) continue;
    const li = document.createElement("li");
    li.className = "card-pill";
    li.textContent = label;
    container.appendChild(li);
  }
}

function formatTemplate(template, vars) {
  let out = String(template || "");
  if (!vars || typeof vars !== "object") return out;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v ?? ""));
  }
  return out;
}

function updateChallengeLinks(config, i18n, activeLaunchKey) {
  const activeLang = i18n.activeLocale;
  const enterPrefix = i18n.t("actions.enterCardAria", "");
  const startLabel = i18n.t("actions.startChallenge", "Start Challenge");
  const launchingShort = i18n.t("actions.launchingShort", "Launching…");
  const unavailableLabel = i18n.t("actions.urlUnavailable", "Unavailable");

  for (const key of CHALLENGE_ORDER) {
    const cta = document.getElementById(`cta-${key}`);
    if (!cta) continue;

    const rawUrl = config?.challenges?.[key]?.url;
    const safeHref = buildChallengeHref(rawUrl, activeLang);
    const labelEl = cta.querySelector(".card-cta-label");
    const challengeTitle = i18n.t(`challenges.${key}.title`, key);

    if (safeHref) {
      cta.setAttribute("href", safeHref);
      cta.classList.remove("card-cta--disabled");
      cta.removeAttribute("aria-disabled");
      cta.setAttribute("aria-label", `${enterPrefix}${challengeTitle}`);
      if (labelEl) {
        labelEl.textContent =
          activeLaunchKey === key ? launchingShort : startLabel;
      }
    } else {
      cta.removeAttribute("href");
      cta.classList.add("card-cta--disabled");
      cta.setAttribute("aria-disabled", "true");
      cta.setAttribute("aria-label", `${challengeTitle} (${unavailableLabel})`);
      if (labelEl) labelEl.textContent = unavailableLabel;
    }
  }
}

function updateCanvasLabels(canvasManager, i18n) {
  canvasManager.setLabels({
    video: i18n.getRaw("challenges.video.canvas") || {},
    dino: i18n.getRaw("challenges.dino.canvas") || {},
    ticket: i18n.getRaw("challenges.ticket.canvas") || {},
  });
}

function updateAllPills(i18n) {
  for (const key of CHALLENGE_ORDER) {
    const pillsEl = document.getElementById(`pills-${key}`);
    renderPills(pillsEl, i18n.getRaw(`challenges.${key}.pills`));
  }
}

function createLaunchController(getConfig, i18n) {
  const overlay = document.getElementById("launch-overlay");
  const badgeEl = document.getElementById("launch-badge");
  const titleEl = document.getElementById("launch-title");
  const hintEl = document.getElementById("launch-hint");
  const cancelBtn = document.getElementById("launch-cancel");
  const cardsGrid = document.querySelector(".cards-grid");

  let activeKey = null;
  let coldStartTimerId = null;
  let navTimerId = null;
  let lastTriggerEl = null;

  const clearTimers = () => {
    if (coldStartTimerId !== null) {
      window.clearTimeout(coldStartTimerId);
      coldStartTimerId = null;
    }
    if (navTimerId !== null) {
      window.clearTimeout(navTimerId);
      navTimerId = null;
    }
  };

  const reset = ({ abortNavigation = false, restoreFocus = false } = {}) => {
    clearTimers();
    if (abortNavigation) {
      try {
        window.stop();
      } catch {
        // Ignore if browser disallows window.stop
      }
    }

    const prevTrigger = lastTriggerEl;
    activeKey = null;
    lastTriggerEl = null;

    if (overlay) {
      overlay.hidden = true;
      overlay.removeAttribute("data-challenge");
    }
    if (cardsGrid) {
      cardsGrid.classList.remove("cards-grid--launching");
      cardsGrid.removeAttribute("aria-busy");
    }

    for (const key of CHALLENGE_ORDER) {
      const card = document.getElementById(`card-${key}`);
      const cta = document.getElementById(`cta-${key}`);
      if (card) card.classList.remove("challenge-card--launching");
      if (cta) cta.classList.remove("card-cta--launching");
    }

    updateChallengeLinks(getConfig(), i18n, null);

    if (restoreFocus && prevTrigger && typeof prevTrigger.focus === "function") {
      prevTrigger.focus();
    }
  };

  const start = (key, targetHref, triggerEl) => {
    if (activeKey || !targetHref) return;
    activeKey = key;
    lastTriggerEl = triggerEl || null;

    const indexText = i18n.t(`challenges.${key}.index`, "");
    const titleText = i18n.t(`challenges.${key}.title`, key);
    const launchingTitle = formatTemplate(
      i18n.t("launch.launching", "Launching {title}…"),
      { title: titleText }
    );
    const hintDefault = i18n.t(
      "launch.hintDefault",
      "Connecting to the cloud arena, please wait…"
    );
    const hintColdStart = i18n.t(
      "launch.hintColdStart",
      "Waking up the cloud service — first start may take a few seconds…"
    );

    if (cardsGrid) {
      cardsGrid.classList.add("cards-grid--launching");
      cardsGrid.setAttribute("aria-busy", "true");
    }
    const card = document.getElementById(`card-${key}`);
    const cta = document.getElementById(`cta-${key}`);
    if (card) card.classList.add("challenge-card--launching");
    if (cta) cta.classList.add("card-cta--launching");

    updateChallengeLinks(getConfig(), i18n, key);

    if (overlay) {
      overlay.setAttribute("data-challenge", key);
      if (badgeEl) badgeEl.textContent = indexText;
      if (titleEl) titleEl.textContent = launchingTitle;
      if (hintEl) hintEl.textContent = hintDefault;
      overlay.hidden = false;
    }
    if (cancelBtn) {
      cancelBtn.focus();
    }

    coldStartTimerId = window.setTimeout(() => {
      if (activeKey === key && hintEl) {
        hintEl.textContent = hintColdStart;
      }
    }, COLD_START_HINT_DELAY_MS);

    // Ensure the frosted overlay paints on screen before starting navigation
    window.requestAnimationFrame(() => {
      navTimerId = window.setTimeout(() => {
        if (activeKey === key) {
          window.location.assign(targetHref);
        }
      }, NAVIGATE_PAINT_DELAY_MS);
    });
  };

  if (cancelBtn) {
    cancelBtn.addEventListener("click", () => {
      reset({ abortNavigation: true, restoreFocus: true });
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && activeKey) {
      event.preventDefault();
      reset({ abortNavigation: true, restoreFocus: true });
    }
  });

  // Always clear launch state when returning via browser Back button (bfcache)
  window.addEventListener("pageshow", () => {
    if (activeKey || (overlay && !overlay.hidden)) {
      reset({ abortNavigation: false, restoreFocus: false });
    }
  });

  return {
    start,
    reset,
    getActiveKey: () => activeKey,
  };
}

async function bootstrap() {
  const i18n = new I18nManager();
  const canvasManager = new CanvasStageManager();
  const switcherContainer = document.getElementById("lang-switcher");

  // Mount the 3 live canvases immediately so animations paint smoothly
  for (const key of CHALLENGE_ORDER) {
    const canvas = document.getElementById(`canvas-${key}`);
    const card = document.getElementById(`card-${key}`);
    canvasManager.mount(key, canvas, card);
  }
  canvasManager.start();

  // Load config.json and active locale JSON in parallel
  const [config] = await Promise.all([loadRuntimeConfig(), i18n.init()]);

  const launchCtrl = createLaunchController(() => config, i18n);

  const syncLocalizedUI = () => {
    i18n.renderSwitcher(switcherContainer);
    updateAllPills(i18n);
    updateChallengeLinks(config, i18n, launchCtrl.getActiveKey());
    updateCanvasLabels(canvasManager, i18n);
  };

  syncLocalizedUI();
  i18n.onChange(syncLocalizedUI);

  // Intercept normal left-clicks on challenge CTAs to show frosted launch feedback
  for (const key of CHALLENGE_ORDER) {
    const cta = document.getElementById(`cta-${key}`);
    if (!cta) continue;
    cta.addEventListener("click", (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      if (cta.getAttribute("aria-disabled") === "true") {
        event.preventDefault();
        return;
      }
      const rawUrl = config?.challenges?.[key]?.url;
      const safeHref = buildChallengeHref(rawUrl, i18n.activeLocale);
      if (!safeHref) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      launchCtrl.start(key, safeHref, cta);
    });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    void bootstrap();
  });
} else {
  void bootstrap();
}
