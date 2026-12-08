import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { apiClient } from '../api/client';
import { ReportModal } from '../components/ReportModal';
import type { ItemCreateResponse } from '../types';

describe('ReportModal accessibility and submission', () => {
  it('binds validation errors with aria-invalid and aria-describedby', async () => {
    const user = userEvent.setup();
    render(
      <ReportModal
        isOpen={true}
        onClose={vi.fn()}
        onCreated={vi.fn()}
        onInspectMatch={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /submit report/i }));

    const titleInput = screen.getByLabelText(/item title/i);
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');
    expect(titleInput).toHaveAttribute('aria-describedby', 'error-report-title');
    expect(screen.getByText(/please enter an item title/i)).toBeInTheDocument();
  });

  it('submits valid form data and announces instant match discovery', async () => {
    const user = userEvent.setup();
    const mockResponse: ItemCreateResponse = {
      item: {
        id: 'new-1',
        report_type: 'LOST',
        status: 'MATCHED',
        title: 'Blue Wireless Headphones',
        description: 'Lost near Library with gold sticker.',
        category: 'Electronics',
        location_name: 'Main Library',
        location_zone: 'Library',
        event_time: '2026-12-08T10:00:00Z',
        contact_hint: 'al***@campus.edu',
        image_url: null,
        vision_colors: ['blue'],
        vision_brand: 'Sony',
        vision_visible_features: ['blue finish'],
        private_distinguishing_marks: null,
        alt_text: 'Blue Sony Headphones',
        vision_source: 'fallback',
        created_at: '2026-12-08T10:00:00Z',
        updated_at: '2026-12-08T10:00:00Z',
      },
      matches: [
        {
          id: 'm-1',
          lost_item_id: 'new-1',
          found_item_id: 'f-1',
          visual_score: 0.85,
          text_score: 0.8,
          location_score: 1.0,
          time_score: 0.9,
          total_score: 0.87,
          rationale: 'Matched headphones',
          status: 'PENDING',
          counterpart_item: {
            id: 'f-1',
            report_type: 'FOUND',
            status: 'MATCHED',
            title: 'Blue Headphones',
            description: 'Found at Library',
            category: 'Electronics',
            location_name: 'Main Library',
            location_zone: 'Library',
            event_time: '2026-12-08T10:30:00Z',
            contact_hint: 'de***@campus.edu',
            image_url: null,
            vision_colors: ['blue'],
            vision_brand: 'Sony',
            vision_visible_features: ['blue finish'],
            private_distinguishing_marks: null,
            alt_text: 'Blue Headphones',
            vision_source: 'fallback',
            created_at: '2026-12-08T10:30:00Z',
            updated_at: '2026-12-08T10:30:00Z',
          },
          created_at: '2026-12-08T10:30:00Z',
        },
      ],
      traces: [],
    };

    vi.spyOn(apiClient, 'createItem').mockResolvedValue(mockResponse);
    const onCreated = vi.fn();

    render(
      <ReportModal
        isOpen={true}
        onClose={vi.fn()}
        onCreated={onCreated}
        onInspectMatch={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText(/item title/i), 'Blue Wireless Headphones');
    await user.type(
      screen.getByLabelText(/description & private distinguishing cues/i),
      'Lost near Library with gold sticker.',
    );
    await user.type(screen.getByLabelText(/specific location/i), 'Main Library');
    await user.type(screen.getByLabelText(/contact email or handle/i), 'alex@campus.edu');

    await user.click(screen.getByRole('button', { name: /submit report/i }));

    await waitFor(() => {
      expect(screen.getByText(/report recorded: blue wireless headphones/i)).toBeInTheDocument();
    });
    expect(onCreated).toHaveBeenCalledWith(mockResponse);
    expect(
      screen.getByRole('button', { name: /inspect match & verify ownership/i }),
    ).toBeInTheDocument();
  });

  it('autofills realistic sample found item with one click', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<svg xmlns="http://www.w3.org/2000/svg"></svg>', { status: 200 }),
    );

    render(
      <ReportModal
        isOpen={true}
        onClose={vi.fn()}
        onCreated={vi.fn()}
        onInspectMatch={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /fill sample found item/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/item title/i)).toHaveValue('Navy Herschel Canvas Backpack');
    });
    expect(screen.getByRole('radio', { name: /i found an item/i })).toBeChecked();
    expect(screen.getByAltText(/uploaded item preview/i)).toBeInTheDocument();
  });

  it('closes when Escape is pressed', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <ReportModal
        isOpen={true}
        onClose={onClose}
        onCreated={vi.fn()}
        onInspectMatch={vi.fn()}
      />,
    );

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
