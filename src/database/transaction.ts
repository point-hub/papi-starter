import type { IUseCaseOutputFailed } from '@point-hub/papi';
import type { ClientSession, MongoClient } from 'mongodb';

/**
 * Thrown inside a transaction callback to roll the transaction back and
 * carry a failed use case result out to the controller.
 *
 * Use cases return `{ status: 'failed' }` instead of throwing, and
 * `withTransaction` commits whenever the callback returns normally.
 * Throwing this error is what makes a failed result abort the transaction.
 *
 * @example
 * if (result.status === 'failed') throw new UseCaseFailed(result);
 */
export class UseCaseFailed extends Error {
  /**
   * @param response - The failed use case output to hand back to the controller.
   */
  constructor(public readonly response: IUseCaseOutputFailed) {
    super(response.error.message);
  }
}

/**
 * Registers a side effect that runs only after the transaction has committed.
 *
 * @param hook - Async function to run after a successful commit.
 */
export type AfterCommit = (hook: () => Promise<void>) => void;

/**
 * Context passed to the callback of {@link runInTransaction}.
 */
export interface ITransactionContext {
  /** Active session. Pass it to every repository and service that must join the transaction. */
  session: ClientSession
  /**
   * Queues a side effect (for example an Ably publish).
   * It runs once, after a successful commit, and never runs if the transaction aborts.
   */
  afterCommit: AfterCommit
}

/**
 * Runs `work` inside a MongoDB transaction and returns its result.
 *
 * - Commits when `work` resolves; aborts when it throws (including {@link UseCaseFailed}).
 * - `withTransaction` may call `work` more than once on transient errors such as
 *   `WriteConflict`, so `work` must not send responses or trigger side effects
 *   directly. Use `afterCommit` for those.
 * - Hooks queued with `afterCommit` run in order after the commit. A failing hook is
 *   logged and does not fail the call, because the data is already committed.
 * - The session is always ended.
 *
 * @typeParam T - Type returned by `work`.
 * @param client - Connected MongoDB client used to start the session.
 * @param work - Transaction body. Receives the session and the `afterCommit` registrar.
 * @returns The value returned by `work` from the attempt that committed.
 * @throws Whatever `work` throws, after the transaction is aborted
 *         (for example {@link UseCaseFailed}).
 *
 * @example
 * const response = await runInTransaction(mongoClient, async ({ session, afterCommit }) => {
 *   const repo = new CreateRepository(database, { session });
 *   const result = await repo.handle(data);
 *   afterCommit(() => AblyService.publish('channel', 'event', { id: result.inserted_id }));
 *   return result;
 * });
 */
export async function runInTransaction<T>(
  client: MongoClient,
  work: (ctx: ITransactionContext) => Promise<T>,
): Promise<T> {
  const session = client.startSession();
  let hooks: Array<() => Promise<void>> = [];

  try {
    let result!: T;

    await session.withTransaction(async () => {
      hooks = []; // withTransaction may retry the callback, so drop hooks from failed attempts
      result = await work({
        session,
        afterCommit: hook => hooks.push(hook),
      });
    });

    // Committed: run side effects. A failing hook is logged and never fails the request.
    for (const hook of hooks) {
      try {
        await hook();
      } catch (error) {
        console.error('[afterCommit] hook failed:', error);
      }
    }

    return result;
  } finally {
    await session.endSession();
  }
}