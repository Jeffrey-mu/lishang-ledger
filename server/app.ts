import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { DIRECTIONS, type Direction, RELATIONS, type Relation } from '../shared/options.js';
import { recordsToCsv } from './csv.js';
import type { Db } from './db.js';
import { localISODate } from './dates.js';
import { ApiError } from './errors.js';
import {
  createContact,
  createRecord,
  deleteContact,
  deleteRecord,
  getContactDetail,
  getDashboard,
  getRecordById,
  getReciprocity,
  listAllRecords,
  listContactSummaries,
  listRecords,
  type RecordFilters,
  updateContact,
  updateRecord,
} from './ledger.js';
import { centsToAmountInput } from './money.js';
import {
  validateContactCreate,
  validateContactPatch,
  validateRecordInput,
} from './validation.js';

function readQueryString(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new ApiError(422, '查询参数格式不正确。', 'VALIDATION_ERROR', {
      [field]: '查询参数格式不正确。',
    });
  }
  return value;
}

function parseYear(value: unknown): number | undefined {
  const raw = readQueryString(value, 'year')?.trim();
  if (!raw || raw === 'all') return undefined;
  if (!/^\d{4}$/.test(raw)) {
    throw new ApiError(422, '年份格式不正确。', 'VALIDATION_ERROR', {
      year: '年份格式不正确。',
    });
  }
  const year = Number(raw);
  if (year < 2000 || year > 2100) {
    throw new ApiError(422, '年份需在 2000 到 2100 之间。', 'VALIDATION_ERROR', {
      year: '年份需在 2000 到 2100 之间。',
    });
  }
  return year;
}

function parseDirection(value: unknown): Direction | undefined {
  const raw = readQueryString(value, 'direction')?.trim();
  if (!raw || raw === 'all') return undefined;
  if (!DIRECTIONS.includes(raw as Direction)) {
    throw new ApiError(422, '收礼或送礼的类型不正确。', 'VALIDATION_ERROR', {
      direction: '收礼或送礼的类型不正确。',
    });
  }
  return raw as Direction;
}

function parseRelation(value: unknown): Relation | undefined {
  const raw = readQueryString(value, 'relation')?.trim();
  if (!raw || raw === 'all') return undefined;
  if (!RELATIONS.includes(raw as Relation)) {
    throw new ApiError(422, '关系类型不正确。', 'VALIDATION_ERROR', {
      relation: '关系类型不正确。',
    });
  }
  return raw as Relation;
}

function parsePositiveInt(
  value: unknown,
  field: string,
  label: string,
  fallback?: number,
): number | undefined {
  const raw = readQueryString(value, field)?.trim();
  if (!raw) return fallback;
  if (!/^\d+$/.test(raw)) {
    throw new ApiError(422, `${label}格式不正确。`, 'VALIDATION_ERROR', {
      [field]: `${label}格式不正确。`,
    });
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new ApiError(422, `${label}格式不正确。`, 'VALIDATION_ERROR', {
      [field]: `${label}格式不正确。`,
    });
  }
  return parsed;
}

function readIdParam(req: Request, notFoundMessage: string): number {
  const raw = req.params.id;
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
    throw new ApiError(404, notFoundMessage, 'NOT_FOUND');
  }
  return Number(raw);
}

function readRecordFilters(req: Request): RecordFilters {
  const q = readQueryString(req.query.q, 'q')?.trim();
  if (q && q.length > 60) {
    throw new ApiError(422, '搜索内容不能超过 60 个字。', 'VALIDATION_ERROR', {
      q: '搜索内容不能超过 60 个字。',
    });
  }
  return {
    direction: parseDirection(req.query.direction),
    year: parseYear(req.query.year),
    contactId: parsePositiveInt(req.query.contactId, 'contactId', '对象编号'),
    q: q || undefined,
  };
}

function readJsonObject(req: Request): Record<string, unknown> {
  const body: unknown = req.body;
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError(400, '请求内容格式不正确。', 'BAD_REQUEST');
  }
  return body as Record<string, unknown>;
}

function hasOwn(object: Record<string, unknown>, key: string): boolean {
  return Object.hasOwn(object, key);
}

export function createApp(db: Db): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
      );
    }
    next();
  });

  const api = express.Router();
  api.use(express.json({ limit: '100kb' }));

  api.get('/health', (_req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok', database: 'ok', time: new Date().toISOString() });
  });

  api.get('/dashboard', (req, res) => {
    res.json(getDashboard(db, parseYear(req.query.year)));
  });

  api.get('/contacts', (req, res) => {
    const q = readQueryString(req.query.q, 'q')?.trim();
    if (q && q.length > 60) {
      throw new ApiError(422, '搜索内容不能超过 60 个字。', 'VALIDATION_ERROR', {
        q: '搜索内容不能超过 60 个字。',
      });
    }
    const items = listContactSummaries(db, {
      q: q || undefined,
      relation: parseRelation(req.query.relation),
    });
    res.json({ items, total: items.length });
  });

  api.post('/contacts', (req, res) => {
    const input = validateContactCreate(req.body);
    res.status(201).json(createContact(db, input));
  });

  api.get('/contacts/:id', (req, res) => {
    const id = readIdParam(req, '没有找到这位人情对象。');
    res.json(getContactDetail(db, id));
  });

  api.patch('/contacts/:id', (req, res) => {
    const id = readIdParam(req, '没有找到这位人情对象。');
    const patch = validateContactPatch(req.body);
    res.json(updateContact(db, id, patch));
  });

  api.delete('/contacts/:id', (req, res) => {
    const id = readIdParam(req, '没有找到这位人情对象。');
    deleteContact(db, id);
    res.status(204).end();
  });

  api.get('/reciprocity', (_req, res) => {
    res.json(getReciprocity(db));
  });

  api.get('/records', (req, res) => {
    const filters = readRecordFilters(req);
    const page = parsePositiveInt(req.query.page, 'page', '页码', 1) as number;
    const pageSize = parsePositiveInt(req.query.pageSize, 'pageSize', '每页数量', 10) as number;
    if (pageSize > 50) {
      throw new ApiError(422, '每页数量不能超过 50。', 'VALIDATION_ERROR', {
        pageSize: '每页数量不能超过 50。',
      });
    }
    res.json(listRecords(db, filters, page, pageSize));
  });

  api.post('/records', (req, res) => {
    const input = validateRecordInput(req.body);
    res.status(201).json(createRecord(db, input));
  });

  api.patch('/records/:id', (req, res) => {
    const id = readIdParam(req, '没有找到这笔往来记录。');
    const existing = getRecordById(db, id);
    if (!existing) {
      throw new ApiError(404, '没有找到这笔往来记录。', 'RECORD_NOT_FOUND');
    }
    const body = readJsonObject(req);
    const today = localISODate();
    const merged = validateRecordInput(
      {
        contactId: hasOwn(body, 'contactId') ? body.contactId : existing.contactId,
        direction: hasOwn(body, 'direction') ? body.direction : existing.direction,
        amount: hasOwn(body, 'amount') ? body.amount : centsToAmountInput(existing.amountCents),
        occasion: hasOwn(body, 'occasion') ? body.occasion : existing.occasion,
        date: hasOwn(body, 'date') ? body.date : existing.date,
        note: hasOwn(body, 'note') ? body.note : existing.note,
      },
      today,
    );
    res.json(updateRecord(db, id, merged));
  });

  api.delete('/records/:id', (req, res) => {
    const id = readIdParam(req, '没有找到这笔往来记录。');
    deleteRecord(db, id);
    res.status(204).end();
  });

  api.get('/export.csv', (req, res) => {
    const filters = readRecordFilters(req);
    const records = listAllRecords(db, filters);
    const filename = `lishang-ledger-${filters.year ?? 'all'}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(recordsToCsv(records));
  });

  api.use((_req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: '没有找到这个接口。' },
    });
  });

  app.use('/api', api);

  const clientDir = resolve(process.cwd(), 'dist', 'client');
  if (existsSync(clientDir)) {
    const indexFile = resolve(clientDir, 'index.html');
    app.use(
      express.static(clientDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${sep}assets${sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexFile);
    });
  }

  app.use((_req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: '没有找到请求的内容。' },
    });
  });

  app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof ApiError) {
      res.status(error.status).json({
        error: {
          code: error.code,
          message: error.message,
          ...(error.fields ? { fields: error.fields } : {}),
        },
      });
      return;
    }
    const maybeBodyError = error as { type?: string; status?: number };
    if (maybeBodyError?.type === 'entity.parse.failed') {
      res.status(400).json({
        error: { code: 'BAD_JSON', message: '请求内容不是合法的 JSON。' },
      });
      return;
    }
    if (maybeBodyError?.type === 'entity.too.large') {
      res.status(413).json({
        error: { code: 'PAYLOAD_TOO_LARGE', message: '请求内容过大。' },
      });
      return;
    }
    console.error('[api] unexpected error', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: '服务器处理请求时出了点问题，请稍后重试。',
      },
    });
  });

  return app;
}
