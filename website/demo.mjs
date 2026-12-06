import {
  parseAnchor, validateAnchor, resolveAnchor, serializeAnchor,
  parseAnchorRoutingTxt, serializeAnchorRoutingTxt, serializeAnchorRoutingJson,
  createDefaultDeclaration,
} from '../core/src/index.ts';

// Fictitious local examples. Nothing in this registry grants access or navigates.
export const registry = {
  pages: { settings: { security: { name: 'Settings', path: '/settings', hash: '#security' } } },
  global: {
    profile: { name: 'Profile', path: '/profile', positionalBind: { id: 0 }, bindingTargets: { id: 'query' }, requiredPositionalCount: 1 },
    'billing.invoice.list': { name: 'Invoices', path: '/billing/invoices', defaultQuery: { view: 'list' } },
    search: { name: 'Search', path: '/search', namedBind: { q: 'q', page: 'page' }, bindingTargets: { q: 'query', page: 'query' }, requiredNamedArgs: ['q'] },
  },
};
export const examples = [
  { label: 'Page', input: '/settings~security' },
  { label: 'Param', input: '/~profile;42' },
  { label: 'Dot', input: '/~billing.invoice.list' },
  { label: 'Intent', input: '/~search;q.routing;page.2' },
];
export function inspectAnchor(input, unknownNamedArgs = 'reject') {
  const policy = ['reject', 'ignore', 'keep'].includes(unknownNamedArgs) ? unknownNamedArgs : 'reject';
  const options = { unknownNamedArgs: policy, maxArgs: 8 };
  let parsed = null, canonical = null, parseError = null;
  try {
    parsed = parseAnchor(String(input));
    canonical = serializeAnchor(parsed);
  } catch (error) {
    parseError = { code: error.code || 'PARSE_ERROR', message: error.message };
  }
  return { parsed, canonical, parseError, validation: validateAnchor(String(input), registry, options), resolved: resolveAnchor(String(input), registry, options) };
}
export const declaration = createDefaultDeclaration({
  name: 'Anchor Routing local playground', sdk: '@nextera.one/anchor-routing-core',
  internalAnchorRouting: false, publicSeoUrls: false,
  docs: '/spec/', playground: '/playground/',
});
export const sampleDeclarationText = serializeAnchorRoutingTxt(declaration);
export function inspectDeclaration(text) {
  const parsed = parseAnchorRoutingTxt(String(text));
  return { parsed, text: serializeAnchorRoutingTxt(parsed), json: serializeAnchorRoutingJson(parsed) };
}
