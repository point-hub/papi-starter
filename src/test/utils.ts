
import { fileSearch } from '@point-hub/express-utils';

/**
 * Provides utility functions for test setup and configuration.
 */
export class TestUtils {
  /**
   * Discovers and loads MongoDB collection schemas from application modules.
   *
   * Searches for files named `schema.ts` within the modules directory,
   * up to a maximum directory depth of 2, then dynamically imports each
   * schema and collects its exported `schema` definition.
   *
   * @returns A promise that resolves to an array of collection schemas.
   */
  static async getSchema() {
    const listSchema = [];

    const object = await fileSearch('schema.ts', './src/modules', {
      maxDeep: 2,
      regExp: true,
    });

    for (const property in object) {
      const path = `../modules/${object[property].path.replace('\\', '/')}`;
      const { schema } = await import(path);
      listSchema.push(schema);
    }

    return listSchema;
  }
}
