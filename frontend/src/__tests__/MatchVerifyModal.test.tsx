import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { apiClient } from '../api/client';
import { MatchVerifyModal } from '../components/MatchVerifyModal';
import type { ItemDetailResponse, ItemPublic } from '../types';

const LOST_ITEM: ItemPublic = {
  id: 'lost-1',
  report_type: 'LOST',
  status: 'MATCHED',
  title: 'Navy Herschel Backpack',
  description: 'Lost at library',
  category: 'Bags',
  location_name: 'Main Library',
  location_zone: 'Library',
  event_time: '2026-12-08T08:00:00Z',
  contact_hint: 'mr***@campus.edu',
  image_url: '/api/v1/seed-assets/navy_backpack.svg',
  vision_colors: ['navy'],
  vision_brand: 'Herschel',
  vision_visible_features: ['canvas', 'brass zipper'],
  private_distinguishing_marks: null,
  alt_text: 'Navy Herschel Backpack',
  vision_source: 'seed',
  created_at: '2026-12-08T08:00:00Z',
  updated_at: '2026-12-08T08:00:00Z',
};

const DETAIL_PAYLOAD: ItemDetailResponse = {
  item: LOST_ITEM,
  matches: [
    {
      id: 'match-1',
      lost_item_id: 'lost-1',
      found_item_id: 'found-1',
      visual_score: 0.92,
      text_score: 0.84,
      location_score: 0.85,
      time_score: 0.95,
      total_score: 0.89,
      rationale: 'Strong visual and location match near Main Library.',
      status: 'PENDING',
      counterpart_item: {
        ...LOST_ITEM,
        id: 'found-1',
        report_type: 'FOUND',
        title: 'Dark Blue Canvas Daypack',
      },
      created_at: '2026-12-08T09:00:00Z',
    },
  ],
  traces: [
    {
      id: 'trace-1',
      trace_group_id: 'group-1',
      item_id: 'lost-1',
      match_id: 'match-1',
      agent_name: 'MatcherAgent',
      step_order: 2,
      status: 'SUCCESS',
      input_summary: { threshold: 0.55 },
      output_summary: { matches_found: 1 },
      confidence: 0.89,
      duration_ms: 4,
      created_at: '2026-12-08T09:00:00Z',
    },
  ],
};

describe('MatchVerifyModal scores, agent trace, and verification flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'getItemDetail').mockResolvedValue(DETAIL_PAYLOAD);
  });

  it('renders 4-factor score bars, agent trace, and completes 3-question verification', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'startVerification').mockResolvedValue({
      claim_id: 'claim-1',
      match_id: 'match-1',
      questions: [
        { id: 'q1', prompt: 'What attachment is on the zipper?', aspect: 'Mark 1' },
        { id: 'q2', prompt: 'What mark is inside the front pouch?', aspect: 'Mark 2' },
        { id: 'q3', prompt: 'What name appears on the luggage tag?', aspect: 'Mark 3' },
      ],
      attempts_remaining: 3,
      verdict: 'PENDING',
      handover_code: null,
    });
    vi.spyOn(apiClient, 'submitVerification').mockResolvedValue({
      claim_id: 'claim-1',
      match_id: 'match-1',
      verdict: 'VERIFIED',
      confidence_score: 0.91,
      attempts_remaining: 2,
      evaluation_notes: 'Ownership verified across private marks.',
      handover_code: 'K9P4M2',
    });

    const onItemUpdated = vi.fn();
    render(
      <MatchVerifyModal
        item={LOST_ITEM}
        onClose={vi.fn()}
        onItemUpdated={onItemUpdated}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/89% match score/i)).toBeInTheDocument();
    });

    expect(screen.getByRole('progressbar', { name: /visual & tag similarity score/i })).toHaveAttribute(
      'aria-valuenow',
      '92',
    );
    expect(screen.getByText(/1\. cross-campus match found/i)).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/your campus email or handle/i),
      'mrivera@campus.edu',
    );
    await user.click(screen.getByRole('button', { name: /start ownership check/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/1\. what attachment is on the zipper\?/i)).toBeInTheDocument();
    });

    await user.type(
      screen.getByLabelText(/1\. what attachment is on the zipper\?/i),
      'Blue carabiner',
    );
    await user.type(
      screen.getByLabelText(/2\. what mark is inside the front pouch\?/i),
      'Ink stain',
    );
    await user.type(
      screen.getByLabelText(/3\. what name appears on the luggage tag\?/i),
      'M. Rivera',
    );
    await user.click(screen.getByRole('button', { name: /submit verification answers/i }));

    await waitFor(() => {
      expect(screen.getByText(/handover pickup code: k9p4m2/i)).toBeInTheDocument();
    });

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    await user.click(screen.getByRole('button', { name: /copy code/i }));
    expect(writeText).toHaveBeenCalledWith('K9P4M2');
    expect(screen.getByRole('button', { name: /copied/i })).toBeInTheDocument();
    expect(screen.getByText(/handover code k9p4m2 copied to clipboard/i)).toBeInTheDocument();
    expect(onItemUpdated).toHaveBeenCalled();
  });
});
