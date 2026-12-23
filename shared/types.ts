import type { Direction, Occasion, Relation } from './options.js';

export interface ContactSummary {
  id: number;
  name: string;
  relation: Relation;
  note: string;
  receivedCents: number;
  givenCents: number;
  netCents: number;
  pendingCents: number;
  recordCount: number;
  lastDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GiftRecord {
  id: number;
  contactId: number;
  direction: Direction;
  amountCents: number;
  occasion: Occasion;
  date: string;
  note: string;
  createdAt: string;
  updatedAt: string;
  contactName: string;
  contactRelation: Relation;
}

export interface ContactDetail extends ContactSummary {
  records: GiftRecord[];
}

export interface RecordSummary {
  receivedCents: number;
  givenCents: number;
  count: number;
}

export interface RecordsResponse {
  items: GiftRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  summary: RecordSummary;
  years: number[];
}

export interface MonthlyPoint {
  month: number;
  receivedCents: number;
  givenCents: number;
}

export interface OccasionStat {
  occasion: Occasion;
  receivedCents: number;
  givenCents: number;
  totalCents: number;
  count: number;
}

export interface DashboardResponse {
  today: string;
  currentYear: number;
  selectedYear: number;
  years: number[];
  allTime: {
    receivedCents: number;
    givenCents: number;
    netCents: number;
    receivedCount: number;
    givenCount: number;
    contactCount: number;
    pendingCents: number;
    pendingCount: number;
  };
  yearSummary: {
    receivedCents: number;
    givenCents: number;
    netCents: number;
    receivedCount: number;
    givenCount: number;
    previousReceivedCents: number;
    previousGivenCents: number;
    receivedDeltaPct: number | null;
    givenDeltaPct: number | null;
  };
  monthly: MonthlyPoint[];
  occasions: OccasionStat[];
  recent: GiftRecord[];
  topPending: ContactSummary[];
}

export interface ReciprocityTotals {
  pendingCents: number;
  pendingCount: number;
  overCount: number;
  overCents: number;
  balancedCount: number;
}

export interface ReciprocityResponse {
  items: ContactSummary[];
  totals: ReciprocityTotals;
}

export interface ContactsResponse {
  items: ContactSummary[];
  total: number;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}
