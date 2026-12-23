import type { Direction, Occasion, Relation } from '../shared/options.js';
import type { Db } from './db.js';
import { localISODate } from './dates.js';

export interface SeedContact {
  name: string;
  relation: Relation;
  note: string;
}

export interface SeedRecord {
  contact: string;
  direction: Direction;
  amount: string;
  occasion: Occasion;
  monthsAgo: number;
  day: number;
  note: string;
}

export const SEED_CONTACTS: SeedContact[] = [
  { name: '周明远', relation: '同事', note: '市场部同事，入职时带过我' },
  { name: '林婉清', relation: '朋友', note: '大学室友，现在住同一个小区' },
  { name: '赵建国', relation: '亲戚', note: '舅舅，家里大事小事都到场' },
  { name: '孙雅琴', relation: '亲戚', note: '姨妈，逢年过节常走动' },
  { name: '吴海峰', relation: '同学', note: '研究生同学，毕业后一直联系' },
  { name: '郑晓雯', relation: '同事', note: '同部门的设计师' },
  { name: '何志强', relation: '朋友', note: '从小一起长大的发小' },
  { name: '许静怡', relation: '邻居', note: '对门邻居，平时互相照应' },
  { name: '马文博', relation: '同事', note: '同组的产品经理' },
  { name: '高秀兰', relation: '亲戚', note: '二姑，住在老家县城' },
  { name: '蒋思远', relation: '同学', note: '高中同学，每年同学会都会见' },
  { name: '沈芳', relation: '其他', note: '前同事，偶尔一起吃饭' },
];

export const SEED_RECORDS: SeedRecord[] = [
  // 今年
  { contact: '孙雅琴', direction: 'given', amount: '500', occasion: '节庆', monthsAgo: 0, day: 3, note: '冬至家宴，给长辈的心意' },
  { contact: '赵建国', direction: 'given', amount: '600', occasion: '节庆', monthsAgo: 1, day: 11, note: '中秋上门，给舅舅的心意' },
  { contact: '蒋思远', direction: 'received', amount: '800', occasion: '满月', monthsAgo: 1, day: 9, note: '二胎满月，补记' },
  { contact: '林婉清', direction: 'given', amount: '500', occasion: '乔迁', monthsAgo: 2, day: 15, note: '搬进新家，温居' },
  { contact: '许静怡', direction: 'given', amount: '300', occasion: '升学', monthsAgo: 2, day: 20, note: '孩子考上大学，一点心意' },
  { contact: '周明远', direction: 'given', amount: '600', occasion: '乔迁', monthsAgo: 3, day: 8, note: '新居温居' },
  { contact: '蒋思远', direction: 'given', amount: '800', occasion: '满月', monthsAgo: 3, day: 21, note: '大宝满月酒' },
  { contact: '郑晓雯', direction: 'given', amount: '500', occasion: '婚礼', monthsAgo: 4, day: 12, note: '补办婚宴' },
  { contact: '高秀兰', direction: 'given', amount: '600', occasion: '满月', monthsAgo: 4, day: 26, note: '表弟添丁' },
  { contact: '吴海峰', direction: 'received', amount: '800', occasion: '乔迁', monthsAgo: 4, day: 16, note: '新房入伙' },
  { contact: '吴海峰', direction: 'given', amount: '600', occasion: '婚礼', monthsAgo: 5, day: 14, note: '他补办婚礼' },
  { contact: '沈芳', direction: 'given', amount: '500', occasion: '丧仪', monthsAgo: 5, day: 18, note: '同事父亲过世' },
  { contact: '马文博', direction: 'received', amount: '500', occasion: '乔迁', monthsAgo: 5, day: 6, note: '搬入新家' },
  { contact: '林婉清', direction: 'received', amount: '600', occasion: '满月', monthsAgo: 6, day: 6, note: '孩子满月' },
  { contact: '马文博', direction: 'given', amount: '500', occasion: '婚礼', monthsAgo: 6, day: 28, note: '补办婚宴' },
  { contact: '何志强', direction: 'received', amount: '600', occasion: '乔迁', monthsAgo: 7, day: 24, note: '搬新家' },
  { contact: '赵建国', direction: 'received', amount: '1000', occasion: '乔迁', monthsAgo: 7, day: 22, note: '舅舅来新家温居' },
  { contact: '赵建国', direction: 'given', amount: '1200', occasion: '寿宴', monthsAgo: 8, day: 16, note: '六十大寿' },
  { contact: '郑晓雯', direction: 'given', amount: '400', occasion: '满月', monthsAgo: 9, day: 21, note: '孩子满月' },
  { contact: '高秀兰', direction: 'received', amount: '500', occasion: '节庆', monthsAgo: 9, day: 2, note: '春节拜年红包' },
  { contact: '孙雅琴', direction: 'given', amount: '800', occasion: '寿宴', monthsAgo: 10, day: 19, note: '姨父生日' },
  { contact: '高秀兰', direction: 'received', amount: '800', occasion: '寿宴', monthsAgo: 10, day: 14, note: '二姑七十寿宴' },
  { contact: '林婉清', direction: 'given', amount: '800', occasion: '婚礼', monthsAgo: 11, day: 20, note: '婚礼回礼' },
  // 去年
  { contact: '孙雅琴', direction: 'received', amount: '1000', occasion: '满月', monthsAgo: 12, day: 5, note: '姨妈给孩子的满月礼' },
  { contact: '郑晓雯', direction: 'received', amount: '500', occasion: '乔迁', monthsAgo: 13, day: 7, note: '部门同事来温居' },
  { contact: '周明远', direction: 'received', amount: '1200', occasion: '婚礼', monthsAgo: 14, day: 12, note: '婚礼当日随礼' },
  { contact: '蒋思远', direction: 'received', amount: '1000', occasion: '婚礼', monthsAgo: 15, day: 8, note: '高中同学，婚礼到场' },
  { contact: '何志强', direction: 'given', amount: '1000', occasion: '婚礼', monthsAgo: 16, day: 10, note: '发小结婚' },
  { contact: '马文博', direction: 'received', amount: '500', occasion: '满月', monthsAgo: 17, day: 2, note: '同组同事' },
  { contact: '许静怡', direction: 'received', amount: '300', occasion: '乔迁', monthsAgo: 18, day: 16, note: '对门邻居' },
  { contact: '林婉清', direction: 'received', amount: '1000', occasion: '婚礼', monthsAgo: 20, day: 18, note: '大学室友' },
  { contact: '吴海峰', direction: 'received', amount: '800', occasion: '婚礼', monthsAgo: 21, day: 25, note: '研究生同学' },
  { contact: '赵建国', direction: 'received', amount: '2000', occasion: '婚礼', monthsAgo: 22, day: 9, note: '舅舅，婚前送来' },
  { contact: '高秀兰', direction: 'received', amount: '800', occasion: '寿宴', monthsAgo: 23, day: 14, note: '二姑父七十大寿' },
];

/** Returns the ISO date for a day in the month `monthsAgo` months before today, never in the future. */
export function seedDate(monthsAgo: number, day: number, today: Date = new Date()): string {
  const year = today.getFullYear();
  const monthIndex = today.getMonth() - monthsAgo;
  const base = new Date(year, monthIndex, 1);
  const lastDay = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  let resolvedDay = Math.min(day, lastDay);
  if (monthsAgo === 0) {
    resolvedDay = Math.min(resolvedDay, today.getDate());
  }
  return localISODate(new Date(base.getFullYear(), base.getMonth(), resolvedDay));
}

export function clearDatabase(db: Db): void {
  db.exec('DELETE FROM records; DELETE FROM contacts;');
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('records', 'contacts');");
  db.exec("DELETE FROM meta WHERE key = 'seeded_at';");
}

export interface SeedResult {
  seeded: boolean;
  contacts: number;
  records: number;
  existingContacts: number;
  existingRecords: number;
}

export function seedDatabase(db: Db, options: { reset?: boolean } = {}): SeedResult {
  const countRow = db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM contacts) AS contacts, (SELECT COUNT(*) FROM records) AS records`,
    )
    .get() as unknown as { contacts: number; records: number };

  if (!options.reset && (Number(countRow.contacts) > 0 || Number(countRow.records) > 0)) {
    return {
      seeded: false,
      contacts: 0,
      records: 0,
      existingContacts: Number(countRow.contacts),
      existingRecords: Number(countRow.records),
    };
  }

  const now = new Date();
  const timestamp = now.toISOString();

  db.exec('BEGIN');
  try {
    if (options.reset) {
      clearDatabase(db);
    }
    const insertContact = db.prepare(
      'INSERT INTO contacts (name, relation, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    );
    const insertRecord = db.prepare(
      `INSERT INTO records
        (contact_id, direction, amount_cents, occasion, date, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    const contactIds = new Map<string, number>();
    for (const contact of SEED_CONTACTS) {
      const result = insertContact.run(
        contact.name,
        contact.relation,
        contact.note,
        timestamp,
        timestamp,
      );
      contactIds.set(contact.name, Number(result.lastInsertRowid));
    }

    for (const record of SEED_RECORDS) {
      const contactId = contactIds.get(record.contact);
      if (!contactId) {
        throw new Error(`Unknown seed contact: ${record.contact}`);
      }
      const cents = Number(record.amount) * 100;
      insertRecord.run(
        contactId,
        record.direction,
        cents,
        record.occasion,
        seedDate(record.monthsAgo, record.day, now),
        record.note,
        timestamp,
        timestamp,
      );
    }

    db.prepare(
      "INSERT INTO meta (key, value) VALUES ('seeded_at', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    ).run(timestamp);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return {
    seeded: true,
    contacts: SEED_CONTACTS.length,
    records: SEED_RECORDS.length,
    existingContacts: 0,
    existingRecords: 0,
  };
}
