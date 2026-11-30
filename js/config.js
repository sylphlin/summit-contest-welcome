/**
 * External runtime configuration loader with strict URL validation.
 * Fetches ./config.json (no-cache) so booth URLs can be swapped without code edits.
 */

const FALLBACK_CONFIG = Object.freeze({
  challenges: {
    video: {
      url: "https://beijing-countdown-challenge-184444208469.asia-east1.run.app",
    },
    dino: {
      url: "https://beijing-dino-arena-184444208469.asia-east1.run.app",
    },
    ticket: {
      url: "https://beijing-ticket-dispatcher-184444208469.asia-east1.run.app",
    },
  },
});

const CHALLENGE_KEYS = ["video", "dino", "ticket"];

/**
 * Strictly validates that a URL uses https:// or http://localhost (or 127.0.0.1).
 * Prevents javascript:, data:, or arbitrary insecure http:// redirects.
 */
export function isAllowedChallengeUrl(rawUrl) {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol === "https:") {
    return Boolean(parsed.hostname);
  }

  if (parsed.protocol === "http:") {
    return (
      parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1"
    );
  }

  return false;
}

/**
 * Builds a validated challenge URL with ?lang=<activeLang> appended safely.
 * Returns null if the raw URL fails strict validation.
 */
export function buildChallengeHref(rawUrl, activeLang) {
  if (!isAllowedChallengeUrl(rawUrl)) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (typeof activeLang === "string" && activeLang.trim()) {
      parsed.searchParams.set("lang", activeLang.trim());
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Loads ./config.json at runtime, falling back safely to FALLBACK_CONFIG on network error.
 */
export async function loadRuntimeConfig() {
  try {
    const res = await fetch("./config.json", { cache: "no-cache" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    const resolved = { challenges: {} };

    for (const key of CHALLENGE_KEYS) {
      const candidate = data?.challenges?.[key]?.url;
      if (isAllowedChallengeUrl(candidate)) {
        resolved.challenges[key] = { url: candidate.trim() };
      } else {
        resolved.challenges[key] = { url: null };
      }
    }
    return resolved;
  } catch {
    return {
      challenges: {
        video: { url: FALLBACK_CONFIG.challenges.video.url },
        dino: { url: FALLBACK_CONFIG.challenges.dino.url },
        ticket: { url: FALLBACK_CONFIG.challenges.ticket.url },
      },
    };
  }
}
