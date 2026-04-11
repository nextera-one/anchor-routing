export function normalizeAnchor(input: string): string {
  const raw = String(input ?? '').trim();

  if (!raw) {
    return '';
  }

  let normalized = raw;

  if (/^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(normalized)) {
    try {
      const url = new URL(normalized);
      normalized = url.pathname || '/';
    } catch {
      normalized = raw;
    }
  }

  const suffixIndex = normalized.search(/[?#]/);
  if (suffixIndex >= 0) {
    normalized = normalized.slice(0, suffixIndex);
  }

  if (!normalized.startsWith('/')) {
    normalized = `/${normalized}`;
  }

  normalized = normalized.replace(/\/{2,}/g, '/');

  if (normalized.length > 1 && normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }

  return normalized;
}