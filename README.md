# Anchor Routing

## Current maintenance scope

Keep the optional symbolic-link helper: parse, validate and resolve a stored or shared destination through an application-owned registry. The application router owns navigation and access checks.

New syntax, discovery services and platform expansion are paused. Existing grammar, adapters and package compatibility remain available; applications do not need this extra layer for ordinary navigation.

Anchor Routing is a TypeScript navigation layer for application-owned symbolic route keys. It parses an anchor, validates its arguments against a registry, and resolves a normal target for your existing router. It is an SDK-defined language; authentication and authorization remain your application's responsibility.

| Case | Example | Meaning |
| --- | --- | --- |
| Page | `/settings~security` | Page-local section or tab |
| Param | `/~profile;42` | Positional arguments |
| Dot | `/~billing.invoice.list` | Namespaced route key |
| Intent | `/~search;id.42;t.hello` | Named arguments |

## Packages and release status

| Package | Published on npm | Current source |
| --- | --- | --- |
| `@nextera.one/anchor-routing-core` | `0.2.0` | `0.2.1` **unreleased** |
| `@nextera.one/anchor-routing-vue` | `0.1.0` | `0.1.1` **unreleased** |
| `@nextera.one/anchor-routing-react` | `0.1.0` | `0.1.1` **unreleased** |
| `@nextera.one/anchor-routing-framework7` | `0.1.0` | `0.1.1` **unreleased** |
| `@nextera.one/anchor-routing-svelte` | `0.1.0` | `0.1.1` **unreleased** |

The private root workspace's `0.1.0` is not a unified public release. No package publication or tag is implied by the source versions above. The routing-capability declaration specification remains **Draft v1**.

The unreleased core patch rejects inherited registry entries such as `constructor` and preserves special argument/binding names such as `__proto__` as own data properties. Explicitly registered names continue to work. Unreleased adapters depend on `^0.2.1` to consume that patch. Published adapters retain their original core `0.1.0` dependency; the compatibility suite checks their shared API separately.

## Develop and verify

Use Node.js 22.x (22.12 or newer), 24.x, or 26 and newer, as specified by the workspace engine range. Install from this directory; the root lockfile covers all five workspaces and their test peers.

```bash
npm ci --ignore-scripts
npm test
npm run test:compat
npm run typecheck
npm run build
```

`npm test` exercises current workspace source. `npm run test:compat` runs the adapter contract tests against the exact published core `0.1.0`, installed under a development-only alias. The latter does not validate the new core fixes or claim that older packages include them.

`npm run build` creates CommonJS, ESM, source maps and type declarations in each package's `dist/`. It does not publish packages. For one package, use `npm run build --workspace core` (or `vue`, `react`, `framework7`, `svelte`). To review future package contents without uploading:

```bash
npm pack --dry-run --ignore-scripts --workspaces
```

Each archive includes the package's full Apache-2.0 `LICENSE`. Publishing and release tagging require a separate reviewed release; these unreleased versions are not installation commands for npm users.

`npm run pack:source` rebuilds the five packages and creates locally installable **unreleased source archives** in `dist/source-packages/`, with `manifest.json` and `SHA256SUMS`. The helper verifies each packed license against the standard text and allows only package metadata, README, LICENSE and build outputs. The website builder calls this helper before copying source downloads, so a fresh website build does not depend on pre-existing archives. Install a source adapter archive together with its matching core archive; core `^0.2.1` is not yet available from npm.

## Core example

```ts
import { parseAnchor, resolveAnchor, type AnchorRegistry } from '@nextera.one/anchor-routing-core';

const registry: AnchorRegistry = {
  global: {
    search: {
      path: '/search',
      namedBind: { userId: 'id', text: 't' },
      bindingTargets: { userId: 'query', text: 'query' },
    },
  },
};

parseAnchor('/~search;id.42;t.hello');
const target = resolveAnchor('/~search;id.42;t.hello', registry);
// target.success === true
// target.path === '/search'
// target.query === { userId: '42', text: 'hello' }
```

Use `validateAnchor()` for explicit validation without navigation. `parseAnchor()` throws an `AnchorRouteError` for malformed input; resolution returns structured diagnostics. Percent-encode reserved characters inside values, preferably with the exported builders.

React and Svelte helpers require a concrete `path` or an explicit `nameToPath` function. They do not interpolate `params` into route templates. Vue Router retains its native named-route/params behavior. Permission metadata is descriptive until the application enforces it; the optional Vue guard accepts an application-supplied authorization callback.

## Documentation and discovery

- [Draft declaration specification](AR_TXT_SPEC.md)
- [Core](core/README.md), [Vue](vue/README.md), [React](react/README.md), [Framework7](framework7/README.md), [Svelte](svelte/README.md)
- [Declaration examples](examples/anchor-routing.json)

The declaration helpers parse/serialize text and JSON and probe `/.well-known/anchor-routing.json`, `/.well-known/anchor-routing.txt`, then `/ar.txt`. Parsing is tolerant and is not full specification conformance validation. Example docs/resolver URLs are placeholders to configure for your own application.

The root `index.html` is retained as the original reference demo, including its independent toy parser. The OPP website is built from `website/` and its playground bundles the actual current core. Its canonical destination is https://anchor-routing.openat.nextera.one; deployment is tracked separately.

Build and test that website with:

```bash
npm run test:website
npm run build:website
```

Use stable registry keys and centralized resolution. Keep conventional public SEO paths, and let the existing router own navigation, history, SSR and authorization. Do not put private route registries or permission rules in a public discovery file.

## License scope

The five SDK package manifests already declare Apache-2.0. The root [LICENSE](LICENSE) and each package's `LICENSE` supply that standard text without adding a copyright attribution. This software-package scope does not assert an additional license for the standalone website or the repository's other documentation.
