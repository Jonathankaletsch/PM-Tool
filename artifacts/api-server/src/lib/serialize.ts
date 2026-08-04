/**
 * Recursively serialize Date objects to ISO strings so Zod string validations pass.
 * Also strips null joined objects (LEFT JOIN misses) to null instead of {}.
 */
export function serializeDates<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (obj instanceof Date) return obj.toISOString() as unknown as T;
  if (Array.isArray(obj)) return obj.map(serializeDates) as unknown as T;
  if (typeof obj === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      out[k] = serializeDates(v);
    }
    return out as T;
  }
  return obj;
}

export function dateOnly(value: string | Date | null | undefined): string | null | undefined {
  if (value == null) return value;
  return value instanceof Date ? value.toISOString().slice(0, 10) : value;
}

/** Nullify a joined object if its `id` field is null (LEFT JOIN miss). */
export function nullifyIfEmpty<T extends { id?: unknown } | null>(
  obj: T
): T | null {
  if (!obj || obj.id == null) return null;
  return obj;
}
