
import { type IDocument } from '@point-hub/papi';
import Validatorjs, { type ValidationErrors } from 'validatorjs';

/**
 * Defines the schema validation service contract.
 */
export interface ISchemaValidationService {
  /**
   * Validates a document against the provided validation schema.
   *
   * @param document - Document containing the data to validate.
   * @param schema - Validatorjs validation rules.
   * @returns Nothing if validation succeeds.
   * @throws {ApiError} If validation fails.
   */
  validate(document: IDocument, schema: IDocument): ValidationErrors | null;
}

/**
 * Flattens a nested object into dot-notation keys.
 *
 * Nested objects are recursively flattened, while arrays are preserved
 * as values. Undefined properties are skipped.
 *
 * Circular references are detected and skipped to prevent infinite recursion.
 *
 * @typeParam T - Type of the input object.
 * @param obj - Object to flatten.
 * @param parentKey - Parent key used to build dot-notation paths.
 * @param response - Accumulator containing the flattened properties.
 * @param seen - WeakSet tracking previously visited objects.
 * @returns A flattened object with dot-notation keys.
 *
 * @example
 * ```typescript
 * flattenObject({
 *   profile: {
 *     status: 'active',
 *     address: {
 *       city: 'Jakarta',
 *     },
 *   },
 * });
 *
 * // {
 * //   'profile.status': 'active',
 * //   'profile.address.city': 'Jakarta',
 * // }
 * ```
 */
export function flattenObject<T extends object>(
  obj: T,
  parentKey = '',
  response: Record<string, unknown> = {},
  seen = new WeakSet<object>(),
): Record<string, unknown> {
  if (obj === null || typeof obj !== 'object') {
    if (parentKey) response[parentKey] = obj;
    return response;
  }

  // Prevent circular references
  if (seen.has(obj)) return response;
  seen.add(obj);

  for (const [key, value] of Object.entries(obj) as [string, unknown][]) {
    if (value === undefined) continue;

    const newKey = parentKey ? `${parentKey}.${key}` : key;

    if (Array.isArray(value)) {
      response[newKey] = value;
    } else if (value !== null && typeof value === 'object') {
      flattenObject(value as object, newKey, response, seen);
    } else {
      response[newKey] = value;
    }
  }

  return response;
}

/**
 * Validates a document against a Validatorjs schema.
 *
 * The document is flattened into dot-notation keys before validation.
 * Attribute names are formatted by replacing spaces with underscores.
 * Custom username format rules are registered before validation.
 *
 * @param document - Document containing the data to validate.
 * @param schema - Validatorjs validation rules.
 * @returns Nothing if validation succeeds.
 * @throws {ApiError} If validation fails with HTTP status 422.
 */
export const validate = (document: IDocument, schema: IDocument): ValidationErrors | null => {
  const validation = new Validatorjs(flattenObject(document), schema);

  validation.setAttributeFormatter(function (attribute) {
    return attribute.replace(/ /g, '_');
  });

  registerUsernameFormatRules();

  return validation.fails() ? validation.errors.errors : null;
};

/**
 * Provides schema validation operations through a singleton service.
 */
export const SchemaValidationService: ISchemaValidationService = {
  validate,
};

/**
 * Registers custom Validatorjs rules for username format validation.
 *
 * The `username_format` rule accepts strings containing only letters,
 * numbers, and dots.
 *
 * @returns Nothing.
 */
export function registerUsernameFormatRules(): void {
  Validatorjs.register(
    'username_format',
    function (value) {
      // Allow only letters (a-z, A-Z), numbers (0-9), and the dot symbol (.).
      const usernameRegex = /^[a-zA-Z0-9.]+$/;

      // Ensure it's a string and matches the pattern.
      return typeof value === 'string' && usernameRegex.test(value);
    },
    'The :attribute field must only contain letters, numbers, and the dot symbol (.).',
  );
}
