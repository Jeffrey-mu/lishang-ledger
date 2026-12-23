import {
  ArrowRight,
  BookOpenText,
  Gift,
  HeartHandshake,
  Info,
  Plus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ContactAvatar } from '../components/ContactAvatar';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorPanel } from '../components/StatePanels';
import {
  formatAmountInput,
  formatDateShort,
  formatMoney,
} from '../lib/format';
import { useReciprocity } from '../lib/queries';
import { useUi } from '../ui/UiContext';

function ReciprocitySkeleton() {
  return (
    <div className="reciprocity-skeleton" role="status">
      <span className="sr-only">正在加载待回礼清单</span>
      <div className="skeleton skeleton--band" />
      <div className="skeleton skeleton--line skeleton--w50" />
      <div className="skeleton skeleton--row" />
      <div className="skeleton skeleton--row" />
      <div className="skeleton skeleton--row" />
    </div>
  );
}

export function ReciprocityPage() {
  const { data, isLoading, isError, refetch } = useReciprocity();
  const { openRecordForm, openContactDetail } = useUi();

  const header = (
    <PageHeader
      eyebrow="待回礼 · 量力而行"
      title="待回礼"
      description="按人头汇总：累计收礼减去累计送礼，正数就是待回礼的参考金额。"
      actions={
        <button
          type="button"
          className="btn btn-jade"
          onClick={() => openRecordForm({ preset: { direction: 'given' } })}
        >
          <Gift size={17} aria-hidden="true" />
          记一笔送礼
        </button>
      }
    />
  );

  if (!data) {
    return (
      <>
        {header}
        {isLoading || !isError ? (
          <ReciprocitySkeleton />
        ) : (
          <ErrorPanel message="待回礼清单没有取到。" onRetry={() => refetch()} />
        )}
      </>
    );
  }

  const { items, totals } = data;

  return (
    <>
      {header}

      <section className="reciprocity-band" aria-label="待回礼汇总">
        <div className="reciprocity-band__main">
          <p className="eyebrow">待回礼合计</p>
          <p className="reciprocity-band__amount">
            {formatMoney(totals.pendingCents, { trim: true })}
          </p>
          <p className="reciprocity-band__note">
            {totals.pendingCount > 0
              ? `${totals.pendingCount} 位对象，按人头分别计算，不互相抵扣。`
              : '目前没有人情账上的待回礼。'}
          </p>
        </div>
        <div className="reciprocity-band__side">
          <div>
            <span>送出多于收回</span>
            <strong>
              {totals.overCount} 位
              {totals.overCount > 0 ? (
                <small>合计 {formatMoney(totals.overCents, { trim: true })}</small>
              ) : null}
            </strong>
          </div>
          <div>
            <span>往来平衡</span>
            <strong>{totals.balancedCount} 位</strong>
          </div>
        </div>
      </section>

      <div className="notice">
        <Info size={18} aria-hidden="true" />
        <p>
          <strong>这是一份提醒，不是一张催款单。</strong>
          人情不必精确对等，金额也不代表关系轻重。实际回礼时，请结合当地习俗、关系亲疏和自己的心意来定。
        </p>
      </div>

      {items.length === 0 ? (
        <section className="panel reciprocity-empty">
          <EmptyState
            icon={HeartHandshake}
            title="暂时没有待回礼"
            description={
              totals.overCount > 0 || totals.balancedCount > 0
                ? '现有的往来都已回礼，或送出更多，账面上很轻松。'
                : '还没有需要回礼的记录。收到心意后，这里会自动帮你记着。'
            }
            action={
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => openRecordForm({ preset: { direction: 'received' } })}
                >
                  <Plus size={17} aria-hidden="true" />
                  记一笔收礼
                </button>
                <Link to="/ledger" className="btn btn-secondary">
                  <BookOpenText size={16} aria-hidden="true" />
                  打开礼簿
                </Link>
              </>
            }
          />
        </section>
      ) : (
        <>
          <div className="rank-head" aria-hidden="true">
            <span>按待回礼金额从高到低</span>
            <span>已收 / 已送</span>
            <span>待回礼</span>
            <span />
          </div>
          <ol className="pending-rank">
            {items.map((item, index) => (
              <li key={item.id} className="rank-row">
                <span className="rank-row__index" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  className="rank-row__person"
                  onClick={() => openContactDetail(item.id)}
                >
                  <ContactAvatar name={item.name} seed={item.id} size="md" />
                  <span className="rank-row__id">
                    <strong>{item.name}</strong>
                    <small>
                      {item.relation}
                      {item.note ? ` · ${item.note}` : ''}
                    </small>
                  </span>
                </button>

                <dl className="rank-row__figures">
                  <div>
                    <dt>已收</dt>
                    <dd>{formatMoney(item.receivedCents, { trim: true })}</dd>
                  </div>
                  <div>
                    <dt>已送</dt>
                    <dd>{formatMoney(item.givenCents, { trim: true })}</dd>
                  </div>
                </dl>

                <div className="rank-row__due">
                  <span>待回礼</span>
                  <strong>{formatMoney(item.pendingCents, { trim: true })}</strong>
                  <small>
                    {item.lastDate ? `最近往来 ${formatDateShort(item.lastDate)}` : ''}
                  </small>
                </div>

                <button
                  type="button"
                  className="btn btn-jade btn-sm rank-row__action"
                  aria-label={`为 ${item.name} 记一笔回礼`}
                  onClick={() =>
                    openRecordForm({
                      preset: {
                        direction: 'given',
                        contactId: item.id,
                        amount: formatAmountInput(item.pendingCents),
                      },
                    })
                  }
                >
                  <Gift size={15} aria-hidden="true" />
                  记一笔回礼
                </button>
              </li>
            ))}
          </ol>
          <p className="rank-footnote">
            <ArrowRight size={15} aria-hidden="true" />
            点击「记一笔回礼」会按当前待回礼金额预填，可以自行修改。记下之后，差额会自动更新。
          </p>
        </>
      )}
    </>
  );
}
