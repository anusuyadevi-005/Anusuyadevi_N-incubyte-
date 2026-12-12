import { ValidationError } from '../errors/AppError';

/**
 * Parses and validates positive integer route parameters (e.g., :id).
 */
export function parsePositiveIntParam(
  rawValue: string | string[] | undefined,
  name = 'id'
): number {
  const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;
  const parsed = Number(value);
  if (!value || !Number.isInteger(parsed) || parsed <= 0) {
    throw new ValidationError(`Invalid ${name} parameter`);
  }
  return parsed;
}
