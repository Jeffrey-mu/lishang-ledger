const moneyFormatter = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const integerFormatter = new Intl.NumberFormat('zh-CN', {
  maximumFractionDigits: 0,
});

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function todayLongLabel(): string {
  const now = new Date();
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · ${weekdays[now.getDay()]}`;
}

/** Formats integer cents as CNY. `trim` drops ".00" for large summary numbers. */
export function formatMoney(cents: number, options: { trim?: boolean } = {}): string {
  const absolute = Math.abs(cents);
  const sign = cents < 0 ? '−' : '';
  if (options.trim && absolute % 100 === 0) {
    return `${sign}¥${integerFormatter.format(absolute / 100)}`;
  }
  return `${sign}¥${moneyFormatter.format(absolute / 100)}`;
}

export function formatSignedMoney(cents: number): string {
  if (cents === 0) return '¥0';
  return `${cents > 0 ? '+' : '−'}${formatMoney(Math.abs(cents), { trim: cents % 100 === 0 })}`;
}

/** Formats cents for an editable amount input, dropping needless trailing zeros. */
export function formatAmountInput(cents: number): string {
  const yuan = Math.floor(cents / 100);
  const fraction = cents % 100;
  if (fraction === 0) return String(yuan);
  return `${yuan}.${String(fraction).padStart(2, '0')}`;
}

/** Compact axis label for chart ticks, e.g. 120000 -> "¥1.2k". */
export function formatCompactYuan(cents: number): string {
  const yuan = cents / 100;
  if (yuan === 0) return '¥0';
  if (yuan >= 10000) {
    const value = yuan / 10000;
    return `¥${Number.isInteger(value) ? value : value.toFixed(1)}万`;
  }
  if (yuan >= 1000) {
    const value = yuan / 1000;
    return `¥${Number.isInteger(value) ? value : value.toFixed(1)}k`;
  }
  return `¥${integerFormatter.format(yuan)}`;
}

export function formatDelta(pct: number | null): string | null {
  if (pct === null) return null;
  if (pct === 0) return '与去年持平';
  const absolute = Math.abs(pct);
  const text = Number.isInteger(absolute) ? String(absolute) : absolute.toFixed(1);
  return `较去年 ${pct > 0 ? '+' : '−'}${text}%`;
}

export function parseDateParts(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

export function formatDateLong(date: string): string {
  const { year, month, day } = parseDateParts(date);
  return `${year}年${month}月${day}日`;
}

export function formatDateShort(date: string): string {
  const { month, day } = parseDateParts(date);
  return `${month}月${day}日`;
}

export function formatDateDot(date: string): string {
  const { year, month, day } = parseDateParts(date);
  return `${year}.${pad(month)}.${pad(day)}`;
}

export function dayOfMonth(date: string): string {
  return pad(parseDateParts(date).day);
}

export function monthLabel(date: string): string {
  return `${parseDateParts(date).month}月`;
}

export function firstChar(name: string): string {
  return Array.from(name.trim())[0] ?? '礼';
}

export function avatarTone(seed: string): number {
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973;
  }
  return hash % 7;
}

export function formatAmountWithSign(cents: number, direction: 'received' | 'given'): string {
  return `${direction === 'received' ? '+' : '−'}${formatMoney(Math.abs(cents))}`;
}

export function pctWidth(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  return Math.max(2, Math.round((value / max) * 100));
}
