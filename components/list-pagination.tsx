import { Button } from '@/components/ui/button';
import { ListPageSize } from '@/components/list-filters';
import { listUrl, type ListState } from '@/lib/list-url';

// Footer for server rendered admin lists. Same look as the pagination on /users.
export function ListPagination({
  basePath, filterParam, state, page, total, noun,
}: {
  basePath: string;
  filterParam: string;
  state: ListState;
  page: number;
  total: number;
  noun: string;
}) {
  if (total === 0) return null;
  const pages = Math.max(Math.ceil(total / state.limit), 1);
  const start = (page - 1) * state.limit;
  const end = Math.min(start + state.limit, total);
  const c = { basePath, filterParam };

  return (
    <div className="flex items-center justify-between px-4 py-4">
      <span className="text-sm text-muted-foreground">
        Showing {start + 1} to {end} of {total} {noun}
      </span>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Items per page:</span>
          <ListPageSize {...c} state={state} />
        </div>
        <div className="flex items-center gap-2">
          {page > 1 ? (
            <Button variant="outline" size="sm" asChild><a href={listUrl(c, state, page - 1)}>Previous</a></Button>
          ) : (
            <Button variant="outline" size="sm" disabled>Previous</Button>
          )}
          <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
          {page < pages ? (
            <Button variant="outline" size="sm" asChild><a href={listUrl(c, state, page + 1)}>Next</a></Button>
          ) : (
            <Button variant="outline" size="sm" disabled>Next</Button>
          )}
        </div>
      </div>
    </div>
  );
}
