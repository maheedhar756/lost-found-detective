import type {
  AgentTracePublic,
  HealthResponse,
  ItemCreateResponse,
  ItemDetailResponse,
  ItemListResponse,
  ItemRecoverResponse,
  MatchListResponse,
  NotificationListResponse,
  NotificationPublic,
  VerificationStartResponse,
  VerificationSubmitResponse,
} from '../types';

const API_BASE = '/api/v1';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload.detail) {
        detail = payload.detail;
      }
    } catch {
      // Keep default detail message when body is non-JSON.
    }
    throw new ApiError(detail, response.status);
  }
  return (await response.json()) as T;
}

export interface ListItemsParams {
  limit?: number;
  offset?: number;
  reportType?: string;
  status?: string;
  category?: string;
  q?: string;
}

export const apiClient = {
  getHealth(): Promise<HealthResponse> {
    return requestJson<HealthResponse>(`${API_BASE}/health`);
  },

  listItems(params: ListItemsParams = {}): Promise<ItemListResponse> {
    const query = new URLSearchParams();
    if (params.limit !== undefined) query.set('limit', String(params.limit));
    if (params.offset !== undefined) query.set('offset', String(params.offset));
    if (params.reportType) query.set('report_type', params.reportType);
    if (params.status) query.set('status', params.status);
    if (params.category) query.set('category', params.category);
    if (params.q && params.q.trim()) query.set('q', params.q.trim());
    return requestJson<ItemListResponse>(`${API_BASE}/items?${query.toString()}`);
  },

  getItemDetail(itemId: string): Promise<ItemDetailResponse> {
    return requestJson<ItemDetailResponse>(`${API_BASE}/items/${encodeURIComponent(itemId)}`);
  },

  createItem(formData: FormData): Promise<ItemCreateResponse> {
    return requestJson<ItemCreateResponse>(`${API_BASE}/items`, {
      method: 'POST',
      body: formData,
    });
  },

  recoverItem(itemId: string, handoverCode: string): Promise<ItemRecoverResponse> {
    return requestJson<ItemRecoverResponse>(
      `${API_BASE}/items/${encodeURIComponent(itemId)}/recover`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handover_code: handoverCode }),
      },
    );
  },

  listMatches(params: { itemId?: string; limit?: number; offset?: number } = {}): Promise<MatchListResponse> {
    const query = new URLSearchParams();
    if (params.itemId) query.set('item_id', params.itemId);
    if (params.limit !== undefined) query.set('limit', String(params.limit));
    if (params.offset !== undefined) query.set('offset', String(params.offset));
    return requestJson<MatchListResponse>(`${API_BASE}/matches?${query.toString()}`);
  },

  startVerification(matchId: string, claimantHandle: string): Promise<VerificationStartResponse> {
    return requestJson<VerificationStartResponse>(
      `${API_BASE}/matches/${encodeURIComponent(matchId)}/verify/start`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claimant_handle: claimantHandle }),
      },
    );
  },

  submitVerification(
    matchId: string,
    claimId: string,
    answers: string[],
  ): Promise<VerificationSubmitResponse> {
    return requestJson<VerificationSubmitResponse>(
      `${API_BASE}/matches/${encodeURIComponent(matchId)}/verify/submit`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim_id: claimId, answers }),
      },
    );
  },

  listNotifications(limit = 20, offset = 0): Promise<NotificationListResponse> {
    return requestJson<NotificationListResponse>(
      `${API_BASE}/notifications?limit=${limit}&offset=${offset}`,
    );
  },

  markNotificationRead(notificationId: string): Promise<NotificationPublic> {
    return requestJson<NotificationPublic>(
      `${API_BASE}/notifications/${encodeURIComponent(notificationId)}/read`,
      { method: 'PATCH' },
    );
  },

  listTraces(params: { itemId?: string; matchId?: string; limit?: number } = {}): Promise<{
    traces: AgentTracePublic[];
    total: number;
  }> {
    const query = new URLSearchParams();
    if (params.itemId) query.set('item_id', params.itemId);
    if (params.matchId) query.set('match_id', params.matchId);
    if (params.limit !== undefined) query.set('limit', String(params.limit));
    return requestJson<{ traces: AgentTracePublic[]; total: number }>(
      `${API_BASE}/traces?${query.toString()}`,
    );
  },
};
