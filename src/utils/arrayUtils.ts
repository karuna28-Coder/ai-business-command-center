/**
 * Safe array helper utilities to prevent Uncaught TypeError: *.map is not a function
 * when LLM/API responses return strings, objects, or null instead of expected arrays.
 */

export function ensureArray<T = any>(val: any): T[] {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    return [trimmed as unknown as T];
  }
  return [];
}

export function ensureCleanStringArray(val: any, ignoreNone = false): string[] {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val
      .map((item) => {
        if (item === null || item === undefined) return '';
        if (typeof item === 'object') {
          return item.description || item.text || item.message || item.task || item.name || JSON.stringify(item);
        }
        return String(item);
      })
      .filter((s) => {
        const trimmed = s.trim();
        if (!trimmed) return false;
        if (ignoreNone) {
          const lower = trimmed.toLowerCase();
          if (
            lower === 'none' ||
            lower === 'none detected' ||
            lower === 'none identified' ||
            lower === 'no contradictions' ||
            lower === 'no contradictions detected' ||
            lower === 'no contradictions found' ||
            lower === 'no missing information' ||
            lower === 'none.' ||
            lower === 'n/a'
          ) {
            return false;
          }
        }
        return true;
      });
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (ignoreNone) {
      const lower = trimmed.toLowerCase();
      if (
        lower === 'none' ||
        lower === 'none detected' ||
        lower === 'none identified' ||
        lower === 'no contradictions' ||
        lower === 'no contradictions detected' ||
        lower === 'no contradictions found' ||
        lower === 'no missing information' ||
        lower === 'none.' ||
        lower === 'n/a'
      ) {
        return [];
      }
    }
    return [trimmed];
  }
  return [];
}
