import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from './api/client';
import type { FilterState } from './components/FilterBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { MatchVerifyModal } from './components/MatchVerifyModal';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { ReportModal } from './components/ReportModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useTheme } from './hooks/useTheme';
import { BrowsePage } from './pages/BrowsePage';
import { HomePage } from './pages/HomePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { LoginPage } from './pages/LoginPage';
import { MatchesPage } from './pages/MatchesPage';
import type {
  AgentTracePublic,
  AppRoute,
  ItemCreateResponse,
  ItemPublic,
  MatchPublic,
  NotificationPublic,
  ReportType,
} from "./types";

const PAGE_LIMIT = 12;

const INITIAL_FILTERS: FilterState = {
  q: "",
  reportType: "",
  status: "",
  category: "",
};

type PendingAuthAction =
  | { route: AppRoute; action: 'report'; reportType: ReportType }
  | { route: AppRoute; action: 'verify'; item: ItemPublic }
  | null;

function normalizeRoute(pathname: string): AppRoute {
  if (
    pathname === '/browse' ||
    pathname === '/matches' ||
    pathname === '/how-it-works' ||
    pathname === '/login'
  ) {
    return pathname;
  }
  return "/";
}

function AppShell() {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();

  const [activeRoute, setActiveRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined"
      ? normalizeRoute(window.location.pathname)
      : "/",
  );
  const [items, setItems] = useState<ItemPublic[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [offset, setOffset] = useState(0);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [isLoading, setIsLoading] = useState(true);
  const [apiHealthy, setApiHealthy] = useState(true);

  const [matches, setMatches] = useState<MatchPublic[]>([]);
  const [traces, setTraces] = useState<AgentTracePublic[]>([]);
  const [matchCountsByItemId, setMatchCountsByItemId] = useState<
    Record<string, number>
  >({});
  const [zoneCounts, setZoneCounts] = useState<Record<string, number>>({});
  const [totalCatalogCount, setTotalCatalogCount] = useState(0);

  const [notifications, setNotifications] = useState<NotificationPublic[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveStatusMessage, setLiveStatusMessage] = useState("");
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [pendingAuthAction, setPendingAuthAction] = useState<PendingAuthAction>(null);
  const [pipelineMetrics, setPipelineMetrics] = useState({
    openReports: 0,
    matchesFlagged: 0,
    verifiedRecoveries: 0,
    avgLatencyMs: 0,
  });

  const [reportOpen, setReportOpen] = useState(false);
  const [reportInitialType, setReportInitialType] =
    useState<ReportType>("LOST");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ItemPublic | null>(null);

  const reportBtnRef = useRef<HTMLButtonElement | null>(null);
  const notifBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      setActiveRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback((route: AppRoute) => {
    if (typeof window !== "undefined" && window.location.pathname !== route) {
      window.history.pushState({}, "", route);
    }
    setActiveRoute(route);
    if (route !== '/login') {
      setAuthNotice(null);
    }
    if (
      typeof window !== "undefined" &&
      typeof window.scrollTo === "function"
    ) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [itemsRes, matchesRes, notifRes, healthRes, tracesRes] =
        await Promise.all([
          apiClient.listItems({
            limit: PAGE_LIMIT,
            offset,
            reportType: filters.reportType || undefined,
            status: filters.status || undefined,
            category: filters.category || undefined,
            q: filters.q || undefined,
          }),
          apiClient.listMatches({ limit: 50, offset: 0 }),
          apiClient.listNotifications(25, 0),
          apiClient.getHealth(),
          apiClient.listTraces({ limit: 50 }),
        ]);

      setItems(itemsRes.items);
      setTotalItems(itemsRes.total);
      setMatches(matchesRes.matches);
      setTraces(tracesRes.traces);
      setNotifications(notifRes.notifications);
      setUnreadCount(notifRes.unread_count);
      setApiHealthy(healthRes.db_ok);

      const isUnfiltered =
        !filters.q.trim() &&
        !filters.reportType &&
        !filters.status &&
        !filters.category &&
        offset === 0;
      if (isUnfiltered) {
        const nextZoneCounts: Record<string, number> = {};
        for (const item of itemsRes.items) {
          nextZoneCounts[item.location_zone] =
            (nextZoneCounts[item.location_zone] ?? 0) + 1;
        }
        setZoneCounts(nextZoneCounts);
        setTotalCatalogCount(itemsRes.total);
      }

      const openReports = itemsRes.items.filter(
        (i) => i.status === "OPEN",
      ).length;
      const verifiedRecoveries = itemsRes.items.filter(
        (i) => i.status === "VERIFIED" || i.status === "RECOVERED",
      ).length;
      const traceList = tracesRes.traces;
      const avgLatencyMs =
        traceList.length > 0
          ? Math.round(
              traceList.reduce((acc, trace) => acc + trace.duration_ms, 0) /
                traceList.length,
            )
          : 0;
      setPipelineMetrics({
        openReports,
        matchesFlagged: matchesRes.total,
        verifiedRecoveries,
        avgLatencyMs,
      });

      const counts: Record<string, number> = {};
      for (const match of matchesRes.matches) {
        counts[match.lost_item_id] = (counts[match.lost_item_id] ?? 0) + 1;
        counts[match.found_item_id] = (counts[match.found_item_id] ?? 0) + 1;
      }
      setMatchCountsByItemId(counts);
    } catch {
      setApiHealthy(false);
      setLiveStatusMessage(
        "Unable to reach FindGuard service. Please check your connection.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [filters, offset]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const handleFilterChange = (next: FilterState) => {
    setOffset(0);
    setFilters(next);
  };

  const handleSelectHotspotFromHome = (queryValue: string) => {
    setOffset(0);
    setFilters({ ...INITIAL_FILTERS, q: queryValue });
    navigate("/browse");
  };

  const handleOpenReport = (initialType: ReportType = "LOST") => {
    if (!user) {
      const msg = 'Please sign in to submit a Lost or Found report.';
      setAuthNotice(msg);
      setLiveStatusMessage(msg);
      setPendingAuthAction({
        route: activeRoute === '/login' ? '/' : activeRoute,
        action: 'report',
        reportType: initialType,
      });
      navigate('/login');
      return;
    }
    setReportInitialType(initialType);
    setReportOpen(true);
  };

  const handleInspectItem = (item: ItemPublic) => {
    const hasMatches = (matchCountsByItemId[item.id] ?? 0) > 0;
    if (!user && hasMatches) {
      const msg = 'Please sign in to verify ownership and unlock pickup codes.';
      setAuthNotice(msg);
      setLiveStatusMessage(msg);
      setPendingAuthAction({
        route: activeRoute === '/login' ? '/' : activeRoute,
        action: 'verify',
        item,
      });
      navigate('/login');
      return;
    }
    setSelectedItem(item);
  };

  const handleAuthSuccess = () => {
    const pending = pendingAuthAction;
    setPendingAuthAction(null);
    setAuthNotice(null);
    setLiveStatusMessage('Signed in successfully.');

    if (pending) {
      navigate(pending.route);
      if (pending.action === 'report') {
        setReportInitialType(pending.reportType);
        setReportOpen(true);
      } else if (pending.action === 'verify') {
        setSelectedItem(pending.item);
      }
    } else {
      navigate('/');
    }
  };

  const handleItemCreated = (result: ItemCreateResponse) => {
    const matchCount = result.matches.length;
    setLiveStatusMessage(
      matchCount > 0
        ? `Submitted ${result.item.title}. Found ${matchCount} potential match(es)!`
        : `Submitted ${result.item.title}. Monitoring for future matches.`,
    );
    void loadDashboardData();
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
    await apiClient.markNotificationRead(notificationId);
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, is_read: true } : n)),
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  const pendingMatchCount = matches.filter(
    (m) => m.status === "PENDING",
  ).length;

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-blue-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white dark:focus:bg-blue-500"
      >
        Skip to main content
      </a>

      <Header
        activeRoute={activeRoute}
        pendingMatchCount={pendingMatchCount}
        unreadCount={unreadCount}
        theme={theme}
        user={user}
        onNavigate={navigate}
        onToggleTheme={toggleTheme}
        onOpenReport={() => handleOpenReport("LOST")}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onLogout={() => {
          logout();
          setLiveStatusMessage('Signed out.');
        }}
        reportButtonRef={reportBtnRef}
        notificationsButtonRef={notifBtnRef}
      />

      <main id="main-content" className="w-full max-w-full min-w-0 flex-1">
        <div aria-live="polite" className="sr-only">
          {liveStatusMessage}
        </div>

        {activeRoute === "/" && (
          <HomePage
            items={items}
            matches={matches}
            matchCountsByItemId={matchCountsByItemId}
            zoneCounts={zoneCounts}
            totalCatalogCount={totalCatalogCount}
            pipelineMetrics={pipelineMetrics}
            onOpenReport={handleOpenReport}
            onNavigate={navigate}
            onSelectHotspot={handleSelectHotspotFromHome}
            onInspectItem={handleInspectItem}
          />
        )}

        {activeRoute === "/browse" && (
          <BrowsePage
            items={items}
            matchCountsByItemId={matchCountsByItemId}
            zoneCounts={zoneCounts}
            totalCatalogCount={totalCatalogCount}
            isLoading={isLoading}
            total={totalItems}
            limit={PAGE_LIMIT}
            offset={offset}
            filters={filters}
            onFilterChange={handleFilterChange}
            onResetFilters={() => handleFilterChange(INITIAL_FILTERS)}
            onPageChange={setOffset}
            onInspectItem={handleInspectItem}
            onOpenReport={handleOpenReport}
          />
        )}

        {activeRoute === "/matches" && (
          <MatchesPage
            matches={matches}
            isLoading={isLoading}
            onInspectItem={handleInspectItem}
          />
        )}

        {activeRoute === "/how-it-works" && (
          <HowItWorksPage traces={traces} onOpenReport={handleOpenReport} />
        )}

        {activeRoute === '/login' && (
          <LoginPage redirectNotice={authNotice} onSuccess={handleAuthSuccess} />
        )}
      </main>

      <Footer apiHealthy={apiHealthy} onNavigate={navigate} />

      <ReportModal
        isOpen={reportOpen}
        initialReportType={reportInitialType}
        defaultContactHandle={user?.email ?? ''}
        onClose={() => {
          setReportOpen(false);
          reportBtnRef.current?.focus();
        }}
        onCreated={handleItemCreated}
        onInspectMatch={(item) => handleInspectItem(item)}
      />

      <MatchVerifyModal
        item={selectedItem}
        defaultClaimantHandle={user?.email ?? ''}
        onClose={() => setSelectedItem(null)}
        onItemUpdated={() => {
          void loadDashboardData();
        }}
      />

      <NotificationsDrawer
        isOpen={notificationsOpen}
        notifications={notifications}
        onClose={() => {
          setNotificationsOpen(false);
          notifBtnRef.current?.focus();
        }}
        onMarkRead={(id) => {
          void handleMarkNotificationRead(id);
        }}
      />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

export default App;
