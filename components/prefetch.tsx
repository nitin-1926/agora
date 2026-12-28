import { connection } from "next/server";
import { HydrationBoundary, QueryClient, dehydrate, type QueryKey } from "@tanstack/react-query";

type Load = () => Promise<unknown>;

/**
 * Loads queries on the server so the first HTML already has their data. A query that
 * fails here is left out, and the browser fetches it and shows its own error state.
 */
export async function Prefetch({ queries, children }: { queries: [QueryKey, Load][]; children: React.ReactNode }) {
  await connection(); // per request: outside the catch below, so Next sees the page is dynamic
  const client = new QueryClient();
  await Promise.all(
    queries.map(async ([key, load]) => {
      try {
        // Same shape the API would have sent, dates included.
        client.setQueryData(key, JSON.parse(JSON.stringify(await load())));
      } catch (err) {
        console.error(`Prefetch of ${JSON.stringify(key)} failed:`, err);
      }
    })
  );
  return <HydrationBoundary state={dehydrate(client)}>{children}</HydrationBoundary>;
}
