import { Calendar, Eye, MapPin, Sparkles } from 'lucide-react';
import type { ItemPublic, ItemStatus } from '../types';

interface ItemCardProps {
  item: ItemPublic;
  matchCount: number;
  onInspect: (item: ItemPublic) => void;
}

const STATUS_BADGE_CLASSES: Record<ItemStatus, string> = {
  OPEN: 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-600',
  MATCHED:
    'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-700',
  VERIFIED:
    'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-700',
  RECOVERED:
    'bg-indigo-100 text-indigo-900 border-indigo-300 dark:bg-indigo-950 dark:text-indigo-200 dark:border-indigo-700',
};

export function ItemCard({ item, matchCount, onInspect }: ItemCardProps) {
  const formattedTime = new Date(item.event_time).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500">
      <div className="relative h-44 w-full bg-slate-100 dark:bg-slate-800">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.alt_text}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center px-4 text-center text-sm text-slate-600 dark:text-slate-300">
            <span>{item.alt_text}</span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${
              item.report_type === 'LOST'
                ? 'border-rose-300 bg-rose-100 text-rose-900 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-200'
                : 'border-teal-300 bg-teal-100 text-teal-900 dark:border-teal-700 dark:bg-teal-950 dark:text-teal-200'
            }`}
          >
            {item.report_type}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${STATUS_BADGE_CLASSES[item.status]}`}
          >
            {item.status}
          </span>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <h2 className="min-w-0 break-words text-base font-bold text-slate-900 dark:text-slate-100">
            {item.title}
          </h2>
          <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {item.category}
          </span>
        </div>

        <p className="mt-1.5 line-clamp-2 text-sm text-slate-700 dark:text-slate-300">
          {item.description}
        </p>

        <dl className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <dt className="sr-only">Location</dt>
            <dd>
              {item.location_name} ({item.location_zone})
            </dd>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <dt className="sr-only">Reported event time</dt>
            <dd>{formattedTime}</dd>
          </div>
        </dl>

        {item.vision_colors.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Extracted visual traits">
            {item.vision_colors.slice(0, 3).map((color) => (
              <span
                key={color}
                className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-900 dark:bg-blue-950 dark:text-blue-200"
              >
                {color}
              </span>
            ))}
            {item.vision_brand && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                {item.vision_brand}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto pt-4">
          <button
            type="button"
            onClick={() => onInspect(item)}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              matchCount > 0
                ? 'bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400'
                : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {matchCount > 0 ? (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>
                  Inspect {matchCount} {matchCount === 1 ? 'Match' : 'Matches'} &amp; Verify
                </span>
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>View Details &amp; Timeline</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
