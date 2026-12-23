import { validationError } from './errors.js';

export const MAX_AMOUNT_CENTS = 999_999_999;

const AMOUNT_PATTERN = /^(\d{1,7})(?:\.(\d{1,2}))?$/;

/** Parses a user supplied yuan amount into integer cents without floating point maths. */
export function parseAmountToCents(raw: unknown): number {
  let text = '';
  if (typeof raw === 'string') {
    text = raw.trim();
  } else if (typeof raw === 'number' && Number.isFinite(raw)) {
    text = String(raw);
  }

  const match = AMOUNT_PATTERN.exec(text);
  if (!match) {
    throw validationError({
      amount: '请输入 0.01 到 9,999,999.99 之间的金额，最多保留两位小数。',
    });
  }

  const yuan = Number(match[1]);
  const fraction = (match[2] ?? '').padEnd(2, '0');
  const cents = yuan * 100 + Number(fraction);

  if (cents <= 0) {
    throw validationError({ amount: '金额需要大于 0。' });
  }
  if (cents > MAX_AMOUNT_CENTS) {
    throw validationError({ amount: '单笔金额不能超过 9,999,999.99 元。' });
  }
  return cents;
}

/** Formats cents as a plain decimal string with two digits, e.g. 88800 -> "888.00". */
export function formatCentsPlain(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  const yuan = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, '0');
  return `${sign}${yuan}.${fraction}`;
}

/** Formats cents for an editable amount input, dropping needless trailing zeros. */
export function centsToAmountInput(cents: number): string {
  const plain = formatCentsPlain(cents);
  return plain.endsWith('.00') ? plain.slice(0, -3) : plain;
}
