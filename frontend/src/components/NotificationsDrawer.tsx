import { BellRing, Check, KeyRound, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { NotificationPublic } from '../types';

interface NotificationsDrawerProps {
  isOpen: boolean;
  notifications: NotificationPublic[];
  onClose: () => void;
  onMarkRead: (notificationId: string) => void;
}

export function NotificationsDrawer({
  isOpen,
  notifications,
  onClose,
  onMarkRead,
}: NotificationsDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/55 dark:bg-black/70"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="notifications-drawer-title"
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <BellRing className="h-5 w-5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <h2
              id="notifications-drawer-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              Recovery Alerts
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close notifications drawer"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-5">
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-300">No alerts dispatched yet.</p>
          ) : (
            notifications.map((alert) => (
              <article
                key={alert.id}
                className={`rounded-xl border p-4 transition ${
                  alert.is_read
                    ? 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                    : 'border-blue-300 bg-blue-50/60 shadow-sm dark:border-blue-700 dark:bg-blue-950/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {alert.title}
                  </h3>
                  {!alert.is_read && (
                    <span className="shrink-0 rounded-full bg-blue-700 px-2 py-0.5 text-[10px] font-bold uppercase text-white dark:bg-blue-500">
                      New
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{alert.message}</p>
                {alert.handover_code && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Code: {alert.handover_code}</span>
                  </p>
                )}
                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{new Date(alert.created_at).toLocaleString()}</span>
                  {!alert.is_read && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(alert.id)}
                      className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline dark:text-blue-300"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mark as read</span>
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
