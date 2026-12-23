import { type IPagination, type IPipeline, type IQuery, MongoQueryBuilder, MongoService } from '@point-hub/papi';
import { type AggregateOptions, type Db } from 'mongodb';

import { IDEMPOTENCY_MODULE } from '../constants';
import type { IRetrieveOutput } from './retrieve.repository';

/**
 * Repository contract for retrieving grouped idempotencies with pagination.
 */
export interface IRetrieveManyRepository {
  /**
   * Retrieve idempotencies matching the specified query.
   *
   * @param query - Search, filter, pagination, and sorting parameters.
   * @returns Grouped idempotencies and pagination metadata.
   */
  handle(query: IQuery): Promise<IRetrieveManyOutput>
}

/**
 * Output structure for retrieving multiple idempotencies.
 */
export interface IRetrieveManyOutput {
  /** Retrieved idempotency records. */
  data: IRetrieveOutput[]

  /** Pagination metadata for the retrieved records. */
  pagination: IPagination
}

/**
 * Repository for retrieving multiple idempotencies.
 *
 * Supports searching, filtering, grouping idempotencies by operation ID,
 * field projection, sorting, and pagination.
 */
export class RetrieveManyRepository implements IRetrieveManyRepository {
  /**
   * Create a retrieve-many repository.
   *
   * @param database - MongoDB database connection.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Retrieve grouped idempotencies with pagination.
   *
   * Combines default repository options with operation-specific options.
   * Operation-specific options take precedence when both define the same property.
   *
   * @param query - Search, filter, pagination, and sorting parameters.
   * @returns Retrieved idempotencies and pagination metadata.
   */
  async handle(query?: IQuery): Promise<IRetrieveManyOutput> {
    const mongoService = new MongoService(this.database);
    const allowedFields = [
      'request_hash',
      'created_at',
      'expires_at',
      'response',
    ];
    const fields = MongoQueryBuilder.resolveFields(query?.fields, allowedFields);

    const pipeline: IPipeline[] = [
      ...this.pipeQueryFilter(query),
      ...this.pipeGroupByOperationID(),

    ];

    const response = await mongoService.retrievePaginated<IRetrieveOutput>(IDEMPOTENCY_MODULE.COLLECTION, pipeline, {
      page: query?.page,
      pageSize: query?.page_size,
      sort: query?.sort,
      aggregateOptions: {
        ...this.options,
      },
      afterPagination: {
        ...this.pipeProject(fields),
      },
    });

    return {
      data: response.data.map(item =>
        MongoQueryBuilder.fromObjectIds<IRetrieveOutput>(item, IDEMPOTENCY_MODULE.OBJECT_ID_FIELDS),
      ),
      pagination: response.pagination,
    };
  }

  /**
   * Builds MongoDB match stages from the provided query parameters.
   *
   * Multiple filters are combined using `$and`, while general search
   * across multiple fields uses `$or`.
   *
   * @param query - Query parameters containing search filters.
   * @returns MongoDB aggregation match stages.
   */
  private pipeQueryFilter(query?: IQuery): IPipeline[] {
    const filters: Record<string, unknown>[] = [];

    if (!query) {
      return filters;
    }

    // General search across multiple fields
    if (query?.['search.all']) {
      const searchRegex = { $regex: query?.['search.all'], $options: 'i' };
      const fields = [
        'request_hash',
      ];
      filters.push({
        $or: fields.map((field) => ({ [field]: searchRegex })),
      });
    }

    // Filter date
    MongoQueryBuilder.addDateRangeFilter(filters, 'created_at', query?.['search.created_at_from'], query?.['search.created_at_to']);

    // Filter exact field
    MongoQueryBuilder.addObjectIdFilter(filters, 'request_hash', query?.['search.request_hash']);

    return filters.length > 0 ? [{ $match: { $and: filters } }] : [];
  }

  /**
   * Build the aggregation stages for grouping idempotencies by operation ID.
   *
   * Keeps the first document encountered for each operation and replaces
   * the grouped document with the original idempotency document.
   *
   * @returns Aggregation stages for grouping by operation ID.
   */
  private pipeGroupByOperationID(): IPipeline[] {
    return [
      {
        $group: {
          _id: '$operation_id',
          doc: { $first: '$$ROOT' },
        },
      },
      { $replaceRoot: { newRoot: '$doc' } },
    ];
  }

  /**
   * Builds the aggregation projection stage.
   *
   * Includes only the fields required by the retrieve-many response,
   * excluding all other fields from the response documents.
   *
   * @returns MongoDB projection stage.
   */
  private pipeProject(fields: string[]): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          ...Object.fromEntries(fields.map(f => [f, 1])),
        },
      },
    ];
  }
}