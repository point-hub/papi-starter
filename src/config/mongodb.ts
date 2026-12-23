/**
 * Configuration options for MongoDB.
 */
export interface IMongoConfig {
  /** MongoDB connection URI. */
  uri: string;

  /** MongoDB database name. */
  name: string;
}

/** MongoDB connection URI loaded from the `DATABASE_URI` environment variable. */
export const uri = `${process.env['DATABASE_URI']}`;

/** MongoDB database name loaded from the `DATABASE_NAME` environment variable. */
export const name = `${process.env['DATABASE_NAME']}`;

/** Default MongoDB configuration. */
const mongoConfig: IMongoConfig = {
  uri,
  name,
};

export default mongoConfig;