import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { useRoute, type NavigationGuardReturn, type RouteLocationNormalizedLoaded, type RouteLocationRaw, type Router } from 'vue-router';

import {
  buildDotAnchor,
  buildIntentAnchor,
  buildPageAnchor,
  buildParamAnchor,
  isAnchorRoute,
  parseAnchor,
  resolveAnchor as coreResolveAnchor,
} from '@nextera.one/anchor-routing-core';
import { ANCHOR_ERROR_CODES, AnchorRouteError } from '@nextera.one/anchor-routing-core';
import type {
  AnchorResolveOptions,
  AnchorRegistry,
  AnchorResolvedRoute,
  AnchorRouteInstruction,
  PageAnchorRegistry,
} from '@nextera.one/anchor-routing-core';

export interface AnchorMenuItem {
  label: string;
  to: string;
  permissions?: string[];
  title?: string;
  meta?: Record<string, unknown>;
}

export interface AnchorBreadcrumb {
  label: string;
  to: string;
}

export interface AnchorGuardOptions extends AnchorResolveOptions {
  authorize?: (
    permissions: string[],
    to: RouteLocationNormalizedLoaded,
    resolved: AnchorResolvedRoute,
  ) => boolean | Promise<boolean>;
  onDenied?: (resolved: AnchorResolvedRoute, to: RouteLocationNormalizedLoaded) => NavigationGuardReturn;
  onError?: (resolved: AnchorResolvedRoute, to: RouteLocationNormalizedLoaded) => NavigationGuardReturn;
}

export function resolveAnchor(input: string | AnchorRouteInstruction, registry: AnchorRegistry, options?: AnchorResolveOptions): AnchorResolvedRoute {
  return coreResolveAnchor(input, registry, options);
}

export function toVueLocation(resolved: AnchorResolvedRoute): RouteLocationRaw {
  if (!resolved.success) {
    throw new AnchorRouteError(
      resolved.errorCode ?? ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_FORMAT,
      resolved.errorMessage ?? 'Cannot convert an unresolved Anchor Route into a Vue Router location.',
      resolved.raw,
      resolved.mode,
    );
  }

  if (resolved.name) {
    return {
      name: resolved.name,
      params: resolved.params,
      query: resolved.query,
      hash: resolved.hash,
    };
  }

  if (resolved.path) {
    return {
      path: resolved.path,
      query: resolved.query,
      hash: resolved.hash,
    };
  }

  throw new AnchorRouteError(
    ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_KEY_NOT_FOUND,
    'Resolved Anchor Route does not contain a Vue Router target.',
    resolved.raw,
    resolved.mode,
  );
}

export async function pushAnchor(
  router: Router,
  input: string | AnchorRouteInstruction,
  registry: AnchorRegistry,
  options?: AnchorResolveOptions,
): Promise<AnchorResolvedRoute> {
  const resolved = coreResolveAnchor(input, registry, options);

  if (!resolved.success) {
    return resolved;
  }

  await router.push(toVueLocation(resolved));
  return resolved;
}

export async function replaceAnchor(
  router: Router,
  input: string | AnchorRouteInstruction,
  registry: AnchorRegistry,
  options?: AnchorResolveOptions,
): Promise<AnchorResolvedRoute> {
  const resolved = coreResolveAnchor(input, registry, options);

  if (!resolved.success) {
    return resolved;
  }

  await router.replace(toVueLocation(resolved));
  return resolved;
}

export function useAnchorRoute() {
  const route = useRoute();
  const instruction = computed<AnchorRouteInstruction | null>(() => {
    return isAnchorRoute(route.path) ? parseAnchor(route.path) : null;
  });

  return {
    route,
    isAnchor: computed(() => instruction.value !== null),
    instruction,
  };
}

export function useResolvedAnchor(registry: MaybeRefOrGetter<AnchorRegistry>, options?: MaybeRefOrGetter<AnchorResolveOptions | undefined>) {
  const route = useRoute();

  return computed<AnchorResolvedRoute | null>(() => {
    if (!isAnchorRoute(route.path)) {
      return null;
    }

    return coreResolveAnchor(route.path, toValue(registry), options ? toValue(options) : undefined);
  });
}

export function createAnchorGuard(registry: AnchorRegistry, options: AnchorGuardOptions = {}) {
  return async function anchorGuard(to: RouteLocationNormalizedLoaded): Promise<NavigationGuardReturn> {
    if (!isAnchorRoute(to.path)) {
      return true;
    }

    const resolved = coreResolveAnchor(to.path, registry, options);
    if (!resolved.success) {
      return options.onError ? options.onError(resolved, to) : false;
    }

    if (options.authorize && resolved.permissions && resolved.permissions.length > 0) {
      const allowed = await options.authorize(resolved.permissions, to, resolved);
      if (!allowed) {
        return options.onDenied ? options.onDenied(resolved, to) : false;
      }
    }

    return toVueLocation(resolved);
  };
}

export function createAnchorTabSync(page: string) {
  return {
    currentTab(instruction: AnchorRouteInstruction | null): string | null {
      if (!instruction || instruction.mode !== 'page' || instruction.page !== page) {
        return null;
      }

      return instruction.section ?? null;
    },
    toTab(section: string): string {
      return buildPageAnchor(page, section);
    },
  };
}

export function createAnchorMenuItems(registry: AnchorRegistry, page?: string): AnchorMenuItem[] {
  if (page) {
    return Object.entries(registry.pages?.[page] ?? {}).map(([section, definition]) => ({
      label: definition.title ?? section,
      to: buildPageAnchor(page, section),
      permissions: definition.permissions,
      title: definition.title,
      meta: definition.meta,
    }));
  }

  return Object.entries(registry.global ?? {}).map(([key, definition]) => {
    const to = key.includes('.') ? buildDotAnchor(key.split('.')) : buildParamAnchor(key);
    return {
      label: definition.title ?? key,
      to,
      permissions: definition.permissions,
      title: definition.title,
      meta: definition.meta,
    };
  });
}

export function buildAnchorBreadcrumbs(
  input: string | AnchorRouteInstruction,
  registry: AnchorRegistry,
  options?: AnchorResolveOptions,
): AnchorBreadcrumb[] {
  const instruction = typeof input === 'string' ? parseAnchor(input) : input;
  const resolved = coreResolveAnchor(instruction, registry, options);

  if (!resolved.success) {
    return [];
  }

  switch (instruction.mode) {
    case 'page':
      return [
        {
          label: instruction.page ?? 'page',
          to: `/${encodeURIComponent(instruction.page ?? '')}`,
        },
        {
          label: resolved.title ?? instruction.section ?? 'section',
          to: instruction.raw,
        },
      ];
    case 'dot': {
      const tokens = instruction.pathTokens ?? [];
      return tokens.map((_, index) => ({
        label: tokens[index],
        to: buildDotAnchor(tokens.slice(0, index + 1)),
      }));
    }
    case 'intent':
      return [
        {
          label: resolved.title ?? instruction.key ?? 'anchor',
          to: buildIntentAnchor(instruction.key ?? '', instruction.namedArgs ?? {}),
        },
      ];
    case 'param':
    default:
      return [
        {
          label: resolved.title ?? instruction.key ?? 'anchor',
          to: buildParamAnchor(instruction.key ?? '', instruction.args ?? []),
        },
      ];
  }
}

export type PageAnchorRegistryMap = PageAnchorRegistry;

export {
  buildDotAnchor,
  buildIntentAnchor,
  buildPageAnchor,
  buildParamAnchor,
  isAnchorRoute,
  parseAnchor,
};
