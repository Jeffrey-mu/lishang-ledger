import type {
  ApiErrorBody,
  ContactDetail,
  ContactSummary,
  DashboardResponse,
  GiftRecord,
  ReciprocityResponse,
  RecordsResponse,
} from '../../shared/types';
import type { Direction, Occasion, Relation } from '../../shared/options';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, message: string, code: string, fields?: Record<string, string>) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

type QueryValue = string | number | undefined | null;

function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, { ...init, headers });
  } catch {
    throw new ApiClientError(0, '连接不上本地服务，请确认服务正在运行后重试。', 'NETWORK_ERROR');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const errorBody = payload as ApiErrorBody | null;
    throw new ApiClientError(
      response.status,
      errorBody?.error?.message ?? '请求没有成功，请稍后重试。',
      errorBody?.error?.code ?? 'REQUEST_FAILED',
      errorBody?.error?.fields,
    );
  }

  return payload as T;
}

export interface ContactPayload {
  name: string;
  relation: Relation;
  note: string;
}

export interface RecordPayload {
  contactId: number;
  direction: Direction;
  amount: string;
  occasion: Occasion;
  date: string;
  note: string;
}

export interface RecordQuery {
  page?: number;
  pageSize?: number;
  direction?: Direction;
  year?: number;
  contactId?: number;
  q?: string;
}

export interface ContactQuery {
  q?: string;
  relation?: Relation;
}

export const api = {
  dashboard: (year?: number) =>
    request<DashboardResponse>(`/dashboard${buildQuery({ year })}`),

  reciprocity: () => request<ReciprocityResponse>('/reciprocity'),

  contacts: (query: ContactQuery = {}) =>
    request<{ items: ContactSummary[]; total: number }>(
      `/contacts${buildQuery({ q: query.q, relation: query.relation })}`,
    ),

  contact: (id: number) => request<ContactDetail>(`/contacts/${id}`),

  createContact: (payload: ContactPayload) =>
    request<ContactSummary>('/contacts', { method: 'POST', body: JSON.stringify(payload) }),

  updateContact: (id: number, payload: ContactPayload) =>
    request<ContactSummary>(`/contacts/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  deleteContact: (id: number) => request<void>(`/contacts/${id}`, { method: 'DELETE' }),

  records: (query: RecordQuery = {}) =>
    request<RecordsResponse>(
      `/records${buildQuery({
        page: query.page,
        pageSize: query.pageSize,
        direction: query.direction,
        year: query.year,
        contactId: query.contactId,
        q: query.q,
      })}`,
    ),

  createRecord: (payload: RecordPayload) =>
    request<GiftRecord>('/records', { method: 'POST', body: JSON.stringify(payload) }),

  updateRecord: (id: number, payload: RecordPayload) =>
    request<GiftRecord>(`/records/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  deleteRecord: (id: number) => request<void>(`/records/${id}`, { method: 'DELETE' }),

  exportUrl: (query: Pick<RecordQuery, 'direction' | 'year' | 'q' | 'contactId'> = {}) =>
    `/api/export.csv${buildQuery({
      direction: query.direction,
      year: query.year,
      q: query.q,
      contactId: query.contactId,
    })}`,
};
