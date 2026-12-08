import { Bell, PlusCircle, ShieldCheck } from 'lucide-react';
import type { RefObject } from 'react';

interface HeaderProps {
  unreadCount: number;
  geminiConfigured: boolean;
  onOpenReport: () => void;
  onOpenNotifications: () => void;
  reportButtonRef: RefObject<HTMLButtonElement>;
  notificationsButtonRef: RefObject<HTMLButtonElement>;
}

export function Header({
  unreadCount,
  geminiConfigured,
  onOpenReport,
  onOpenNotifications,
  reportButtonRef,
  notificationsButtonRef,
}: HeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">FindGuard AI</h1>
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {geminiConfigured ? 'Gemini Vision Active' : 'Offline Agent Mode'}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              Multi-Agent Lost &amp; Found Detective &bull; Autonomous Matching &amp; Verification
            </p>
          </div>
        </div>

        <nav aria-label="Primary actions" className="flex items-center gap-3">
          <button
            ref={notificationsButtonRef}
            type="button"
            onClick={onOpenNotifications}
            aria-label={`Open notifications drawer, ${unreadCount} unread alerts`}
            className="relative inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            <Bell className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <span>Alerts</span>
            {unreadCount > 0 && (
              <span className="inline-flex min-w-[1.35rem] items-center justify-center rounded-full bg-blue-700 px-1.5 py-0.5 text-xs font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            ref={reportButtonRef}
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Report Lost / Found</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
