import { describe, expect, it, vi } from 'vitest';

import { resolveAnchor, type AnchorRegistry } from '@nextera.one/anchor-routing-core';
import { navigateAnchor as navigateFramework7, resolveAnchorToFramework7Route } from '@nextera.one/anchor-routing-framework7';
import { navigateAnchor as navigateReact, resolveAnchorToReactLocation } from '@nextera.one/anchor-routing-react';
import { navigateAnchor as navigateSvelte, resolveAnchorToSvelteHref } from '@nextera.one/anchor-routing-svelte';
import {
  buildAnchorBreadcrumbs,
  createAnchorGuard,
  createAnchorMenuItems,
  createAnchorTabSync,
  toVueLocation,
} from '@nextera.one/anchor-routing-vue';

const registry: AnchorRegistry = {
  pages: {
    settings: {
      security: {
        name: 'settings',
        defaultQuery: { tab: 'security' },
        title: 'Security Settings',
        permissions: ['settings.security.read'],
      },
    },
  },
  global: {
    profile: {
      path: '/profile',
      positionalBind: {
        userId: 0,
      },
      title: 'Profile',
    },
    search: {
      path: '/search',
      namedBind: {
        userId: 'id',
        text: 't',
      },
      bindingTargets: {
        userId: 'query',
        text: 'query',
      },
      title: 'Search',
    },
    'billing.invoice.list': {
      path: '/billing/invoices',
      title: 'Invoices',
    },
  },
};

describe('framework adapters', () => {
  it('converts resolved anchors into a Vue Router location', () => {
    const resolved = resolveAnchor('/settings~security', registry);

    expect(toVueLocation(resolved)).toEqual({
      name: 'settings',
      params: undefined,
      query: { tab: 'security' },
      hash: undefined,
    });
  });

  it('creates menu items from the page registry', () => {
    expect(createAnchorMenuItems(registry, 'settings')).toEqual([
      {
        label: 'Security Settings',
        to: '/settings~security',
        permissions: ['settings.security.read'],
        title: 'Security Settings',
        meta: undefined,
      },
    ]);
  });

  it('builds breadcrumbs for page case', () => {
    expect(buildAnchorBreadcrumbs('/settings~security', registry)).toEqual([
      { label: 'settings', to: '/settings' },
      { label: 'Security Settings', to: '/settings~security' },
    ]);
  });

  it('builds a page tab sync helper', () => {
    const sync = createAnchorTabSync('settings');
    const instruction = resolveAnchor('/settings~security', registry).meta?.instruction;

    expect(sync.currentTab(instruction as never)).toBe('security');
    expect(sync.toTab('notifications')).toBe('/settings~notifications');
  });

  it('creates a Vue guard that resolves anchor paths to native targets', async () => {
    const guard = createAnchorGuard(registry);
    const outcome = await guard({ path: '/settings~security' } as never);

    expect(outcome).toEqual({
      name: 'settings',
      params: undefined,
      query: { tab: 'security' },
      hash: undefined,
    });
  });

  it('converts resolved anchors into a React Router location', () => {
    const resolved = resolveAnchor('/~search;id.42;t.hello', registry);

    expect(resolveAnchorToReactLocation(resolved)).toEqual({
      pathname: '/search',
      search: '?userId=42&text=hello',
      hash: undefined,
    });
  });

  it('navigates through the React adapter', () => {
    const navigate = vi.fn();
    const resolved = navigateReact(navigate as never, '/~profile;42', registry);

    expect(resolved.success).toBe(true);
    expect(navigate).toHaveBeenCalledWith(
      {
        pathname: '/profile',
        search: '',
        hash: undefined,
      },
      undefined,
    );
  });

  it('converts resolved anchors into a Framework7 route', () => {
    const resolved = resolveAnchor('/~billing.invoice.list', registry);

    expect(resolveAnchorToFramework7Route(resolved)).toEqual({
      name: undefined,
      path: '/billing/invoices',
      params: undefined,
      query: undefined,
      hash: undefined,
    });
  });

  it('navigates through the Framework7 adapter', () => {
    const router = {
      navigate: vi.fn(),
    };

    const resolved = navigateFramework7(router, '/~billing.invoice.list', registry);

    expect(resolved.success).toBe(true);
    expect(router.navigate).toHaveBeenCalledWith({
      name: undefined,
      path: '/billing/invoices',
      params: undefined,
      query: undefined,
      hash: undefined,
    });
  });

  it('converts resolved anchors into a Svelte href', () => {
    const resolved = resolveAnchor('/~search;id.42;t.hello', registry);

    expect(resolveAnchorToSvelteHref(resolved)).toBe('/search?userId=42&text=hello');
  });

  it('navigates through the Svelte adapter', async () => {
    const navigate = vi.fn().mockResolvedValue(undefined);

    const resolved = await navigateSvelte(navigate, '/~profile;42', registry);

    expect(resolved.success).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/profile', undefined);
  });
});
