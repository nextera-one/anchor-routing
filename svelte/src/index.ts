import { resolveAnchor as coreResolveAnchor } from '@nextera.one/anchor-routing-core';
import { ANCHOR_ERROR_CODES, AnchorRouteError } from '@nextera.one/anchor-routing-core';
import type { AnchorResolveOptions, AnchorRegistry, AnchorResolvedRoute, AnchorRouteInstruction } from '@nextera.one/anchor-routing-core';

export interface SvelteAnchorAdapterOptions extends AnchorResolveOptions {
  nameToPath?: (name: string, resolved: AnchorResolvedRoute) => string;
  navigate?: unknown;
}

export type SvelteNavigateFunction = (href: string, options?: unknown) => unknown | Promise<unknown>;

function buildSearch(query?: Record<string, string>): string {
  if (!query || Object.keys(query).length === 0) {
    return '';
  }

  return `?${new URLSearchParams(query).toString()}`;
}

export function resolveAnchorToSvelteHref(
  resolved: AnchorResolvedRoute,
  options: SvelteAnchorAdapterOptions = {},
): string {
  if (!resolved.success) {
    throw new AnchorRouteError(
      resolved.errorCode ?? ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_FORMAT,
      resolved.errorMessage ?? 'Cannot convert an unresolved Anchor Route into a Svelte navigation target.',
      resolved.raw,
      resolved.mode,
    );
  }

  const pathname = resolved.path ?? (resolved.name ? options.nameToPath?.(resolved.name, resolved) : undefined);

  if (!pathname) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_KEY_NOT_FOUND,
      'Svelte adapter requires a concrete path or a nameToPath mapper.',
      resolved.raw,
      resolved.mode,
    );
  }

  return `${pathname}${buildSearch(resolved.query)}${resolved.hash ?? ''}`;
}

export async function navigateAnchor(
  navigate: SvelteNavigateFunction,
  input: string | AnchorRouteInstruction,
  registry: AnchorRegistry,
  options: SvelteAnchorAdapterOptions = {},
): Promise<AnchorResolvedRoute> {
  const resolved = coreResolveAnchor(input, registry, options);

  if (!resolved.success) {
    return resolved;
  }

  await navigate(resolveAnchorToSvelteHref(resolved, options), options.navigate);
  return resolved;
}
