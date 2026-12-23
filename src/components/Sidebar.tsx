import {
  BookOpenText,
  HeartHandshake,
  LayoutDashboard,
  Lock,
  UsersRound,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useReciprocity } from '../lib/queries';

const NAV_ITEMS = [
  { to: '/', label: '总览', icon: LayoutDashboard, end: true },
  { to: '/ledger', label: '礼簿', icon: BookOpenText, end: false },
  { to: '/contacts', label: '人情对象', icon: UsersRound, end: false },
  { to: '/reciprocity', label: '待回礼', icon: HeartHandshake, end: false },
];

export function Brand() {
  return (
    <NavLink to="/" className="brand" aria-label="礼尚，回到往来总览">
      <span className="brand__seal" aria-hidden="true">
        礼
      </span>
      <span className="brand__text">
        <span className="brand__name">礼尚</span>
        <span className="brand__sub">人情往来簿</span>
      </span>
    </NavLink>
  );
}

export function Sidebar() {
  const { data: reciprocity } = useReciprocity();
  const pendingCount = reciprocity?.totals.pendingCount ?? 0;

  return (
    <aside className="sidebar">
      <Brand />
      <p className="sidebar__caption">账房</p>
      <nav className="sidebar__nav" aria-label="主导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const showBadge = item.to === '/reciprocity' && pendingCount > 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
            >
              <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
              <span className="nav-link__label">{item.label}</span>
              {showBadge ? (
                <>
                  <span className="nav-link__badge" aria-hidden="true">
                    {pendingCount}
                  </span>
                  <span className="sr-only">，{pendingCount} 位</span>
                </>
              ) : (
                <span className="nav-link__dot" aria-hidden="true" />
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="sidebar__foot">
        <div className="sidebar__note">
          <Lock size={15} strokeWidth={1.8} aria-hidden="true" />
          <div>
            <strong>数据只在这台电脑</strong>
            <span>不上传云端，可随时导出 CSV</span>
          </div>
        </div>
        <p className="sidebar__motto">往而不来，非礼也；来而不往，亦非礼也。</p>
      </div>
    </aside>
  );
}
