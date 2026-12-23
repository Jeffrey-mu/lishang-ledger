import {
  ArrowRight,
  BookOpenText,
  Check,
  Plus,
  SearchX,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  ContactSummary,
  DashboardResponse,
  MonthlyPoint,
  OccasionStat,
} from '../../shared/types';
import { ContactAvatar } from '../components/ContactAvatar';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorPanel } from '../components/StatePanels';
import {
  formatAmountInput,
  formatCompactYuan,
  formatDateShort,
  formatDelta,
  formatMoney,
  formatSignedMoney,
  pctWidth,
  todayLongLabel,
} from '../lib/format';
import { useDashboard } from '../lib/queries';
import { useUi } from '../ui/UiContext';

function niceCeiling(value: number): number {
  if (value <= 0) return 100;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  let nice: number;
  if (normalized <= 1) nice = 1;
  else if (normalized <= 2) nice = 2;
  else if (normalized <= 2.5) nice = 2.5;
  else if (normalized <= 5) nice = 5;
  else nice = 10;
  return nice * magnitude;
}

function DeltaTag({ pct }: { pct: number | null }) {
  const text = formatDelta(pct);
  if (!text) return null;
  return <span className="delta-tag">{text}</span>;
}

function MonthlyChart({ monthly }: { monthly: MonthlyPoint[] }) {
  const maxValue = Math.max(
    ...monthly.flatMap((point) => [point.receivedCents, point.givenCents]),
    1,
  );
  const top = niceCeiling(maxValue);
  const ticks = [1, 0.75, 0.5, 0.25, 0];

  return (
    <div className="month-chart">
      <div className="month-chart__axis" aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick}>{formatCompactYuan(Math.round(top * tick))}</span>
        ))}
      </div>
      <div className="month-chart__plot">
        <div className="month-chart__canvas">
          <div className="month-chart__grid" aria-hidden="true">
            {ticks.map((tick) => (
              <span key={tick} />
            ))}
          </div>
          <div className="month-chart__groups">
            {monthly.map((point, index) => {
              const receivedHeight = (point.receivedCents / top) * 100;
              const givenHeight = (point.givenCents / top) * 100;
              return (
                <div
                  key={point.month}
                  className="month-group"
                  role="img"
                  aria-label={`${point.month} 月：收礼 ${formatMoney(point.receivedCents)}，送礼 ${formatMoney(point.givenCents)}`}
                  data-tip={`${point.month} 月 · 收 ${formatMoney(point.receivedCents, { trim: true })} · 送 ${formatMoney(point.givenCents, { trim: true })}`}
                >
                  <div className="month-group__bars">
                    <span
                      className="bar bar--received"
                      style={{
                        height: `${receivedHeight}%`,
                        animationDelay: `${index * 28}ms`,
                      }}
                    />
                    <span
                      className="bar bar--given"
                      style={{
                        height: `${givenHeight}%`,
                        animationDelay: `${index * 28 + 60}ms`,
                      }}
                    />
                  </div>
                  <span className="month-group__label">{point.month}月</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function PendingList({ items }: { items: ContactSummary[] }) {
  const { openRecordForm, openContactDetail } = useUi();
  return (
    <ul className="pending-list">
      {items.map((item) => (
        <li key={item.id} className="pending-item">
          <button
            type="button"
            className="pending-item__person"
            onClick={() => openContactDetail(item.id)}
          >
            <ContactAvatar name={item.name} seed={item.id} size="md" />
            <span className="pending-item__id">
              <strong>{item.name}</strong>
              <small>
                {item.relation}
                {item.lastDate ? ` · 最近 ${formatDateShort(item.lastDate)}` : ''}
              </small>
            </span>
          </button>
          <div className="pending-item__side">
            <strong className="text-received">
              {formatMoney(item.pendingCents, { trim: true })}
            </strong>
            <button
              type="button"
              className="mini-action"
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
              回礼
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function RecentList({
  recent,
}: {
  recent: DashboardResponse['recent'];
}) {
  const { openContactDetail } = useUi();
  return (
    <ul className="recent-list">
      {recent.map((record) => (
        <li key={record.id}>
          <button
            type="button"
            className="recent-row"
            onClick={() => openContactDetail(record.contactId)}
          >
            <span
              className={`recent-row__mark recent-row__mark--${record.direction}`}
              aria-hidden="true"
            >
              {record.direction === 'received' ? '收' : '送'}
            </span>
            <span className="recent-row__main">
              <strong>{record.contactName}</strong>
              <small>
                {record.occasion} · {formatDateShort(record.date)}
                {record.note ? ` · ${record.note}` : ''}
              </small>
            </span>
            <span className={`recent-row__amount text-${record.direction}`}>
              {record.direction === 'received' ? '+' : '−'}
              {formatMoney(record.amountCents)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function OccasionBreakdown({ occasions }: { occasions: OccasionStat[] }) {
  const max = Math.max(...occasions.map((item) => item.totalCents), 1);
  return (
    <ul className="occasion-list">
      {occasions.map((item) => (
        <li key={item.occasion} className="occasion-row">
          <div className="occasion-row__head">
            <span className="occasion-row__name">{item.occasion}</span>
            <span className="occasion-row__meta">
              {item.count} 笔 · {formatMoney(item.totalCents, { trim: true })}
            </span>
          </div>
          <div
            className="occasion-bar"
            role="img"
            aria-label={`${item.occasion}：收礼 ${formatMoney(item.receivedCents)}，送礼 ${formatMoney(item.givenCents)}`}
          >
            {item.receivedCents > 0 ? (
              <span
                className="occasion-bar__part occasion-bar__part--received"
                style={{ width: `${pctWidth(item.receivedCents, max)}%` }}
              />
            ) : null}
            {item.givenCents > 0 ? (
              <span
                className="occasion-bar__part occasion-bar__part--given"
                style={{ width: `${pctWidth(item.givenCents, max)}%` }}
              />
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function DashboardSkeleton() {
  return (
    <div className="dashboard-skeleton" role="status">
      <span className="sr-only">正在加载往来总览</span>
      <div className="skeleton skeleton--sheet" />
      <div className="skeleton-grid">
        <div className="skeleton skeleton--panel" />
        <div className="skeleton skeleton--panel" />
      </div>
      <div className="skeleton-grid">
        <div className="skeleton skeleton--panel" />
        <div className="skeleton skeleton--panel" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const [year, setYear] = useState<number | null>(null);
  const { data, isLoading, isError, refetch, isFetching } = useDashboard(year);
  const { openRecordForm, openContactForm } = useUi();

  const header = (
    <PageHeader
      eyebrow={todayLongLabel()}
      title="往来总览"
      description="人情有来往，心里有本账。收与送都记下来，需要回礼时自然从容。"
      actions={
        <button
          type="button"
          className="btn btn-primary page-header__add"
          onClick={() => openRecordForm()}
        >
          <Plus size={17} aria-hidden="true" />
          记一笔
        </button>
      }
    />
  );

  if (isLoading && !data) {
    return (
      <>
        {header}
        <DashboardSkeleton />
      </>
    );
  }

  if (!data) {
    return (
      <>
        {header}
        <ErrorPanel
          message={isError ? '总览数据没有取到。' : '总览数据暂时不可用。'}
          onRetry={() => refetch()}
        />
      </>
    );
  }

  const all = data.allTime;
  const yearSummary = data.yearSummary;
  const activeYear = data.selectedYear;
  const totalRecords = all.receivedCount + all.givenCount;
  const yearTotal = yearSummary.receivedCents + yearSummary.givenCents;
  const sheetAmount = formatMoney(all.pendingCents, { trim: true }).replace(/^¥/, '');

  return (
    <>
      {header}

      <section className="ledger-sheet" aria-labelledby="sheet-title">
        <div className="ledger-sheet__head">
          <div>
            <p className="sheet-kicker">往来总账</p>
            <h2 id="sheet-title">人情有来往，心里有本账</h2>
          </div>
          <div className="seal" aria-hidden="true">
            <span>往</span>
            <span>来</span>
            <span>有</span>
            <span>数</span>
          </div>
        </div>

        <div className="ledger-sheet__body">
          <div className="sheet-main">
            <p className="sheet-label">待回礼总额</p>
            <p className="sheet-amount">
              <span aria-hidden="true">¥</span>
              {sheetAmount}
            </p>
            <p className="sheet-note">
              {all.pendingCount > 0
                ? `${all.pendingCount} 位对象待回礼，按人头分别计算，不互相抵扣。`
                : '目前没有待回礼。每一份收下的心意，都已有着落。'}
            </p>
            {all.pendingCount > 0 ? (
              <Link to="/reciprocity" className="sheet-link">
                查看待回礼
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                className="sheet-link sheet-link--button"
                onClick={() => openRecordForm({ preset: { direction: 'given' } })}
              >
                记一笔送礼
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <dl className="sheet-stats">
            <div className="sheet-stat">
              <dt>
                <span className="legend-dot legend-dot--received" aria-hidden="true" />
                累计收礼
              </dt>
              <dd>{formatMoney(all.receivedCents, { trim: true })}</dd>
              <small>{all.receivedCount} 笔</small>
            </div>
            <div className="sheet-stat">
              <dt>
                <span className="legend-dot legend-dot--given" aria-hidden="true" />
                累计送礼
              </dt>
              <dd>{formatMoney(all.givenCents, { trim: true })}</dd>
              <small>{all.givenCount} 笔</small>
            </div>
            <div className="sheet-stat">
              <dt>往来差额</dt>
              <dd>{formatSignedMoney(all.netCents)}</dd>
              <small>
                {all.netCents > 0 ? '收多于送' : all.netCents < 0 ? '送多于收' : '收送相当'}
              </small>
            </div>
          </dl>
        </div>

        <div className="ledger-sheet__foot">
          <span>共 {all.contactCount} 位人情对象</span>
          <span>数据保存在本机</span>
        </div>
      </section>

      {totalRecords === 0 ? (
        <section className="panel onboarding-panel">
          <EmptyState
            icon={BookOpenText}
            title="账页还是空的"
            description="先记下第一笔收礼或送礼，年度趋势、事由分布和待回礼清单就会自动生成。"
            action={
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => openRecordForm()}
                >
                  <Plus size={17} aria-hidden="true" />
                  记一笔往来
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => openContactForm()}
                >
                  新增对象
                </button>
              </>
            }
          />
        </section>
      ) : (
        <>
          <div className={`dashboard-grid${isFetching ? ' is-refreshing' : ''}`}>
            <section className="panel chart-panel" aria-labelledby="trend-title">
              <div className="panel__head">
                <div>
                  <p className="eyebrow">年度往来</p>
                  <h2 id="trend-title">{activeYear} 年，收与送</h2>
                </div>
                <div className="year-tabs" role="group" aria-label="选择年份">
                  {data.years.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={`year-tab${item === activeYear ? ' is-active' : ''}`}
                      aria-pressed={item === activeYear}
                      onClick={() => setYear(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="trend-meta">
                <div className="trend-meta__item">
                  <span className="legend-dot legend-dot--received" aria-hidden="true" />
                  <span className="trend-meta__label">收礼</span>
                  <strong>{formatMoney(yearSummary.receivedCents, { trim: true })}</strong>
                  <DeltaTag pct={yearSummary.receivedDeltaPct} />
                </div>
                <div className="trend-meta__item">
                  <span className="legend-dot legend-dot--given" aria-hidden="true" />
                  <span className="trend-meta__label">送礼</span>
                  <strong>{formatMoney(yearSummary.givenCents, { trim: true })}</strong>
                  <DeltaTag pct={yearSummary.givenDeltaPct} />
                </div>
              </div>

              {yearTotal === 0 ? (
                <div className="chart-empty">
                  <SearchX size={24} aria-hidden="true" />
                  <p>{activeYear} 年还没有往来记录。</p>
                  {activeYear !== data.currentYear ? (
                    <button
                      type="button"
                      className="text-btn"
                      onClick={() => setYear(data.currentYear)}
                    >
                      回到 {data.currentYear} 年
                    </button>
                  ) : null}
                </div>
              ) : (
                <MonthlyChart key={activeYear} monthly={data.monthly} />
              )}
            </section>

            <section className="panel pending-panel" aria-labelledby="pending-title">
              <div className="panel__head">
                <div>
                  <p className="eyebrow">需要惦记</p>
                  <h2 id="pending-title">待回礼</h2>
                </div>
                <Link to="/reciprocity" className="text-link">
                  全部 {all.pendingCount} 位
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              {data.topPending.length === 0 ? (
                <div className="pending-empty">
                  <span className="pending-empty__icon" aria-hidden="true">
                    <Check size={22} />
                  </span>
                  <p>暂时没有待回礼</p>
                  <small>收到的心意都已回礼，或还没有需要回礼的记录。</small>
                </div>
              ) : (
                <>
                  <PendingList items={data.topPending} />
                  {all.pendingCount > data.topPending.length ? (
                    <p className="pending-more">
                      还有 {all.pendingCount - data.topPending.length} 位，前往待回礼查看。
                    </p>
                  ) : null}
                </>
              )}
            </section>
          </div>

          <div className="dashboard-grid dashboard-grid--lower">
            <section className="panel recent-panel" aria-labelledby="recent-title">
              <div className="panel__head">
                <div>
                  <p className="eyebrow">新近入账</p>
                  <h2 id="recent-title">最近记下</h2>
                </div>
                <Link to="/ledger" className="text-link">
                  查看礼簿
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
              <RecentList recent={data.recent} />
            </section>

            <section className="panel occasion-panel" aria-labelledby="occasion-title">
              <div className="panel__head">
                <div>
                  <p className="eyebrow">{activeYear} 年</p>
                  <h2 id="occasion-title">事由分布</h2>
                </div>
                <div className="mini-legend" aria-hidden="true">
                  <span>
                    <i className="legend-dot legend-dot--received" />
                    收
                  </span>
                  <span>
                    <i className="legend-dot legend-dot--given" />
                    送
                  </span>
                </div>
              </div>
              {data.occasions.length === 0 ? (
                <div className="chart-empty chart-empty--small">
                  <p>这一年还没有可以统计的事由。</p>
                </div>
              ) : (
                <OccasionBreakdown occasions={data.occasions} />
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
