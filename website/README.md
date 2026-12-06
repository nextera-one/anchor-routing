# Anchor Routing presence

Static project documentation and a browser playground for
`https://anchor-routing.openat.nextera.one/`.

```sh
npm run build:website
npm run test:website
node website/browser-check.mjs
```

The build writes `dist/presence`. It bundles the actual checked-out core source
with esbuild; it does not load the old root HTML parser, a CDN, or a UI framework.
The build also rebuilds the SDK packages, packs the five unreleased source
archives through `scripts/pack-source.mjs`, verifies their hashes and publishes
them under `/packages/downloads/` with `manifest.json` and `SHA256SUMS`.
Core documentation and precomputed SDK examples are readable without JavaScript.
The two interactive tools use the real route and declaration APIs and render
user-provided values through text nodes. They never navigate, fetch input URLs,
call a resolver endpoint, store input, or evaluate user code.

`opp.json` is the site/index metadata source. It deliberately has no umbrella
version or release date. Package pages distinguish published npm core `0.2.0`
and adapters `0.1.0` from the current unpublished source patches. Do not describe
an older npm artifact as containing the new source fixes. The source-patch
installation example supplies both core and adapter archive URLs together,
so the unpublished core dependency does not require an npm registry release.

Routes are `/`, `/spec/`, `/spec/declaration/`, `/playground/`, `/packages/`,
`/history/`, `/license/`, and `/opp.json`. The homepage preserves legacy fragment
IDs `cases`, `playground`, `how`, `api`, and `faq`. Discovery helpers also produce
`/.well-known/anchor-routing.json`, its `.txt` counterpart, and `/ar.txt`.
These declarations describe the local playground; no remote resolver exists.
Serve JSON files with `application/json` and text declarations with `text/plain`.
The generated sitemap contains only actual HTML routes.

`browser-check.mjs` uses a temporary loopback server and headless Chrome through
its debugger protocol. It checks all seven routes at 390px, real SDK examples,
error handling, inherited-key rejection, inert markup inputs, no-JavaScript
content, JSON MIME, and the absence of external requests/runtime exceptions.
Set `CHROMIUM_PATH` when Chrome is not in a standard location. Optional
`SCREENSHOT_DIR` saves desktop/mobile images and a JSON verification receipt.
Set `PACKAGES_ONLY=1` to limit the browser check to package-page layout,
no-JavaScript downloads and archive hashes after download-only changes.
No production server is contacted by these checks.

The static build vendors Marked with its upstream MIT notice in `vendor/marked`.
Raw HTML, images and executable link schemes are disabled in document rendering.
Its license is included in the generated site's notices. Website CSS and scripts
are local; the CSP disallows external connections, inline scripts and forms
submitting to a server.
