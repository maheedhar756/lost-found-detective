import { CheckCircle2, ChevronDown, ChevronUp, ListChecks } from 'lucide-react';
import { useState } from 'react';
import type { AgentTracePublic } from '../types';

interface AgentTracePanelProps {
  traces: AgentTracePublic[];
  defaultExpanded?: boolean;
  heading?: string;
}

interface FormattedStep {
  title: string;
  description: string;
}

function formatTraceStep(trace: AgentTracePublic): FormattedStep {
  const input = trace.input_summary;
  const output = trace.output_summary;
  const confPct = trace.confidence !== null ? Math.round(trace.confidence * 100) : null;

  if (trace.agent_name === 'VisionAgent') {
    const category = typeof output.category === 'string' ? output.category : 'item';
    const colors = Array.isArray(output.colors)
      ? output.colors.filter((c): c is string => typeof c === 'string').slice(0, 3)
      : [];
    const colorText = colors.length > 0 ? ` (${colors.join(', ')})` : '';
    return {
      title: 'Photo & Details Indexed',
      description: `Extracted ${category.toLowerCase()} visual attributes${colorText}, category, and location metadata.`,
    };
  }

  if (trace.agent_name === 'MatcherAgent') {
    const matchesFound = typeof output.matches_found === 'number' ? output.matches_found : 0;
    if (matchesFound > 0) {
      const scoreText = confPct !== null ? `${confPct}% confidence` : 'high similarity';
      return {
        title: 'Cross-Campus Match Found',
        description: `Matched against open campus reports with ${scoreText}.`,
      };
    }
    return {
      title: 'Cross-Campus Search Completed',
      description: 'Checked active opposite-type reports across campus zones and timestamps.',
    };
  }

  if (trace.agent_name === 'VerifierAgent') {
    if (input.action === 'generate_questions') {
      const count = typeof output.question_count === 'number' ? output.question_count : 3;
      return {
        title: 'Ownership Verification',
        description: `${count} security questions generated from private item details.`,
      };
    }
    const verdict = typeof output.verdict === 'string' ? output.verdict : 'CHECKED';
    if (verdict === 'VERIFIED') {
      return {
        title: 'Ownership Verified',
        description:
          confPct !== null
            ? `Claimant answers confirmed ownership with ${confPct}% confidence.`
            : 'Claimant answers confirmed ownership.',
      };
    }
    return {
      title: 'Ownership Check Reviewed',
      description: 'Submitted answers did not meet verification threshold yet.',
    };
  }

  if (trace.agent_name === 'NotifierAgent') {
    if (output.handover_code_issued === true) {
      return {
        title: 'Owner Notified',
        description: 'Recovery alert dispatched with a 6-character pickup code.',
      };
    }
    if (output.new_status === 'RECOVERED') {
      return {
        title: 'Handover Completed',
        description: 'Pickup code confirmed and item marked as recovered.',
      };
    }
    return {
      title: 'Match Alert Sent',
      description: 'Notified item reporters about a potential cross-campus match.',
    };
  }

  return {
    title: 'Verification Step Completed',
    description: 'Processed report update in the recovery timeline.',
  };
}

export function AgentTracePanel({
  traces,
  defaultExpanded = false,
  heading = 'Recovery Timeline',
}: AgentTracePanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-900 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <span className="inline-flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          <span>
            {heading} ({traces.length} {traces.length === 1 ? 'step' : 'steps'})
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-slate-200 p-4 dark:border-slate-700">
          {traces.length === 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-300">
              No recovery steps recorded for this item yet.
            </p>
          ) : (
            <ol className="space-y-3">
              {traces.map((trace, idx) => {
                const formatted = formatTraceStep(trace);
                const isCompleted = trace.status !== 'FAILED';
                const stepNumber = idx + 1;

                return (
                  <li
                    key={trace.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <div className="flex items-start gap-3">
                      <CheckCircle2
                        className={`mt-0.5 h-5 w-5 shrink-0 ${
                          isCompleted
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {stepNumber}. {formatted.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {formatted.description}
                        </p>
                      </div>
                    </div>

                    {trace.confidence !== null && (
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                        {Math.round(trace.confidence * 100)}% confidence
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
