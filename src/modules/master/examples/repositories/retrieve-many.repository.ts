
import { type IPagination, type IPipeline, type IQuery, MongoQueryBuilder, MongoService } from '@point-hub/papi';
import type { AggregateOptions, Db } from 'mongodb';

import { EXAMPLES_MODULE } from '../constants';
import type { IRetrieveOutput } from './retrieve.repository';

/**
 * Defines the contract for retrieving multiple records with pagination.
 */
export interface IRetrieveManyRepository {
  handle(query?: IQuery): Promise<IRetrieveManyOutput>
}

/**
 * Represents the response of retrieving multiple records.
 */
export interface IRetrieveManyOutput {
  /** Retrieved records. */
  data: IRetrieveOutput[]

  /** Pagination metadata. */
  pagination: IPagination
}

/**
 * Repository for retrieving multiple records with filtering, sorting, and pagination.
 *
 * Supports searching across multiple fields, filtering by individual fields,
 * and joining creator information from the users collection.
 */
export class RetrieveManyRepository implements IRetrieveManyRepository {
  /**
   * Creates a new retrieve-many repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Retrieves multiple records based on the provided query parameters.
   *
   * Applies query filters before pagination, then joins creator information
   * and projects the selected fields after pagination.
   *
   * @param query - Query parameters for filtering, sorting, and pagination.
   * @returns Retrieved records and pagination metadata.
   */
  async handle(query?: IQuery): Promise<IRetrieveManyOutput> {
    const mongoService = new MongoService(this.database);
    const allowedFields = [
      'code',
      'name',
      'age',
      'gender',
      'notes',
      'composite_unique_1',
      'composite_unique_2',
      'optional_unique',
      'optional_composite_unique_1',
      'optional_composite_unique_2',
      'xxx_composite_unique_1',
      'xxx_composite_unique_2',
      'is_archived',
      'created_at',
      'created_by',
      'updated_at',
      'updated_by',
    ];
    const fields = MongoQueryBuilder.resolveFields(query?.fields, allowedFields);

    const pipeline: IPipeline[] = [
      ...this.pipeQueryFilter(query),
    ];

    const response = await mongoService.retrievePaginated<IRetrieveOutput>(EXAMPLES_MODULE.COLLECTION, pipeline, {
      page: query?.page,
      pageSize: query?.page_size,
      sort: query?.sort,
      afterPagination: [
        ...this.pipeJoinUser('created_by'),
        ...this.pipeJoinUser('updated_by'),
        ...this.pipeProject(fields),
      ],
      aggregateOptions: {
        ...this.options,
      },
    });

    return {
      data: response.data.map(item =>
        MongoQueryBuilder.fromObjectIds<IRetrieveOutput>(item, EXAMPLES_MODULE.OBJECT_ID_FIELDS),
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
      const fields = ['code', 'name', 'composite_unique_1', 'composite_unique_2', 'age', 'gender', 'optional_unique_1'];
      filters.push({
        $or: fields.map((field) => ({ [field]: searchRegex })),
      });
    }

    // Filter Date
    MongoQueryBuilder.addDateRangeFilter(filters, 'created_at', query?.['filter.created_at_from'], query?.['filter.created_at_to']);

    // Filter ObjectId
    MongoQueryBuilder.addObjectIdFilter(filters, '_id', MongoQueryBuilder.getQueryString(query, 'filter._id'));

    // Filter Regex
    MongoQueryBuilder.addRegexFilter(filters, 'code', MongoQueryBuilder.getQueryString(query, 'search.code'));
    MongoQueryBuilder.addRegexFilter(filters, 'name', MongoQueryBuilder.getQueryString(query, 'search.name'));
    MongoQueryBuilder.addRegexFilter(filters, 'composite_unique_1', MongoQueryBuilder.getQueryString(query, 'search.composite_unique_1'));
    MongoQueryBuilder.addRegexFilter(filters, 'composite_unique_2', MongoQueryBuilder.getQueryString(query, 'search.composite_unique_2'));
    MongoQueryBuilder.addRegexFilter(filters, 'optional_unique', MongoQueryBuilder.getQueryString(query, 'search.optional_unique'));

    // Filter Exact
    MongoQueryBuilder.addExactFilter(filters, 'code', MongoQueryBuilder.getQueryString(query, 'filter.code'));
    MongoQueryBuilder.addExactFilter(filters, 'name', MongoQueryBuilder.getQueryString(query, 'filter.name'));
    MongoQueryBuilder.addExactFilter(filters, 'composite_unique_1', MongoQueryBuilder.getQueryString(query, 'filter.composite_unique_1'));
    MongoQueryBuilder.addExactFilter(filters, 'composite_unique_2', MongoQueryBuilder.getQueryString(query, 'filter.composite_unique_2'));
    MongoQueryBuilder.addExactFilter(filters, 'optional_unique', MongoQueryBuilder.getQueryString(query, 'filter.optional_unique'));
    MongoQueryBuilder.addExactFilter(filters, 'gender', MongoQueryBuilder.getQueryString(query, 'filter.gender'));

    // Apply Number
    MongoQueryBuilder.addNumberFilter(filters, 'age', MongoQueryBuilder.getQueryString(query, 'filter.age'));

    // Filter Boolean
    MongoQueryBuilder.addBooleanFilter(filters, 'is_archived', MongoQueryBuilder.getQueryString(query, 'filter.is_archived'));

    return filters.length > 0 ? [{ $match: { $and: filters } }] : [];
  }

  /**
   * Builds aggregation stages to join user information from the users collection.
   *
   * Uses the specified field to find the corresponding user and includes their
   * ID, name, username, and email in the response field.
   *
   * Preserves the document when no matching user is found.
   *
   * @param field - User reference field name (e.g. `created_by`, `updated_by`).
   * @returns MongoDB lookup and unwind stages.
   */
  private pipeJoinUser(field: 'created_by' | 'updated_by'): IPipeline[] {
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
