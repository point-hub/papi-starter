
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents an example document stored in the examples collection.
 */
export interface IExample {
  /** Unique example identifier. */
  _id?: string;

  /** Example code. */
  code?: string;

  /** Example name. */
  name?: string;

  /** Age of the example, or null if not specified. */
  age?: number;

  /** Gender of the example. */
  gender?: string;

  /** Additional notes about the example. */
  notes?: string;

  /** First field used for composite uniqueness validation. */
  composite_unique_1?: string;

  /** Second field used for composite uniqueness validation. */
  composite_unique_2?: string;

  /** Optional field with a unique constraint. */
  optional_unique?: string;

  /** First optional field used for composite uniqueness validation. */
  optional_composite_unique_1?: string;

  /** Second optional field used for composite uniqueness validation. */
  optional_composite_unique_2?: string;

  /** First field used for the additional composite uniqueness constraint. */
  xxx_composite_unique_1?: string;

  /** Second field used for the additional composite uniqueness constraint. */
  xxx_composite_unique_2?: string;

  /** Indicates whether the example is archived. */
  is_archived?: boolean | null | undefined;

  /** Date and time when the example was created. */
  created_at?: Date;

  /** Identifier of the user who created the example. */
  created_by_id?: string;

  /** Date and time when the example was updated. */
  updated_at?: Date;

  /** Identifier of the user who updated the example. */
  updated_by_id?: string;
}

/**
 * Represents an example entity with normalized document data.
 */
export class ExampleEntity extends BaseEntity<IExample> {
  /**
   * Creates an example entity and normalizes its data.
   *
   * @param data - Example document data.
   */
  constructor(public data: IExample) {
    super();

    this.data = this.normalize(this.data);
  }
}
