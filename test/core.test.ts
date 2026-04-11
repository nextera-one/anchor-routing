import { describe, expect, it } from 'vitest';

import {
  buildDotAnchor,
  buildIntentAnchor,
  buildPageAnchor,
  buildParamAnchor,
  isAnchorRoute,
  parseAnchor,
  resolveAnchor,
  serializeAnchor,
  validateAnchor,
  type AnchorRegistry,
} from '@nextera.one/anchor-routing-core';

const registry: AnchorRegistry = {
  pages: {
    settings: {
      security: {
        name: 'settings',
        defaultQuery: { tab: 'security' },
        title: 'Security Settings',
      },
      notifications: {
        name: 'settings',
        defaultQuery: { tab: 'notifications' },
        title: 'Notification Settings',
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

describe('anchor core', () => {
  it('detects page case', () => {
    expect(parseAnchor('/settings~security')).toEqual({
      mode: 'page',
      raw: '/settings~security',
      page: 'settings',
      section: 'security',
    });
  });

  it('detects param case', () => {
    expect(parseAnchor('/~profile;42')).toEqual({
      mode: 'param',
      raw: '/~profile;42',
      key: 'profile',
      pathTokens: ['profile'],
      args: ['42'],
    });
  });

  it('detects dot case', () => {
    expect(parseAnchor('/~billing.invoice.list')).toEqual({
      mode: 'dot',
      raw: '/~billing.invoice.list',
      key: 'billing.invoice.list',
      pathTokens: ['billing', 'invoice', 'list'],
    });
  });

  it('detects intent case', () => {
    expect(parseAnchor('/~search;id.42;t.hello')).toEqual({
      mode: 'intent',
      raw: '/~search;id.42;t.hello',
      key: 'search',
      pathTokens: ['search'],
      namedArgs: {
        id: '42',
        t: 'hello',
      },
    });
  });

  it('builds and serializes the four anchor cases', () => {
    expect(buildPageAnchor('settings', 'security')).toBe('/settings~security');
    expect(buildParamAnchor('profile', ['42'])).toBe('/~profile;42');
    expect(buildDotAnchor(['billing', 'invoice', 'list'])).toBe('/~billing.invoice.list');
    expect(buildIntentAnchor('search', { id: '42', t: 'hello world' })).toBe('/~search;id.42;t.hello%20world');
  });

  it('round-trips canonical intent routes', () => {
    const input = '/~search;id.42;t.hello%20world';
    expect(serializeAnchor(parseAnchor(input))).toBe(input);
  });

  it('round-trips page case', () => {
    const input = '/settings~security';
    expect(serializeAnchor(parseAnchor(input))).toBe(input);
  });

  it('round-trips param case', () => {
    const input = '/~profile;42';
    expect(serializeAnchor(parseAnchor(input))).toBe(input);
  });

  it('round-trips dot case', () => {
    const input = '/~billing.invoice.list';
    expect(serializeAnchor(parseAnchor(input))).toBe(input);
  });

  it('resolves page case through the page registry', () => {
    const resolved = resolveAnchor('/settings~security', registry);

    expect(resolved).toMatchObject({
      success: true,
      mode: 'page',
      name: 'settings',
      query: { tab: 'security' },
      title: 'Security Settings',
    });
  });

  it('resolves intent case and binds named args to query fields', () => {
    const resolved = resolveAnchor('/~search;id.42;t.hello', registry);

    expect(resolved).toMatchObject({
      success: true,
      mode: 'intent',
      path: '/search',
      query: {
        userId: '42',
        text: 'hello',
      },
    });
  });

  it('keeps static dot keys as regular resolved routes', () => {
    const resolved = resolveAnchor('/~billing.invoice.list', registry);

    expect(resolved).toMatchObject({
      success: true,
      mode: 'dot',
      path: '/billing/invoices',
      title: 'Invoices',
    });
  });

  it('returns a validation error for unexpected named args', () => {
    const result = validateAnchor('/~search;id.42;x.nope', registry);

    expect(result.valid).toBe(false);
    expect(result.errors.map((error) => error.code)).toContain('ANCHOR_RESOLVE_INVALID_NAMED_ARG');
  });

  it('accepts a static capsule key without payload', () => {
    const instruction = parseAnchor('/~profile');

    expect(instruction).toEqual({
      mode: 'param',
      raw: '/~profile',
      key: 'profile',
      pathTokens: ['profile'],
      args: [],
    });
  });

  it('recognizes anchor routes and ignores plain routes', () => {
    expect(isAnchorRoute('/~profile;42')).toBe(true);
    expect(isAnchorRoute('/plain/path')).toBe(false);
  });
});
