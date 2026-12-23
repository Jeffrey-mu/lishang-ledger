import { useQueryClient } from '@tanstack/react-query';
import {
  BookOpenText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Search,
  SearchX,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { DIRECTION_LABELS, type Direction } from '../../shared/options';
import type { GiftRecord } from '../../shared/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ContactAvatar } from '../components/ContactAvatar';
import { DirectionBadge } from '../components/DirectionBadge';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorPanel } from '../components/StatePanels';
import { useToast } from '../components/Toast';
import { ApiClientError, api } from '../lib/api';
import { formatDateDot, formatDateLong, formatMoney } from '../lib/format';
import { useDebouncedValue } from '../lib/hooks';
import { useRecords } from '../lib/queries';
import { useUi } from '../ui/UiContext';

const PAGE_SIZE = 10;

type DirectionFilter = 'all' | Direction;
type YearFilter = 'all' | number;

function LedgerSkeleton() {
  return (
    <div className="ledger-skeleton" role="status">
      <span className="sr-only">正在加载礼簿</span>
      <div className="skeleton skeleton--toolbar" />
      <div className="skeleton skeleton--table" />
    </div>
  );
}

export function LedgerPage() {
  const { openRecordForm, openContactDetail } = useUi();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [direction, setDirection] = useState<DirectionFilter>('all');
  const [year, setYear] = useState<YearFilter>('all');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 280);
  const appliedQuery = debouncedQuery.trim();

  const [deleting, setDeleting] = useState<GiftRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const recordsQuery = useRecords({
    page,
    pageSize: PAGE_SIZE,
    direction: direction === 'all' ? undefined : direction,
    year: year === 'all' ? undefined : year,
    q: appliedQuery || undefined,
  });
  const { data, isLoading, isError, isFetching, refetch } = recordsQuery;

  useEffect(() => {
    if (data && page > data.totalPages) {
      setPage(data.totalPages);
    }
  }, [data, page]);

  function changeDirection(next: DirectionFilter) {
    setDirection(next);
    setPage(1);
  }

  function changeYear(next: YearFilter) {
    setYear(next);
    setPage(1);
  }

  function clearFilters() {
    setDirection('all');
    setYear('all');
    setQuery('');
    setPage(1);
  }

  async function handleDelete() {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await api.deleteRecord(deleting.id);
      await queryClient.invalidateQueries();
      toast('记录已删除');
      setDeleting(null);
    } catch (error) {
      toast(error instanceof ApiClientError ? error.message : '删除失败，请稍后重试。', 'error');
    } finally {
      setDeleteBusy(false);
    }
  }

  const header = (
    <PageHeader
      eyebrow="礼簿 · 全部往来"
      title="礼簿"
      description="每一笔收与送，都按时间记在这里。可以按年份、类型或关键词找到它们。"
      actions={
        <>
          <a
            className={`btn btn-secondary${data && data.total > 0 ? '' : ' is-disabled'}`}
            href={
              data && data.total > 0
                ? api.exportUrl({
                    direction: direction === 'all' ? undefined : direction,
                    year: year === 'all' ? undefined : year,
                    q: appliedQuery || undefined,
                  })
                : undefined
            }
            download
            aria-disabled={data && data.total > 0 ? undefined : true}
            tabIndex={data && data.total > 0 ? undefined : -1}
            onClick={(event) => {
              if (!data || data.total === 0) event.preventDefault();
            }}
          >
            <Download size={16} aria-hidden="true" />
            导出 CSV
          </a>
          <button
            type="button"
            className="btn btn-primary page-header__add"
            onClick={() => openRecordForm()}
          >
            <Plus size={17} aria-hidden="true" />
            记一笔
          </button>
        </>
      }
    />
  );

  if (!data) {
    return (
      <>
        {header}
        {isLoading || !isError ? (
          <LedgerSkeleton />
        ) : (
          <ErrorPanel message="礼簿数据没有取到。" onRetry={() => refetch()} />
        )}
      </>
    );
  }

  const hasFilters = direction !== 'all' || year !== 'all' || appliedQuery.length > 0;
  const filterLabelParts = [
    year === 'all' ? '全部年份' : `${year} 年`,
    direction === 'all' ? '全部类型' : DIRECTION_LABELS[direction],
  ];
  if (appliedQuery) filterLabelParts.push(`搜索“${appliedQuery}”`);

  return (
    <>
      {header}

      <section className="filters" aria-label="筛选往来记录">
        <div className="search-field">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="搜索姓名、事由或备注"
            aria-label="搜索往来记录"
          />
          {query ? (
            <button
              type="button"
              className="search-field__clear"
              aria-label="清空搜索"
              onClick={() => {
                setQuery('');
                setPage(1);
              }}
            >
              <X size={15} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="segmented" role="group" aria-label="按收礼或送礼筛选">
          {(
            [
              ['all', '全部'],
              ['received', '收礼'],
              ['given', '送礼'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`segmented__item${direction === value ? ' is-active' : ''}`}
              aria-pressed={direction === value}
              onClick={() => changeDirection(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="select-wrap select-wrap--filter">
          <select
            value={year}
            aria-label="按年份筛选"
            onChange={(event) =>
              changeYear(event.target.value === 'all' ? 'all' : Number(event.target.value))
            }
          >
            <option value="all">全部年份</option>
            {data.years.map((item) => (
              <option key={item} value={item}>
                {item} 年
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </div>
      </section>

      <div className="ledger-summary">
        <div className="ledger-summary__count">
          <p>
            {filterLabelParts.join(' · ')}，共 <strong>{data.total}</strong> 笔
          </p>
          {isFetching ? <span className="ledger-summary__fetching">正在更新</span> : null}
        </div>
        <div className="ledger-summary__nums">
          <span>
            <i className="legend-dot legend-dot--received" aria-hidden="true" />
            收礼 <strong>{formatMoney(data.summary.receivedCents)}</strong>
          </span>
          <span>
            <i className="legend-dot legend-dot--given" aria-hidden="true" />
            送礼 <strong>{formatMoney(data.summary.givenCents)}</strong>
          </span>
        </div>
        {hasFilters || query ? (
          <button type="button" className="text-btn ledger-summary__clear" onClick={clearFilters}>
            清除筛选
          </button>
        ) : null}
      </div>

      {data.total === 0 ? (
        <section className="panel ledger-empty">
          {hasFilters ? (
            <EmptyState
              icon={SearchX}
              title="没有找到匹配的往来"
              description="换个关键词，或清除筛选条件再试一次。"
              action={
                <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                  清除筛选
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={BookOpenText}
              title="礼簿还是空的"
              description="记下第一笔收礼或送礼，往来就有了开头。"
              action={
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => openRecordForm()}
                >
                  <Plus size={17} aria-hidden="true" />
                  记一笔往来
                </button>
              }
            />
          )}
        </section>
      ) : (
        <>
          <div className={`table-wrap${isFetching ? ' is-fetching' : ''}`}>
            <table className="ledger-table">
              <caption className="sr-only">往来记录列表</caption>
              <thead>
                <tr>
                  <th scope="col">日期</th>
                  <th scope="col">对象</th>
                  <th scope="col">事由</th>
                  <th scope="col">类型</th>
                  <th scope="col" className="is-num">
                    金额
                  </th>
                  <th scope="col">备注</th>
                  <th scope="col" className="cell-actions">
                    <span className="sr-only">操作</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((record) => (
                  <tr key={record.id}>
                    <td className="cell-date">{formatDateDot(record.date)}</td>
                    <td>
                      <button
                        type="button"
                        className="person-link"
                        onClick={() => openContactDetail(record.contactId)}
                      >
                        <ContactAvatar
                          name={record.contactName}
                          seed={record.contactId}
                          size="sm"
                        />
                        <span>
                          <strong>{record.contactName}</strong>
                          <small>{record.contactRelation}</small>
                        </span>
                      </button>
                    </td>
                    <td>
                      <span className="occasion-text">{record.occasion}</span>
                    </td>
                    <td>
                      <DirectionBadge direction={record.direction} />
                    </td>
                    <td className={`is-num amount amount--${record.direction}`}>
                      {record.direction === 'received' ? '+' : '−'}
                      {formatMoney(record.amountCents)}
                    </td>
                    <td className="cell-note">
                      {record.note ? <span title={record.note}>{record.note}</span> : null}
                    </td>
                    <td className="cell-actions">
                      <button
                        type="button"
                        className="icon-btn icon-btn--sm"
                        aria-label={`编辑 ${record.contactName} 的这笔${DIRECTION_LABELS[record.direction]}`}
                        title="编辑"
                        onClick={() => openRecordForm({ record })}
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--sm icon-btn--danger"
                        aria-label={`删除 ${record.contactName} 的这笔${DIRECTION_LABELS[record.direction]}`}
                        title="删除"
                        onClick={() => setDeleting(record)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={`record-cards${isFetching ? ' is-fetching' : ''}`}>
            {data.items.map((record) => (
              <article key={record.id} className="record-card">
                <div className="record-card__top">
                  <button
                    type="button"
                    className="person-link"
                    onClick={() => openContactDetail(record.contactId)}
                  >
                    <ContactAvatar
                      name={record.contactName}
                      seed={record.contactId}
                      size="sm"
                    />
                    <span>
                      <strong>{record.contactName}</strong>
                      <small>{record.contactRelation}</small>
                    </span>
                  </button>
                  <span className={`record-card__amount amount--${record.direction}`}>
                    {record.direction === 'received' ? '+' : '−'}
                    {formatMoney(record.amountCents)}
                  </span>
                </div>
                <div className="record-card__meta">
                  <DirectionBadge direction={record.direction} />
                  <span>{record.occasion}</span>
                  <span>{formatDateLong(record.date)}</span>
                </div>
                {record.note ? <p className="record-card__note">{record.note}</p> : null}
                <div className="record-card__actions">
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => openRecordForm({ record })}
                  >
                    <Pencil size={14} aria-hidden="true" />
                    编辑
                  </button>
                  <button
                    type="button"
                    className="text-btn text-btn--danger"
                    onClick={() => setDeleting(record)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    删除
                  </button>
                </div>
              </article>
            ))}
          </div>

          <nav className="pagination" aria-label="礼簿分页">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1}
            >
              <ChevronLeft size={16} aria-hidden="true" />
              上一页
            </button>
            <p aria-live="polite">
              第 <strong>{page}</strong> / {data.totalPages} 页
              <span>共 {data.total} 笔</span>
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPage((current) => Math.min(data.totalPages, current + 1))}
              disabled={page >= data.totalPages}
            >
              下一页
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </nav>
        </>
      )}

      {deleting ? (
        <ConfirmDialog
          title="删除这笔往来？"
          description={
            <>
              <strong>{deleting.contactName}</strong> · {DIRECTION_LABELS[deleting.direction]}{' '}
              {formatMoney(deleting.amountCents)} · {deleting.occasion} ·{' '}
              {formatDateLong(deleting.date)}。删除后无法恢复，待回礼和年度统计会一起更新。
            </>
          }
          confirmLabel="删除记录"
          busy={deleteBusy}
          onConfirm={handleDelete}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </>
  );
}
