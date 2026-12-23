import { DIRECTION_LABELS, type Direction } from '../../shared/options';

export function DirectionBadge({ direction }: { direction: Direction }) {
  return (
    <span className={`dir-badge dir-badge--${direction}`}>
      <span className="dir-badge__dot" aria-hidden="true" />
      {DIRECTION_LABELS[direction]}
    </span>
  );
}
