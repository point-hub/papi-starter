import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Counter entity data structure.
 *
 * Represents a sequence counter used for generating formatted codes.
 */
export interface ICounter {
  /** Unique identifier of the counter. */
  _id?: string
  /** Name identifying the counter. */
  name?: string
  /** Template used to generate formatted codes. */
  template?: string
  /** Current sequence number. */
  seq?: number
  /** Minimum number of digits for the sequence number, padded with leading zeros. */
  seq_pad?: number
  /** Date when the counter was created. */
  created_at?: Date
  /** Date when the counter was updated. */
  updated_at?: Date
}

/**
 * Entity implementation for counter records.
 *
 * Extends BaseEntity to provide shared entity functionality
 * and normalize counter data during initialization.
 */
export class CounterEntity extends BaseEntity<ICounter> {
  /**
   * Create a counter entity.
   *
   * @param data - Counter data to initialize the entity with.
   */
  constructor(public data: ICounter) {
    super();

    this.data = this.normalize(this.data);
  }
}