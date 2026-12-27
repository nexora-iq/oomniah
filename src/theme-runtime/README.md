# Theme runtime pilot

Only `them-2-kitty-box` opts in. Other themes and `/vip/:id` retain their existing
players. Existing gift URLs and standalone kitty query URLs remain supported.
The old fixed wait/hidden preload iframe remains only in the non-pilot legacy
viewer; the kitty route bypasses that code completely.

The host reads only presentation/access fields, with bounded reads and in-flight
deduplication. It does not retain access decisions in sessionStorage. One iframe
is prepared and kept for opening. The child reports actual resource readiness;
only the explicit opening gesture starts music/effects. MP3 metadata and YouTube
player readiness are separate. Audio failure is optional and offers manual retry.

Iframe init/ready/error messages require source, same origin, protocol and a
per-mount channel. User text goes through textContent. Media URLs allow HTTPS
MP3/Supabase object paths or known YouTube hosts; no signing, new grants or bucket
access changes are performed. Essential bundled images must be same-origin.

## Deferred expiry policy

POS.tsx currently sets expires_at at creation (lines 309–350 in the original).
The approved future policy starts the purchased duration on the first actual
recipient opening, with 30 days by default to await that opening. Five-minute
agent photography links need their own rule. Old timestamps must not be reset.

This pilot preserves existing expires_at and performs **no activation writes**.
`KittyGift.openGift` marks the future server integration boundary; no callback is
called by loading, readiness, preview, or retry. Do not implement activation with
localStorage/Date.now, or a client-only flag. A later approved atomic, idempotent
server endpoint must validate access, waiting period, duration and legacy rules.

## Verification

`npm run test:theme`, `npm run build`, `npm run lint`.
Browser smoke tests: `node tests/theme-runtime.browser.mjs` (local Chrome/Edge;
temporary profile, synthetic REST responses, no production service access).
The browser harness bundles the actual Viewer/ThemePreview routes under StrictMode in
memory. It excludes main.tsx because the existing disable-devtool redirects CDP
inspection to about:blank; the protection remains unchanged in the application.
That default harness does not certify the complete application shell. Use the
explicit `--app` mode below to include main.tsx and App.tsx.
Real iOS Safari, Android, in-app browsers, audible device playback and actual
Supabase RLS/Storage still require manual verification before general rollout.

Audio API references: [HTMLMediaElement.play](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/play),
[YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference).

## Implemented files

- `src/theme-runtime/`: `KittyGift.tsx` host, `GiftOpeningScreen.tsx`, `giftData.ts`,
  `policy.ts`, and this note.
- `public/theme-runtime/`: `runtime.js` resource/audio helpers and `opening.css`.
- `public/themes/them-2-kitty-box/`: updated `index.html`, extracted/adapted
  `kitty-box.js`; existing artwork retained.
- `src/pages/Viewer.tsx`, `src/pages/ThemePreview.tsx`: pilot-only routing.
- `src/App.tsx`, `index.html`: lightweight early loading UI; external fonts no
  longer block its first paint.
- `package.json`: focused test command only; no dependency or lockfile changes.
- `tests/theme-runtime.test.mjs`, `tests/theme-runtime.browser.mjs`, and
  `tests/fixtures/kitty-entry.{html,tsx}`: unit/browser harness.

## Local results — 2026-11-07

- 11 focused Node tests passed; targeted lint of all new code passed without warnings.
- Chromium desktop 1280×900 and emulated mobile 390×844 passed: actual bundled
  image loading, safe literal HTML-like text, single iframe, reopen/fresh reads,
  expiry/missing/blocked links, REST/image failures and retries, controlled image
  delay, reduced motion, MP3 retry without replay, mocked YouTube events, preview
  isolation, legacy viewer route, standalone URL and failed runtime-script retry.
- MP3 used an actual bundled file and media playback events in a muted headless
  browser, with an injected rejection to test recovery. No physical listening test.
- Cached-page restoration was tested by a synthetic persisted pageshow event;
  real device Back/Forward cache behavior still needs manual confirmation.
- Build passed, with the existing large-chunk warning. Full project lint passed
  with warnings in existing legacy code. No production connection or deployment.

## Task 02 — full application integration (2026-11-07)

Commands:
- `node tests/theme-runtime.browser.mjs --app`: actual Vite development application,
  including index.html, main.tsx, App.tsx, Viewer and ThemePreview. It uses an empty
  temporary env directory, dummy Supabase configuration, synthetic REST responses,
  and intercepts external HTTP requests. No customer records or service writes.
- `node tests/theme-runtime.browser.mjs --protection`: local production build;
  confirms CDP is redirected to about:blank. Also passed after building with
  VITE_LOCAL_INTEGRATION_TEST=1, confirming that flag cannot exempt production.

The only application change in this task is the explicit exception in main.tsx:
DEV must be true, VITE_LOCAL_INTEGRATION_TEST must equal 1, and hostname must be
loopback. There is no query-string/storage switch and no production exemption.
The runner sets the flag in memory only, not in any project .env file.

Passed actual app routes: `/them-2-kitty-box/{silent,mp3,youtube,expired,missing,
disabled,offline,image-failure,slow-image}` and `/preview/them-2-kitty-box`.
Also checked the unchanged `/them-1-hello-kitty/legacy` route and standalone kitty
HTML URLs. Verified real resource readiness, one iframe across opening, safe
text, retries, read-only presentation fields, fresh reads, actual browser-history
Back and explicit reopening, no duplicate playback, and no gift-data requests
or activation writes from preview. Bundled images and bounded system-font
fallback were used; uploaded customer pictures were not tested.

Console: zero console.error calls or uncaught exceptions in the pilot flow.
Five expected 503 resource errors came from deliberate offline/image failures;
one development-only Vite socket suspension occurred on Back-Forward Cache entry.
No extra theme document was requested at opening. Production protection still
prevents CDP-driven full-flow testing; that restriction was not circumvented.

Checks: 11 Node tests passed; full build and lint passed (legacy lint warnings and
large bundle warning remain); targeted lint of this task's code had no warnings.
No functional integration blocker was found in the local explicit test mode.
Physical iOS/Android/in-app browsers, audible playback, live YouTube, live
RLS/Storage, and possible protection false positives on real devices remain
unverified. This is not a production-device certification.

Ready to design the server-side subscription activation next; no activation,
database, POS, price, accounting, customer-link or deployment changes were made.
