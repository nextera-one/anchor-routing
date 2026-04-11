# @nextera.one/anchor-routing

Anchor Routing SDK v1. This package adds a symbolic routing layer on top of native routers without replacing them.

It supports four cases:

- Page Case: `/settings~security`
- Param Case: `/~profile;42`
- Dot Case: `/~billing.invoice.list`
- Intent Case: `/~search;id.42;t.hello`

Anchor Routing is not a security system. It is a routing DSL that parses anchor instructions, validates them against a registry, resolves them into standard router destinations, and then hands those destinations to the framework router.

## Install

```bash
npm install @nextera.one/anchor-routing
```

Optional peer dependencies are only needed for the adapter you use:

- Vue: `vue`, `vue-router`
- React: `react`, `react-router-dom`
- Framework7: `framework7`

## Package layout

- Root export: core API
- `@nextera.one/anchor-routing/core`: explicit core subpath
- `@nextera.one/anchor-routing/vue`: Vue Router and Quasar helpers
- `@nextera.one/anchor-routing/react`: React Router helpers
- `@nextera.one/anchor-routing/framework7`: Framework7 helpers

## Core usage

```ts
import {
  buildIntentAnchor,
  parseAnchor,
  resolveAnchor,
  type AnchorRegistry,
} from "@nextera.one/anchor-routing";

const registry: AnchorRegistry = {
  pages: {
    settings: {
      security: {
        name: "settings",
        query: { tab: "security" },
        title: "Security Settings",
      },
    },
  },
  global: {
    search: {
      path: "/search",
      namedBind: {
        userId: "id",
        text: "t",
      },
      bindingTargets: {
        userId: "query",
        text: "query",
      },
      title: "Search",
    },
    "billing.invoice.list": {
      path: "/billing/invoices",
      title: "Invoices",
    },
  },
};

const input = buildIntentAnchor("search", { id: "42", t: "hello" });
const instruction = parseAnchor(input);
const resolved = resolveAnchor(instruction, registry);
```

## Registry model

```ts
import type { AnchorRegistry } from "@nextera.one/anchor-routing";

const registry: AnchorRegistry = {
  pages: {
    settings: {
      security: {
        name: "settings",
        defaultQuery: { tab: "security" },
        title: "Security Settings",
      },
      notifications: {
        name: "settings",
        defaultQuery: { tab: "notifications" },
        title: "Notification Settings",
      },
    },
  },
  global: {
    profile: {
      path: "/profile",
      positionalBind: {
        userId: 0,
      },
      title: "Profile",
    },
    search: {
      path: "/search",
      namedBind: {
        userId: "id",
        text: "t",
      },
      bindingTargets: {
        userId: "query",
        text: "query",
      },
      title: "Search",
    },
    "billing.invoice.list": {
      path: "/billing/invoices",
      title: "Invoices",
    },
  },
};
```

## Vue / Quasar

```ts
import {
  createAnchorGuard,
  pushAnchor,
  useResolvedAnchor,
} from "@nextera.one/anchor-routing/vue";

router.beforeEach(
  createAnchorGuard(registry, {
    authorize: (permissions) =>
      permissions.every((permission) => currentUserPermissions.has(permission)),
  }),
);

await pushAnchor(router, "/settings~security", registry);

const resolved = useResolvedAnchor(registry);
```

Available Vue helpers:

- `pushAnchor()`
- `replaceAnchor()`
- `toVueLocation()`
- `useAnchorRoute()`
- `useResolvedAnchor()`
- `createAnchorGuard()`
- `createAnchorTabSync()`
- `createAnchorMenuItems()`
- `buildAnchorBreadcrumbs()`

## React

```ts
import {
  navigateAnchor,
  useAnchorNavigation,
} from "@nextera.one/anchor-routing/react";

navigateAnchor(navigate, "/~search;id.42;t.hello", registry);

const navigateWithAnchor = useAnchorNavigation(registry);
navigateWithAnchor("/~profile;42");
```

If a resolved route only has a name and not a concrete path, provide `nameToPath` in the adapter options.

## Framework7

```ts
import { navigateAnchor } from "@nextera.one/anchor-routing/framework7";

navigateAnchor(f7router, "/~billing.invoice.list", registry);
```

## Builders

```ts
buildPageAnchor("settings", "security");
buildParamAnchor("profile", ["42"]);
buildDotAnchor(["billing", "invoice", "list"]);
buildIntentAnchor("search", { id: "42", t: "hello" });
```

## Validation and errors

Core APIs return structured diagnostics and error codes such as:

- `ANCHOR_PARSE_INVALID_FORMAT`
- `ANCHOR_PARSE_INVALID_INTENT_PAIR`
- `ANCHOR_RESOLVE_PAGE_NOT_FOUND`
- `ANCHOR_RESOLVE_KEY_NOT_FOUND`
- `ANCHOR_RESOLVE_BINDING_MISSING_ARG`

Use `validateAnchor()` when you want explicit validation without navigation.

## Best practices

- Use stable route keys.
- Use Page Case for page-local sections.
- Use Dot Case for namespaced symbolic destinations.
- Prefer Intent Case over Param Case when semantic names matter.
- Keep resolution centralized through a registry.
- Let native routers keep ownership of actual navigation.

## Anti-patterns

- Do not use Anchor Routing as authorization.
- Do not use `/user~123` for resource IDs that should stay normal routes.
- Do not spread parsing logic across the app.
- Do not treat positional args as durable public contracts unless they are intentionally stable.

## Publish

The package metadata is already set for `@nextera.one/anchor-routing`.

```bash
npm publish --access public
```

That command requires an authenticated npm account with publish rights to the `@nextera.one` scope.
