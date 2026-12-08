import { CheckCircle2, KeyRound, Lock, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiClient, ApiError } from '../api/client';
import type {
  ItemDetailResponse,
  ItemPublic,
  VerificationStartResponse,
  VerificationSubmitResponse,
} from '../types';
import { AgentTracePanel } from './AgentTracePanel';

interface MatchVerifyModalProps {
  item: ItemPublic | null;
  onClose: () => void;
  onItemUpdated: () => void;
}

interface ScoreBarProps {
  label: string;
  weight: string;
  score: number;
}

function ScoreBar({ label, weight, score }: ScoreBarProps) {
  const pct = Math.round(score * 100);
  return (
    <div>
      <div className="flex justify-between text-xs font-medium text-slate-700">
        <span>
          {label} <span className="text-slate-500">({weight})</span>
        </span>
        <span className="font-bold text-slate-900">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={`${label} score`}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200"
      >
        <div className="h-full rounded-full bg-blue-700 transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function MatchVerifyModal({ item, onClose, onItemUpdated }: MatchVerifyModalProps) {
  const [detail, setDetail] = useState<ItemDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [claimantHandle, setClaimantHandle] = useState('');
  const [handleError, setHandleError] = useState<string | null>(null);
  const [verificationChallenge, setVerificationChallenge] =
    useState<VerificationStartResponse | null>(null);
  const [answers, setAnswers] = useState<[string, string, string]>(['', '', '']);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<VerificationSubmitResponse | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);

  const [recoverCode, setRecoverCode] = useState('');
  const [recoverError, setRecoverError] = useState<string | null>(null);
  const [recoverMessage, setRecoverMessage] = useState<string | null>(null);

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!item) return;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, onClose]);

  useEffect(() => {
    if (!item) {
      setDetail(null);
      setVerificationChallenge(null);
      setSubmitResult(null);
      setAnswers(['', '', '']);
      setRecoverCode('');
      setRecoverMessage(null);
      return;
    }

    let active = true;
    setIsLoading(true);
    setLoadError(null);
    apiClient
      .getItemDetail(item.id)
      .then((res) => {
        if (!active) return;
        setDetail(res);
        setSelectedMatchId(res.matches[0]?.id ?? null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load item details.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [item]);

  if (!item) return null;

  const activeMatch =
    detail?.matches.find((m) => m.id === selectedMatchId) ?? detail?.matches[0] ?? null;

  const handleStartVerification = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeMatch) return;
    if (claimantHandle.trim().length < 2) {
      setHandleError('Enter your campus email or contact handle (at least 2 characters).');
      return;
    }

    setHandleError(null);
    setVerifyBusy(true);
    try {
      const challenge = await apiClient.startVerification(activeMatch.id, claimantHandle.trim());
      setVerificationChallenge(challenge);
      setSubmitResult(null);
    } catch (err) {
      setHandleError(err instanceof ApiError ? err.message : 'Could not start verification.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleSubmitAnswers = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeMatch || !verificationChallenge) return;
    if (answers.some((a) => a.trim().length === 0)) {
      setAnswerError('Please answer all 3 verification questions before submitting.');
      return;
    }

    setAnswerError(null);
    setVerifyBusy(true);
    try {
      const res = await apiClient.submitVerification(
        activeMatch.id,
        verificationChallenge.claim_id,
        answers.map((a) => a.trim()),
      );
      setSubmitResult(res);
      setVerificationChallenge((prev) =>
        prev ? { ...prev, attempts_remaining: res.attempts_remaining, verdict: res.verdict } : prev,
      );
      const refreshed = await apiClient.getItemDetail(item.id);
      setDetail(refreshed);
      onItemUpdated();
    } catch (err) {
      setAnswerError(err instanceof ApiError ? err.message : 'Verification submission failed.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleConfirmRecovery = async (event: FormEvent) => {
    event.preventDefault();
    if (!detail) return;
    if (recoverCode.trim().length < 6) {
      setRecoverError('Enter the 6-character handover code.');
      return;
    }
    setRecoverError(null);
    setVerifyBusy(true);
    try {
      const res = await apiClient.recoverItem(detail.item.id, recoverCode.trim());
      setRecoverMessage(res.message);
      const refreshed = await apiClient.getItemDetail(detail.item.id);
      setDetail(refreshed);
      onItemUpdated();
    } catch (err) {
      setRecoverError(err instanceof ApiError ? err.message : 'Handover confirmation failed.');
    } finally {
      setVerifyBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-modal-title"
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 id="match-modal-title" className="text-xl font-bold text-slate-900">
              {detail?.item.title ?? item.title}
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Status: <span className="font-semibold text-slate-900">{detail?.item.status ?? item.status}</span>{' '}
              &bull; {item.location_name} ({item.location_zone})
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close match and verification dialog"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div aria-live="polite" className="mt-5 space-y-5">
          {isLoading && <p className="text-sm text-slate-600">Loading match analysis and agent traces...</p>}
          {loadError && (
            <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
              {loadError}
            </div>
          )}

          {detail && (
            <>
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
                {detail.item.image_url && (
                  <img
                    src={detail.item.image_url}
                    alt={detail.item.alt_text}
                    className="h-36 w-full rounded-lg bg-white object-cover"
                  />
                )}
                <div className="space-y-2 sm:col-span-2">
                  <p className="text-sm text-slate-800">{detail.item.description}</p>
                  <p className="text-xs text-slate-600">
                    Contact Hint: <span className="font-semibold">{detail.item.contact_hint}</span>
                  </p>
                  {detail.item.private_distinguishing_marks ? (
                    <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-2.5 text-xs text-emerald-950">
                      <span className="font-bold">Verified Distinguishing Marks: </span>
                      {detail.item.private_distinguishing_marks.join(' • ')}
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-200/80 px-2.5 py-1 text-xs font-medium text-slate-700">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Private distinguishing marks hidden until ownership verification passes</span>
                    </div>
                  )}
                </div>
              </div>

              {activeMatch ? (
                <section aria-label="AI Match Breakdown" className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Matched Counterpart: {activeMatch.counterpart_item.title}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {activeMatch.counterpart_item.report_type} at{' '}
                        {activeMatch.counterpart_item.location_name}
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-900">
                      {Math.round(activeMatch.total_score * 100)}% Match Score
                    </span>
                  </div>

                  <p className="text-sm text-slate-800">{activeMatch.rationale}</p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <ScoreBar label="Visual & Tag Similarity" weight="35%" score={activeMatch.visual_score} />
                    <ScoreBar label="Text Description Similarity" weight="30%" score={activeMatch.text_score} />
                    <ScoreBar label="Campus Location Proximity" weight="20%" score={activeMatch.location_score} />
                    <ScoreBar label="Timestamp Plausibility" weight="15%" score={activeMatch.time_score} />
                  </div>

                  {/* Verification Flow */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                        <ShieldCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
                        <span>VerifierAgent Ownership Challenge</span>
                      </h4>
                      {verificationChallenge && (
                        <span className="text-xs font-semibold text-slate-700">
                          Attempts remaining: {verificationChallenge.attempts_remaining} / 3
                        </span>
                      )}
                    </div>

                    {!verificationChallenge ? (
                      <form onSubmit={handleStartVerification} className="mt-3 space-y-3">
                        <div>
                          <label
                            htmlFor="claimant-handle"
                            className="block text-xs font-semibold text-slate-800"
                          >
                            Your Campus Email or Handle to Begin 3-Question Verification
                          </label>
                          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                            <input
                              id="claimant-handle"
                              type="text"
                              value={claimantHandle}
                              onChange={(e) => setClaimantHandle(e.target.value)}
                              aria-invalid={Boolean(handleError)}
                              aria-describedby={handleError ? 'error-claimant-handle' : undefined}
                              placeholder="e.g., mrivera@campus.edu"
                              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                            />
                            <button
                              type="submit"
                              disabled={verifyBusy}
                              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                            >
                              {verifyBusy ? 'Generating...' : 'Start Ownership Check'}
                            </button>
                          </div>
                          {handleError && (
                            <p id="error-claimant-handle" className="mt-1 text-xs font-medium text-rose-700">
                              {handleError}
                            </p>
                          )}
                        </div>
                      </form>
                    ) : (
                      <form onSubmit={handleSubmitAnswers} className="mt-3 space-y-3">
                        {verificationChallenge.questions.map((q, idx) => (
                          <div key={q.id}>
                            <label
                              htmlFor={`verify-q-${idx}`}
                              className="block text-xs font-semibold text-slate-800"
                            >
                              {idx + 1}. {q.prompt}
                            </label>
                            <input
                              id={`verify-q-${idx}`}
                              type="text"
                              value={answers[idx]}
                              disabled={
                                verificationChallenge.verdict === 'VERIFIED' ||
                                verificationChallenge.attempts_remaining === 0
                              }
                              onChange={(e) => {
                                const next: [string, string, string] = [...answers] as [
                                  string,
                                  string,
                                  string,
                                ];
                                next[idx] = e.target.value;
                                setAnswers(next);
                              }}
                              aria-invalid={Boolean(answerError)}
                              aria-describedby={answerError ? 'error-verify-answers' : undefined}
                              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 disabled:bg-slate-100"
                            />
                          </div>
                        ))}

                        {answerError && (
                          <p id="error-verify-answers" className="text-xs font-medium text-rose-700">
                            {answerError}
                          </p>
                        )}

                        {submitResult && (
                          <div
                            role="status"
                            className={`rounded-lg border p-3 text-sm ${
                              submitResult.verdict === 'VERIFIED'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                                : 'border-amber-300 bg-amber-50 text-amber-950'
                            }`}
                          >
                            <div className="flex items-center gap-2 font-bold">
                              {submitResult.verdict === 'VERIFIED' ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                              ) : (
                                <ShieldAlert className="h-4 w-4 text-amber-700" aria-hidden="true" />
                              )}
                              <span>
                                Verdict: {submitResult.verdict} (
                                {Math.round(submitResult.confidence_score * 100)}%)
                              </span>
                            </div>
                            <p className="mt-1 text-xs">{submitResult.evaluation_notes}</p>
                            {submitResult.handover_code && (
                              <p className="mt-2 inline-flex items-center gap-2 rounded-md bg-white px-3 py-1.5 text-sm font-bold text-emerald-900 shadow-sm">
                                <KeyRound className="h-4 w-4" aria-hidden="true" />
                                <span>Handover Pickup Code: {submitResult.handover_code}</span>
                              </p>
                            )}
                          </div>
                        )}

                        {verificationChallenge.verdict !== 'VERIFIED' &&
                          verificationChallenge.attempts_remaining > 0 && (
                            <button
                              type="submit"
                              disabled={verifyBusy}
                              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                            >
                              {verifyBusy ? 'Evaluating Answers...' : 'Submit Verification Answers'}
                            </button>
                          )}
                      </form>
                    )}
                  </div>
                </section>
              ) : (
                <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                  No opposite-type matches have met the 55% threshold for this item yet.
                </p>
              )}

              {detail.item.status === 'VERIFIED' && (
                <form
                  onSubmit={handleConfirmRecovery}
                  className="rounded-xl border border-indigo-200 bg-indigo-50 p-4"
                >
                  <h3 className="text-sm font-bold text-indigo-950">Confirm Physical Handover</h3>
                  <p className="mt-0.5 text-xs text-indigo-900">
                    Enter the 6-character handover code issued by NotifierAgent to mark this item RECOVERED.
                  </p>
                  <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                    <label htmlFor="recover-code-input" className="sr-only">
                      Handover Pickup Code
                    </label>
                    <input
                      id="recover-code-input"
                      type="text"
                      value={recoverCode}
                      onChange={(e) => setRecoverCode(e.target.value.toUpperCase())}
                      placeholder="6-character code (e.g., A7K9P2)"
                      aria-invalid={Boolean(recoverError)}
                      aria-describedby={recoverError ? 'error-recover-code' : undefined}
                      className="flex-1 rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm uppercase text-slate-900"
                    />
                    <button
                      type="submit"
                      disabled={verifyBusy}
                      className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
                    >
                      Mark Recovered
                    </button>
                  </div>
                  {recoverError && (
                    <p id="error-recover-code" className="mt-1 text-xs font-medium text-rose-700">
                      {recoverError}
                    </p>
                  )}
                  {recoverMessage && (
                    <p className="mt-2 text-xs font-semibold text-emerald-900">{recoverMessage}</p>
                  )}
                </form>
              )}

              <AgentTracePanel traces={detail.traces} defaultExpanded={detail.traces.length > 0} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
