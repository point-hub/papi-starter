
import {
  type IPagination,
  type IPipeline,
  type IQuery,
  MongoQueryBuilder,
  MongoService,
} from '@point-hub/papi';
import { type AggregateOptions, type Db } from 'mongodb';

import { AUDIT_LOGS_MODULE } from '../constants';

export interface IFieldHistoryOutput {
  _id?: string;
  operation_id?: string;
  entity_type?: string;
  entity_id?: string;
  entity_ref?: string;
  actor_type?: string;
  actor_id?: string;
  actor_name?: string;
  action?: string;
  module?: string;
  system_reason?: string;
  user_reason?: string;
  field?: string;
  before?: unknown;
  after?: unknown;
  created_at: Date;
}

export interface IFieldHistoriesRepository {
  handle(query?: IQuery): Promise<IFieldHistoriesOutput>;
}

export interface IFieldHistoriesOutput {
  data: IFieldHistoryOutput[];
  pagination: IPagination;
}

export class FieldHistoriesRepository implements IFieldHistoriesRepository {
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  async handle(query?: IQuery): Promise<IFieldHistoriesOutput> {
    const mongoService = new MongoService(this.database);

    const allowedFields = [
      'operation_id',
      'entity_type',
      'entity_id',
      'entity_ref',
      'actor_type',
      'actor_id',
      'actor_name',
      'action',
      'module',
      'system_reason',
      'user_reason',
      'field',
      'before',
      'after',
      'created_at',
    ];

    const fields = MongoQueryBuilder.resolveFields(
      query?.fields,
      allowedFields,
    );

    const pipeline: IPipeline[] = [
      ...this.pipeQueryFilter(query),
      ...this.pipeUnwind(),
      ...this.pipeResolveFieldValues(),
      ...this.pipeFilterResolvedValues(query),
    ];

    const response = await mongoService.retrievePaginated<IFieldHistoryOutput>(
      AUDIT_LOGS_MODULE.COLLECTION,
      pipeline,
      {
        page: query?.page,
        pageSize: query?.page_size,
        sort: query?.sort,
        afterPagination: this.pipeProject(fields),
        aggregateOptions: { ...this.options },
      },
    );

    return {
      data: response.data.map(item =>
        MongoQueryBuilder.fromObjectIds<IFieldHistoryOutput>(
          item,
          AUDIT_LOGS_MODULE.OBJECT_ID_FIELDS,
        ),
      ),
      pagination: response.pagination,
    };
  }

  /**
   * Filters audit documents before expanding their changed fields.
   */
  private pipeQueryFilter(query?: IQuery): IPipeline[] {
    if (!query) {
      return [];
    }

    const filters: Record<string, unknown>[] = [];

    MongoQueryBuilder.addExactFilter(
      filters,
      'operation_id',
      MongoQueryBuilder.getQueryString(query, 'filter.operation_id'),
    );

    MongoQueryBuilder.addExactFilter(
      filters,
      'entity_type',
      MongoQueryBuilder.getQueryString(query, 'filter.entity_type'),
    );

    MongoQueryBuilder.addExactFilter(
      filters,
      'actor_name',
      MongoQueryBuilder.getQueryString(query, 'filter.actor_name'),
    );

    MongoQueryBuilder.addObjectIdFilter(
      filters,
      'entity_id',
      MongoQueryBuilder.getQueryString(query, 'filter.entity_id'),
    );

    return filters.length > 0
      ? [{ $match: { $and: filters } }]
      : [];
  }

  /**
   * Creates one document for each changed field.
   */
  private pipeUnwind(): IPipeline[] {
    return [
      {
        $unwind: {
          path: '$changes.summary.fields',
          preserveNullAndEmptyArrays: false,
        },
      },
    ];
  }

  /**
   * Resolves the before and after values for each changed field.
   */
  private pipeResolveFieldValues(): IPipeline[] {
    return [
      {
        $set: {
          field: '$changes.summary.fields',
          before: {
            $getField: {
              field: '$changes.summary.fields',
              input: '$changes.snapshot.before',
            },
          },
          after: {
            $getField: {
              field: '$changes.summary.fields',
              input: '$changes.snapshot.after',
            },
          },
        },
      },
    ];
  }

  /**
   * Filters individual field-history rows after resolving their values.
   */
  private pipeFilterResolvedValues(query?: IQuery): IPipeline[] {
    if (!query) {
      return [
        {
          $match: {
            $expr: {
              $ne: ['$before', '$after'],
            },
          },
        },
      ];
    }

    const filters: Record<string, unknown>[] = [];

    // Exclude unchanged values.
    filters.push({
      $expr: {
        $ne: ['$before', '$after'],
      },
    });

    // Filter the individual field, not the original array.
    MongoQueryBuilder.addExactFilter(
      filters,
      'field',
      MongoQueryBuilder.getQueryString(query, 'filter.field'),
    );

    MongoQueryBuilder.addRegexFilter(
      filters,
      'before',
      MongoQueryBuilder.getQueryString(query, 'filter.before'),
    );

    MongoQueryBuilder.addRegexFilter(
      filters,
      'after',
      MongoQueryBuilder.getQueryString(query, 'filter.after'),
    );

    // Filter Date
    MongoQueryBuilder.addDateRangeFilter(filters, 'created_at', query?.['filter.created_at_from'], query?.['filter.created_at_to']);

    const search = MongoQueryBuilder.getQueryString(query, 'search.all');

    if (search) {
      const searchRegex = {
        $regex: search,
        $options: 'i',
      };

      filters.push({
        $or: [
          { field: searchRegex },
          { before: searchRegex },
          { after: searchRegex },
          { actor_name: searchRegex },
          { action: searchRegex },
          { module: searchRegex },
          { entity_ref: searchRegex },
        ],
      });
    }

    return [
      {
        $match: {
          $and: filters,
        },
      },
    ];
  }

  /**
   * Projects the requested output fields.
   */
  private pipeProject(fields: string[]): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          ...Object.fromEntries(
            fields.map(field => [field, 1]),
          ),
        },
      },
    ];
  }
}
