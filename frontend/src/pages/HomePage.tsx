import {
  ArrowRight,
  BellRing,
  Eye,
  GitCompare,
  PlusCircle,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CampusHotspots } from '../components/CampusHotspots';
import { ItemCard } from '../components/ItemCard';
import { MetricsBar } from '../components/MetricsBar';
import type { AppRoute, ItemPublic, MatchPublic, ReportType } from '../types';

interface HomePageProps {
  items: ItemPublic[];
  matches: MatchPublic[];
  matchCountsByItemId: Record<string, number>;
  zoneCounts: Record<string, number>;
  totalCatalogCount: number;
  pipelineMetrics: {
    openReports: number;
    matchesFlagged: number;
    verifiedRecoveries: number;
    avgLatencyMs: number;
  };
  onOpenReport: (reportType: ReportType) => void;
  onNavigate: (route: AppRoute) => void;
  onSelectHotspot: (queryValue: string) => void;
  onInspectItem: (item: ItemPublic) => void;
}

const CAPABILITY_CARDS = [
  {
    name: 'Visual Recognition',
    badge: 'Photo & Detail Indexing',
    description:
      'Automatically identifies item categories, colors, brands, and key distinguishing features from uploaded photos and descriptions.',
    icon: Eye,
    accent: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  },
  {
    name: 'Smart Matching',
    badge: '4-Signal Scoring',
    description:
      'Compares lost and found reports across visual traits (35%), descriptions (30%), campus location (20%), and timing (15%).',
    icon: GitCompare,
    accent: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  },
  {
    name: 'Ownership Verification',
    badge: '3 Security Questions',
    description:
      'Generates 3 targeted questions from hidden item details so true owners can prove ownership without exposing private cues.',
    icon: ShieldCheck,
    accent: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  },
  {
    name: 'Instant Alerts',
    badge: 'Safe Handover Codes',
    description:
      'Sends real-time match notifications and issues a unique 6-character pickup code once ownership is confirmed.',
    icon: BellRing,
    accent: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
  },
];

export function HomePage({
  items,
  matches,
  matchCountsByItemId,
  zoneCounts,
  totalCatalogCount,
  pipelineMetrics,
  onOpenReport,
  onNavigate,
  onSelectHotspot,
  onInspectItem,
}: HomePageProps) {
  const featuredMatches = matches.slice(0, 2);
  const recentItems = items.slice(0, 4);

  return (
    <div className="w-full max-w-full space-y-8">
      {/* Full-Bleed Hero Banner with Signature Campus Grid & Ambient Glow */}
      <section
        aria-labelledby="hero-heading"
        className="relative w-full max-w-full overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 px-4 py-10 text-white shadow-md sm:px-6 sm:py-12 lg:px-8 lg:py-16"
      >
        <div
          aria-hidden="true"
          className="bg-campus-grid pointer-events-none absolute inset-0 opacity-60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-blue-500/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl"
        />

        <div className="relative flex w-full min-w-0 flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div className="min-w-0 max-w-3xl space-y-4">
            <div className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-blue-400/40 bg-blue-900/60 px-3 py-1 text-xs font-semibold text-blue-100 backdrop-blur-md sm:text-sm">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0">Campus-Wide Smart Lost &amp; Found Recovery</span>
            </div>

            <h1
              id="hero-heading"
              className="break-words text-2xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl"
            >
              Reuniting Lost Belongings with Smart AI Matching
            </h1>

            <p className="text-sm text-slate-200 sm:text-base lg:text-lg">
              Report a lost or found item with photos, timestamps, and campus locations. FindGuard
              AI matches reports automatically, protects private item cues, and verifies ownership
              before issuing a pickup code.
            </p>

            <div className="flex w-full flex-col gap-3 pt-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => onOpenReport('LOST')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-slate-100 sm:w-auto"
              >
                <PlusCircle className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                <span>Report Lost Item</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenReport('FOUND')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-500 sm:w-auto"
              >
                <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Report Found Item</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/browse')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-400/60 bg-slate-900/40 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-slate-800 sm:w-auto"
              >
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Explore Directory</span>
              </button>
            </div>
          </div>

          <div className="grid w-full min-w-0 grid-cols-2 gap-3 sm:max-w-sm lg:w-80 lg:shrink-0">
            <div className="min-w-0 rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-md">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-200">
                Active Matches
              </p>
              <p className="mt-1 text-2xl font-extrabold text-white">
                {pipelineMetrics.matchesFlagged}
              </p>
            </div>
            <div className="min-w-0 rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-md">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-200">
                Verified Items
              </p>
              <p className="mt-1 text-2xl font-extrabold text-white">
                {pipelineMetrics.verifiedRecoveries}
              </p>
            </div>
            <div className="col-span-2 min-w-0 rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-md">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-200">
                Privacy Guarantee
              </p>
              <p className="mt-1 text-xs text-slate-100">
                Private distinguishing details remain hidden from public listings until ownership is
                verified.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="w-full max-w-full space-y-10 px-4 pb-8 sm:px-6 lg:px-8">
        <MetricsBar
          openReports={pipelineMetrics.openReports}
          matchesFlagged={pipelineMetrics.matchesFlagged}
          verifiedRecoveries={pipelineMetrics.verifiedRecoveries}
          avgLatencyMs={pipelineMetrics.avgLatencyMs}
        />

        {/* How FindGuard Works */}
        <section aria-labelledby="how-works-heading" className="w-full min-w-0 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="min-w-0">
              <h2
                id="how-works-heading"
                className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100"
              >
                How FindGuard Works
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Automated visual matching and private ownership verification built for campus safety.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/how-it-works')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300"
            >
              <span>See Full Recovery Guide</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {CAPABILITY_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.name}
                  className="flex min-w-0 flex-col rounded-xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 dark:border-slate-700/80 dark:bg-slate-900/90"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.accent}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {card.badge}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
                    {card.name}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    {card.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Featured Smart Matches */}
        {featuredMatches.length > 0 && (
          <section aria-labelledby="featured-matches-heading" className="w-full min-w-0 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="min-w-0">
                <h2
                  id="featured-matches-heading"
                  className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100"
                >
                  Featured Smart Matches Ready for Verification
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Flagged across photo similarity, description, campus zone, and timing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/matches')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300"
              >
                <span>View All Smart Matches</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>

            <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-2">
              {featuredMatches.map((match) => (
                <article
                  key={match.id}
                  className="flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-amber-200/90 bg-white/90 p-5 shadow-sm backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 dark:border-amber-800/80 dark:bg-slate-900/90"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{Math.round(match.total_score * 100)}% Match Confidence</span>
                      </span>
                      <h3 className="mt-2 break-words text-base font-bold text-slate-900 dark:text-slate-100">
                        {match.lost_item.title} &harr; {match.found_item.title}
                      </h3>
                    </div>
                    <span className="shrink-0 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {match.status}
                    </span>
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-300">{match.rationale}</p>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Visual {Math.round(match.visual_score * 100)}% &bull; Text{' '}
                      {Math.round(match.text_score * 100)}% &bull; Location{' '}
                      {Math.round(match.location_score * 100)}% &bull; Time{' '}
                      {Math.round(match.time_score * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectItem(match.found_item)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Verify Ownership</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Recent Campus Reports & Hotspot Filter Preview */}
        <section aria-labelledby="recent-reports-heading" className="w-full min-w-0 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="min-w-0">
              <h2
                id="recent-reports-heading"
                className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100"
              >
                Recent Campus Reports
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Browse by campus hotspot or explore the full directory.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/browse')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <span>View Full Directory</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <CampusHotspots
            activeQuery=""
            zoneCounts={zoneCounts}
            totalCount={totalCatalogCount}
            onSelectHotspot={onSelectHotspot}
          />

          <div className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recentItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                matchCount={matchCountsByItemId[item.id] ?? 0}
                onInspect={onInspectItem}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
