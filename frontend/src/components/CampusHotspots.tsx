import { MapPin } from 'lucide-react';

interface CampusHotspot {
  label: string;
  zoneKey: string;
  queryValue: string;
}

const CAMPUS_HOTSPOTS: CampusHotspot[] = [
  { label: 'All Zones', zoneKey: 'ALL', queryValue: '' },
  { label: 'Central Library', zoneKey: 'Library', queryValue: 'Library' },
  { label: 'Student Union', zoneKey: 'Student Union', queryValue: 'Student Union' },
  { label: 'Engineering Hall', zoneKey: 'Engineering', queryValue: 'Engineering' },
  { label: 'Athletics', zoneKey: 'Athletics', queryValue: 'Athletics' },
];

interface CampusHotspotsProps {
  activeQuery: string;
  zoneCounts: Record<string, number>;
  totalCount: number;
  onSelectHotspot: (queryValue: string) => void;
}

export function CampusHotspots({
  activeQuery,
  zoneCounts,
  totalCount,
  onSelectHotspot,
}: CampusHotspotsProps) {
  const normalizedActive = activeQuery.trim().toLowerCase();

  return (
    <div
      role="group"
      aria-label="Filter by campus location"
      className="flex w-full max-w-full flex-wrap items-center gap-2"
    >
      {CAMPUS_HOTSPOTS.map((spot) => {
        const count = spot.zoneKey === 'ALL' ? totalCount : (zoneCounts[spot.zoneKey] ?? 0);
        const isActive =
          spot.queryValue === ''
            ? normalizedActive === ''
            : normalizedActive === spot.queryValue.toLowerCase();

        return (
          <button
            key={spot.zoneKey}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectHotspot(spot.queryValue)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-blue-700 sm:text-sm dark:focus-visible:ring-blue-400 ${
              isActive
                ? 'border-blue-700 bg-blue-700 text-white shadow-sm dark:border-blue-500 dark:bg-blue-600'
                : 'border-slate-300 bg-white/90 text-slate-800 hover:border-blue-400 hover:bg-blue-50/70 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:bg-slate-800'
            }`}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{spot.label}</span>
            <span
              className={`inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                isActive
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
