export const ANCHOR_PATH_PREFIX = '/~';
export const ARG_SEPARATOR = ';';
export const ANCHOR_SEPARATOR = '~';
export const DOT_SEPARATOR = '.';

export const RESERVED_ANCHOR_CHARACTERS = ['/', '~', ';', '.', '=', '@', '#', '%'] as const;

const reservedAnchorCharacterSet = new Set<string>(RESERVED_ANCHOR_CHARACTERS);

export const SAFE_LITERAL_CHARACTER = /^[A-Za-z0-9_-]$/;

export function isReservedAnchorCharacter(character: string): boolean {
  return reservedAnchorCharacterSet.has(character);
}

export function isHexDigit(character: string): boolean {
  return /^[0-9A-Fa-f]$/.test(character);
}