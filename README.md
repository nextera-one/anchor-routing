# Anchor Routing Workspace

This folder now contains the split publishable packages:

- `@nextera.one/anchor-routing-core`
- `@nextera.one/anchor-routing-vue`
- `@nextera.one/anchor-routing-react`
- `@nextera.one/anchor-routing-framework7`
- `@nextera.one/anchor-routing-svelte`

## Structure

- `core/`: parser, registry, resolver, validation, and serializer
- `vue/`: Vue Router and Quasar adapter
- `react/`: React Router adapter
- `framework7/`: Framework7 adapter
- `svelte/`: generic Svelte and SvelteKit-style navigation adapter
- `test/`: shared tests for the split packages

## Commands

```bash
npm test
npm run build
npm run publish:core
npm run publish:vue
npm run publish:react
npm run publish:framework7
npm run publish:svelte
```

Publishing requires npm authentication for the `@nextera.one` scope.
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
