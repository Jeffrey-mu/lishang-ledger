export const RELATIONS = ['亲戚', '朋友', '同事', '同学', '邻居', '其他'] as const;
export type Relation = (typeof RELATIONS)[number];

export const OCCASIONS = [
  '婚礼',
  '满月',
  '乔迁',
  '寿宴',
  '升学',
  '丧仪',
  '节庆',
  '其他',
] as const;
export type Occasion = (typeof OCCASIONS)[number];

export const DIRECTIONS = ['received', 'given'] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const DIRECTION_LABELS: Record<Direction, string> = {
  received: '收礼',
  given: '送礼',
};

export const DATE_MIN = '2000-01-01';
