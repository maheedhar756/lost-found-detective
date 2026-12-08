export type ReportType = 'LOST' | 'FOUND';
export type AppRoute = '/' | '/browse' | '/matches' | '/how-it-works' | '/login';
export type ItemStatus = 'OPEN' | 'MATCHED' | 'VERIFIED' | 'RECOVERED';
export type VerificationVerdict = 'PENDING' | 'VERIFIED' | 'NEEDS_REVIEW' | 'REJECTED';

export interface ItemPublic {
  id: string;
  report_type: ReportType;
  status: ItemStatus;
  title: string;
  description: string;
  category: string;
  location_name: string;
  location_zone: string;
  event_time: string;
  contact_hint: string;
  image_url: string | null;
  vision_colors: string[];
  vision_brand: string | null;
  vision_visible_features: string[];
  private_distinguishing_marks: string[] | null;
  alt_text: string;
  vision_source: string;
  created_at: string;
  updated_at: string;
}

export interface AgentTracePublic {
  id: string;
  trace_group_id: string;
  item_id: string | null;
  match_id: string | null;
  agent_name: string;
  step_order: number;
  status: string;
  input_summary: Record<string, unknown>;
  output_summary: Record<string, unknown>;
  confidence: number | null;
  duration_ms: number;
  created_at: string;
}

export interface MatchSummaryForItem {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  visual_score: number;
  text_score: number;
  location_score: number;
  time_score: number;
  total_score: number;
  rationale: string;
  status: string;
  counterpart_item: ItemPublic;
  created_at: string;
}

export interface MatchPublic {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  visual_score: number;
  text_score: number;
  location_score: number;
  time_score: number;
  total_score: number;
  rationale: string;
  status: string;
  lost_item: ItemPublic;
  found_item: ItemPublic;
  created_at: string;
}

export interface ItemListResponse {
  items: ItemPublic[];
  total: number;
  limit: number;
  offset: number;
}

export interface ItemDetailResponse {
  item: ItemPublic;
  matches: MatchSummaryForItem[];
  traces: AgentTracePublic[];
}

export interface ItemCreateResponse {
  item: ItemPublic;
  matches: MatchSummaryForItem[];
  traces: AgentTracePublic[];
}

export interface MatchListResponse {
  matches: MatchPublic[];
  total: number;
  limit: number;
  offset: number;
}

export interface VerificationQuestion {
  id: string;
  prompt: string;
  aspect: string;
}

export interface VerificationStartResponse {
  claim_id: string;
  match_id: string;
  questions: VerificationQuestion[];
  attempts_remaining: number;
  verdict: VerificationVerdict;
  handover_code: string | null;
}

export interface VerificationSubmitResponse {
  claim_id: string;
  match_id: string;
  verdict: VerificationVerdict;
  confidence_score: number;
  attempts_remaining: number;
  evaluation_notes: string;
  handover_code: string | null;
}

export interface NotificationPublic {
  id: string;
  item_id: string | null;
  match_id: string | null;
  recipient_handle: string;
  event_type: string;
  title: string;
  message: string;
  handover_code: string | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationListResponse {
  notifications: NotificationPublic[];
  unread_count: number;
  total: number;
  limit: number;
  offset: number;
}

export interface ItemRecoverResponse {
  item: ItemPublic;
  message: string;
}

export interface HealthResponse {
  status: string;
  db_ok: boolean;
  gemini_configured: boolean;
  firebase_configured?: boolean;
}

export interface UserPublic {
  id: string;
  full_name: string;
  email: string;
  campus_id: string | null;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: 'bearer';
  user: UserPublic;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  campus_id?: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}
