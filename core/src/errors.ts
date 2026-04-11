export const ANCHOR_ERROR_CODES = {
  ANCHOR_PARSE_EMPTY_INPUT: 'ANCHOR_PARSE_EMPTY_INPUT',
  ANCHOR_PARSE_INVALID_FORMAT: 'ANCHOR_PARSE_INVALID_FORMAT',
  ANCHOR_PARSE_EMPTY_PAGE: 'ANCHOR_PARSE_EMPTY_PAGE',
  ANCHOR_PARSE_EMPTY_SECTION: 'ANCHOR_PARSE_EMPTY_SECTION',
  ANCHOR_PARSE_EMPTY_KEY: 'ANCHOR_PARSE_EMPTY_KEY',
  ANCHOR_PARSE_INVALID_DOT_KEY: 'ANCHOR_PARSE_INVALID_DOT_KEY',
  ANCHOR_PARSE_INVALID_INTENT_PAIR: 'ANCHOR_PARSE_INVALID_INTENT_PAIR',
  ANCHOR_PARSE_DUPLICATE_NAMED_ARG: 'ANCHOR_PARSE_DUPLICATE_NAMED_ARG',
  ANCHOR_ESCAPE_INVALID_SEQUENCE: 'ANCHOR_ESCAPE_INVALID_SEQUENCE',
  ANCHOR_VALIDATE_UNESCAPED_RESERVED_CHAR: 'ANCHOR_VALIDATE_UNESCAPED_RESERVED_CHAR',
  ANCHOR_VALIDATE_TOO_MANY_ARGS: 'ANCHOR_VALIDATE_TOO_MANY_ARGS',
  ANCHOR_RESOLVE_PAGE_NOT_FOUND: 'ANCHOR_RESOLVE_PAGE_NOT_FOUND',
  ANCHOR_RESOLVE_SECTION_NOT_FOUND: 'ANCHOR_RESOLVE_SECTION_NOT_FOUND',
  ANCHOR_RESOLVE_KEY_NOT_FOUND: 'ANCHOR_RESOLVE_KEY_NOT_FOUND',
  ANCHOR_RESOLVE_BINDING_MISSING_ARG: 'ANCHOR_RESOLVE_BINDING_MISSING_ARG',
  ANCHOR_RESOLVE_INVALID_NAMED_ARG: 'ANCHOR_RESOLVE_INVALID_NAMED_ARG',
} as const;

export type AnchorErrorCode = (typeof ANCHOR_ERROR_CODES)[keyof typeof ANCHOR_ERROR_CODES];

export interface AnchorDiagnostic {
  code: AnchorErrorCode;
  message: string;
  raw: string;
  mode?: string;
}

export class AnchorRouteError extends Error {
  readonly code: AnchorErrorCode;
  readonly raw: string;
  readonly mode?: string;

  constructor(code: AnchorErrorCode, message: string, raw: string, mode?: string) {
    super(message);
    this.name = 'AnchorRouteError';
    this.code = code;
    this.raw = raw;
    this.mode = mode;
  }

  toDiagnostic(): AnchorDiagnostic {
    return {
      code: this.code,
      message: this.message,
      raw: this.raw,
      mode: this.mode,
    };
  }
}

export function createDiagnostic(
  code: AnchorErrorCode,
  message: string,
  raw: string,
  mode?: string,
): AnchorDiagnostic {
  return { code, message, raw, mode };
}

export function isAnchorRouteError(error: unknown): error is AnchorRouteError {
  return error instanceof AnchorRouteError;
}