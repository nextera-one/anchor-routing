import { describe, expect, it } from 'vitest';

import {
  parseAnchorRoutingTxt,
  serializeAnchorRoutingTxt,
  parseAnchorRoutingJson,
  serializeAnchorRoutingJson,
  createDefaultDeclaration,
  type AnchorRoutingDeclaration,
} from '@nextera.one/anchor-routing-core';

const sampleTxt = `Anchor-Routing: 1
Name: My App
SDK: @nextera.one/anchor-routing-core
Cases: page,param,dot,intent
Primary-Case: intent
Routing-Mode: registry
Internal-Anchor-Routing: true
Public-SEO-URLs: true
Anchor-Prefix: /~
Page-Case-Separator: ~
Param-Case-Separator: ;
Dot-Case-Separator: .
Intent-Case-Binding: name.value
Escape-Mode: percent
Registry-Visibility: private
Docs: /docs/anchor-routing
Playground: /playground
`;

const sampleDeclaration: AnchorRoutingDeclaration = {
  anchorRouting: 1,
  name: 'My App',
  sdk: '@nextera.one/anchor-routing-core',
  cases: ['page', 'param', 'dot', 'intent'],
  primaryCase: 'intent',
  routingMode: 'registry',
  internalAnchorRouting: true,
  publicSeoUrls: true,
  syntax: {
    anchorPrefix: '/~',
    pageCaseSeparator: '~',
    paramCaseSeparator: ';',
    dotCaseSeparator: '.',
    intentCaseBinding: 'name.value',
  },
  escapeMode: 'percent',
  registryVisibility: 'private',
  docs: '/docs/anchor-routing',
  playground: '/playground',
};

describe('parseAnchorRoutingTxt', () => {
  it('parses a full declaration', () => {
    const result = parseAnchorRoutingTxt(sampleTxt);
    expect(result).toEqual(sampleDeclaration);
  });

  it('ignores empty lines and comments', () => {
    const text = `# comment line
Anchor-Routing: 1
Cases: page,intent

# another comment
Name: Test
`;
    const result = parseAnchorRoutingTxt(text);
    expect(result.anchorRouting).toBe(1);
    expect(result.cases).toEqual(['page', 'intent']);
    expect(result.name).toBe('Test');
  });

  it('filters invalid case names', () => {
    const text = `Anchor-Routing: 1
Cases: page,invalid,dot,unknown
`;
    const result = parseAnchorRoutingTxt(text);
    expect(result.cases).toEqual(['page', 'dot']);
  });

  it('defaults to version 1 and empty cases when missing', () => {
    const result = parseAnchorRoutingTxt('Name: Minimal');
    expect(result.anchorRouting).toBe(1);
    expect(result.cases).toEqual([]);
  });

  it('parses boolean fields correctly', () => {
    const text = `Anchor-Routing: 1
Cases: page
Internal-Anchor-Routing: true
Public-SEO-URLs: false
`;
    const result = parseAnchorRoutingTxt(text);
    expect(result.internalAnchorRouting).toBe(true);
    expect(result.publicSeoUrls).toBe(false);
  });
});

describe('serializeAnchorRoutingTxt', () => {
  it('serializes a full declaration', () => {
    const result = serializeAnchorRoutingTxt(sampleDeclaration);
    expect(result).toBe(sampleTxt);
  });

  it('omits undefined fields', () => {
    const minimal: AnchorRoutingDeclaration = {
      anchorRouting: 1,
      cases: ['page'],
    };
    const result = serializeAnchorRoutingTxt(minimal);
    expect(result).toBe('Anchor-Routing: 1\nCases: page\n');
  });

  it('round-trips parse → serialize', () => {
    const parsed = parseAnchorRoutingTxt(sampleTxt);
    const serialized = serializeAnchorRoutingTxt(parsed);
    expect(serialized).toBe(sampleTxt);
  });
});

describe('parseAnchorRoutingJson', () => {
  it('parses a full JSON declaration', () => {
    const json = JSON.stringify(sampleDeclaration);
    const result = parseAnchorRoutingJson(json);
    expect(result).toEqual(sampleDeclaration);
  });

  it('filters invalid case names', () => {
    const json = JSON.stringify({ anchorRouting: 1, cases: ['page', 'bad'] });
    const result = parseAnchorRoutingJson(json);
    expect(result.cases).toEqual(['page']);
  });

  it('defaults version and cases', () => {
    const result = parseAnchorRoutingJson('{"name":"X"}');
    expect(result.anchorRouting).toBe(1);
    expect(result.cases).toEqual([]);
  });
});

describe('serializeAnchorRoutingJson', () => {
  it('serializes to pretty JSON', () => {
    const result = serializeAnchorRoutingJson(sampleDeclaration);
    const parsed = JSON.parse(result);
    expect(parsed).toEqual(sampleDeclaration);
    expect(result).toContain('\n  ');
  });

  it('serializes to compact JSON', () => {
    const result = serializeAnchorRoutingJson(sampleDeclaration, false);
    expect(result).not.toContain('\n  ');
  });
});

describe('createDefaultDeclaration', () => {
  it('returns sensible defaults', () => {
    const d = createDefaultDeclaration();
    expect(d.anchorRouting).toBe(1);
    expect(d.cases).toEqual(['page', 'param', 'dot', 'intent']);
    expect(d.routingMode).toBe('registry');
    expect(d.escapeMode).toBe('percent');
    expect(d.registryVisibility).toBe('private');
    expect(d.syntax?.anchorPrefix).toBe('/~');
    expect(d.syntax?.pageCaseSeparator).toBe('~');
  });

  it('accepts overrides', () => {
    const d = createDefaultDeclaration({
      name: 'Custom',
      cases: ['page', 'dot'],
      registryVisibility: 'public',
    });
    expect(d.name).toBe('Custom');
    expect(d.cases).toEqual(['page', 'dot']);
    expect(d.registryVisibility).toBe('public');
    expect(d.escapeMode).toBe('percent');
  });
});
