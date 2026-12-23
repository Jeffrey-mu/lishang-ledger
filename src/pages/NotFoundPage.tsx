import { ArrowLeft, BookOpenText } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="not-found">
      <p className="not-found__code" aria-hidden="true">
        404
      </p>
      <p className="eyebrow eyebrow--center">
        <span className="eyebrow__mark" aria-hidden="true" />
        走错账页了
      </p>
      <h1>这页账，翻不到了</h1>
      <p className="not-found__desc">
        可能是链接写错了，或者这笔记录已经被移走。回到总览，或者打开礼簿重新找找。
      </p>
      <div className="not-found__actions">
        <Link to="/" className="btn btn-primary">
          <ArrowLeft size={17} aria-hidden="true" />
          回到总览
        </Link>
        <Link to="/ledger" className="btn btn-secondary">
          <BookOpenText size={16} aria-hidden="true" />
          打开礼簿
        </Link>
      </div>
    </div>
  );
}
