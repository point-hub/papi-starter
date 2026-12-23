import type { Db, UpdateOptions } from 'mongodb';

import { UpdateIncRepository } from '../repositories/update-inc.repository';

/**
 * Input data used to generate a formatted code.
 */
export interface IData {
  /** Name of the counter used to generate the sequence. */
  name: string
  /** Template containing placeholders for dynamic values. */
  template: string
  /** Current sequence number. */
  seq: number
  /** Minimum number of digits for the sequence number, padded with leading zeros. */
  seq_pad: number
  /** Date used to generate date-related placeholders. */
  date: string
}

/**
 * Response returned after creating a code-related record.
 */
export interface ICreateResponse {
  /** ID of the inserted document. */
  inserted_id: string
}

/**
 * Contract for generating formatted codes and managing their sequences.
 */
export interface ICodeGeneratorService {
  /**
   * Increment the sequence counter for the specified name.
   *
   * @param name - Name identifying the counter.
   * @param inc - Amount to increment the counter by. Defaults to `1`.
   */
  increment(name: string, inc?: number): Promise<void>

  /**
   * Generate a formatted code by replacing supported template placeholders.
   *
   * Supported placeholders:
   * - `<seq>` - Next sequence number, padded with leading zeros.
   * - `<yyyy>` - Four-digit year from the provided date.
   * - `<mm>` - Month number from the provided date (1–12).
   *
   * @param data - Data used to generate the formatted code.
   * @returns The generated code.
   */
  generate(data: IData): string;
}

/**
 * MongoDB implementation of the code generator service.
 *
 * Uses the `counters` collection to maintain sequence numbers and
 * generates formatted codes using configurable templates.
 */
export class CodeGeneratorService implements ICodeGeneratorService {
  private updateIncRepository;

  /**
   * Create a code generator service.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB update options applied when incrementing counters.
   */
  constructor(
    public database: Db,
    public options?: UpdateOptions,
  ) {
    this.updateIncRepository = new UpdateIncRepository(this.database, this.options);
  }

  /**
   * Increment the sequence counter for the specified name.
   *
   * Creates or updates the counter depending on the existing database record
   * and the configured MongoDB update options.
   *
   * @param name - Name identifying the counter.
   * @param inc - Amount to increment the counter by. Defaults to `1`.
   * @param updated_at - The current timestamp.
   */
  async increment(name: string, inc = 1) {
    await this.updateIncRepository.handle(name, inc, new Date());
  }

  /**
   * Generate a formatted code using the provided template and data.
   *
   * Replaces all occurrences of supported placeholders:
   * - `<seq>` with the next sequence number, padded with leading zeros.
   * - `<yyyy>` with the four-digit year.
   * - `<mm>` with the month number (1–12).
   *
   * @param data - Data used to generate the formatted code.
   * @returns The generated code.
   */
  generate(data: IData) {
    let response = data.template;

    if (data.template.includes('<seq>')) {
      response = response.replaceAll('<seq>', (data.seq + 1).toString().padStart(data.seq_pad, '0'));
    }

    if (data.template.includes('<yyyy>')) {
      response = response.replaceAll('<yyyy>', new Date(data.date).getFullYear().toString());
    }

    if (data.template.includes('<mm>')) {
      response = response.replaceAll('<mm>', (new Date(data.date).getMonth() + 1).toString());
    }

    return response;
  };
};