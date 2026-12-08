import { PlusCircle } from 'lucide-react';
import { CampusHotspots } from '../components/CampusHotspots';
import { FilterBar, type FilterState } from '../components/FilterBar';
import { ItemFeed } from '../components/ItemFeed';
import type { ItemPublic, ReportType } from '../types';

interface BrowsePageProps {
  items: ItemPublic[];
  matchCountsByItemId: Record<string, number>;
  zoneCounts: Record<string, number>;
  totalCatalogCount: number;
  isLoading: boolean;
  total: number;
  limit: number;
  offset: number;
  filters: FilterState;
  onFilterChange: (next: FilterState) => void;
  onResetFilters: () => void;
  onPageChange: (nextOffset: number) => void;
  onInspectItem: (item: ItemPublic) => void;
  onOpenReport: (reportType: ReportType) => void;
}

type QuickTabKey = 'ALL' | 'LOST' | 'FOUND' | 'RECOVERED';

export function BrowsePage({
  items,
  matchCountsByItemId,
  zoneCounts,
  totalCatalogCount,
  isLoading,
  total,
  limit,
  offset,
  filters,
  onFilterChange,
  onResetFilters,
  onPageChange,
  onInspectItem,
  onOpenReport,
}: BrowsePageProps) {
  const activeTab: QuickTabKey =
    filters.status === 'RECOVERED'
      ? 'RECOVERED'
      : filters.reportType === 'LOST'
        ? 'LOST'
        : filters.reportType === 'FOUND'
          ? 'FOUND'
          : 'ALL';

  const handleQuickTab = (tab: QuickTabKey) => {
    if (tab === 'ALL') {
      onFilterChange({ ...filters, reportType: '', status: '' });
    } else if (tab === 'LOST') {
      onFilterChange({ ...filters, reportType: 'LOST', status: '' });
    } else if (tab === 'FOUND') {
      onFilterChange({ ...filters, reportType: 'FOUND', status: '' });
    } else {
      onFilterChange({ ...filters, reportType: '', status: 'RECOVERED' });
    }
  };

  return (
    <div className="w-full max-w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            Campus Lost &amp; Found Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Search, filter, and inspect every reported item across campus zones.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenReport('LOST')}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>New Report</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Quick report category tabs">
        {(
          [
            { key: 'ALL', label: 'All Reports' },
            { key: 'LOST', label: 'Lost Items' },
            { key: 'FOUND', label: 'Found Items' },
            { key: 'RECOVERED', label: 'Recovered' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={activeTab === tab.key}
            onClick={() => handleQuickTab(tab.key)}
            className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              activeTab === tab.key
                ? 'bg-blue-700 text-white dark:bg-blue-600'
                : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <CampusHotspots
        activeQuery={filters.q}
        zoneCounts={zoneCounts}
        totalCount={totalCatalogCount}
        onSelectHotspot={(queryValue) => onFilterChange({ ...filters, q: queryValue })}
      />

      <FilterBar
        filters={filters}
        totalItems={total}
        onChange={onFilterChange}
        onReset={onResetFilters}
      />

      <ItemFeed
        items={items}
        matchCountsByItemId={matchCountsByItemId}
        isLoading={isLoading}
        total={total}
        limit={limit}
        offset={offset}
        onPageChange={onPageChange}
        onInspectItem={onInspectItem}
      />
    </div>
  );
}
