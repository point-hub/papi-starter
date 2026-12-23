import type { Db } from 'mongodb';

import type { IIdempotency } from '../entities/entity';

export const IDEMPOTENCY_COLLECTION = 'idempotencies';

export interface IReleaseRepository {
  handle(id: string, requestHash: string): Promise<void>
}

export class ReleaseRepository implements IReleaseRepository {
  constructor(
    private readonly database: Db,
    private readonly options?: Record<string, unknown>,
  ) { }

  async handle(id: string, requestHash: string): Promise<void> {
    await this.database.collection<IIdempotency>(IDEMPOTENCY_COLLECTION).deleteOne(
      {
        _id: id,
        request_hash: requestHash,
        response: { $exists: false },
      },
      this.options,
    );
  }
}