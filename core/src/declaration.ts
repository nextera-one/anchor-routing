import type {
  AnchorRoutingDeclaration,
  AnchorRoutingCase,
  AnchorRoutingMode,
  AnchorEscapeMode,
  AnchorRegistryVisibility,
} from './types';

// ── Text field mapping ──

const TEXT_TO_JSON: Record<string, keyof AnchorRoutingDeclaration | `syntax.${string}`> = {
  'Anchor-Routing': 'anchorRouting',
  'Name': 'name',
  'SDK': 'sdk',
  'Cases': 'cases',
  'Primary-Case': 'primaryCase',
  'Routing-Mode': 'routingMode',
  'Internal-Anchor-Routing': 'internalAnchorRouting',
  'Public-SEO-URLs': 'publicSeoUrls',
  'Anchor-Prefix': 'syntax.anchorPrefix',
  'Page-Case-Separator': 'syntax.pageCaseSeparator',
  'Param-Case-Separator': 'syntax.paramCaseSeparator',
  'Dot-Case-Separator': 'syntax.dotCaseSeparator',
  'Intent-Case-Binding': 'syntax.intentCaseBinding',
  'Escape-Mode': 'escapeMode',
  'Registry-Visibility': 'registryVisibility',
  'Resolver-Endpoint': 'resolverEndpoint',
  'Docs': 'docs',
  'Playground': 'playground',
};

const JSON_TO_TEXT: Record<string, string> = {};
for (const [text, json] of Object.entries(TEXT_TO_JSON)) {
  JSON_TO_TEXT[json] = text;
}

const VALID_CASES = new Set<string>(['page', 'param', 'dot', 'intent']);

// ── Parse anchor-routing.txt → AnchorRoutingDeclaration ──

export function parseAnchorRoutingTxt(text: string): AnchorRoutingDeclaration {
  const result: Record<string, unknown> = {};
  const syntax: Record<string, string> = {};

  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;

    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) continue;

    const field = line.slice(0, colonIndex).trim();
    const value = line.slice(colonIndex + 1).trim();
    if (!value) continue;

    const jsonKey = TEXT_TO_JSON[field];
    if (!jsonKey) continue;

    if (jsonKey.startsWith('syntax.')) {
      syntax[jsonKey.slice(7)] = value;
    } else if (jsonKey === 'anchorRouting') {
      result.anchorRouting = parseInt(value, 10);
    } else if (jsonKey === 'cases') {
      result.cases = value
        .split(',')
        .map((c) => c.trim())
        .filter((c) => VALID_CASES.has(c));
    } else if (jsonKey === 'internalAnchorRouting' || jsonKey === 'publicSeoUrls') {
      result[jsonKey] = value === 'true';
    } else {
      result[jsonKey] = value;
    }
  }

  if (Object.keys(syntax).length > 0) {
    result.syntax = syntax;
  }

  if (result.anchorRouting == null) {
    result.anchorRouting = 1;
  }
  if (!result.cases) {
    result.cases = [];
  }

  return result as unknown as AnchorRoutingDeclaration;
}

// ── Serialize AnchorRoutingDeclaration → anchor-routing.txt ──

const TEXT_FIELD_ORDER = [
  'Anchor-Routing',
  'Name',
  'SDK',
  'Cases',
  'Primary-Case',
  'Routing-Mode',
  'Internal-Anchor-Routing',
  'Public-SEO-URLs',
  'Anchor-Prefix',
  'Page-Case-Separator',
  'Param-Case-Separator',
  'Dot-Case-Separator',
  'Intent-Case-Binding',
  'Escape-Mode',
  'Registry-Visibility',
  'Resolver-Endpoint',
  'Docs',
  'Playground',
];

export function serializeAnchorRoutingTxt(declaration: AnchorRoutingDeclaration): string {
  const lines: string[] = [];

  for (const field of TEXT_FIELD_ORDER) {
    const jsonKey = TEXT_TO_JSON[field];
    if (!jsonKey) continue;

    let value: unknown;

    if (jsonKey.startsWith('syntax.')) {
      const syntaxField = jsonKey.slice(7);
      value = declaration.syntax?.[syntaxField as keyof typeof declaration.syntax];
    } else {
      value = declaration[jsonKey as keyof AnchorRoutingDeclaration];
    }

    if (value == null) continue;

    if (jsonKey === 'cases' && Array.isArray(value)) {
      lines.push(`${field}: ${value.join(',')}`);
    } else if (typeof value === 'boolean') {
      lines.push(`${field}: ${value}`);
    } else {
      lines.push(`${field}: ${value}`);
    }
  }

  return lines.join('\n') + '\n';
}

// ── Parse anchor-routing.json ──

export function parseAnchorRoutingJson(json: string): AnchorRoutingDeclaration {
  const data = JSON.parse(json);

  if (typeof data.anchorRouting !== 'number') {
    data.anchorRouting = 1;
  }
  if (!Array.isArray(data.cases)) {
    data.cases = [];
  } else {
    data.cases = data.cases.filter((c: string) => VALID_CASES.has(c));
  }

  return data as AnchorRoutingDeclaration;
}

// ── Serialize AnchorRoutingDeclaration → anchor-routing.json ──

export function serializeAnchorRoutingJson(
  declaration: AnchorRoutingDeclaration,
  pretty = true,
): string {
  return JSON.stringify(declaration, null, pretty ? 2 : undefined) + '\n';
}

// ── Discover ar.txt from a base URL (browser/node fetch) ──

const DISCOVERY_PATHS = [
  '/.well-known/anchor-routing.json',
  '/.well-known/anchor-routing.txt',
  '/ar.txt',
] as const;

export type AnchorRoutingDiscoveryResult = {
  declaration: AnchorRoutingDeclaration;
  source: string;
  format: 'json' | 'txt';
} | null;

export async function discoverAnchorRouting(
  baseUrl: string,
  fetchFn: typeof fetch = globalThis.fetch,
): Promise<AnchorRoutingDiscoveryResult> {
  const base = baseUrl.replace(/\/+$/, '');

  for (const path of DISCOVERY_PATHS) {
    const url = base + path;
    try {
      const response = await fetchFn(url, {
        method: 'GET',
        headers: { Accept: 'application/json, text/plain' },
      });
      if (!response.ok) continue;

      const text = await response.text();
      if (!text.trim()) continue;

      const isJson = path.endsWith('.json');

      return {
        declaration: isJson
          ? parseAnchorRoutingJson(text)
          : parseAnchorRoutingTxt(text),
        source: url,
        format: isJson ? 'json' : 'txt',
      };
    } catch {
      continue;
    }
  }

  return null;
}

// ── Create a default declaration from constants ──

export function createDefaultDeclaration(
  overrides: Partial<AnchorRoutingDeclaration> = {},
): AnchorRoutingDeclaration {
  return {
    anchorRouting: 1,
    cases: ['page', 'param', 'dot', 'intent'] as AnchorRoutingCase[],
    routingMode: 'registry' as AnchorRoutingMode,
    escapeMode: 'percent' as AnchorEscapeMode,
    registryVisibility: 'private' as AnchorRegistryVisibility,
    syntax: {
      anchorPrefix: '/~',
      pageCaseSeparator: '~',
      paramCaseSeparator: ';',
      dotCaseSeparator: '.',
      intentCaseBinding: 'name.value',
    },
    ...overrides,
  };
}
