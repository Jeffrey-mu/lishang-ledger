import { useQueryClient } from '@tanstack/react-query';
import { Info, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { GiftRecord } from '../../shared/types';
import { ApiClientError, api } from '../lib/api';
import { formatDateLong, formatMoney } from '../lib/format';
import { useContactDetail } from '../lib/queries';
import { useUi } from '../ui/UiContext';
import { ConfirmDialog } from './ConfirmDialog';
import { ContactAvatar } from './ContactAvatar';
import { Dialog } from './Dialog';
import { DirectionBadge } from './DirectionBadge';
import { ErrorPanel } from './StatePanels';
import { useToast } from './Toast';

type Confirming = { type: 'contact' } | { type: 'record'; record: GiftRecord } | null;

export function ContactDrawer({ contactId, onClose }: { contactId: number; onClose: () => void }) {
  const { data, isLoading, isError, refetch } = useContactDetail(contactId);
  const { openRecordForm, openContactForm } = useUi();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [busy, setBusy] = useState(false);

  const pendingCents = data?.pendingCents ?? 0;
  const statusLabel =
    pendingCents > 0 ? '待回礼参考' : (data?.netCents ?? 0) < 0 ? '送出多于收回' : '往来平衡';
  const statusValue =
    pendingCents > 0
      ? formatMoney(pendingCents, { trim: true })
      : (data?.netCents ?? 0) < 0
        ? formatMoney(Math.abs(data?.netCents ?? 0), { trim: true })
        : '¥0';
  const statusClass =
    pendingCents > 0 ? 'text-received' : (data?.netCents ?? 0) < 0 ? 'text-given' : '';

  async function handleConfirm() {
    if (!confirming || !data || busy) return;
    setBusy(true);
    try {
      if (confirming.type === 'contact') {
        await api.deleteContact(data.id);
        toast('对象已删除');
        setConfirming(null);
        onClose();
        // The deleted contact has no detail anymore: refresh every list, but never its detail query.
        await queryClient.invalidateQueries({
          predicate: (query) => query.queryKey[0] !== 'contact',
        });
        window.setTimeout(() => {
          queryClient.removeQueries({ queryKey: ['contact', data.id], exact: true });
        }, 0);
      } else {
        await api.deleteRecord(confirming.record.id);
        await queryClient.invalidateQueries();
        toast('记录已删除');
        setConfirming(null);
      }
    } catch (error) {
      toast(error instanceof ApiClientError ? error.message : '删除失败，请稍后重试。', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog variant="drawer" labelledBy="contact-drawer-title" onClose={onClose}>
        <div className="dialog__panel drawer">
          <header className="drawer__bar">
            <h2 id="contact-drawer-title" className="drawer__bar-title">
              往来明细
            </h2>
            <button type="button" className="icon-btn" aria-label="关闭明细" onClick={onClose}>
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          {isLoading ? (
            <div className="drawer__loading" role="status">
              <span className="sr-only">正在加载往来明细</span>
              <div className="skeleton skeleton--avatar" />
              <div className="skeleton skeleton--line skeleton--w40" />
              <div className="skeleton skeleton--block" />
              <div className="skeleton skeleton--line" />
              <div className="skeleton skeleton--line" />
              <div className="skeleton skeleton--line skeleton--w70" />
            </div>
          ) : null}

          {isError ? (
            <div className="drawer__error">
              <ErrorPanel message="这位对象的往来明细没有取到。" onRetry={() => refetch()} />
            </div>
          ) : null}

          {data ? (
            <>
              <div className="drawer__scroll">
                <section className="drawer-hero">
                  <ContactAvatar name={data.name} seed={data.id} size="xl" />
                  <div className="drawer-hero__copy">
                    <h3>{data.name}</h3>
                    <div className="drawer-hero__tags">
                      <span className="tag">{data.relation}</span>
                      <span className="tag tag--quiet">往来 {data.recordCount} 笔</span>
                    </div>
                    {data.note ? <p className="drawer-hero__note">{data.note}</p> : null}
                  </div>
                </section>

                <section className="drawer-balance" aria-label="往来结余">
                  <div className="drawer-balance__cell">
                    <span>累计收礼</span>
                    <strong className="text-received">
                      {formatMoney(data.receivedCents, { trim: true })}
                    </strong>
                  </div>
                  <div className="drawer-balance__cell">
                    <span>累计送礼</span>
                    <strong className="text-given">
                      {formatMoney(data.givenCents, { trim: true })}
                    </strong>
                  </div>
                  <div className="drawer-balance__cell">
                    <span>{statusLabel}</span>
                    <strong className={statusClass}>{statusValue}</strong>
                  </div>
                </section>

                <section className="drawer-records" aria-labelledby="drawer-records-title">
                  <div className="drawer-records__head">
                    <h4 id="drawer-records-title">往来记录</h4>
                    <span>按日期从近到远</span>
                  </div>

                  {data.records.length === 0 ? (
                    <div className="drawer-empty">
                      <p>还没有往来记录，为 TA 记下第一笔。</p>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openRecordForm({ preset: { contactId: data.id } })}
                      >
                        <Plus size={15} aria-hidden="true" />
                        记一笔往来
                      </button>
                    </div>
                  ) : (
                    <ol className="timeline">
                      {data.records.map((record) => (
                        <li key={record.id} className="timeline__item">
                          <span
                            className={`timeline__dot timeline__dot--${record.direction}`}
                            aria-hidden="true"
                          />
                          <div className="timeline__body">
                            <div className="timeline__top">
                              <div className="timeline__title">
                                <DirectionBadge direction={record.direction} />
                                <span className="tag tag--quiet">{record.occasion}</span>
                              </div>
                              <strong className={`timeline__amount text-${record.direction}`}>
                                {record.direction === 'received' ? '+' : '−'}
                                {formatMoney(record.amountCents)}
                              </strong>
                            </div>
                            <p className="timeline__date">{formatDateLong(record.date)}</p>
                            {record.note ? <p className="timeline__note">{record.note}</p> : null}
                            <div className="timeline__actions">
                              <button
                                type="button"
                                className="text-btn"
                                onClick={() => openRecordForm({ record })}
                              >
                                <Pencil size={13} aria-hidden="true" />
                                编辑
                              </button>
                              <button
                                type="button"
                                className="text-btn text-btn--danger"
                                onClick={() => setConfirming({ type: 'record', record })}
                              >
                                <Trash2 size={13} aria-hidden="true" />
                                删除
                              </button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                <p className="drawer-hint" id="drawer-delete-hint">
                  <Info size={15} aria-hidden="true" />
                  <span>
                    {data.recordCount > 0
                      ? '待回礼按“累计收礼减去累计送礼”估算。删除全部往来记录后，才可以删除这位对象。'
                      : '这位对象还没有往来记录，可以直接删除。'}
                  </span>
                </p>
              </div>

              <footer className="drawer__foot">
                <button
                  type="button"
                  className="btn btn-primary drawer__primary"
                  onClick={() => openRecordForm({ preset: { contactId: data.id } })}
                >
                  <Plus size={17} aria-hidden="true" />
                  为 TA 记一笔
                </button>
                <div className="drawer__foot-row">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => openContactForm(data)}
                  >
                    <Pencil size={15} aria-hidden="true" />
                    编辑资料
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-ghost"
                    disabled={data.recordCount > 0}
                    title={data.recordCount > 0 ? '先删除该对象的全部往来记录' : undefined}
                    aria-describedby={data.recordCount > 0 ? 'drawer-delete-hint' : undefined}
                    onClick={() => setConfirming({ type: 'contact' })}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    删除对象
                  </button>
                </div>
              </footer>
            </>
          ) : null}
        </div>
      </Dialog>

      {confirming ? (
        <ConfirmDialog
          title={confirming.type === 'contact' ? '删除这位人情对象？' : '删除这笔往来？'}
          description={
            confirming.type === 'contact' ? (
              <>
                <strong>{data?.name}</strong> 还没有任何往来记录。删除后无法恢复。
              </>
            ) : data ? (
              <>
                <strong>{data.name}</strong> · {confirming.record.direction === 'received' ? '收礼' : '送礼'}{' '}
                {formatMoney(confirming.record.amountCents)} · {confirming.record.occasion} ·{' '}
                {formatDateLong(confirming.record.date)}。删除后，待回礼和年度统计会一起更新。
              </>
            ) : null
          }
          confirmLabel={confirming.type === 'contact' ? '删除对象' : '删除记录'}
          busy={busy}
          onConfirm={handleConfirm}
          onClose={() => setConfirming(null)}
        />
      ) : null}
    </>
  );
}
