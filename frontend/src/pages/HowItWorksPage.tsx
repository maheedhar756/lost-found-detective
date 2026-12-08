import { Camera, KeyRound, Lock, PlusCircle, ShieldCheck } from 'lucide-react';
import { AgentTracePanel } from '../components/AgentTracePanel';
import type { AgentTracePublic, ReportType } from '../types';

interface HowItWorksPageProps {
  traces: AgentTracePublic[];
  onOpenReport: (reportType: ReportType) => void;
}

const RECOVERY_STEPS = [
  {
    step: 'Step 1',
    title: 'Report Lost or Found',
    description:
      'Submit a photo, campus building, and distinguishing cues. Private details like inside-pocket items, tags, or scratches are stored securely and hidden from public view.',
    icon: Camera,
    accent: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  },
  {
    step: 'Step 2',
    title: 'Smart Match & Security Questions',
    description:
      'FindGuard compares photos, descriptions, campus proximity, and timestamps. When a match appears, the claimant answers 3 targeted security questions to prove ownership.',
    icon: ShieldCheck,
    accent: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  },
  {
    step: 'Step 3',
    title: 'Safe Handover Code',
    description:
      'Once verified, both parties receive an alert and a unique 6-character pickup code. Present the code at the campus desk or meeting point to complete the recovery.',
    icon: KeyRound,
    accent: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  },
];

export function HowItWorksPage({ traces, onOpenReport }: HowItWorksPageProps) {
  return (
    <div className="w-full max-w-full space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 max-w-3xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            How FindGuard Works
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Three simple, privacy-first steps from submitting a report to confirming safe return.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenReport('LOST')}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>Report an Item</span>
        </button>
      </div>

      <section aria-label="3-step recovery guide" className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {RECOVERY_STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.step}
              className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.accent}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {item.step}
                </span>
              </div>
              <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
                {item.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {item.description}
              </p>
            </article>
          );
        })}
      </section>

      <section
        aria-label="Privacy protection"
        className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Built-In Ownership &amp; Privacy Protection
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Distinguishing cues (such as serial digits, stickers, stains, or pocket contents) are
            never displayed publicly. Verification attempts are capped at 3 tries per claim to
            prevent guessing.
          </p>
        </div>
      </section>

      <section aria-labelledby="recent-activity-heading" className="space-y-3">
        <h2
          id="recent-activity-heading"
          className="text-xl font-bold text-slate-900 dark:text-slate-100"
        >
          Recent Recovery Activity
        </h2>
        <AgentTracePanel
          traces={traces}
          defaultExpanded={true}
          heading="Recent Recovery Activity"
        />
      </section>
    </div>
  );
}
