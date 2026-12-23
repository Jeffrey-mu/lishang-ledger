import type { Direction, Occasion, Relation } from '../shared/options.js';
import { OCCASIONS } from '../shared/options.js';
import type {
  ContactSummary,
  DashboardResponse,
  GiftRecord,
  MonthlyPoint,
  OccasionStat,
  ReciprocityResponse,
  RecordSummary,
  RecordsResponse,
} from '../shared/types.js';
import type { Db } from './db.js';
import { localISODate } from './dates.js';
import { ApiError } from './errors.js';
import type { ContactInput, ContactPatch, RecordInput } from './validation.js';

interface ContactRow {
  id: number;
  name: string;
  relation: Relation;
  note: string;
  created_at: string;
  updated_at: string;
  received_cents: number;
  given_cents: number;
  record_count: number;
  last_date: string | null;
}

interface RecordRow {
  id: number;
  contact_id: number;
  direction: Direction;
  amount_cents: number;
  occasion: Occasion;
  date: string;
  note: string;
  created_at: string;
  updated_at: string;
  contact_name: string;
  contact_relation: Relation;
}

interface TotalsRow {
  received_cents: number | null;
  given_cents: number | null;
  received_count: number;
  given_count: number;
}

const CONTACT_SELECT = `
  SELECT
    c.id,
    c.name,
    c.relation,
    c.note,
    c.created_at,
    c.updated_at,
    COALESCE(SUM(CASE WHEN r.direction = 'received' THEN r.amount_cents ELSE 0 END), 0) AS received_cents,
    COALESCE(SUM(CASE WHEN r.direction = 'given' THEN r.amount_cents ELSE 0 END), 0) AS given_cents,
    COUNT(r.id) AS record_count,
    MAX(r.date) AS last_date
  FROM contacts c
  LEFT JOIN records r ON r.contact_id = c.id
`;

const RECORD_SELECT = `
  SELECT
    r.id,
    r.contact_id,
    r.direction,
    r.amount_cents,
    r.occasion,
    r.date,
    r.note,
    r.created_at,
    r.updated_at,
    c.name AS contact_name,
    c.relation AS contact_relation
  FROM records r
  JOIN contacts c ON c.id = r.contact_id
`;

function mapContact(row: ContactRow): ContactSummary {
  const receivedCents = Number(row.received_cents);
  const givenCents = Number(row.given_cents);
  const netCents = receivedCents - givenCents;
  return {
    id: Number(row.id),
    name: row.name,
    relation: row.relation,
    note: row.note,
    receivedCents,
    givenCents,
    netCents,
    pendingCents: Math.max(netCents, 0),
    recordCount: Number(row.record_count),
    lastDate: row.last_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRecord(row: RecordRow): GiftRecord {
  return {
    id: Number(row.id),
    contactId: Number(row.contact_id),
    direction: row.direction,
    amountCents: Number(row.amount_cents),
    occasion: row.occasion,
    date: row.date,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    contactName: row.contact_name,
    contactRelation: row.contact_relation,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export interface ContactFilters {
  q?: string;
  relation?: Relation;
}

export function listContactSummaries(db: Db, filters: ContactFilters = {}): ContactSummary[] {
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (filters.q?.trim()) {
    const like = `%${escapeLike(filters.q.trim())}%`;
    clauses.push(
      "(c.name LIKE ? ESCAPE '\\' OR c.relation LIKE ? ESCAPE '\\' OR c.note LIKE ? ESCAPE '\\')",
    );
    params.push(like, like, like);
  }
  if (filters.relation) {
    clauses.push('c.relation = ?');
    params.push(filters.relation);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const sql = `${CONTACT_SELECT} ${where} GROUP BY c.id ORDER BY last_date DESC NULLS LAST, c.id DESC`;
  const rows = db.prepare(sql).all(...params) as unknown as ContactRow[];
  return rows.map(mapContact);
}

export function getContactSummary(db: Db, id: number): ContactSummary | null {
  const row = db
    .prepare(`${CONTACT_SELECT} WHERE c.id = ? GROUP BY c.id`)
    .get(id) as unknown as ContactRow | undefined;
  return row ? mapContact(row) : null;
}

export function createContact(db: Db, input: ContactInput): ContactSummary {
  const now = new Date().toISOString();
  const result = db
    .prepare(
      'INSERT INTO contacts (name, relation, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run(input.name, input.relation, input.note, now, now);
  return getContactSummary(db, Number(result.lastInsertRowid)) as ContactSummary;
}

export function updateContact(db: Db, id: number, patch: ContactPatch): ContactSummary {
  const existing = getContactSummary(db, id);
  if (!existing) {
    throw new ApiError(404, '没有找到这位人情对象。', 'CONTACT_NOT_FOUND');
  }

  const sets: string[] = [];
  const values: Array<string | number> = [];
  if (patch.name !== undefined) {
    sets.push('name = ?');
    values.push(patch.name);
  }
  if (patch.relation !== undefined) {
    sets.push('relation = ?');
    values.push(patch.relation);
  }
  if (patch.note !== undefined) {
    sets.push('note = ?');
    values.push(patch.note);
  }

  if (sets.length > 0) {
    values.push(new Date().toISOString(), id);
    db.prepare(`UPDATE contacts SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`).run(...values);
  }
  return getContactSummary(db, id) as ContactSummary;
}

export function deleteContact(db: Db, id: number): void {
  const existing = getContactSummary(db, id);
  if (!existing) {
    throw new ApiError(404, '没有找到这位人情对象。', 'CONTACT_NOT_FOUND');
  }
  if (existing.recordCount > 0) {
    throw new ApiError(
      409,
      `这位对象还有 ${existing.recordCount} 笔往来记录，请先删除或调整这些记录。`,
      'CONTACT_HAS_RECORDS',
    );
  }
  db.prepare('DELETE FROM contacts WHERE id = ?').run(id);
}

export function getRecordById(db: Db, id: number): GiftRecord | null {
  const row = db.prepare(`${RECORD_SELECT} WHERE r.id = ?`).get(id) as unknown as
    | RecordRow
    | undefined;
  return row ? mapRecord(row) : null;
}

export function getContactDetail(db: Db, id: number) {
  const contact = getContactSummary(db, id);
  if (!contact) {
    throw new ApiError(404, '没有找到这位人情对象。', 'CONTACT_NOT_FOUND');
  }
  const rows = db
    .prepare(`${RECORD_SELECT} WHERE r.contact_id = ? ORDER BY r.date DESC, r.id DESC`)
    .all(id) as unknown as RecordRow[];
  return { ...contact, records: rows.map(mapRecord) };
}

export function createRecord(db: Db, input: RecordInput): GiftRecord {
  const contact = getContactSummary(db, input.contactId);
  if (!contact) {
    throw new ApiError(422, '所选的人情对象不存在。', 'VALIDATION_ERROR', {
      contactId: '所选的人情对象不存在，请重新选择。',
    });
  }
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO records
        (contact_id, direction, amount_cents, occasion, date, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.contactId,
      input.direction,
      input.amountCents,
      input.occasion,
      input.date,
      input.note,
      now,
      now,
    );
  return getRecordById(db, Number(result.lastInsertRowid)) as GiftRecord;
}

export function updateRecord(db: Db, id: number, input: RecordInput): GiftRecord {
  const existing = getRecordById(db, id);
  if (!existing) {
    throw new ApiError(404, '没有找到这笔往来记录。', 'RECORD_NOT_FOUND');
  }
  if (!getContactSummary(db, input.contactId)) {
    throw new ApiError(422, '所选的人情对象不存在。', 'VALIDATION_ERROR', {
      contactId: '所选的人情对象不存在，请重新选择。',
    });
  }
  db.prepare(
    `UPDATE records
     SET contact_id = ?, direction = ?, amount_cents = ?, occasion = ?, date = ?, note = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    input.contactId,
    input.direction,
    input.amountCents,
    input.occasion,
    input.date,
    input.note,
    new Date().toISOString(),
    id,
  );
  return getRecordById(db, id) as GiftRecord;
}

export function deleteRecord(db: Db, id: number): void {
  const result = db.prepare('DELETE FROM records WHERE id = ?').run(id);
  if (Number(result.changes) === 0) {
    throw new ApiError(404, '没有找到这笔往来记录。', 'RECORD_NOT_FOUND');
  }
}

export interface RecordFilters {
  direction?: Direction;
  year?: number;
  contactId?: number;
  q?: string;
}

function buildRecordWhere(filters: RecordFilters): { sql: string; params: Array<string | number> } {
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (filters.direction) {
    clauses.push('r.direction = ?');
    params.push(filters.direction);
  }
  if (filters.year) {
    clauses.push('r.date >= ? AND r.date <= ?');
    params.push(`${filters.year}-01-01`, `${filters.year}-12-31`);
  }
  if (filters.contactId) {
    clauses.push('r.contact_id = ?');
    params.push(filters.contactId);
  }
  if (filters.q?.trim()) {
    const like = `%${escapeLike(filters.q.trim())}%`;
    clauses.push(
      "(c.name LIKE ? ESCAPE '\\' OR c.relation LIKE ? ESCAPE '\\' OR r.occasion LIKE ? ESCAPE '\\' OR r.note LIKE ? ESCAPE '\\')",
    );
    params.push(like, like, like, like);
  }

  return { sql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

export function getRecordYears(db: Db): number[] {
  const rows = db
    .prepare(
      'SELECT DISTINCT CAST(substr(date, 1, 4) AS INTEGER) AS year FROM records ORDER BY year DESC',
    )
    .all() as unknown as Array<{ year: number }>;
  return rows.map((row) => Number(row.year));
}

export function listRecords(
  db: Db,
  filters: RecordFilters,
  page: number,
  pageSize: number,
): RecordsResponse {
  const where = buildRecordWhere(filters);

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS count FROM records r JOIN contacts c ON c.id = r.contact_id ${where.sql}`)
    .get(...where.params) as unknown as { count: number };
  const summaryRow = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN r.direction = 'received' THEN r.amount_cents ELSE 0 END), 0) AS received_cents,
         COALESCE(SUM(CASE WHEN r.direction = 'given' THEN r.amount_cents ELSE 0 END), 0) AS given_cents
       FROM records r JOIN contacts c ON c.id = r.contact_id ${where.sql}`,
    )
    .get(...where.params) as unknown as Pick<TotalsRow, 'received_cents' | 'given_cents'>;

  const rows = db
    .prepare(`${RECORD_SELECT} ${where.sql} ORDER BY r.date DESC, r.id DESC LIMIT ? OFFSET ?`)
    .all(...where.params, pageSize, (page - 1) * pageSize) as unknown as RecordRow[];

  const total = Number(totalRow.count);
  const summary: RecordSummary = {
    receivedCents: Number(summaryRow.received_cents ?? 0),
    givenCents: Number(summaryRow.given_cents ?? 0),
    count: total,
  };

  return {
    items: rows.map(mapRecord),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    summary,
    years: getRecordYears(db),
  };
}

export function listAllRecords(db: Db, filters: RecordFilters): GiftRecord[] {
  const where = buildRecordWhere(filters);
  const rows = db
    .prepare(`${RECORD_SELECT} ${where.sql} ORDER BY r.date DESC, r.id DESC`)
    .all(...where.params) as unknown as RecordRow[];
  return rows.map(mapRecord);
}

export function getReciprocity(db: Db): ReciprocityResponse {
  const summaries = listContactSummaries(db);
  const items = summaries
    .filter((item) => item.netCents > 0)
    .sort((a, b) => b.pendingCents - a.pendingCents || (b.lastDate ?? '').localeCompare(a.lastDate ?? ''));

  let overCount = 0;
  let overCents = 0;
  let balancedCount = 0;
  for (const item of summaries) {
    if (item.netCents < 0) {
      overCount += 1;
      overCents += -item.netCents;
    } else if (item.netCents === 0) {
      balancedCount += 1;
    }
  }

  return {
    items,
    totals: {
      pendingCents: items.reduce((sum, item) => sum + item.pendingCents, 0),
      pendingCount: items.length,
      overCount,
      overCents,
      balancedCount,
    },
  };
}

function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function getDashboard(db: Db, requestedYear?: number): DashboardResponse {
  const today = localISODate();
  const currentYear = Number(today.slice(0, 4));
  const yearSet = new Set<number>([currentYear, ...getRecordYears(db)]);
  const selectedYear = requestedYear ?? currentYear;
  yearSet.add(selectedYear);
  const years = [...yearSet].sort((a, b) => b - a);

  const overall = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN direction = 'received' THEN amount_cents ELSE 0 END), 0) AS received_cents,
         COALESCE(SUM(CASE WHEN direction = 'given' THEN amount_cents ELSE 0 END), 0) AS given_cents,
         COUNT(*) AS total_count
       FROM records`,
    )
    .get() as unknown as { received_cents: number; given_cents: number; total_count: number };

  const directionCounts = db
    .prepare(
      `SELECT
         SUM(CASE WHEN direction = 'received' THEN 1 ELSE 0 END) AS received_count,
         SUM(CASE WHEN direction = 'given' THEN 1 ELSE 0 END) AS given_count
       FROM records`,
    )
    .get() as unknown as { received_count: number | null; given_count: number | null };

  const contactCountRow = db.prepare('SELECT COUNT(*) AS count FROM contacts').get() as unknown as {
    count: number;
  };
  const reciprocity = getReciprocity(db);

  const yearlyRows = db
    .prepare(
      `SELECT
         CAST(substr(date, 6, 2) AS INTEGER) AS month,
         direction,
         SUM(amount_cents) AS total,
         COUNT(*) AS count
       FROM records
       WHERE date >= ? AND date <= ?
       GROUP BY month, direction`,
    )
    .all(`${selectedYear}-01-01`, `${selectedYear}-12-31`) as unknown as Array<{
    month: number;
    direction: Direction;
    total: number;
    count: number;
  }>;

  const monthly: MonthlyPoint[] = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    receivedCents: 0,
    givenCents: 0,
  }));
  let yearReceivedCents = 0;
  let yearGivenCents = 0;
  let yearReceivedCount = 0;
  let yearGivenCount = 0;

  for (const row of yearlyRows) {
    const point = monthly[Number(row.month) - 1];
    if (!point) continue;
    const total = Number(row.total);
    if (row.direction === 'received') {
      point.receivedCents += total;
      yearReceivedCents += total;
      yearReceivedCount += Number(row.count);
    } else {
      point.givenCents += total;
      yearGivenCents += total;
      yearGivenCount += Number(row.count);
    }
  }

  const previousYear = selectedYear - 1;
  const previousRow = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN direction = 'received' THEN amount_cents ELSE 0 END), 0) AS received_cents,
         COALESCE(SUM(CASE WHEN direction = 'given' THEN amount_cents ELSE 0 END), 0) AS given_cents
       FROM records
       WHERE date >= ? AND date <= ?`,
    )
    .get(`${previousYear}-01-01`, `${previousYear}-12-31`) as unknown as {
    received_cents: number;
    given_cents: number;
  };

  const occasionRows = db
    .prepare(
      `SELECT
         occasion,
         direction,
         SUM(amount_cents) AS total,
         COUNT(*) AS count
       FROM records
       WHERE date >= ? AND date <= ?
       GROUP BY occasion, direction`,
    )
    .all(`${selectedYear}-01-01`, `${selectedYear}-12-31`) as unknown as Array<{
    occasion: Occasion;
    direction: Direction;
    total: number;
    count: number;
  }>;

  const occasionMap = new Map<Occasion, OccasionStat>();
  for (const occasion of OCCASIONS) {
    occasionMap.set(occasion, {
      occasion,
      receivedCents: 0,
      givenCents: 0,
      totalCents: 0,
      count: 0,
    });
  }
  for (const row of occasionRows) {
    const stat = occasionMap.get(row.occasion);
    if (!stat) continue;
    const total = Number(row.total);
    if (row.direction === 'received') {
      stat.receivedCents += total;
    } else {
      stat.givenCents += total;
    }
    stat.totalCents += total;
    stat.count += Number(row.count);
  }
  const occasions = [...occasionMap.values()]
    .filter((stat) => stat.count > 0)
    .sort((a, b) => b.totalCents - a.totalCents || b.count - a.count);

  const recentRows = db
    .prepare(`${RECORD_SELECT} ORDER BY r.date DESC, r.id DESC LIMIT 6`)
    .all() as unknown as RecordRow[];

  const allReceivedCents = Number(overall.received_cents);
  const allGivenCents = Number(overall.given_cents);
  const previousReceivedCents = Number(previousRow.received_cents);
  const previousGivenCents = Number(previousRow.given_cents);

  return {
    today,
    currentYear,
    selectedYear,
    years,
    allTime: {
      receivedCents: allReceivedCents,
      givenCents: allGivenCents,
      netCents: allReceivedCents - allGivenCents,
      receivedCount: Number(directionCounts.received_count ?? 0),
      givenCount: Number(directionCounts.given_count ?? 0),
      contactCount: Number(contactCountRow.count),
      pendingCents: reciprocity.totals.pendingCents,
      pendingCount: reciprocity.totals.pendingCount,
    },
    yearSummary: {
      receivedCents: yearReceivedCents,
      givenCents: yearGivenCents,
      netCents: yearReceivedCents - yearGivenCents,
      receivedCount: yearReceivedCount,
      givenCount: yearGivenCount,
      previousReceivedCents,
      previousGivenCents,
      receivedDeltaPct: percentChange(yearReceivedCents, previousReceivedCents),
      givenDeltaPct: percentChange(yearGivenCents, previousGivenCents),
    },
    monthly,
    occasions,
    recent: recentRows.map(mapRecord),
    topPending: reciprocity.items.slice(0, 4),
  };
}
