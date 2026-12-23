import { type IPagination, type IPipeline, type IQuery, MongoQueryBuilder, MongoService } from '@point-hub/papi';
import { type AggregateOptions, type Db } from 'mongodb';

import { logger } from '@/modules/_shared/utils/logger.utils';

import { AUDIT_LOGS_MODULE } from '../constants';
import type { IRetrieveOutput } from './retrieve.repository';

/**
 * Repository contract for retrieving grouped audit logs with pagination.
 */
export interface IRetrieveManyRepository {
  /**
   * Retrieve audit logs matching the specified query.
   *
   * @param query - Search, filter, pagination, and sorting parameters.
   * @returns Grouped audit logs and pagination metadata.
   */
  handle(query?: IQuery): Promise<IRetrieveManyOutput>
}

/**
 * Output structure for retrieving multiple audit logs.
 */
export interface IRetrieveManyOutput {
  /** Retrieved audit log records. */
  data: IRetrieveOutput[]

  /** Pagination metadata for the retrieved records. */
  pagination: IPagination
}

/**
 * Repository for retrieving multiple audit logs.
 *
 * Supports searching, filtering, grouping audit logs by operation ID,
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
   * Retrieve grouped audit logs with pagination.
   *
   * Combines default repository options with operation-specific options.
   * Operation-specific options take precedence when both define the same property.
   *
   * @param query - Search, filter, pagination, and sorting parameters.
   * @returns Retrieved audit logs and pagination metadata.
   */
  async handle(query?: IQuery): Promise<IRetrieveManyOutput> {
    const mongoService = new MongoService(this.database);
    const allowedFields = [
      'operation_id',
      'entity_id',
      'entity_type',
      'entity_ref',
      'actor_id',
      'actor_type',
      'actor_name',
      'action',
      'changes',
      'metadata',
      'module',
      'system_reason',
      'user_reason',
      'created_at',
      'created_by',
      'updated_at',
      'updated_by',
    ];
    const fields = MongoQueryBuilder.resolveFields(query?.fields, allowedFields);

    const pipeline: IPipeline[] = [
      ...this.pipeQueryFilter(query),
      ...this.pipeGroupByOperationID(),
    ];

    logger.debug('pipeline', { data: pipeline });

    const response = await mongoService.retrievePaginated<IRetrieveOutput>(AUDIT_LOGS_MODULE.COLLECTION, pipeline, {
      page: query?.page,
      pageSize: query?.page_size,
      sort: query?.sort,
      aggregateOptions: {
        ...this.options,
      },
      afterPagination: [
        ...this.pipeJoinUser('actor'),
        ...this.pipeProject(fields),
      ],
    });

    return {
      data: response.data.map(item =>
        MongoQueryBuilder.fromObjectIds<IRetrieveOutput>(item, AUDIT_LOGS_MODULE.OBJECT_ID_FIELDS),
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
        'entity_type',
        'entity_ref',
        'actor_type',
        'actor_name',
        'action',
        'module',
        'system_reason',
        'user_reason',
      ];
      filters.push({
        $or: fields.map((field) => ({ [field]: searchRegex })),
      });
    }

    // Filter Date
    MongoQueryBuilder.addDateRangeFilter(filters, 'created_at', query?.['filter.created_at_from'], query?.['filter.created_at_to']);

    // Filter Regex
    MongoQueryBuilder.addRegexFilter(filters, 'entity_type', MongoQueryBuilder.getQueryString(query, 'search.entity_type'));
    MongoQueryBuilder.addRegexFilter(filters, 'entity_ref', MongoQueryBuilder.getQueryString(query, 'search.entity_ref'));
    MongoQueryBuilder.addRegexFilter(filters, 'actor_type', MongoQueryBuilder.getQueryString(query, 'search.actor_type'));
    MongoQueryBuilder.addRegexFilter(filters, 'actor_name', MongoQueryBuilder.getQueryString(query, 'search.actor_name'));
    MongoQueryBuilder.addRegexFilter(filters, 'action', MongoQueryBuilder.getQueryString(query, 'search.action'));
    MongoQueryBuilder.addRegexFilter(filters, 'module', MongoQueryBuilder.getQueryString(query, 'search.module'));
    MongoQueryBuilder.addRegexFilter(filters, 'system_reason', MongoQueryBuilder.getQueryString(query, 'search.system_reason'));
    MongoQueryBuilder.addRegexFilter(filters, 'user_reason', MongoQueryBuilder.getQueryString(query, 'search.user_reason'));

    // Filter Exact
    MongoQueryBuilder.addExactFilter(filters, 'entity_type', MongoQueryBuilder.getQueryString(query, 'filter.entity_type'));
    MongoQueryBuilder.addExactFilter(filters, 'entity_ref', MongoQueryBuilder.getQueryString(query, 'filter.entity_ref'));
    MongoQueryBuilder.addExactFilter(filters, 'actor_type', MongoQueryBuilder.getQueryString(query, 'filter.actor_type'));
    MongoQueryBuilder.addExactFilter(filters, 'actor_name', MongoQueryBuilder.getQueryString(query, 'filter.actor_name'));
    MongoQueryBuilder.addExactFilter(filters, 'action', MongoQueryBuilder.getQueryString(query, 'filter.action'));
    MongoQueryBuilder.addExactFilter(filters, 'module', MongoQueryBuilder.getQueryString(query, 'filter.module'));
    MongoQueryBuilder.addExactFilter(filters, 'operation_id', MongoQueryBuilder.getQueryString(query, 'filter.operation_id'));

    // Filter ObjectId
    MongoQueryBuilder.addObjectIdFilter(filters, 'actor_id', MongoQueryBuilder.getQueryString(query, 'filter.actor_id'));
    MongoQueryBuilder.addObjectIdFilter(filters, 'entity_id', MongoQueryBuilder.getQueryString(query, 'filter.entity_id'));

    return filters.length > 0 ? [{ $match: { $and: filters } }] : [];
  }

  /**
   * Build the aggregation stages for grouping audit logs by operation ID.
   *
   * Keeps the first document encountered for each operation and replaces
   * the grouped document with the original audit log document.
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
   * Builds aggregation stages to join user information from the users collection.
   *
   * Uses the specified field to find the corresponding user and includes their
   * ID, name, username, and email in the response field.
   *
   * Preserves the document when no matching user is found.
   *
   * @param field - User reference field name (e.g. `actor`).
   * @returns MongoDB lookup and unwind stages.
   */
  private pipeJoinUser(field: 'actor'): IPipeline[] {
    return [
      {
        $lookup: {
          from: 'users',
          let: { userId: `$${field}_id` },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$userId'] } } },
            {
              $project: {
                _id: 1,
                name: 1,
                username: 1,
                email: 1,
              },
            },
          ],
          as: field,
        },
      },
      {
        $unwind: {
          path: `$${field}`,
          preserveNullAndEmptyArrays: true,
        },
      },
    ];
  }

  /**
   * Build the aggregation projection stage.
   *
   * Includes only the audit log fields exposed in the retrieve-many response.
   *
   * @returns Aggregation projection stage.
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