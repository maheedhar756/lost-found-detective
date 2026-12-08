import { KeyRound, ShieldCheck, Sparkles } from 'lucide-react';
import { EvidenceComparison } from '../components/EvidenceComparison';
import type { ItemPublic, MatchPublic } from '../types';

interface MatchesPageProps {
  matches: MatchPublic[];
  isLoading: boolean;
  onInspectItem: (item: ItemPublic) => void;
}

interface DimensionBarProps {
  label: string;
  weight: string;
  score: number;
}

function DimensionBar({ label, weight, score }: DimensionBarProps) {
  const pct = Math.round(score * 100);
  return (
    <div>
      <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
        <span>
          {label} <span className="text-slate-500 dark:text-slate-400">({weight})</span>
        </span>
        <span className="font-bold text-slate-900 dark:text-slate-100">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={`${label} score`}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
      >
        <div
          className="h-full rounded-full bg-blue-700 transition-all dark:bg-blue-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function MatchesPage({ matches, isLoading, onInspectItem }: MatchesPageProps) {
  return (
    <div className="w-full max-w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
          Smart Matches &amp; Ownership Verification
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Side-by-side evidence comparison across lost reports and found submissions. Answer 3
          security questions to unlock your pickup handover code.
        </p>
      </div>

      {isLoading ? (
        <p role="status" aria-live="polite" className="text-sm text-slate-600 dark:text-slate-300">
          Loading smart matches...
        </p>
      ) : matches.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <Sparkles className="mx-auto h-9 w-9 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-slate-100">
            No matches found yet
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            When a lost report aligns with a found submission, it will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {matches.map((match) => {
            const isVerified = match.status === 'VERIFIED' || match.found_item.status === 'VERIFIED';
            return (
              <article
                key={match.id}
                className="flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-slate-200/80 bg-white/95 p-5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{Math.round(match.total_score * 100)}% Overall Match</span>
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                      isVerified
                        ? 'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200'
                        : 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {match.status}
                  </span>
                </div>

                <EvidenceComparison
                  lostItem={match.lost_item}
                  foundItem={match.found_item}
                  totalScore={match.total_score}
                />

                <p className="text-sm text-slate-700 dark:text-slate-300">{match.rationale}</p>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <DimensionBar label="Visual" weight="35%" score={match.visual_score} />
                  <DimensionBar label="Text" weight="30%" score={match.text_score} />
                  <DimensionBar label="Location" weight="20%" score={match.location_score} />
                  <DimensionBar label="Time" weight="15%" score={match.time_score} />
                </div>

                <div className="flex justify-end border-t border-slate-200 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onInspectItem(match.found_item)}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                      isVerified
                        ? 'bg-indigo-700 text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500'
                        : 'bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                    }`}
                  >
                    {isVerified ? (
                      <>
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                        <span>Confirm Handover</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        <span>Verify Ownership</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
