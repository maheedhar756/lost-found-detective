import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { NotificationsDrawer } from '../components/NotificationsDrawer';
import type { NotificationPublic } from '../types';

const ALERTS: NotificationPublic[] = [
  {
    id: 'n-1',
    item_id: 'i-1',
    match_id: 'm-1',
    recipient_handle: 'mrivera@campus.edu',
    event_type: 'VERIFICATION_PASSED',
    title: 'Ownership Verified — Pickup Code Issued',
    message: 'Present your handover code at the Main Library desk.',
    handover_code: 'X4R8T2',
    is_read: false,
    created_at: '2026-12-08T10:00:00Z',
  },
];

describe('NotificationsDrawer', () => {
  it('renders live alerts with handover code, marks read, and closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onMarkRead = vi.fn();

    render(
      <NotificationsDrawer
        isOpen={true}
        notifications={ALERTS}
        onClose={onClose}
        onMarkRead={onMarkRead}
      />,
    );

    expect(screen.getByText(/ownership verified — pickup code issued/i)).toBeInTheDocument();
    expect(screen.getByText(/code: x4r8t2/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /mark as read/i }));
    expect(onMarkRead).toHaveBeenCalledWith('n-1');

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
