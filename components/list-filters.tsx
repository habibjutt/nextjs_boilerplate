'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { IconFilter, IconX } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { listUrl, LIST_PAGE_SIZES, type ListConfig, type ListState } from '@/lib/list-url';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// Filters dialog and page size select for server rendered admin lists (URL driven).
// Same look as the client side lists such as /users.

export function ListFilters({
  basePath, filterParam, state, title, description, searchPlaceholder, filterLabel, options,
}: ListConfig & {
  state: ListState;
  title: string;
  description: string;
  searchPlaceholder: string;
  filterLabel: string;
  options: readonly string[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(state.q);
  const [filter, setFilter] = useState(state.filter || 'all');
  const c = { basePath, filterParam };

  const activeCount = (state.q ? 1 : 0) + (state.filter ? 1 : 0);
  const dirty = !!q || filter !== 'all';

  const apply = () => {
    router.push(listUrl(c, { ...state, q: q.trim(), filter: filter === 'all' ? '' : filter }));
    setOpen(false);
  };
  const reset = () => {
    setQ('');
    setFilter('all');
    router.push(listUrl(c, { ...state, q: '', filter: '' }));
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <IconFilter className="mr-2 h-4 w-4" />
          Filters
          {activeCount > 0 && (
            <span className="ml-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="list-q">Search</Label>
            <Input
              id="list-q"
              placeholder={searchPlaceholder}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && apply()}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="list-filter">{filterLabel}</Label>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger id="list-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {options.map((o) => (
                  <SelectItem key={o} value={o} className="capitalize">{o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={reset} disabled={!dirty && activeCount === 0}>
            <IconX className="mr-2 h-4 w-4" />
            Reset
          </Button>
          <Button onClick={apply}>Apply Filters</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ListPageSize({ basePath, filterParam, state }: ListConfig & { state: ListState }) {
  const router = useRouter();
  return (
    <Select value={String(state.limit)} onValueChange={(v) => router.push(listUrl({ basePath, filterParam }, { ...state, limit: Number(v) }))}>
      <SelectTrigger className="w-[100px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {LIST_PAGE_SIZES.map((n) => (
          <SelectItem key={n} value={String(n)}>{n}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
