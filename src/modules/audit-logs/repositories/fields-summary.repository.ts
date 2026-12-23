import { type IPagination, type IPipeline, type IQuery, MongoService } from '@point-hub/papi';
import { type AggregateOptions, type Db, ObjectId } from 'mongodb';

import { AUDIT_LOGS_MODULE } from '../constants';


/**
 * Summary of a field changed in an audit log.
 */
export interface IFieldSummaryOutput {
  /** Name of the field that was changed. */
  field: string

  /** Type of actor who last changed the field. */
  actor_type: string

  /** Identifier of the actor who last changed the field. */
  actor_id: string

  /** Display name of the actor who last changed the field. */
  actor_name: string

  /** Date and time when the field was most recently changed. */
  newest_created_at: Date
}

/**
 * Repository contract for retrieving audit log field summaries.
 */
export interface IFieldsSummaryRepository {
  /**
   * Retrieve a summary of fields changed for a specific entity.
   *
   * @param query - Entity filters, pagination, and sorting parameters.
   * @returns Field summaries and pagination metadata.
   */
  handle(query?: IQuery): Promise<IFieldsSummaryOutput>
}

/**
 * Output structure for retrieving audit log field summaries.
 */
export interface IFieldsSummaryOutput {
  /** Retrieved field summaries. */
  data: IFieldSummaryOutput[]

  /** Pagination metadata for the retrieved summaries. */
  pagination: IPagination
}

/**
 * Repository for retrieving audit log field summaries.
 *
 * Aggregates audit logs to identify which fields have been changed
 * for a specific entity and provides information about the latest actor
 * responsible for each field change.
 */
export class FieldsSummaryRepository implements IFieldsSummaryRepository {
  /**
   * Create a fields summary repository.
   *
   * @param database - MongoDB database connection.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Retrieve changed field summaries for a specific entity.
   *
   * @param query - Entity filters, pagination, and sorting parameters.
   * @returns Field summaries and pagination metadata.
   */
  async handle(query?: IQuery): Promise<IFieldsSummaryOutput> {
    const mongoService = new MongoService(this.database);

    const pipeline: IPipeline[] = [
      {
        $match: {
          $and: [
            { entity_type: query?.['filter.entity_type'] },
            { entity_id: new ObjectId(query?.['filter.entity_id']) },
          ],
        },
      },
      { $unwind: '$changes.summary.fields' },
      { $sort: { newest_created_at: -1 } },
      {
        $group: {
          _id: '$changes.summary.fields',
          actor_type: { $first: '$actor_type' },
          actor_id: { $first: '$actor_id' },
          actor_name: { $first: '$actor_name' },
          newest_created_at: { $max: '$created_at' },
        },
      },
      {
        $project: {
          _id: 0,
          field: '$_id',
          actor_type: 1,
          actor_id: 1,
          actor_name: 1,
          newest_created_at: 1,
        },
      },
    ];

    return await mongoService.retrievePaginated<IFieldSummaryOutput>(AUDIT_LOGS_MODULE.COLLECTION, pipeline, {
      page: query?.page,
      pageSize: query?.page_size,
      sort: query?.sort,
      aggregateOptions: {
        ...this.options,
      },
    });
  }
}