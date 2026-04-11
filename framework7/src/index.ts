import { resolveAnchor as coreResolveAnchor } from '@nextera.one/anchor-routing-core';
import { ANCHOR_ERROR_CODES, AnchorRouteError } from '@nextera.one/anchor-routing-core';
import type { AnchorResolveOptions, AnchorRegistry, AnchorResolvedRoute, AnchorRouteInstruction } from '@nextera.one/anchor-routing-core';

export interface Framework7RouteTarget {
  name?: string;
  path?: string;
  params?: Record<string, string>;
  query?: Record<string, string>;
  hash?: string;
}

export interface Framework7RouterLike {
  navigate(target: string | Framework7RouteTarget, options?: unknown): unknown;
}

export function resolveAnchorToFramework7Route(resolved: AnchorResolvedRoute): Framework7RouteTarget {
  if (!resolved.success) {
    throw new AnchorRouteError(
      resolved.errorCode ?? ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_FORMAT,
      resolved.errorMessage ?? 'Cannot convert an unresolved Anchor Route into a Framework7 route.',
      resolved.raw,
      resolved.mode,
    );
  }

  if (!resolved.name && !resolved.path) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_KEY_NOT_FOUND,
      'Framework7 adapter requires a name or path target.',
      resolved.raw,
      resolved.mode,
    );
  }

  return {
    name: resolved.name,
    path: resolved.path,
    params: resolved.params,
    query: resolved.query,
    hash: resolved.hash,
  };
}

export function navigateAnchor(
  router: Framework7RouterLike,
  input: string | AnchorRouteInstruction,
  registry: AnchorRegistry,
  options?: AnchorResolveOptions,
): AnchorResolvedRoute {
  const resolved = coreResolveAnchor(input, registry, options);

  if (!resolved.success) {
    return resolved;
  }

  router.navigate(resolveAnchorToFramework7Route(resolved));
  return resolved;
}
