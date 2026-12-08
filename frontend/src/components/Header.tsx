import { Bell, LogIn, LogOut, Menu, Moon, PlusCircle, ShieldCheck, Sun, User, X } from 'lucide-react';
import { useState, type MouseEvent, type RefObject } from 'react';
import type { ThemeMode } from '../hooks/useTheme';
import type { AppRoute, UserPublic } from '../types';

interface HeaderProps {
  activeRoute: AppRoute;
  pendingMatchCount: number;
  unreadCount: number;
  theme: ThemeMode;
  user: UserPublic | null;
  onNavigate: (route: AppRoute) => void;
  onToggleTheme: () => void;
  onOpenReport: () => void;
  onOpenNotifications: () => void;
  onLogout: () => void;
  reportButtonRef: RefObject<HTMLButtonElement>;
  notificationsButtonRef: RefObject<HTMLButtonElement>;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string }> = [
  { route: "/", label: "Home" },
  { route: "/browse", label: "Browse Directory" },
  { route: "/matches", label: "Smart Matches" },
  { route: "/how-it-works", label: "How It Works" },
];

export function Header({
  activeRoute,
  pendingMatchCount,
  unreadCount,
  theme,
  user,
  onNavigate,
  onToggleTheme,
  onOpenReport,
  onOpenNotifications,
  onLogout,
  reportButtonRef,
  notificationsButtonRef,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isDark = theme === "dark";

  const handleLinkClick = (
    event: MouseEvent<HTMLAnchorElement>,
    route: AppRoute,
  ) => {
    event.preventDefault();
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full max-w-full border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="flex w-full max-w-full items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-4 lg:flex-initial lg:gap-6">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, "/")}
            className="flex min-w-0 items-center gap-2.5 rounded-lg sm:gap-3"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm sm:h-10 sm:w-10 dark:bg-blue-600">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="block truncate font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-slate-100">
                FindGuard AI
              </span>
              <p className="hidden truncate text-xs text-slate-600 sm:block dark:text-slate-300">
                Campus Lost &amp; Found Portal
              </p>
            </div>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeRoute === item.route;
              return (
                <a
                  key={item.route}
                  href={item.route}
                  onClick={(e) => handleLinkClick(e, item.route)}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive
                      ? "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.route === "/matches" && pendingMatchCount > 0 && (
                    <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-amber-600 px-1.5 py-0.5 text-[11px] font-bold text-white dark:bg-amber-400 dark:text-slate-950">
                      {pendingMatchCount}
                    </span>
                  )}
                </a>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={isDark}
            aria-label={
              isDark ? "Switch to light theme" : "Switch to dark theme"
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white p-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-700 sm:px-2.5 sm:py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:focus-visible:ring-blue-400"
          >
            {isDark ? (
              <>
                <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span className="hidden xl:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-slate-700" aria-hidden="true" />
                <span className="hidden xl:inline">Dark</span>
              </>
            )}
          </button>

          <button
            ref={notificationsButtonRef}
            type="button"
            onClick={onOpenNotifications}
            aria-label={`Open notifications drawer, ${unreadCount} unread alerts`}
            className="relative inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white p-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:px-3 sm:py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Bell
              className="h-4 w-4 text-slate-700 dark:text-slate-200"
              aria-hidden="true"
            />
            <span className="hidden md:inline">Alerts</span>
            {unreadCount > 0 && (
              <span className="inline-flex min-w-[1.15rem] items-center justify-center rounded-full bg-blue-700 px-1 py-0.5 text-[10px] font-bold text-white sm:min-w-[1.25rem] sm:px-1.5 sm:text-xs dark:bg-blue-500">
                {unreadCount}
              </span>
            )}
          </button>

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                <User className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                <span className="max-w-[8rem] truncate">{user.full_name}</span>
              </span>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <a
              href="/login"
              onClick={(e) => handleLinkClick(e, '/login')}
              aria-current={activeRoute === '/login' ? 'page' : undefined}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Sign In</span>
            </a>
          )}

          <button
            ref={reportButtonRef}
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-2.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-800 sm:px-3.5 sm:text-sm dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Report Item</span>
            <span className="sm:hidden">Report</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-menu"
            aria-label="Toggle navigation menu"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-slate-800 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeRoute === item.route;
              return (
                <a
                  key={item.route}
                  href={item.route}
                  onClick={(e) => handleLinkClick(e, item.route)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-semibold ${
                    isActive
                      ? "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.route === "/matches" && pendingMatchCount > 0 && (
                    <span className="rounded-full bg-amber-600 px-2 py-0.5 text-xs font-bold text-white dark:bg-amber-400 dark:text-slate-950">
                      {pendingMatchCount}
                    </span>
                  )}
                </a>
              );
            })}

            <div className="mt-2 border-t border-slate-200 pt-2 dark:border-slate-800">
              {user ? (
                <div className="flex items-center justify-between px-3 py-1.5">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Signed in as {user.full_name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onLogout();
                      setMobileMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-200"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <a
                  href="/login"
                  onClick={(e) => handleLinkClick(e, '/login')}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Sign In / Create Account</span>
                </a>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
