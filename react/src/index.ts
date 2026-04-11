import { useCallback } from 'react';
import { useNavigate, type NavigateFunction, type NavigateOptions, type To } from 'react-router-dom';

import { resolveAnchor as coreResolveAnchor } from '@nextera.one/anchor-routing-core';
import { ANCHOR_ERROR_CODES, AnchorRouteError } from '@nextera.one/anchor-routing-core';
import type { AnchorResolveOptions, AnchorRegistry, AnchorResolvedRoute, AnchorRouteInstruction } from '@nextera.one/anchor-routing-core';

export interface ReactAnchorAdapterOptions extends AnchorResolveOptions {
  nameToPath?: (name: string, resolved: AnchorResolvedRoute) => string;
  navigate?: NavigateOptions;
}

function buildSearch(query?: Record<string, string>): string {
  if (!query || Object.keys(query).length === 0) {
    return '';
  }

  return `?${new URLSearchParams(query).toString()}`;
}

export function resolveAnchorToReactLocation(
  resolved: AnchorResolvedRoute,
  options: ReactAnchorAdapterOptions = {},
): To {
  if (!resolved.success) {
    throw new AnchorRouteError(
      resolved.errorCode ?? ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_FORMAT,
      resolved.errorMessage ?? 'Cannot convert an unresolved Anchor Route into a React Router location.',
      resolved.raw,
      resolved.mode,
    );
  }

  const pathname = resolved.path ?? (resolved.name ? options.nameToPath?.(resolved.name, resolved) : undefined);

  if (!pathname) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_KEY_NOT_FOUND,
      'React adapter requires a concrete path or a nameToPath mapper.',
      resolved.raw,
      resolved.mode,
    );
  }

  return {
    pathname,
    search: buildSearch(resolved.query),
    hash: resolved.hash,
  };
}

export function navigateAnchor(
  navigate: NavigateFunction,
  input: string | AnchorRouteInstruction,
  registry: AnchorRegistry,
  options: ReactAnchorAdapterOptions = {},
): AnchorResolvedRoute {
  const resolved = coreResolveAnchor(input, registry, options);

  if (!resolved.success) {
    return resolved;
  }

  navigate(resolveAnchorToReactLocation(resolved, options), options.navigate);
  return resolved;
}

export function useAnchorNavigation(registry: AnchorRegistry, options: ReactAnchorAdapterOptions = {}) {
  const navigate = useNavigate();

  return useCallback(
    (input: string | AnchorRouteInstruction, navigateOptions?: NavigateOptions) => {
      return navigateAnchor(navigate, input, registry, {
        ...options,
        navigate: navigateOptions ?? options.navigate,
      });
    },
    [navigate, options, registry],
  );
}
