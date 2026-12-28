export const SORTS = {
  trending: "Trending",
  "top-rated": "Top rated",
  newest: "Newest",
  "most-starred": "Most starred",
  "most-used": "Most used",
} as const;

export const PAGE_SIZE = 24;

export type Filters = { q?: string; type?: string; sort?: string; tag?: string };

/** Reads the explore page's address, dropping anything empty, repeated or equal to the default. */
export function readFilters(params: Record<string, string | string[] | undefined>): Filters {
  const one = (name: string) => {
    const value = params[name];
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
  };
  const [q, type, sort, tag] = ["q", "type", "sort", "tag"].map(one);
  return {
    q,
    type: type && ["prompt", "persona", "rules"].includes(type) ? type : undefined,
    sort: sort && Object.hasOwn(SORTS, sort) && sort !== "trending" ? sort : undefined,
    tag,
  };
}

export function exploreHref(filters: Filters): string {
  const query = new URLSearchParams(Object.entries(filters).filter((e): e is [string, string] => !!e[1])).toString();
  return query ? `/explore?${query}` : "/explore";
}
