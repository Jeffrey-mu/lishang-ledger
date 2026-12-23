import type { GiftRecord } from '../shared/types.js';
import { DIRECTION_LABELS } from '../shared/options.js';
import { formatCentsPlain } from './money.js';

function csvCell(value: string): string {
  let safe = value;
  if (/^[=+\-@\t\r]/.test(safe)) {
    safe = `'${safe}`;
  }
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

/** Builds a UTF-8 CSV (with BOM) that opens cleanly in Excel. */
export function recordsToCsv(records: GiftRecord[]): string {
  const header = ['日期', '类型', '对象', '关系', '事由', '金额(元)', '备注'];
  const rows = records.map((record) => [
    record.date,
    DIRECTION_LABELS[record.direction],
    record.contactName,
    record.contactRelation,
    record.occasion,
    formatCentsPlain(record.amountCents),
    record.note,
  ]);
  const lines = [header, ...rows].map((row) => row.map(csvCell).join(','));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
