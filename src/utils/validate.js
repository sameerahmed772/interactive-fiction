import { HttpError } from "../middleware/errors.js";

export function parsePositiveInt(rawValue, fieldName = "id") {
  const str = String(rawValue ?? "").trim();
  if (!/^\d+$/.test(str)) {
    throw new HttpError(400, `${fieldName} must be a positive integer`);
  }
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num <= 0) {
    throw new HttpError(400, `${fieldName} must be a positive integer`);
  }
  return num;
}

export function requireNonEmptyString(value, fieldName, maxLength = 500) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new HttpError(400, `${fieldName} is required and must be a non-empty string`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${fieldName} must be at most ${maxLength} characters`);
  }
  return trimmed;
}

export function optionalString(value, fieldName, maxLength = 2000) {
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new HttpError(400, `${fieldName} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${fieldName} must be at most ${maxLength} characters`);
  }
  return trimmed;
}