import type { AnchorDiagnostic, AnchorErrorCode } from './errors';

export type AnchorRouteMode = 'page' | 'param' | 'dot' | 'intent';
export type AnchorBindingTarget = 'params' | 'query';
export type UnknownNamedArgsMode = 'reject' | 'ignore' | 'keep';

export interface AnchorRouteInstruction {
  mode: AnchorRouteMode;
  raw: string;
  page?: string;
  section?: string;
  key?: string;
  pathTokens?: string[];
  args?: string[];
  namedArgs?: Record<string, string>;
}

export interface AnchorResolvedRoute {
  success: boolean;
  mode: AnchorRouteMode | 'unknown';
  raw: string;
  name?: string;
  path?: string;
  params?: Record<string, string>;
  query?: Record<string, string>;
  hash?: string;
  title?: string;
  permissions?: string[];
  meta?: Record<string, unknown>;
  errorCode?: AnchorErrorCode;
  errorMessage?: string;
  diagnostics?: AnchorDiagnostic[];
}

export interface AnchorTargetDefinition {
  key?: string;
  name?: string;
  path?: string;
  defaultParams?: Record<string, string>;
  defaultQuery?: Record<string, string>;
  positionalBind?: Record<string, number>;
  namedBind?: Record<string, string>;
  bindingTargets?: Record<string, AnchorBindingTarget>;
  permissions?: string[];
  title?: string;
  hash?: string;
  meta?: Record<string, unknown>;
  requiredNamedArgs?: string[];
  requiredPositionalCount?: number;
}

export type PageAnchorRegistry = Record<string, Record<string, AnchorTargetDefinition>>;
export type GlobalAnchorRegistry = Record<string, AnchorTargetDefinition>;

export interface AnchorRegistry {
  pages?: PageAnchorRegistry;
  global?: GlobalAnchorRegistry;
}

export interface AnchorResolveOptions {
  maxArgs?: number;
  unknownNamedArgs?: UnknownNamedArgsMode;
}

export interface AnchorValidationResult {
  valid: boolean;
  instruction?: AnchorRouteInstruction;
  errors: AnchorDiagnostic[];
}

export interface DecodedAnchorKey {
  key: string;
  pathTokens: string[];
}

// ── ar.txt / anchor-routing.json declaration types ──

export type AnchorRoutingCase = 'page' | 'param' | 'dot' | 'intent';
export type AnchorRoutingMode = 'registry' | 'direct';
export type AnchorEscapeMode = 'percent';
export type AnchorRegistryVisibility = 'public' | 'private';

export interface AnchorRoutingSyntax {
  anchorPrefix?: string;
  pageCaseSeparator?: string;
  paramCaseSeparator?: string;
  dotCaseSeparator?: string;
  intentCaseBinding?: string;
}

export interface AnchorRoutingDeclaration {
  anchorRouting: number;
  name?: string;
  sdk?: string;
  cases: AnchorRoutingCase[];
  primaryCase?: AnchorRoutingCase;
  routingMode?: AnchorRoutingMode;
  internalAnchorRouting?: boolean;
  publicSeoUrls?: boolean;
  syntax?: AnchorRoutingSyntax;
  escapeMode?: AnchorEscapeMode;
  registryVisibility?: AnchorRegistryVisibility;
  resolverEndpoint?: string;
  docs?: string;
  playground?: string;
}