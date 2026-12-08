import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import type { ItemPublic } from '../types';
import { ItemCard } from './ItemCard';

interface ItemFeedProps {
  items: ItemPublic[];
  matchCountsByItemId: Record<string, number>;
  isLoading: boolean;
  total: number;
  limit: number;
  offset: number;
  onPageChange: (nextOffset: number) => void;
  onInspectItem: (item: ItemPublic) => void;
}

export function ItemFeed({
  items,
  matchCountsByItemId,
  isLoading,
  total,
  limit,
  offset,
  onPageChange,
  onInspectItem,
}: ItemFeedProps) {
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        <span className="sr-only">Loading campus lost and found items...</span>
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="h-40 rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="mt-4 h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="mt-2 h-3 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
        <Inbox className="h-10 w-10 text-slate-500 dark:text-slate-400" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-slate-100">
          No matching items found
        </h2>
        <p className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-300">
          Try clearing filters or submit a new Lost or Found report so FindGuard agents can begin matching.
        </p>
      </div>
    );
  }

  return (
    <section aria-label="Lost and found item feed" className="w-full max-w-full space-y-6">
      <div className="grid w-full max-w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            matchCount={matchCountsByItemId[item.id] ?? 0}
            onInspect={onInspectItem}
          />
        ))}
      </div>

      {total > limit && (
        <nav
          aria-label="Pagination"
          className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
        >
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Page <span className="font-semibold text-slate-900 dark:text-slate-100">{currentPage}</span>{' '}
            of <span className="font-semibold text-slate-900 dark:text-slate-100">{totalPages}</span>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => onPageChange(Math.max(0, offset - limit))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={offset + limit >= total}
              onClick={() => onPageChange(offset + limit)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </section>
  );
}
