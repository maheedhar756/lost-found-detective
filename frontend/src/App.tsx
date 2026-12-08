import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from './api/client';
import { FilterBar, type FilterState } from './components/FilterBar';
import { Header } from './components/Header';
import { ItemFeed } from './components/ItemFeed';
import { MatchVerifyModal } from './components/MatchVerifyModal';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { ReportModal } from './components/ReportModal';
import type { ItemCreateResponse, ItemPublic, NotificationPublic } from './types';

const PAGE_LIMIT = 9;

const INITIAL_FILTERS: FilterState = {
  q: '',
  reportType: '',
  status: '',
  category: '',
};

export function App() {
  const [items, setItems] = useState<ItemPublic[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [offset, setOffset] = useState(0);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [isLoading, setIsLoading] = useState(true);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [matchCountsByItemId, setMatchCountsByItemId] = useState<Record<string, number>>({});

  const [notifications, setNotifications] = useState<NotificationPublic[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveStatusMessage, setLiveStatusMessage] = useState('');

  const [reportOpen, setReportOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ItemPublic | null>(null);

  const reportBtnRef = useRef<HTMLButtonElement | null>(null);
  const notifBtnRef = useRef<HTMLButtonElement | null>(null);

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [itemsRes, matchesRes, notifRes, healthRes] = await Promise.all([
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
      ]);

      setItems(itemsRes.items);
      setTotalItems(itemsRes.total);
      setNotifications(notifRes.notifications);
      setUnreadCount(notifRes.unread_count);
      setGeminiConfigured(healthRes.gemini_configured);

      const counts: Record<string, number> = {};
      for (const match of matchesRes.matches) {
        counts[match.lost_item_id] = (counts[match.lost_item_id] ?? 0) + 1;
        counts[match.found_item_id] = (counts[match.found_item_id] ?? 0) + 1;
      }
      setMatchCountsByItemId(counts);
    } catch {
      setLiveStatusMessage('Unable to reach FindGuard API. Check server status.');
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

  const handleItemCreated = (result: ItemCreateResponse) => {
    const matchCount = result.matches.length;
    setLiveStatusMessage(
      matchCount > 0
        ? `Submitted ${result.item.title}. Agents found ${matchCount} potential match(es)!`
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

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-blue-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <Header
        unreadCount={unreadCount}
        geminiConfigured={geminiConfigured}
        onOpenReport={() => setReportOpen(true)}
        onOpenNotifications={() => setNotificationsOpen(true)}
        reportButtonRef={reportBtnRef}
        notificationsButtonRef={notifBtnRef}
      />

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div aria-live="polite" className="sr-only">
          {liveStatusMessage}
        </div>

        <FilterBar
          filters={filters}
          totalItems={totalItems}
          onChange={handleFilterChange}
          onReset={() => handleFilterChange(INITIAL_FILTERS)}
        />

        <ItemFeed
          items={items}
          matchCountsByItemId={matchCountsByItemId}
          isLoading={isLoading}
          total={totalItems}
          limit={PAGE_LIMIT}
          offset={offset}
          onPageChange={setOffset}
          onInspectItem={setSelectedItem}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-600">
        FindGuard AI &bull; VisionAgent &rarr; MatcherAgent &rarr; VerifierAgent &rarr; NotifierAgent
      </footer>

      <ReportModal
        isOpen={reportOpen}
        onClose={() => {
          setReportOpen(false);
          reportBtnRef.current?.focus();
        }}
        onCreated={handleItemCreated}
        onInspectMatch={(item) => setSelectedItem(item)}
      />

      <MatchVerifyModal
        item={selectedItem}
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

export default App;
