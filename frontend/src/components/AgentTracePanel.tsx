import { Activity, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { useState } from 'react';
import type { AgentTracePublic } from '../types';

interface AgentTracePanelProps {
  traces: AgentTracePublic[];
  defaultExpanded?: boolean;
}

export function AgentTracePanel({ traces, defaultExpanded = false }: AgentTracePanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-900 hover:bg-slate-100"
      >
        <span className="inline-flex items-center gap-2">
          <Activity className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <span>Agent Activity Trace ({traces.length} steps)</span>
        </span>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-slate-600" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-600" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-slate-200 p-4">
          {traces.length === 0 ? (
            <p className="text-sm text-slate-600">No agent execution traces recorded yet.</p>
          ) : (
            <ol className="space-y-3">
              {traces.map((trace) => (
                <li
                  key={trace.id}
                  className="rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-900">
                        {trace.step_order}
                      </span>
                      <span className="font-bold text-slate-900">{trace.agent_name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          trace.status === 'SUCCESS'
                            ? 'bg-emerald-100 text-emerald-900'
                            : trace.status === 'FALLBACK'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-rose-100 text-rose-900'
                        }`}
                      >
                        {trace.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-600">
                      {trace.confidence !== null && (
                        <span>Confidence: {Math.round(trace.confidence * 100)}%</span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {trace.duration_ms} ms
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded bg-slate-50 p-2">
                      <span className="font-semibold text-slate-700">Input: </span>
                      <code className="break-all text-slate-700">
                        {JSON.stringify(trace.input_summary)}
                      </code>
                    </div>
                    <div className="rounded bg-slate-50 p-2">
                      <span className="font-semibold text-slate-700">Output: </span>
                      <code className="break-all text-slate-700">
                        {JSON.stringify(trace.output_summary)}
                      </code>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
