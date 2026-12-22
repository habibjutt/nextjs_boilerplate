// URL rules shared by the server rendered admin lists (enquiries, logs)
export interface ListState {
  q: string;
  filter: string; // value of the single dropdown filter, '' = all
  limit: number;
}

export interface ListConfig {
  basePath: string; // e.g. /enquiries
  filterParam: string; // URL param of the dropdown, e.g. status
}

export const LIST_PAGE_SIZES = [10, 20, 50, 100];

export function listUrl(c: ListConfig, s: ListState, page?: number) {
  const params = new URLSearchParams();
  if (s.q) params.set('q', s.q);
  if (s.filter) params.set(c.filterParam, s.filter);
  if (s.limit !== 10) params.set('limit', String(s.limit));
  if (page && page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `${c.basePath}?${qs}` : c.basePath;
}
