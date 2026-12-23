import {
  ArrowUpRight,
  Plus,
  Search,
  SearchX,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { RELATIONS, type Relation } from '../../shared/options';
import type { ContactSummary } from '../../shared/types';
import { ContactAvatar } from '../components/ContactAvatar';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorPanel } from '../components/StatePanels';
import { formatDateShort, formatMoney } from '../lib/format';
import { useDebouncedValue } from '../lib/hooks';
import { useContacts } from '../lib/queries';
import { useUi } from '../ui/UiContext';

type RelationFilter = 'all' | Relation;

function statusOf(contact: ContactSummary): { label: string; tone: string } {
  if (contact.recordCount === 0) return { label: '待记一笔', tone: 'empty' };
  if (contact.netCents > 0) return { label: '待回礼', tone: 'pending' };
  if (contact.netCents < 0) return { label: '送出较多', tone: 'given' };
  return { label: '往来平衡', tone: 'balanced' };
}

function ContactCard({ contact }: { contact: ContactSummary }) {
  const { openContactDetail } = useUi();
  const status = statusOf(contact);
  const balanceLabel =
    contact.netCents > 0 ? '待回礼' : contact.netCents < 0 ? '多送出' : '已平衡';
  const balanceValue =
    contact.netCents > 0
      ? formatMoney(contact.pendingCents, { trim: true })
      : contact.netCents < 0
        ? formatMoney(-contact.netCents, { trim: true })
        : '¥0';
  const balanceClass =
    contact.netCents > 0 ? 'text-received' : contact.netCents < 0 ? 'text-given' : '';

  return (
    <article className="contact-card">
      <button
        type="button"
        className="contact-card__overlay"
        aria-label={`查看 ${contact.name} 的往来明细`}
        onClick={() => openContactDetail(contact.id)}
      />
      <div className="contact-card__top">
        <ContactAvatar name={contact.name} seed={contact.id} size="lg" />
        <div className="contact-card__id">
          <span className="contact-card__name">{contact.name}</span>
          <span className="tag">{contact.relation}</span>
        </div>
        <ArrowUpRight className="contact-card__arrow" size={19} aria-hidden="true" />
      </div>

      <p className={`contact-card__note${contact.note ? '' : ' is-empty'}`}>
        {contact.note || '还没有写下备注'}
      </p>

      <div className="contact-card__stats">
        <div>
          <span>收礼</span>
          <strong>{formatMoney(contact.receivedCents, { trim: true })}</strong>
        </div>
        <div>
          <span>送礼</span>
          <strong>{formatMoney(contact.givenCents, { trim: true })}</strong>
        </div>
        <div>
          <span>{balanceLabel}</span>
          <strong className={balanceClass}>{balanceValue}</strong>
        </div>
      </div>

      <div className="contact-card__foot">
        <span>
          {contact.recordCount === 0
            ? '还没有往来记录'
            : `${contact.recordCount} 笔往来${
                contact.lastDate ? ` · 最近 ${formatDateShort(contact.lastDate)}` : ''
              }`}
        </span>
        <span className={`status-pill status-pill--${status.tone}`}>{status.label}</span>
      </div>
    </article>
  );
}

function ContactsSkeleton() {
  return (
    <div className="contact-grid" role="status">
      <span className="sr-only">正在加载人情对象</span>
      {['first', 'second', 'third', 'fourth', 'fifth', 'sixth'].map((slot) => (
        <div key={slot} className="skeleton skeleton--contact" />
      ))}
    </div>
  );
}

export function ContactsPage() {
  const { openContactForm } = useUi();
  const [query, setQuery] = useState('');
  const [relation, setRelation] = useState<RelationFilter>('all');
  const debouncedQuery = useDebouncedValue(query, 250);

  const { data, isLoading, isError, isFetching, refetch } = useContacts({
    q: debouncedQuery.trim() || undefined,
    relation: relation === 'all' ? undefined : relation,
  });

  const hasFilters = debouncedQuery.trim().length > 0 || relation !== 'all';

  function clearFilters() {
    setQuery('');
    setRelation('all');
  }

  const header = (
    <PageHeader
      eyebrow="人情对象 · 往来有来有往"
      title="人情对象"
      description="谁在你的人生里，留下了哪份心意。点开一位对象，可以看到全部往来明细。"
      actions={
        <button type="button" className="btn btn-primary" onClick={() => openContactForm()}>
          <UserPlus size={17} aria-hidden="true" />
          新增对象
        </button>
      }
    />
  );

  return (
    <>
      {header}

      <section className="filters filters--contacts" aria-label="筛选人情对象">
        <div className="search-field">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索姓名、关系或备注"
            aria-label="搜索人情对象"
          />
          {query ? (
            <button
              type="button"
              className="search-field__clear"
              aria-label="清空搜索"
              onClick={() => setQuery('')}
            >
              <X size={15} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="filter-chips" role="group" aria-label="按关系筛选">
          <button
            type="button"
            className={`chip-option${relation === 'all' ? ' is-active' : ''}`}
            aria-pressed={relation === 'all'}
            onClick={() => setRelation('all')}
          >
            全部
          </button>
          {RELATIONS.map((item) => (
            <button
              key={item}
              type="button"
              className={`chip-option${relation === item ? ' is-active' : ''}`}
              aria-pressed={relation === item}
              onClick={() => setRelation(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {!data ? (
        isLoading || !isError ? (
          <ContactsSkeleton />
        ) : (
          <ErrorPanel message="人情对象列表没有取到。" onRetry={() => refetch()} />
        )
      ) : data.total === 0 ? (
        <section className="panel contacts-empty">
          {hasFilters ? (
            <EmptyState
              icon={SearchX}
              title="没有找到匹配的对象"
              description="换一个关键词，或者清除筛选条件再找找。"
              action={
                <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                  清除筛选
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={UsersRound}
              title="还没有人情对象"
              description="先添加一位亲友、同事或邻居，再为 TA 记下第一笔收礼或送礼。"
              action={
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => openContactForm()}
                >
                  <Plus size={17} aria-hidden="true" />
                  新增第一位对象
                </button>
              }
            />
          )}
        </section>
      ) : (
        <>
          <div className="contacts-count">
            <p>
              {hasFilters ? '筛选到' : '共'} <strong>{data.total}</strong> 位对象
            </p>
            {hasFilters ? (
              <button type="button" className="text-btn" onClick={clearFilters}>
                清除筛选
              </button>
            ) : (
              <span>按最近一次往来排序</span>
            )}
          </div>
          <div className={`contact-grid${isFetching ? ' is-fetching' : ''}`}>
            {data.items.map((contact) => (
              <ContactCard key={contact.id} contact={contact} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
