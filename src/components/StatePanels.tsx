import { AlertTriangle, type LucideIcon, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';

export function ErrorPanel({
  message = '没能加载这部分数据。',
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="state-panel state-panel--error" role="alert">
      <span className="state-panel__icon" aria-hidden="true">
        <AlertTriangle size={22} />
      </span>
      <div>
        <h2>数据暂时没有取到</h2>
        <p>{message} 请确认本地服务正在运行，然后重试。</p>
      </div>
      {onRetry ? (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={15} aria-hidden="true" />
          重试
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`empty-state ${compact ? 'empty-state--compact' : ''}`}>
      <span className="empty-state__icon" aria-hidden="true">
        <Icon size={compact ? 22 : 26} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action ? <div className="empty-state__actions">{action}</div> : null}
    </div>
  );
}
