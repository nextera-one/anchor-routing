import { describe, expect, it } from 'vitest';
import { parseAnchor, resolveAnchor, serializeAnchor, validateAnchor, type AnchorRegistry } from '@nextera.one/anchor-routing-core';

describe('registry and argument own properties', () => {
  const registry: AnchorRegistry = {
    pages: { settings: {} },
    global: Object.create({ 'inherited.route': { path: '/hidden' } }),
  };

  it.each(['/~constructor', '/~toString', '/~constructor;id.42', '/~inherited.route'])(
    'rejects an unregistered inherited destination: %s', (input) => {
      expect(validateAnchor(input, registry).valid).toBe(false);
      expect(resolveAnchor(input, registry)).toMatchObject({ success: false, errorCode: 'ANCHOR_RESOLVE_KEY_NOT_FOUND' });
    },
  );

  it('rejects inherited page and section names', () => {
    expect(resolveAnchor('/constructor~name', registry)).toMatchObject({ success: false, errorCode: 'ANCHOR_RESOLVE_PAGE_NOT_FOUND' });
    expect(resolveAnchor('/settings~constructor', registry)).toMatchObject({ success: false, errorCode: 'ANCHOR_RESOLVE_SECTION_NOT_FOUND' });
  });

  it('still resolves explicitly registered prototype-like names', () => {
    const ownRegistry: AnchorRegistry = JSON.parse('{"global":{"constructor":{"path":"/constructor"}},"pages":{"constructor":{"toString":{"path":"/own-section"}}}}');
    expect(resolveAnchor('/~constructor', ownRegistry)).toMatchObject({ success: true, path: '/constructor' });
    expect(resolveAnchor('/constructor~toString', ownRegistry)).toMatchObject({ success: true, path: '/own-section' });
  });

  it('preserves prototype-like named arguments as normal own data and round-trips them', () => {
    const input = '/~search;__proto__.value;constructor.other;hasOwnProperty.last';
    const parsed = parseAnchor(input);
    expect(Object.getPrototypeOf(parsed.namedArgs)).toBe(Object.prototype);
    expect(Object.hasOwn(parsed.namedArgs!, '__proto__')).toBe(true);
    expect(parsed.namedArgs).toEqual(JSON.parse('{"__proto__":"value","constructor":"other","hasOwnProperty":"last"}'));
    expect(serializeAnchor(parsed)).toBe(input);
    expect(() => parseAnchor('/~search;__proto__.first;__proto__.second')).toThrow('duplicate named argument');
  });

  it.each(['params', 'query'] as const)('binds an own __proto__ field to %s without changing its prototype', (target) => {
    const bindingRegistry: AnchorRegistry = {
      global: { search: { path: '/search', namedBind: { ['__proto__']: '__proto__' }, bindingTargets: { ['__proto__']: target } } },
    };
    const resolved = resolveAnchor('/~search;__proto__.value', bindingRegistry);
    expect(resolved.success).toBe(true);
    expect(Object.getPrototypeOf(resolved[target])).toBe(Object.prototype);
    expect(Object.hasOwn(resolved[target]!, '__proto__')).toBe(true);
    expect(resolved[target]).toEqual(JSON.parse('{"__proto__":"value"}'));
  });

  it('does not bind inherited named arguments from a supplied instruction', () => {
    const instruction = { ...parseAnchor('/~search;id.42'), namedArgs: Object.create({ id: 'hidden' }) };
    const result = resolveAnchor(instruction, { global: { search: { path: '/search', namedBind: { userId: 'id' }, requiredNamedArgs: [] } } });
    expect(result).toMatchObject({ success: true });
    expect(result.params).toBeUndefined();
  });
});
