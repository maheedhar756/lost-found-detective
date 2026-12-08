import { Lock, ShieldCheck } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { AppRoute } from '../types';

interface FooterProps {
  apiHealthy: boolean;
  onNavigate: (route: AppRoute) => void;
}

const CAMPUS_ZONES = [
  'Library',
  'Student Union',
  'Engineering',
  'Science Quad',
  'Athletics',
  'Campus Core',
];

const NAV_LINKS: Array<{ route: AppRoute; label: string }> = [
  { route: '/', label: 'Home' },
  { route: '/browse', label: 'Browse Directory' },
  { route: '/matches', label: 'Smart Matches' },
  { route: '/how-it-works', label: 'How It Works' },
];

export function Footer({ apiHealthy, onNavigate }: FooterProps) {
  const handleLink = (event: MouseEvent<HTMLAnchorElement>, route: AppRoute) => {
    event.preventDefault();
    onNavigate(route);
  };

  return (
    <footer className="w-full max-w-full border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="grid w-full max-w-full grid-cols-1 gap-8 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <span className="text-base font-bold text-slate-900 dark:text-slate-100">
              FindGuard AI
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Campus Lost &amp; Found Portal helping students and staff reunite with belongings quickly and safely.
          </p>
        </div>

        <div className="min-w-0">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            Explore
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {NAV_LINKS.map((link) => (
              <li key={link.route}>
                <a
                  href={link.route}
                  onClick={(e) => handleLink(e, link.route)}
                  className="font-medium text-slate-700 hover:text-blue-700 hover:underline dark:text-slate-300 dark:hover:text-blue-300"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            Supported Campus Zones
          </h2>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {CAMPUS_ZONES.map((zone) => (
              <li
                key={zone}
                className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {zone}
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            Privacy &amp; Service Status
          </h2>
          <p className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>
              Private item details stay hidden from public listings until ownership is verified.
            </span>
          </p>
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                apiHealthy ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-rose-600 dark:bg-rose-400'
              }`}
              aria-hidden="true"
            />
            <span>{apiHealthy ? 'Service Online' : 'Service Unavailable'}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
