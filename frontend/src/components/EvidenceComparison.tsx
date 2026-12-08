import { CheckCircle2, MapPin, Palette, Tag } from 'lucide-react';
import type { ItemPublic } from '../types';

interface EvidenceComparisonProps {
  lostItem: ItemPublic;
  foundItem: ItemPublic;
  totalScore: number;
}

export function EvidenceComparison({
  lostItem,
  foundItem,
  totalScore,
}: EvidenceComparisonProps) {
  const pct = Math.max(0, Math.min(100, Math.round(totalScore * 100)));
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const sharedCategory =
    lostItem.category.toLowerCase() === foundItem.category.toLowerCase()
      ? foundItem.category
      : null;

  const foundColorsLower = new Set(foundItem.vision_colors.map((c) => c.toLowerCase()));
  const sharedColors = lostItem.vision_colors.filter((c) => foundColorsLower.has(c.toLowerCase()));

  const sharedZone =
    lostItem.location_zone.toLowerCase() === foundItem.location_zone.toLowerCase()
      ? foundItem.location_zone
      : null;

  const sharedBrand =
    lostItem.vision_brand &&
    foundItem.vision_brand &&
    lostItem.vision_brand.toLowerCase() === foundItem.vision_brand.toLowerCase()
      ? foundItem.vision_brand
      : null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        {/* Lost Report Evidence Card */}
        <div className="flex min-w-0 items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/40 p-3 dark:border-rose-900/70 dark:bg-rose-950/30">
          {lostItem.image_url && (
            <img
              src={lostItem.image_url}
              alt={lostItem.alt_text}
              className="h-16 w-16 shrink-0 rounded-lg bg-white object-cover shadow-sm"
            />
          )}
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:bg-rose-950 dark:text-rose-200">
              Lost Report
            </span>
            <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-slate-100">
              {lostItem.title}
            </p>
            <p className="truncate text-xs text-slate-600 dark:text-slate-300">
              {lostItem.location_name}
            </p>
          </div>
        </div>

        {/* Center Match Score Ring */}
        <div className="flex flex-col items-center justify-center px-2 py-1">
          <div className="relative flex h-20 w-20 items-center justify-center">
            <svg
              className="h-20 w-20 -rotate-90 transform"
              viewBox="0 0 76 76"
              aria-hidden="true"
            >
              <circle
                cx="38"
                cy="38"
                r={radius}
                fill="none"
                strokeWidth="6"
                className="stroke-slate-200 dark:stroke-slate-800"
              />
              <circle
                cx="38"
                cy="38"
                r={radius}
                fill="none"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="stroke-amber-600 transition-all duration-300 dark:stroke-amber-400"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-base font-extrabold leading-none text-slate-900 dark:text-slate-100">
                {pct}%
              </span>
              <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                Match
              </span>
            </div>
          </div>
        </div>

        {/* Found Report Evidence Card */}
        <div className="flex min-w-0 items-center gap-3 rounded-xl border border-teal-200 bg-teal-50/40 p-3 dark:border-teal-900/70 dark:bg-teal-950/30">
          {foundItem.image_url && (
            <img
              src={foundItem.image_url}
              alt={foundItem.alt_text}
              className="h-16 w-16 shrink-0 rounded-lg bg-white object-cover shadow-sm"
            />
          )}
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-900 dark:bg-teal-950 dark:text-teal-200">
              Found Report
            </span>
            <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-slate-100">
              {foundItem.title}
            </p>
            <p className="truncate text-xs text-slate-600 dark:text-slate-300">
              {foundItem.location_name}
            </p>
          </div>
        </div>
      </div>

      {/* Shared Attribute Evidence Pills */}
      {(sharedCategory || sharedColors.length > 0 || sharedZone || sharedBrand) && (
        <div
          aria-label="Shared matching attributes"
          className="flex flex-wrap items-center gap-1.5 pt-1"
        >
          {sharedCategory && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              <span>Category: {sharedCategory}</span>
            </span>
          )}
          {sharedBrand && (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-900 dark:bg-blue-950 dark:text-blue-200">
              <Tag className="h-3 w-3" aria-hidden="true" />
              <span>Brand: {sharedBrand}</span>
            </span>
          )}
          {sharedColors.map((color) => (
            <span
              key={color}
              className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200"
            >
              <Palette className="h-3 w-3" aria-hidden="true" />
              <span>Color: {color}</span>
            </span>
          ))}
          {sharedZone && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              <MapPin className="h-3 w-3" aria-hidden="true" />
              <span>Zone: {sharedZone}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
