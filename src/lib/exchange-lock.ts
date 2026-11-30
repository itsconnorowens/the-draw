import type { NeonQueryFunction, NeonQueryFunctionInTransaction, NeonQueryPromise } from "@neondatabase/serverless";

export type Sql = NeonQueryFunction<false, false>;
export type Tx = NeonQueryFunctionInTransaction<false, false>;
type Query = NeonQueryPromise<false, false>;

/**
 * Runs `build`'s statements in one transaction that first locks the exchange's row. Every write that
 * changes who is in the draw or what the draw is (join, Remove, exclusions, Draw, Redraw, the reveal tap)
 * goes through here, so they happen one at a time per exchange. Returns each statement's rows, in order.
 */
export async function withExchangeLock(
  sql: Sql,
  exchangeId: string,
  build: (tx: Tx) => Query[],
): Promise<Record<string, unknown>[][]> {
  const results = (await sql.transaction((tx) => [
    tx`select id from exchanges where id = ${exchangeId} for update`,
    ...build(tx),
  ])) as Record<string, unknown>[][];
  return results.slice(1);
}
