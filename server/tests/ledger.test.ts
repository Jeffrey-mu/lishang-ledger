import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { openDatabase, type Db } from '../db.js';
import { localISODate } from '../dates.js';
import { ApiError } from '../errors.js';
import {
  createContact,
  createRecord,
  deleteContact,
  deleteRecord,
  getContactDetail,
  getDashboard,
  getReciprocity,
  listContactSummaries,
  listRecords,
  updateContact,
  updateRecord,
} from '../ledger.js';
import { clearDatabase, seedDatabase } from '../seed-data.js';

const TODAY = localISODate();

function makeDb(): Db {
  const db = openDatabase(':memory:');
  seedDatabase(db);
  return db;
}

describe('示例账目与往来计算', () => {
  let db: Db;

  beforeEach(() => {
    db = makeDb();
  });

  it('示例数据只写入一次，reset 会先清空', () => {
    const skipped = seedDatabase(db);
    assert.equal(skipped.seeded, false);
    assert.equal(skipped.existingContacts, 12);

    const reset = seedDatabase(db, { reset: true });
    assert.equal(reset.seeded, true);
    const detail = listRecords(db, {}, 1, 50);
    assert.equal(detail.total, 34);
    assert.equal(getContactDetail(db, 1).recordCount, 2);
  });

  it('待回礼按人头计算，不用其他人的多送抵扣', () => {
    const reciprocity = getReciprocity(db);
    assert.equal(reciprocity.items.length, 7);
    assert.equal(reciprocity.totals.pendingCount, 7);
    assert.equal(reciprocity.totals.overCount, 4);
    assert.equal(reciprocity.totals.balancedCount, 1);
    assert.ok(reciprocity.totals.pendingCents > 0);
    assert.ok(reciprocity.totals.pendingCents > getDashboard(db).allTime.netCents);

    for (const item of reciprocity.items) {
      assert.ok(item.netCents > 0);
      assert.equal(item.pendingCents, item.receivedCents - item.givenCents);
    }
    const amounts = reciprocity.items.map((item) => item.pendingCents);
    assert.deepEqual(amounts, [...amounts].sort((a, b) => b - a));

    const dashboard = getDashboard(db);
    assert.equal(dashboard.allTime.pendingCents, reciprocity.totals.pendingCents);
    assert.equal(dashboard.allTime.pendingCount, reciprocity.totals.pendingCount);
    assert.equal(
      dashboard.allTime.netCents,
      dashboard.allTime.receivedCents - dashboard.allTime.givenCents,
    );
    assert.equal(dashboard.monthly.length, 12);
    assert.equal(
      dashboard.monthly.reduce((sum, month) => sum + month.receivedCents, 0),
      dashboard.yearSummary.receivedCents,
    );
    assert.equal(
      dashboard.monthly.reduce((sum, month) => sum + month.givenCents, 0),
      dashboard.yearSummary.givenCents,
    );
  });

  it('新增往来后，对象余额、待回礼与总览同步变化', () => {
    const contact = createContact(db, { name: '测试对象', relation: '朋友', note: '' });
    const before = getReciprocity(db).totals.pendingCents;

    const received = createRecord(db, {
      contactId: contact.id,
      direction: 'received',
      amountCents: 88850,
      occasion: '婚礼',
      date: TODAY,
      note: '第一笔',
    });
    assert.equal(received.contactName, '测试对象');
    assert.equal(getReciprocity(db).totals.pendingCents, before + 88850);

    createRecord(db, {
      contactId: contact.id,
      direction: 'given',
      amountCents: 30025,
      occasion: '满月',
      date: TODAY,
      note: '',
    });
    const summary = listContactSummaries(db).find((item) => item.id === contact.id);
    assert.equal(summary?.receivedCents, 88850);
    assert.equal(summary?.givenCents, 30025);
    assert.equal(summary?.netCents, 58825);
    assert.equal(summary?.pendingCents, 58825);
    assert.equal(summary?.recordCount, 2);

    const reciprocity = getReciprocity(db);
    assert.equal(
      reciprocity.items.find((item) => item.id === contact.id)?.pendingCents,
      58825,
    );
  });

  it('删除或修改记录会实时影响结余', () => {
    const contact = createContact(db, { name: '平衡测试', relation: '同事', note: '' });
    const received = createRecord(db, {
      contactId: contact.id,
      direction: 'received',
      amountCents: 100000,
      occasion: '婚礼',
      date: '2025-05-01',
      note: '',
    });
    const given = createRecord(db, {
      contactId: contact.id,
      direction: 'given',
      amountCents: 40000,
      occasion: '乔迁',
      date: '2025-06-01',
      note: '',
    });

    updateRecord(db, given.id, {
      contactId: contact.id,
      direction: 'given',
      amountCents: 100000,
      occasion: '乔迁',
      date: '2025-06-01',
      note: '还清',
    });
    let item = listContactSummaries(db).find((entry) => entry.id === contact.id);
    assert.equal(item?.netCents, 0);
    assert.equal(getReciprocity(db).items.some((entry) => entry.id === contact.id), false);

    deleteRecord(db, received.id);
    item = listContactSummaries(db).find((entry) => entry.id === contact.id);
    assert.equal(item?.netCents, -100000);
    assert.equal(item?.pendingCents, 0);

    assert.throws(
      () => deleteRecord(db, 999999),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    );
  });

  it('有往来记录的对象不允许直接删除，空对象可以删除', () => {
    const empty = createContact(db, { name: '空对象', relation: '其他', note: '' });
    const updated = updateContact(db, empty.id, { name: '改名对象', note: '更新备注' });
    assert.equal(updated.name, '改名对象');
    assert.equal(updated.note, '更新备注');
    deleteContact(db, empty.id);
    assert.throws(
      () => deleteContact(db, empty.id),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    );

    const seeded = getReciprocity(db).items[0];
    assert.ok(seeded);
    assert.throws(
      () => deleteContact(db, seeded.id),
      (error: unknown) =>
        error instanceof ApiError && error.status === 409 && error.code === 'CONTACT_HAS_RECORDS',
    );
  });

  it('筛选、搜索、分页和组合条件返回一致的合计', () => {
    const received = listRecords(db, { direction: 'received' }, 1, 5);
    assert.equal(received.total, received.summary.count);
    assert.ok(received.items.every((item) => item.direction === 'received'));
    assert.equal(received.items.length, 5);
    assert.equal(received.page, 1);
    assert.equal(listRecords(db, { direction: 'received' }, 2, 5).items.length, 5);

    const searched = listRecords(db, { q: '乔迁' }, 1, 50);
    assert.ok(searched.total > 0);
    assert.ok(searched.items.every((item) => item.occasion === '乔迁' || item.note.includes('乔迁')));

    const contact = listContactSummaries(db).find((item) => item.name === '赵建国');
    assert.ok(contact);
    const byContact = listRecords(db, { contactId: contact.id }, 1, 50);
    assert.ok(byContact.items.every((item) => item.contactId === contact.id));
    assert.equal(byContact.total, contact.recordCount);

    const withWildcard = listRecords(db, { q: '%' }, 1, 50);
    assert.equal(withWildcard.total, 0);
  });

  it('清空后总览归零', () => {
    clearDatabase(db);
    const dashboard = getDashboard(db);
    assert.equal(dashboard.allTime.receivedCents, 0);
    assert.equal(dashboard.allTime.contactCount, 0);
    assert.equal(dashboard.monthly.every((month) => month.receivedCents === 0 && month.givenCents === 0), true);
  });
});
