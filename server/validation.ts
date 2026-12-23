import {
  DIRECTIONS,
  type Direction,
  OCCASIONS,
  type Occasion,
  RELATIONS,
  type Relation,
} from '../shared/options.js';
import { isGiftDateAllowed, localISODate } from './dates.js';
import { ApiError, validationError } from './errors.js';
import { parseAmountToCents } from './money.js';

type Body = Record<string, unknown>;

function hasOwn(object: Body, key: string): boolean {
  return Object.hasOwn(object, key);
}

function asObject(body: unknown): Body {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError(400, '请求内容格式不正确。', 'BAD_REQUEST');
  }
  return body as Body;
}

export interface ContactInput {
  name: string;
  relation: Relation;
  note: string;
}

export type ContactPatch = Partial<ContactInput>;

function readContactFields(input: Body, partial: boolean): ContactPatch {
  const fields: Record<string, string> = {};
  const result: ContactPatch = {};

  if (!partial || hasOwn(input, 'name')) {
    const raw = input.name;
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      fields.name = '请填写姓名。';
    } else if (raw.trim().length > 20) {
      fields.name = '姓名不能超过 20 个字。';
    } else {
      result.name = raw.trim();
    }
  }

  if (!partial || hasOwn(input, 'relation')) {
    if (typeof input.relation !== 'string' || !RELATIONS.includes(input.relation as Relation)) {
      fields.relation = '请选择关系类型。';
    } else {
      result.relation = input.relation as Relation;
    }
  }

  if (!partial || hasOwn(input, 'note')) {
    const raw = input.note;
    if (raw === undefined || raw === null) {
      result.note = '';
    } else if (typeof raw !== 'string') {
      fields.note = '备注格式不正确。';
    } else if (raw.trim().length > 120) {
      fields.note = '备注不能超过 120 个字。';
    } else {
      result.note = raw.trim();
    }
  }

  if (Object.keys(fields).length > 0) {
    throw validationError(fields);
  }
  return result;
}

export function validateContactCreate(body: unknown): ContactInput {
  return readContactFields(asObject(body), false) as ContactInput;
}

export function validateContactPatch(body: unknown): ContactPatch {
  const input = asObject(body);
  const allowed = ['name', 'relation', 'note'];
  if (!allowed.some((key) => hasOwn(input, key))) {
    throw validationError({ form: '没有需要更新的内容。' });
  }
  return readContactFields(input, true);
}

export interface RecordInput {
  contactId: number;
  direction: Direction;
  amountCents: number;
  occasion: Occasion;
  date: string;
  note: string;
}

export function validateRecordInput(body: unknown, today: string = localISODate()): RecordInput {
  const input = asObject(body);
  const fields: Record<string, string> = {};
  const result: Partial<RecordInput> = {};

  const contactId =
    typeof input.contactId === 'string' && /^\d+$/.test(input.contactId)
      ? Number(input.contactId)
      : input.contactId;
  if (typeof contactId !== 'number' || !Number.isInteger(contactId) || contactId <= 0) {
    fields.contactId = '请选择人情对象。';
  } else {
    result.contactId = contactId;
  }

  if (typeof input.direction !== 'string' || !DIRECTIONS.includes(input.direction as Direction)) {
    fields.direction = '请选择收礼或送礼。';
  } else {
    result.direction = input.direction as Direction;
  }

  if (input.amount === undefined || input.amount === null || input.amount === '') {
    fields.amount = '请输入金额。';
  } else {
    try {
      result.amountCents = parseAmountToCents(input.amount);
    } catch (error) {
      if (error instanceof ApiError && error.fields?.amount) {
        fields.amount = error.fields.amount;
      } else {
        fields.amount = '金额格式不正确。';
      }
    }
  }

  if (typeof input.occasion !== 'string' || !OCCASIONS.includes(input.occasion as Occasion)) {
    fields.occasion = '请选择事由。';
  } else {
    result.occasion = input.occasion as Occasion;
  }

  if (typeof input.date !== 'string' || input.date.length === 0) {
    fields.date = '请选择日期。';
  } else if (!isGiftDateAllowed(input.date, today)) {
    fields.date = '日期需在 2000-01-01 到今天之间。';
  } else {
    result.date = input.date;
  }

  if (input.note === undefined || input.note === null) {
    result.note = '';
  } else if (typeof input.note !== 'string') {
    fields.note = '备注格式不正确。';
  } else if (input.note.trim().length > 200) {
    fields.note = '备注不能超过 200 个字。';
  } else {
    result.note = input.note.trim();
  }

  if (Object.keys(fields).length > 0) {
    throw validationError(fields);
  }
  return result as RecordInput;
}
