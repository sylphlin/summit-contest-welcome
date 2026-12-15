# Google Cloud AI Builder Challenge — Booth Welcome Page

Zero-build-dependency static kiosk welcome portal for the three interactive 20-minute Google Cloud AI booth challenges (canonical order `01` → `02` → `03`):

1. **01 · Precision Dispatch: AI Smart Routing** / **精准派单：AI 智能调度赛** (`ticket`) — Real-time Gemini dispatcher hub catching misclassified tickets across four queues and six specialist workers.
2. **02 · Spark to Screen: AI Short Film Challenge** / **灵感成片：AI 短片创作赛** (`video`) — Generative short film directing with 6-axis AI review & UR rarity crest.
3. **03 · Dino Treasure Hunt: AI Grid Arena** / **小恐龙夺宝：AI 棋盘竞技** (`dino`) — Grid strategy arena against four tiers of AI rivals with coins, gems, and `+15` meteor drops.

## Features

- **Zero build step**: Pure HTML5, Vanilla CSS, and native ES Modules (`js/`).
- **Light Studio aesthetic**: Bright `#f5f6f8` / `#ffffff` editorial booth layout using the unified `Google Sans Flex` + `Noto Sans SC` + `JetBrains Mono` typography stack, a sticky frosted top bar, and three dark, high-contrast, 60fps DPR-scaled HTML5 `<canvas>` live previews (`prefers-reduced-motion` aware).
- **Frosted Launch Overlay (Cloud Run Cold-Start Feedback)**: Clicking a challenge card opens a frosted modal (`#launch-overlay`) with per-challenge accent spinner/progress bar, automatically updates to a cold-start wake-up hint after 1.5s, supports Cancel / `Escape` abort, and resets cleanly via `pageshow` when returning through browser back navigation.
- **Participant-only kiosk entry**: No `/admin` or `/screen` links anywhere.
- **Runtime URL configuration**: Challenge links live in [`config.json`](./config.json) and are strictly validated (`https://` or `http://localhost` only) before use.
- **Extensible JSON language packs (reversible `zh-CN` default lock)**: Ships with Simplified Chinese (`locales/zh-CN.json`) and English (`locales/en.json`), managed via [`locales/manifest.json`](./locales/manifest.json) and controlled by `LANGUAGE_SWITCHER_ENABLED` / `LOCKED_LOCALE` in [`js/i18n.js`](./js/i18n.js).
  - Currently `LANGUAGE_SWITCHER_ENABLED = false` (`LOCKED_LOCALE = "zh-CN"`): hides the top-right switcher UI and defaults to `zh-CN` when no `?lang=` query parameter is present (ignoring browser `en-US` locale on English-OS booth laptops), while still honoring explicit `?lang=en` / `?lang=zh-CN` URL overrides and propagating `?lang=<activeLang>` to the 3 challenge links.
  - Flip `LANGUAGE_SWITCHER_ENABLED = true` in `js/i18n.js` to re-enable the top-right `简中 | EN` switcher and browser locale auto-detection (`?lang=` → `navigator.languages`/`navigator.language` → `en`, no `localStorage`).
- **Standalone Rules Manuals Mirror (`rules/`)**: Mirrors the three standalone bilingual rules manuals (`rules/ticket.html`, `rules/video.html`, `rules/dino.html`) for QR-code access via GitHub Pages.

## Local Preview

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

Then open:
- `http://127.0.0.1:8080/` (browser default language)
- `http://127.0.0.1:8080/?lang=zh-CN`
- `http://127.0.0.1:8080/?lang=en`

## Updating Challenge URLs (`config.json`)

Edit `config.json` without changing any HTML/JS code:

```json
{
  "challenges": {
    "ticket": { "url": "https://your-ticket-service.run.app" },
    "video": { "url": "https://your-video-service.run.app" },
    "dino": { "url": "https://your-dino-service.run.app" }
  }
}
```

Then re-run `./deploy.sh` (or upload `config.json` alone with `--cache-control="no-cache, max-age=0"`).

## Adding a New Language Pack

Adding a new language (e.g. Japanese `ja`, Korean `ko`, or Traditional Chinese `zh-TW`) requires only two steps:

1. Copy `locales/en.json` to `locales/<code>.json` (for example `locales/ja.json`) and translate every value while keeping all JSON keys identical.
2. Add one entry to `locales/manifest.json`:

```json
{
  "code": "ja",
  "label": "日本語",
  "nativeName": "日本語",
  "matchPrefixes": ["ja"],
  "file": "locales/ja.json"
}
```

When 3 or fewer locales are configured, the top-right switcher renders a segmented pill toggle; when 4 or more locales are configured, it automatically switches to a compact dropdown selector.

## Deploying to Google Cloud Storage (Primary Welcome Page)

Target bucket: `gs://summit-welcome-summit-contest-2027` (`project: summit-contest-2027`, region: `asia-east1`).

```bash
chmod +x deploy.sh
./deploy.sh
```

`index.html`, `config.json`, and `locales/*.json` are uploaded with `Cache-Control: no-cache, max-age=0` so URL or translation updates take effect immediately. Note that `deploy.sh` hosts the main Welcome Page on GCS while `rules/*.html` are published via GitHub Pages (see below).

### Public Read Access (Run Once Manually)

If the bucket is not yet publicly readable, grant `objectViewer` to `allUsers` manually once:

```bash
gcloud storage buckets add-iam-policy-binding gs://summit-welcome-summit-contest-2027 \
  --member=allUsers \
  --role=roles/storage.objectViewer \
  --project=summit-contest-2027
```

Public URL:
`https://storage.googleapis.com/summit-welcome-summit-contest-2027/index.html`

## GitHub Pages Mirror & QR-Code Rules Manuals

Pushes to `main` (or manual workflow dispatch) run [`.github/workflows/pages.yml`](./.github/workflows/pages.yml), staging the full Welcome Page together with `rules/ticket.html`, `rules/video.html`, and `rules/dino.html` to GitHub Pages so attendees can scan booth QR codes to read each challenge's bilingual rules manual directly.
