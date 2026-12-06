import { ANCHOR_PATH_PREFIX, ANCHOR_SEPARATOR, ARG_SEPARATOR, DOT_SEPARATOR } from './constants';
import { ANCHOR_ERROR_CODES, AnchorRouteError } from './errors';
import { decodeAnchorKey, decodeAnchorToken } from './escape';
import { normalizeAnchor } from './normalize';
import { setOwnValue } from './dictionary';
import type { AnchorRouteInstruction } from './types';

function parsePageRoute(normalized: string): AnchorRouteInstruction {
  const body = normalized.slice(1);

  if (body.includes('/')) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_FORMAT,
      'Page Case must use a single path segment in the form /page~section.',
      normalized,
      'page',
    );
  }

  const parts = body.split(ANCHOR_SEPARATOR);

  if (parts.length !== 2) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_FORMAT,
      'Page Case must contain exactly one ~ separator.',
      normalized,
      'page',
    );
  }

  const [rawPage, rawSection] = parts;

  if (!rawPage) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_EMPTY_PAGE,
      'Page Case requires a non-empty page value.',
      normalized,
      'page',
    );
  }

  if (!rawSection) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_EMPTY_SECTION,
      'Page Case requires a non-empty section value.',
      normalized,
      'page',
    );
  }

  return {
    mode: 'page',
    raw: normalized,
    page: decodeAnchorToken(rawPage, normalized, 'page'),
    section: decodeAnchorToken(rawSection, normalized, 'page'),
  };
}

function parseDotRoute(normalized: string, rawKey: string): AnchorRouteInstruction {
  const key = decodeAnchorKey(rawKey, normalized, 'dot');

  return {
    mode: 'dot',
    raw: normalized,
    key: key.key,
    pathTokens: key.pathTokens,
  };
}

function parseParamRoute(normalized: string, rawKey: string, payload: string[]): AnchorRouteInstruction {
  const key = decodeAnchorKey(rawKey, normalized, 'param');
  const args = payload.map((rawArgument) => {
    if (!rawArgument) {
      throw new AnchorRouteError(
        ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_FORMAT,
        'Param Case does not allow empty positional arguments.',
        normalized,
        'param',
      );
    }

    return decodeAnchorToken(rawArgument, normalized, 'param');
  });

  return {
    mode: 'param',
    raw: normalized,
    key: key.key,
    pathTokens: key.pathTokens,
    args,
  };
}

function parseIntentRoute(normalized: string, rawKey: string, payload: string[]): AnchorRouteInstruction {
  const key = decodeAnchorKey(rawKey, normalized, 'intent');
  const namedArgs: Record<string, string> = {};

  for (const rawPair of payload) {
    const separatorIndex = rawPair.indexOf(DOT_SEPARATOR);

    if (separatorIndex <= 0 || separatorIndex === rawPair.length - 1) {
      throw new AnchorRouteError(
        ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_INTENT_PAIR,
        `Intent Case pair "${rawPair}" must use the form name.value.`,
        normalized,
        'intent',
      );
    }

    const rawName = rawPair.slice(0, separatorIndex);
    const rawValue = rawPair.slice(separatorIndex + 1);
    const name = decodeAnchorToken(rawName, normalized, 'intent');
    const value = decodeAnchorToken(rawValue, normalized, 'intent');

    if (Object.prototype.hasOwnProperty.call(namedArgs, name)) {
      throw new AnchorRouteError(
        ANCHOR_ERROR_CODES.ANCHOR_PARSE_DUPLICATE_NAMED_ARG,
        `Intent Case contains duplicate named argument "${name}".`,
        normalized,
        'intent',
      );
    }

    setOwnValue(namedArgs, name, value);
  }

  return {
    mode: 'intent',
    raw: normalized,
    key: key.key,
    pathTokens: key.pathTokens,
    namedArgs,
  };
}

export function parseAnchor(input: string): AnchorRouteInstruction {
  const normalized = normalizeAnchor(input);

  if (!normalized) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_EMPTY_INPUT,
      'Anchor route input cannot be empty.',
      String(input ?? ''),
    );
  }

  if (!normalized.startsWith(ANCHOR_PATH_PREFIX) && normalized.includes(ANCHOR_SEPARATOR)) {
    return parsePageRoute(normalized);
  }

  if (!normalized.startsWith(ANCHOR_PATH_PREFIX)) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_FORMAT,
      'Input is not an Anchor Route.',
      normalized,
    );
  }

  const capsuleBody = normalized.slice(ANCHOR_PATH_PREFIX.length);

  if (!capsuleBody || capsuleBody.includes('/')) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_FORMAT,
      'Capsule cases must use the form /~key or /~key;payload.',
      normalized,
    );
  }

  const [rawKey, ...payload] = capsuleBody.split(ARG_SEPARATOR);

  if (!rawKey) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_EMPTY_KEY,
      'Capsule cases require a non-empty route key.',
      normalized,
    );
  }

  if (payload.length === 0) {
    if (rawKey.includes(DOT_SEPARATOR)) {
      return parseDotRoute(normalized, rawKey);
    }

    return parseParamRoute(normalized, rawKey, []);
  }

  const payloadHasDot = payload.some((segment) => segment.includes(DOT_SEPARATOR));
  const payloadAllNamedPairs = payload.every((segment) => {
    const dotIndex = segment.indexOf(DOT_SEPARATOR);
    return dotIndex > 0 && dotIndex < segment.length - 1 && segment.indexOf(DOT_SEPARATOR, dotIndex + 1) === -1;
  });

  if (payloadHasDot) {
    if (!payloadAllNamedPairs) {
      throw new AnchorRouteError(
        ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_INTENT_PAIR,
        'Intent Case payload must use only name.value pairs.',
        normalized,
        'intent',
      );
    }

    return parseIntentRoute(normalized, rawKey, payload);
  }

  return parseParamRoute(normalized, rawKey, payload);
}

export function isAnchorRoute(input: string): boolean {
  try {
    parseAnchor(input);
    return true;
  } catch {
    return false;
  }
}
