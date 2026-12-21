export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

/**
 * Parses and validates a route member ID as a positive safe integer.
 */
export function parseMemberId(rawId: unknown): ValidationResult<number> {
  if (typeof rawId !== 'string' || !/^\d+$/.test(rawId.trim())) {
    return { ok: false, error: 'Member ID must be a positive integer.' };
  }
  const parsed = Number.parseInt(rawId.trim(), 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return { ok: false, error: 'Member ID must be a positive integer.' };
  }
  return { ok: true, value: parsed };
}

/**
 * Validates the PATCH /members/:id JSON body, requiring a strict boolean `available` field.
 */
export function parseAvailabilityPayload(body: unknown): ValidationResult<{ available: boolean }> {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const record = body as Record<string, unknown>;
  if (typeof record.available !== 'boolean') {
    return { ok: false, error: 'Field "available" must be a boolean (true or false).' };
  }
  return { ok: true, value: { available: record.available } };
}
