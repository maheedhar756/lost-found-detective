import { Search, X } from 'lucide-react';

export interface FilterState {
  q: string;
  reportType: string;
  status: string;
  category: string;
}

interface FilterBarProps {
  filters: FilterState;
  totalItems: number;
  onChange: (next: FilterState) => void;
  onReset: () => void;
}

const CATEGORIES = ['Bags', 'Electronics', 'IDs & Cards', 'Accessories', 'Keys', 'Other'];

export function FilterBar({ filters, totalItems, onChange, onReset }: FilterBarProps) {
  const hasActiveFilters =
    Boolean(filters.q.trim()) ||
    Boolean(filters.reportType) ||
    Boolean(filters.status) ||
    Boolean(filters.category);

  return (
    <section
      aria-label="Search and filter items"
      className="w-full max-w-full rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
        <div className="min-w-0 md:col-span-5">
          <label
            htmlFor="search-items"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200"
          >
            Search Items
          </label>
          <div className="relative mt-1.5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
            <input
              id="search-items"
              type="search"
              value={filters.q}
              onChange={(e) => onChange({ ...filters, q: e.target.value })}
              placeholder="Search title, description, or campus building..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="min-w-0 md:col-span-2">
          <label
            htmlFor="filter-type"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200"
          >
            Report Type
          </label>
          <select
            id="filter-type"
            value={filters.reportType}
            onChange={(e) => onChange({ ...filters, reportType: e.target.value })}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">All Reports</option>
            <option value="LOST">Lost</option>
            <option value="FOUND">Found</option>
          </select>
        </div>

        <div className="min-w-0 md:col-span-2">
          <label
            htmlFor="filter-status"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200"
          >
            Status
          </label>
          <select
            id="filter-status"
            value={filters.status}
            onChange={(e) => onChange({ ...filters, status: e.target.value })}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="MATCHED">Matched</option>
            <option value="VERIFIED">Verified</option>
            <option value="RECOVERED">Recovered</option>
          </select>
        </div>

        <div className="min-w-0 md:col-span-3">
          <label
            htmlFor="filter-category"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200"
          >
            Category
          </label>
          <div className="mt-1.5 flex min-w-0 gap-2">
            <select
              id="filter-category"
              value={filters.category}
              onChange={(e) => onChange({ ...filters, category: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onReset}
                aria-label="Clear all filters"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300">
        Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{totalItems}</span>{' '}
        matching campus reports
      </p>
    </section>
  );
}
