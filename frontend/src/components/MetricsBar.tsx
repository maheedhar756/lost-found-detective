import { CheckCircle2, FileSearch, Sparkles, Zap } from 'lucide-react';

interface MetricsBarProps {
  openReports: number;
  matchesFlagged: number;
  verifiedRecoveries: number;
  avgLatencyMs: number;
}

export function MetricsBar({
  openReports,
  matchesFlagged,
  verifiedRecoveries,
  avgLatencyMs,
}: MetricsBarProps) {
  const metrics = [
    {
      label: 'Open Reports',
      value: String(openReports),
      icon: FileSearch,
      accent: 'text-blue-700 bg-blue-50 dark:text-blue-200 dark:bg-blue-950',
    },
    {
      label: 'Smart Matches Found',
      value: String(matchesFlagged),
      icon: Sparkles,
      accent: 'text-amber-800 bg-amber-50 dark:text-amber-200 dark:bg-amber-950',
    },
    {
      label: 'Verified Recoveries',
      value: String(verifiedRecoveries),
      icon: CheckCircle2,
      accent: 'text-emerald-800 bg-emerald-50 dark:text-emerald-200 dark:bg-emerald-950',
    },
    {
      label: 'Avg Match Speed',
      value: avgLatencyMs < 1000 ? `${avgLatencyMs} ms` : `${(avgLatencyMs / 1000).toFixed(1)} s`,
      icon: Zap,
      accent: 'text-indigo-800 bg-indigo-50 dark:text-indigo-200 dark:bg-indigo-950',
    },
  ];

  return (
    <section
      aria-label="Recovery impact metrics"
      className="grid w-full max-w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <div
            key={metric.label}
            className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200/80 bg-white/90 px-4 py-3 shadow-sm backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 dark:border-slate-700/80 dark:bg-slate-900/90"
          >
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${metric.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                {metric.label}
              </p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{metric.value}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
