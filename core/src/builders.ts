import { ANCHOR_PATH_PREFIX, ANCHOR_SEPARATOR, ARG_SEPARATOR, DOT_SEPARATOR } from './constants';
import { ANCHOR_ERROR_CODES, AnchorRouteError, type AnchorErrorCode } from './errors';
import { escapeAnchorKey, escapeAnchorValue } from './escape';
import type { AnchorRouteInstruction } from './types';

function requireValue(value: string, code: AnchorErrorCode, message: string): string {
  const trimmed = String(value ?? '').trim();

  if (!trimmed) {
    throw new AnchorRouteError(code, message, String(value ?? ''));
  }

  return trimmed;
}

export function buildPageAnchor(page: string, section: string): string {
  const safePage = escapeAnchorValue(requireValue(page, ANCHOR_ERROR_CODES.ANCHOR_PARSE_EMPTY_PAGE, 'Page value cannot be empty.'));
  const safeSection = escapeAnchorValue(
    requireValue(section, ANCHOR_ERROR_CODES.ANCHOR_PARSE_EMPTY_SECTION, 'Section value cannot be empty.'),
  );

  return `/${safePage}${ANCHOR_SEPARATOR}${safeSection}`;
}

export function buildParamAnchor(key: string, args: string[] = []): string {
  const safeKey = escapeAnchorKey(key);
  const encodedArgs = args.map((argument) => escapeAnchorValue(String(argument ?? '')));
  return `${ANCHOR_PATH_PREFIX}${safeKey}${encodedArgs.map((argument) => `${ARG_SEPARATOR}${argument}`).join('')}`;
}

export function buildDotAnchor(tokens: string[]): string {
  if (!Array.isArray(tokens) || tokens.length === 0) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_DOT_KEY,
      'Dot case requires at least one token.',
      String(tokens ?? ''),
    );
  }

  const key = tokens.map((token) => requireValue(token, ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_DOT_KEY, 'Dot token cannot be empty.')).join(DOT_SEPARATOR);
  return `${ANCHOR_PATH_PREFIX}${escapeAnchorKey(key)}`;
}

export function buildIntentAnchor(key: string, namedArgs: Record<string, string>): string {
  const safeKey = escapeAnchorKey(key);
  const pairs = Object.entries(namedArgs ?? {});

  if (pairs.length === 0) {
    return `${ANCHOR_PATH_PREFIX}${safeKey}`;
  }

  const encodedPairs = pairs.map(([name, value]) => {
    const safeName = escapeAnchorValue(
      requireValue(name, ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_INTENT_PAIR, 'Intent argument name cannot be empty.'),
    );
    const safeValue = escapeAnchorValue(
      requireValue(value, ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_INTENT_PAIR, `Intent argument "${name}" cannot be empty.`),
    );
    return `${ARG_SEPARATOR}${safeName}${DOT_SEPARATOR}${safeValue}`;
  });

  return `${ANCHOR_PATH_PREFIX}${safeKey}${encodedPairs.join('')}`;
}

export function serializeAnchor(instruction: AnchorRouteInstruction): string {
  switch (instruction.mode) {
    case 'page':
      return buildPageAnchor(instruction.page ?? '', instruction.section ?? '');
    case 'param':
      return buildParamAnchor(instruction.key ?? '', instruction.args ?? []);
    case 'dot':
      return buildDotAnchor(instruction.pathTokens ?? (instruction.key ? instruction.key.split(DOT_SEPARATOR) : []));
    case 'intent':
      return buildIntentAnchor(instruction.key ?? '', instruction.namedArgs ?? {});
    default:
      throw new AnchorRouteError(
        ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_FORMAT,
        `Unsupported anchor route mode "${String((instruction as { mode?: string }).mode)}".`,
        instruction.raw,
      );
  }
}