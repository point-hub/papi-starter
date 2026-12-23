import { removeNull, trimStrings } from '../utils/data-normalization.utils';

export abstract class BaseEntity<T> {
  protected normalize(input: T): T {
    return trimStrings(input);
  }

  protected removeNull(input: T): T {
    return removeNull(input);
  }
}