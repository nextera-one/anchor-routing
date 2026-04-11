import { DOT_SEPARATOR, SAFE_LITERAL_CHARACTER, isHexDigit, isReservedAnchorCharacter } from './constants';
import { ANCHOR_ERROR_CODES, AnchorRouteError } from './errors';
import type { DecodedAnchorKey } from './types';

const encoder = new TextEncoder();

function encodeCharacter(character: string): string {
  return Array.from(encoder.encode(character))
    .map((byte) => `%${byte.toString(16).toUpperCase().padStart(2, '0')}`)
    .join('');
}

export function escapeAnchorValue(input: string): string {
  const value = String(input ?? '');
  let output = '';

  for (const character of value) {
    output += SAFE_LITERAL_CHARACTER.test(character) ? character : encodeCharacter(character);
  }

  return output;
}

export function validateEncodedToken(rawToken: string, rawInput: string, mode?: string): void {
  for (let index = 0; index < rawToken.length; index += 1) {
    const character = rawToken[index];

    if (character === '%') {
      const high = rawToken[index + 1];
      const low = rawToken[index + 2];

      if (!high || !low || !isHexDigit(high) || !isHexDigit(low)) {
        throw new AnchorRouteError(
          ANCHOR_ERROR_CODES.ANCHOR_ESCAPE_INVALID_SEQUENCE,
          `Invalid percent-escape sequence in "${rawToken}".`,
          rawInput,
          mode,
        );
      }

      index += 2;
      continue;
    }

    if (isReservedAnchorCharacter(character)) {
      throw new AnchorRouteError(
        ANCHOR_ERROR_CODES.ANCHOR_VALIDATE_UNESCAPED_RESERVED_CHAR,
        `Reserved character "${character}" must be percent-encoded inside anchor values.`,
        rawInput,
        mode,
      );
    }
  }
}

export function decodeAnchorToken(rawToken: string, rawInput: string, mode?: string): string {
  validateEncodedToken(rawToken, rawInput, mode);

  try {
    return decodeURIComponent(rawToken);
  } catch {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_ESCAPE_INVALID_SEQUENCE,
      `Invalid percent-escape sequence in "${rawToken}".`,
      rawInput,
      mode,
    );
  }
}

export function decodeAnchorKey(rawKey: string, rawInput: string, mode?: string): DecodedAnchorKey {
  if (!rawKey) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_EMPTY_KEY,
      'Anchor route key cannot be empty.',
      rawInput,
      mode,
    );
  }

  const rawSegments = rawKey.split(DOT_SEPARATOR);

  if (rawSegments.some((segment) => segment.length === 0)) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_DOT_KEY,
      `Dot key "${rawKey}" contains an empty path token.`,
      rawInput,
      mode,
    );
  }

  const pathTokens = rawSegments.map((segment) => {
    const decoded = decodeAnchorToken(segment, rawInput, mode);

    if (decoded.includes(DOT_SEPARATOR)) {
      throw new AnchorRouteError(
        ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_DOT_KEY,
        `Dot key segment "${decoded}" must not decode to another dot separator.`,
        rawInput,
        mode,
      );
    }

    return decoded;
  });

  return {
    key: pathTokens.join(DOT_SEPARATOR),
    pathTokens,
  };
}

export function escapeAnchorKey(input: string): string {
  const rawKey = String(input ?? '').trim();
  if (!rawKey) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_EMPTY_KEY,
      'Anchor route key cannot be empty.',
      rawKey,
    );
  }

  const segments = rawKey.split(DOT_SEPARATOR).map((segment) => segment.trim());

  if (segments.some((segment) => !segment)) {
    throw new AnchorRouteError(
      ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_DOT_KEY,
      `Dot key "${rawKey}" contains an empty path token.`,
      rawKey,
    );
  }

  return segments.map((segment) => escapeAnchorValue(segment)).join(DOT_SEPARATOR);
}