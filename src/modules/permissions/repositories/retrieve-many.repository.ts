
import type { IPagination, IPipeline, IQuery } from '@point-hub/papi';
import { MongoQueryBuilder, MongoService } from '@point-hub/papi';
import type { AggregateOptions, Db } from 'mongodb';

import { PERMISSIONS_MODULE } from '../constants';
import { type IRetrieveOutput } from './retrieve.repository';
/**
 * Defines the contract for retrieving multiple records.
 */
export interface IRetrieveManyRepository {
  /**
   * Retrieves multiple records with filtering and pagination.
   *
   * @param query - Query parameters for filtering, searching, and pagination.
   * @returns A promise containing the retrieved records and pagination metadata.
   */
  handle(query?: IQuery): Promise<IRetrieveManyOutput>
}

/**
 * Represents the output of retrieving multiple records.
 */
export interface IRetrieveManyOutput {
  /** Retrieved records. */
  data: IRetrieveOutput[]

  /** Pagination metadata, including current page and total records. */
  pagination: IPagination
}

/**
 * Repository for retrieving multiple records from MongoDB.
 */
export class RetrieveManyRepository implements IRetrieveManyRepository {
  /**
   * Creates a retrieve-many repository.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Retrieves multiple records with filtering and pagination.
   *
   * Applies query filters, executes the aggregation pipeline,
   * and projects the fields included in the response.
   *
   * @param query - Query parameters for filtering, searching, and pagination.
   * @returns A promise containing the retrieved records and pagination metadata.
   */
  async handle(query?: IQuery): Promise<IRetrieveManyOutput> {
    const mongoService = new MongoService(this.database);
    const allowedFields = [
      'name',
      'created_at',
    ];
    const fields = MongoQueryBuilder.resolveFields(query?.fields, allowedFields);

    const pipeline: IPipeline[] = [
      ...this.pipeQueryFilter(query),
    ];

    const response = await mongoService.retrievePaginated<IRetrieveOutput>(PERMISSIONS_MODULE.COLLECTION, pipeline, {
      page: query?.page,
      pageSize: query?.page_size,
      sort: query?.sort,
      aggregateOptions: {
        ...this.options,
      },
      afterPagination: [
        ...this.pipeProject(fields),
      ],
    });

    return {
      data: response.data.map(item =>
        MongoQueryBuilder.fromObjectIds<IRetrieveOutput>(item, PERMISSIONS_MODULE.OBJECT_ID_FIELDS),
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
      const fields = ['name'];
      filters.push({
        $or: fields.map((field) => ({ [field]: searchRegex })),
      });
    }

    // Filter exact field
    MongoQueryBuilder.addExactFilter(filters, 'name', query?.['search.name']);

    return filters.length > 0 ? [{ $match: { $and: filters } }] : [];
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
