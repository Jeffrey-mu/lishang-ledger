import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  LoaderCircle,
  Plus,
  X,
} from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import {
  DATE_MIN,
  OCCASIONS,
  type Direction,
  type Occasion,
} from '../../shared/options';
import type { GiftRecord } from '../../shared/types';
import { ApiClientError, api } from '../lib/api';
import { formatAmountInput, todayISO } from '../lib/format';
import { useContacts } from '../lib/queries';
import { useUi, type RecordPreset } from '../ui/UiContext';
import { Dialog } from './Dialog';
import { useToast } from './Toast';

interface RecordModalProps {
  record?: GiftRecord;
  preset?: RecordPreset;
  onClose: () => void;
}

type FieldKey = 'contactId' | 'amount' | 'date' | 'note';
type FieldErrors = Partial<Record<FieldKey, string>>;

const AMOUNT_PATTERN = /^\d{1,7}(?:\.\d{1,2})?$/;

export function RecordModal({ record, preset, onClose }: RecordModalProps) {
  const { openContactForm } = useUi();
  const contactsQuery = useContacts();
  const contacts = contactsQuery.data?.items ?? [];
  const queryClient = useQueryClient();
  const toast = useToast();
  const today = todayISO();

  const [direction, setDirection] = useState<Direction>(
    record?.direction ?? preset?.direction ?? 'received',
  );
  const [contactId, setContactId] = useState(
    record ? String(record.contactId) : preset?.contactId ? String(preset.contactId) : '',
  );
  const [amount, setAmount] = useState(
    record ? formatAmountInput(record.amountCents) : (preset?.amount ?? ''),
  );
  const [occasion, setOccasion] = useState<Occasion>(
    record?.occasion ?? preset?.occasion ?? '其他',
  );
  const [date, setDate] = useState(record?.date ?? preset?.date ?? today);
  const [note, setNote] = useState(record?.note ?? preset?.note ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const contactRef = useRef<HTMLSelectElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  const initialFocusRef = contactId
    ? amountRef
    : contacts.length > 0
      ? contactRef
      : undefined;

  function focusField(field: string | undefined): void {
    if (field === 'contactId') contactRef.current?.focus();
    else if (field === 'amount') amountRef.current?.focus();
    else if (field === 'date') dateRef.current?.focus();
    else if (field === 'note') noteRef.current?.focus();
  }

  function clearError(field: FieldKey): void {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!contactId) {
      next.contactId = '请选择人情对象。';
    }
    const trimmedAmount = amount.trim();
    if (!trimmedAmount) {
      next.amount = '请输入金额。';
    } else if (!AMOUNT_PATTERN.test(trimmedAmount)) {
      next.amount = '请输入 0.01 到 9,999,999.99 之间的金额，最多保留两位小数。';
    } else if (Number(trimmedAmount) <= 0) {
      next.amount = '金额需要大于 0。';
    }
    if (!date) {
      next.date = '请选择日期。';
    } else if (date < DATE_MIN || date > today) {
      next.date = '日期需在 2000-01-01 到今天之间。';
    }
    if (note.trim().length > 200) {
      next.note = '备注不能超过 200 个字。';
    }
    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError('');
      focusField(Object.keys(nextErrors)[0]);
      return;
    }

    setErrors({});
    setFormError('');
    setSubmitting(true);
    const payload = {
      contactId: Number(contactId),
      direction,
      amount: amount.trim(),
      occasion,
      date,
      note: note.trim(),
    };

    try {
      if (record) {
        await api.updateRecord(record.id, payload);
      } else {
        await api.createRecord(payload);
      }
      await queryClient.invalidateQueries();
      toast(
        record
          ? '修改已保存'
          : direction === 'received'
            ? '已记下收礼'
            : '已记下送礼',
      );
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.fields) {
          const fieldErrors: FieldErrors = {};
          for (const key of ['contactId', 'amount', 'date', 'note'] as const) {
            if (error.fields[key]) fieldErrors[key] = error.fields[key];
          }
          setErrors(fieldErrors);
          const first = Object.keys(fieldErrors)[0];
          if (first) focusField(first);
          else setFormError(error.message);
        } else {
          setFormError(error.message);
        }
      } else {
        setFormError('保存失败，请稍后重试。');
      }
      setSubmitting(false);
    }
  }

  const titleId = 'record-modal-title';
  const noContacts = contactsQuery.isSuccess && contacts.length === 0;

  return (
    <Dialog labelledBy={titleId} onClose={onClose} initialFocusRef={initialFocusRef}>
      <div className="dialog__panel record-modal">
        <header className="modal-head">
          <div>
            <p className="eyebrow eyebrow--accent">{record ? '修改账目' : '记一笔'}</p>
            <h2 id={titleId}>{record ? '编辑往来' : '记一笔往来'}</h2>
          </div>
          <button type="button" className="icon-btn" aria-label="关闭" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form className="modal-body form" onSubmit={handleSubmit} noValidate>
          <fieldset className="direction-picker">
            <legend className="field-label">这笔往来是</legend>
            <div className="direction-picker__grid">
              <button
                type="button"
                className={`direction-option direction-option--received${direction === 'received' ? ' is-active' : ''}`}
                aria-pressed={direction === 'received'}
                onClick={() => setDirection('received')}
              >
                <span className="direction-option__icon" aria-hidden="true">
                  <ArrowDownLeft size={20} />
                </span>
                <span className="direction-option__text">
                  <strong>收礼</strong>
                  <small>收到 TA 的心意</small>
                </span>
              </button>
              <button
                type="button"
                className={`direction-option direction-option--given${direction === 'given' ? ' is-active' : ''}`}
                aria-pressed={direction === 'given'}
                onClick={() => setDirection('given')}
              >
                <span className="direction-option__icon" aria-hidden="true">
                  <ArrowUpRight size={20} />
                </span>
                <span className="direction-option__text">
                  <strong>送礼</strong>
                  <small>送出我的祝福</small>
                </span>
              </button>
            </div>
          </fieldset>

          {noContacts ? (
            <div className="form-notice">
              <p>还没有人情对象。先添加一位，再回来记下这笔往来。</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => openContactForm()}
              >
                <Plus size={15} aria-hidden="true" />
                新增对象
              </button>
            </div>
          ) : null}

          <div className="field">
            <label className="field-label" htmlFor="record-contact">
              对象
            </label>
            <div className="select-wrap">
              <select
                id="record-contact"
                ref={contactRef}
                value={contactId}
                onChange={(event) => {
                  setContactId(event.target.value);
                  clearError('contactId');
                }}
                disabled={noContacts || contactsQuery.isLoading}
                aria-invalid={errors.contactId ? true : undefined}
                aria-describedby={errors.contactId ? 'record-contact-error' : undefined}
              >
                <option value="">
                  {contactsQuery.isLoading ? '正在加载对象…' : '请选择人情对象'}
                </option>
                {contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.name} · {contact.relation}
                  </option>
                ))}
              </select>
              <ChevronDown size={17} aria-hidden="true" />
            </div>
            {errors.contactId ? (
              <p className="field-error" id="record-contact-error" role="alert">
                {errors.contactId}
              </p>
            ) : null}
          </div>

          <div className="form-row">
            <div className="field">
              <label className="field-label" htmlFor="record-amount">
                金额
              </label>
              <div className={`money-input${errors.amount ? ' has-error' : ''}`}>
                <span aria-hidden="true">¥</span>
                <input
                  id="record-amount"
                  ref={amountRef}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    clearError('amount');
                  }}
                  aria-invalid={errors.amount ? true : undefined}
                  aria-describedby={errors.amount ? 'record-amount-error' : undefined}
                />
              </div>
              {errors.amount ? (
                <p className="field-error" id="record-amount-error" role="alert">
                  {errors.amount}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="record-date">
                日期
              </label>
              <input
                id="record-date"
                ref={dateRef}
                type="date"
                min={DATE_MIN}
                max={today}
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  clearError('date');
                }}
                aria-invalid={errors.date ? true : undefined}
                aria-describedby={errors.date ? 'record-date-error' : undefined}
              />
              {errors.date ? (
                <p className="field-error" id="record-date-error" role="alert">
                  {errors.date}
                </p>
              ) : null}
            </div>
          </div>

          <div className="field">
            <span className="field-label" id="record-occasion-label">
              事由
            </span>
            <div
              className="chip-options"
              role="group"
              aria-labelledby="record-occasion-label"
            >
              {OCCASIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`chip-option${occasion === item ? ' is-active' : ''}`}
                  aria-pressed={occasion === item}
                  onClick={() => setOccasion(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <div className="field-label-row">
              <label className="field-label" htmlFor="record-note">
                备注 <span className="field-optional">选填</span>
              </label>
              <span className="char-count">{note.length}/200</span>
            </div>
            <textarea
              id="record-note"
              ref={noteRef}
              rows={2}
              maxLength={200}
              placeholder="例如：大学室友，婚礼当日随礼"
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                clearError('note');
              }}
              aria-invalid={errors.note ? true : undefined}
              aria-describedby={errors.note ? 'record-note-error' : undefined}
            />
            {errors.note ? (
              <p className="field-error" id="record-note-error" role="alert">
                {errors.note}
              </p>
            ) : null}
          </div>

          {formError ? (
            <p className="form-error" role="alert">
              {formError}
            </p>
          ) : null}

          <footer className="modal-foot">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={submitting}>
              取消
            </button>
            <button
              type="submit"
              className={`btn ${direction === 'received' ? 'btn-primary' : 'btn-jade'} btn-submit`}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <LoaderCircle size={16} className="spin" aria-hidden="true" />
                  保存中
                </>
              ) : (
                <>
                  <Check size={17} aria-hidden="true" />
                  {record ? '保存修改' : '记下这笔'}
                </>
              )}
            </button>
          </footer>
        </form>
      </div>
    </Dialog>
  );
}
