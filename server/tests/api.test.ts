import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'node:test';
import type { ContactDetail, DashboardResponse, GiftRecord, ReciprocityResponse, RecordsResponse } from '../../shared/types.js';
import { createApp } from '../app.js';
import { openDatabase, type Db } from '../db.js';
import { seedDatabase } from '../seed-data.js';

interface ApiResult<T = unknown> {
  status: number;
  body: T;
  text: string;
  headers: Headers;
}

async function withApi(
  fn: (baseUrl: string, db: Db) => Promise<void>,
  options: { seed?: boolean } = {},
): Promise<void> {
  const db = openDatabase(':memory:');
  if (options.seed) seedDatabase(db);
  const app = createApp(db);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fn(baseUrl, db);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
}

async function call<T = unknown>(
  baseUrl: string,
  path: string,
  init: RequestInit = {},
): Promise<ApiResult<T>> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  const text = await response.text();
  let body: unknown = null;
  if (text.length > 0 && response.headers.get('content-type')?.includes('application/json')) {
    body = JSON.parse(text);
  }
  return { status: response.status, body: body as T, text, headers: response.headers };
}

describe('礼尚 API', () => {
  it('新增对象、记收礼、记回礼、改账、删除形成完整闭环', async () => {
    await withApi(async (baseUrl) => {
      const health = await call<{ status: string }>(baseUrl, '/api/health');
      assert.equal(health.status, 200);
      assert.equal(health.body.status, 'ok');

      const badContact = await call<{ error: { fields: Record<string, string> } }>(
        baseUrl,
        '/api/contacts',
        { method: 'POST', body: JSON.stringify({ name: '   ' }) },
      );
      assert.equal(badContact.status, 422);
      assert.ok(badContact.body.error.fields.name);
      assert.ok(badContact.body.error.fields.relation);

      const createdContact = await call<{ id: number; name: string; relation: string }>(
        baseUrl,
        '/api/contacts',
        {
          method: 'POST',
          body: JSON.stringify({ name: ' 钱多多 ', relation: '朋友', note: ' 测试对象 ' }),
        },
      );
      assert.equal(createdContact.status, 201);
      assert.equal(createdContact.body.name, '钱多多');
      const contactId = createdContact.body.id;

      const badRecord = await call<{ error: { fields: Record<string, string> } }>(
        baseUrl,
        '/api/records',
        {
          method: 'POST',
          body: JSON.stringify({
            contactId,
            direction: 'received',
            amount: '12.345',
            occasion: '婚礼',
            date: '2999-01-01',
          }),
        },
      );
      assert.equal(badRecord.status, 422);
      assert.ok(badRecord.body.error.fields.amount);
      assert.ok(badRecord.body.error.fields.date);

      const received = await call<GiftRecord>(baseUrl, '/api/records', {
        method: 'POST',
        body: JSON.stringify({
          contactId,
          direction: 'received',
          amount: '888.5',
          occasion: '婚礼',
          date: new Date().toLocaleDateString('sv-SE'),
          note: '大学同学',
        }),
      });
      assert.equal(received.status, 201);
      assert.equal(received.body.amountCents, 88850);
      assert.equal(received.body.contactName, '钱多多');

      const given = await call<GiftRecord>(baseUrl, '/api/records', {
        method: 'POST',
        body: JSON.stringify({
          contactId,
          direction: 'given',
          amount: '300.25',
          occasion: '乔迁',
          date: new Date().toLocaleDateString('sv-SE'),
          note: '',
        }),
      });
      assert.equal(given.status, 201);
      const givenId = given.body.id;

      let reciprocity = await call<ReciprocityResponse>(baseUrl, '/api/reciprocity');
      assert.equal(reciprocity.body.items[0]?.pendingCents, 58825);
      assert.equal(reciprocity.body.totals.pendingCents, 58825);

      const dashboard = await call<DashboardResponse>(baseUrl, '/api/dashboard');
      assert.equal(dashboard.body.allTime.pendingCents, 58825);
      assert.equal(dashboard.body.allTime.receivedCents, 88850);
      assert.equal(dashboard.body.allTime.givenCents, 30025);
      assert.equal(dashboard.body.topPending[0]?.name, '钱多多');

      const patched = await call<GiftRecord>(baseUrl, `/api/records/${givenId}`, {
        method: 'PATCH',
        body: JSON.stringify({ amount: '888.50', note: '回礼还清' }),
      });
      assert.equal(patched.status, 200);
      assert.equal(patched.body.amountCents, 88850);
      assert.equal(patched.body.contactId, contactId);
      assert.equal(patched.body.occasion, '乔迁');
      assert.equal(patched.body.note, '回礼还清');

      reciprocity = await call<ReciprocityResponse>(baseUrl, '/api/reciprocity');
      assert.equal(reciprocity.body.items.length, 0);
      assert.equal(reciprocity.body.totals.balancedCount, 1);

      const badPatch = await call<{ error: { fields: Record<string, string> } }>(
        baseUrl,
        `/api/records/${givenId}`,
        { method: 'PATCH', body: JSON.stringify({ date: '2999-01-01' }) },
      );
      assert.equal(badPatch.status, 422);
      assert.ok(badPatch.body.error.fields.date);

      const blockedDelete = await call<{ error: { code: string } }>(
        baseUrl,
        `/api/contacts/${contactId}`,
        { method: 'DELETE' },
      );
      assert.equal(blockedDelete.status, 409);
      assert.equal(blockedDelete.body.error.code, 'CONTACT_HAS_RECORDS');

      const detail = await call<ContactDetail>(baseUrl, `/api/contacts/${contactId}`);
      assert.equal(detail.status, 200);
      assert.equal(detail.body.records.length, 2);
      assert.equal(detail.body.netCents, 0);

      assert.equal((await call(baseUrl, `/api/records/${givenId}`, { method: 'DELETE' })).status, 204);
      assert.equal((await call(baseUrl, `/api/records/${received.body.id}`, { method: 'DELETE' })).status, 204);
      assert.equal((await call(baseUrl, `/api/contacts/${contactId}`, { method: 'DELETE' })).status, 204);

      const finalContacts = await call<{ total: number }>(baseUrl, '/api/contacts');
      assert.equal(finalContacts.body.total, 0);
    });
  });

  it('示例数据的筛选、分页、年度切换和导出保持一致', async () => {
    await withApi(
      async (baseUrl) => {
        const firstPage = await call<RecordsResponse>(baseUrl, '/api/records?page=1&pageSize=5');
        assert.equal(firstPage.status, 200);
        assert.equal(firstPage.body.total, 34);
        assert.equal(firstPage.body.totalPages, 7);
        assert.equal(firstPage.body.items.length, 5);

        const lastPage = await call<RecordsResponse>(baseUrl, '/api/records?page=7&pageSize=5');
        assert.equal(lastPage.body.items.length, 4);

        const filtered = await call<RecordsResponse>(baseUrl, '/api/records?direction=received&q=乔迁');
        assert.ok(filtered.body.total > 0);
        assert.ok(filtered.body.items.every((item) => item.direction === 'received'));

        const dashboard = await call<DashboardResponse>(baseUrl, '/api/dashboard');
        const currentYear = dashboard.body.currentYear;
        assert.equal(dashboard.body.selectedYear, currentYear);
        assert.ok(dashboard.body.years.includes(currentYear));
        assert.ok(dashboard.body.years.includes(currentYear - 1));
        assert.ok(dashboard.body.monthly.length === 12);
        assert.ok(dashboard.body.occasions.length > 0);
        assert.ok(dashboard.body.recent.length <= 6);

        const previous = await call<DashboardResponse>(baseUrl, `/api/dashboard?year=${currentYear - 1}`);
        assert.equal(previous.body.selectedYear, currentYear - 1);
        assert.ok(previous.body.yearSummary.receivedCents > 0);
        assert.equal(previous.body.yearSummary.previousReceivedCents, 0);
        assert.equal(previous.body.yearSummary.receivedDeltaPct, null);

        const csv = await call<string>(
          baseUrl,
          `/api/export.csv?direction=received&year=${currentYear}`,
        );
        assert.equal(csv.status, 200);
        assert.match(csv.headers.get('content-type') ?? '', /text\/csv/);
        assert.match(csv.headers.get('content-disposition') ?? '', /lishang-ledger-\d{4}\.csv/);
        const rawCsv = new Uint8Array(
          await (await fetch(`${baseUrl}/api/export.csv?direction=received&year=${currentYear}`)).arrayBuffer(),
        );
        assert.deepEqual([...rawCsv.slice(0, 3)], [0xef, 0xbb, 0xbf]);
        const lines = csv.text.trim().split('\r\n');
        assert.equal(lines[0], '日期,类型,对象,关系,事由,金额(元),备注');
        assert.ok(lines.length > 1);
        assert.ok(lines.slice(1).every((line) => line.split(',')[1] === '收礼'));

        const contacts = await call<{ items: Array<{ name: string; pendingCents: number }> }>(
          baseUrl,
          '/api/contacts?relation=亲戚',
        );
        assert.ok(contacts.body.items.length >= 3);
        assert.ok(contacts.body.items.every((item) => item.relation === '亲戚'));
      },
      { seed: true },
    );
  });

  it('导出时中和表格公式，并拒绝不合法的查询与请求', async () => {
    await withApi(async (baseUrl) => {
      const contact = await call<{ id: number }>(baseUrl, '/api/contacts', {
        method: 'POST',
        body: JSON.stringify({ name: '=测试对象', relation: '其他' }),
      });
      await call(baseUrl, '/api/records', {
        method: 'POST',
        body: JSON.stringify({
          contactId: contact.body.id,
          direction: 'given',
          amount: '100',
          occasion: '其他',
          date: new Date().toLocaleDateString('sv-SE'),
          note: '=HYPERLINK("http://example.com")',
        }),
      });

      const csv = await call<string>(baseUrl, '/api/export.csv?q=%3D%E6%B5%8B%E8%AF%95');
      const dataLine = csv.text.trim().split('\r\n')[1] ?? '';
      assert.ok(dataLine.includes("'=测试对象"));
      assert.ok(dataLine.includes("\"'=HYPERLINK(\"\"http://example.com\"\")\""));

      const badYear = await call<{ error: { fields: Record<string, string> } }>(
        baseUrl,
        '/api/dashboard?year=1999',
      );
      assert.equal(badYear.status, 422);
      assert.ok(badYear.body.error.fields.year);

      const badDirection = await call(baseUrl, '/api/records?direction=sideways');
      assert.equal(badDirection.status, 422);

      const tooMany = await call(baseUrl, '/api/records?pageSize=100');
      assert.equal(tooMany.status, 422);

      const missingApi = await call(baseUrl, '/api/does-not-exist');
      assert.equal(missingApi.status, 404);

      const invalidJson = await call(baseUrl, '/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"name":',
      });
      assert.equal(invalidJson.status, 400);

      const missingRecord = await call(baseUrl, '/api/records/999999', {
        method: 'PATCH',
        body: JSON.stringify({ amount: '200' }),
      });
      assert.equal(missingRecord.status, 404);

      const badContactId = await call<{ error: { fields: Record<string, string> } }>(
        baseUrl,
        '/api/records',
        {
          method: 'POST',
          body: JSON.stringify({
            contactId: 999999,
            direction: 'given',
            amount: '100',
            occasion: '其他',
            date: new Date().toLocaleDateString('sv-SE'),
          }),
        },
      );
      assert.equal(badContactId.status, 422);
      assert.ok(badContactId.body.error.fields.contactId);
    });
  });
});
