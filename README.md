# Google Cloud AI Builder Challenge — Booth Welcome Page

Zero-build-dependency static kiosk welcome portal for the three interactive Google Cloud AI booth challenges:

1. **Precision Dispatch: AI Smart Routing** (`ticket`) — Real-time Gemini dispatcher hub catching misclassified tickets across four queues and six workers.
2. **Spark to Screen: AI Short Film Challenge** (`video`) — Generative short film directing with 6-axis AI review & UR rarity crest.
3. **Dino Treasure Hunt: AI Grid Arena** (`dino`) — Grid strategy arena against four tiers of AI rivals with coins, gems, and `+15` meteor drops.

## Features

- **Zero build step**: Pure HTML5, Vanilla CSS, and native ES Modules (`js/`).
- **Light Studio aesthetic**: Bright `#f5f6f8` / `#ffffff` editorial booth layout with three dark, high-contrast, 60fps DPR-scaled HTML5 `<canvas>` live previews (`prefers-reduced-motion` aware).
- **Participant-only kiosk entry**: No `/admin` or `/screen` links anywhere.
- **Runtime URL configuration**: Challenge links live in [`config.json`](./config.json) and are strictly validated (`https://` or `http://localhost` only) before use.
- **Extensible JSON language packs**: Ships with Simplified Chinese (`locales/zh-CN.json`) and English (`locales/en.json`), managed via [`locales/manifest.json`](./locales/manifest.json).
  - Resolves `?lang=` query parameter first, then browser `navigator.languages` / `navigator.language` (any `zh*` including `zh-TW`/`zh-HK` → `zh-CN`, everything else → `en`).
  - Intentionally does not persist to `localStorage`, so returning from a challenge without `?lang=` cleanly resets to the browser default for the next participant.
  - Switching languages updates all UI copy and canvas captions immediately and appends `?lang=<activeLang>` to all three challenge links.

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

1. Copy `locales/en.json` to `locales/<code >.json` (for example `locales/ja.json`) and translate every value while keeping all JSON keys identical.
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

## Deploying to Google Cloud Storage

Target bucket: `gs://summit-welcome-summit-contest-2027` (`project: summit-contest-2027`, region: `asia-east1`).

```bash
chmod +x deploy.sh
./deploy.sh
```

`index.html`, `config.json`, and `locales/*.json` are uploaded with `Cache-Control: no-cache, max-age=0` so URL or translation updates take effect immediately.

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
