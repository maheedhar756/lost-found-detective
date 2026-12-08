import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import { apiClient } from '../api/client';
import type { ItemPublic, NotificationPublic } from '../types';

const SAMPLE_ITEMS: ItemPublic[] = [
  {
    id: 'item-1',
    report_type: 'LOST',
    status: 'MATCHED',
    title: 'Navy Herschel Canvas Backpack',
    description: 'Lost near Main Library 2nd floor.',
    category: 'Bags',
    location_name: 'Main Library 2nd Floor',
    location_zone: 'Library',
    event_time: '2026-12-08T08:00:00Z',
    contact_hint: 'mr***@campus.edu',
    image_url: '/api/v1/seed-assets/navy_backpack.svg',
    vision_colors: ['navy', 'blue'],
    vision_brand: 'Herschel',
    vision_visible_features: ['canvas backpack', 'brass zipper'],
    private_distinguishing_marks: null,
    alt_text: 'Navy Herschel canvas backpack with front pocket',
    vision_source: 'seed',
    created_at: '2026-12-08T08:05:00Z',
    updated_at: '2026-12-08T08:05:00Z',
  },
];

const SAMPLE_NOTIFICATIONS: NotificationPublic[] = [
  {
    id: 'notif-1',
    item_id: 'item-1',
    match_id: 'match-1',
    recipient_handle: 'mrivera@campus.edu',
    event_type: 'MATCH_FOUND',
    title: 'Potential match found (89%)',
    message: 'Your backpack matched a found daypack near Main Library.',
    handover_code: null,
    is_read: false,
    created_at: '2026-12-08T09:00:00Z',
  },
];

describe('App dashboard and accessibility landmarks', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'getHealth').mockResolvedValue({
      status: 'ok',
      db_ok: true,
      gemini_configured: false,
    });
    vi.spyOn(apiClient, 'listItems').mockResolvedValue({
      items: SAMPLE_ITEMS,
      total: 1,
      limit: 9,
      offset: 0,
    });
    vi.spyOn(apiClient, 'listMatches').mockResolvedValue({
      matches: [
        {
          id: 'match-1',
          lost_item_id: 'item-1',
          found_item_id: 'item-2',
          visual_score: 0.9,
          text_score: 0.85,
          location_score: 0.85,
          time_score: 0.95,
          total_score: 0.89,
          rationale: 'Matched backpack pair',
          status: 'PENDING',
          lost_item: SAMPLE_ITEMS[0],
          found_item: SAMPLE_ITEMS[0],
          created_at: '2026-12-08T09:00:00Z',
        },
      ],
      total: 1,
      limit: 50,
      offset: 0,
    });
    vi.spyOn(apiClient, 'listNotifications').mockResolvedValue({
      notifications: SAMPLE_NOTIFICATIONS,
      unread_count: 1,
      total: 1,
      limit: 25,
      offset: 0,
    });
  });

  it('renders semantic landmarks, skip link, seeded item alt text, and unread alerts badge', async () => {
    render(<App />);

    expect(screen.getByRole('link', { name: /skip to main content/i })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /primary actions/i })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Navy Herschel Canvas Backpack')).toBeInTheDocument();
    });

    expect(
      screen.getByAltText('Navy Herschel canvas backpack with front pocket'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /open notifications drawer, 1 unread alerts/i }),
    ).toBeInTheDocument();
  });

  it('re-queries listItems when search input changes', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Navy Herschel Canvas Backpack')).toBeInTheDocument();
    });

    const searchBox = screen.getByLabelText(/search items/i);
    await user.type(searchBox, 'Herschel');

    await waitFor(() => {
      expect(apiClient.listItems).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'Herschel' }),
      );
    });
  });
});
