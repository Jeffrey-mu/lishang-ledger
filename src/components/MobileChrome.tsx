import {
  BookOpenText,
  HeartHandshake,
  LayoutDashboard,
  Plus,
  UsersRound,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useReciprocity } from '../lib/queries';
import { useUi } from '../ui/UiContext';
import { Brand } from './Sidebar';

export function MobileHeader() {
  const { openRecordForm } = useUi();

  return (
    <header className="mobile-header">
      <Brand />
      <button
        type="button"
        className="btn btn-primary btn-sm mobile-header__add"
        onClick={() => openRecordForm()}
      >
        <Plus size={16} aria-hidden="true" />
        记一笔
      </button>
    </header>
  );
}

export function BottomNav() {
  const { openRecordForm } = useUi();
  const { data: reciprocity } = useReciprocity();
  const pendingCount = reciprocity?.totals.pendingCount ?? 0;

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `bottom-nav__link${isActive ? ' is-active' : ''}`;

  return (
    <nav className="bottom-nav" aria-label="移动端主导航">
      <div className="bottom-nav__inner">
        <NavLink to="/" end className={linkClass}>
          <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>总览</span>
        </NavLink>
        <NavLink to="/ledger" className={linkClass}>
          <BookOpenText size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>礼簿</span>
        </NavLink>
        <div className="bottom-nav__center">
          <button
            type="button"
            className="bottom-nav__fab"
            aria-label="记一笔往来"
            onClick={() => openRecordForm()}
          >
            <Plus size={25} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <NavLink to="/contacts" className={linkClass}>
          <span className="bottom-nav__icon-wrap">
            <UsersRound size={20} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span>人情</span>
        </NavLink>
        <NavLink to="/reciprocity" className={linkClass}>
          <span className="bottom-nav__icon-wrap">
            <HeartHandshake size={20} strokeWidth={1.8} aria-hidden="true" />
            {pendingCount > 0 ? (
              <>
                <span className="bottom-nav__badge" aria-hidden="true">
                  {pendingCount > 9 ? '9+' : pendingCount}
                </span>
                <span className="sr-only">，{pendingCount} 位</span>
              </>
            ) : null}
          </span>
          <span>待回礼</span>
        </NavLink>
      </div>
    </nav>
  );
}
