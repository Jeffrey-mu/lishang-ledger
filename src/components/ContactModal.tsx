import { useQueryClient } from '@tanstack/react-query';
import { Check, LoaderCircle, X } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { RELATIONS, type Relation } from '../../shared/options';
import type { ContactSummary } from '../../shared/types';
import { ApiClientError, api } from '../lib/api';
import { Dialog } from './Dialog';
import { useToast } from './Toast';

interface ContactModalProps {
  contact?: ContactSummary;
  onClose: () => void;
}

type FieldKey = 'name' | 'relation' | 'note';
type FieldErrors = Partial<Record<FieldKey, string>>;

export function ContactModal({ contact, onClose }: ContactModalProps) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(contact?.name ?? '');
  const [relation, setRelation] = useState<Relation>(contact?.relation ?? '朋友');
  const [note, setNote] = useState(contact?.note ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
    if (name.trim().length === 0) next.name = '请填写姓名。';
    else if (name.trim().length > 20) next.name = '姓名不能超过 20 个字。';
    if (note.trim().length > 120) next.note = '备注不能超过 120 个字。';
    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError('');
      if (nextErrors.name) nameRef.current?.focus();
      return;
    }

    setErrors({});
    setFormError('');
    setSubmitting(true);
    const payload = { name: name.trim(), relation, note: note.trim() };

    try {
      if (contact) {
        await api.updateContact(contact.id, payload);
      } else {
        await api.createContact(payload);
      }
      await queryClient.invalidateQueries();
      toast(contact ? '对象资料已更新' : '已新增人情对象');
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError && error.fields) {
        const fieldErrors: FieldErrors = {};
        for (const key of ['name', 'relation', 'note'] as const) {
          if (error.fields[key]) fieldErrors[key] = error.fields[key];
        }
        setErrors(fieldErrors);
        if (fieldErrors.name) {
          nameRef.current?.focus();
        } else if (!Object.keys(fieldErrors).length) {
          setFormError(error.message);
        }
      } else {
        setFormError(error instanceof Error ? error.message : '保存失败，请稍后重试。');
      }
      setSubmitting(false);
    }
  }

  const titleId = 'contact-modal-title';

  return (
    <Dialog labelledBy={titleId} onClose={onClose} initialFocusRef={nameRef}>
      <div className="dialog__panel contact-modal">
        <header className="modal-head">
          <div>
            <p className="eyebrow eyebrow--accent">人情对象</p>
            <h2 id={titleId}>{contact ? '编辑对象资料' : '新增人情对象'}</h2>
          </div>
          <button type="button" className="icon-btn" aria-label="关闭" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form className="modal-body form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label className="field-label" htmlFor="contact-name">
              姓名
            </label>
            <input
              id="contact-name"
              ref={nameRef}
              type="text"
              maxLength={20}
              autoComplete="off"
              placeholder="例如：周明远"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                clearError('name');
              }}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? 'contact-name-error' : undefined}
            />
            {errors.name ? (
              <p className="field-error" id="contact-name-error" role="alert">
                {errors.name}
              </p>
            ) : null}
          </div>

          <div className="field">
            <span className="field-label" id="contact-relation-label">
              关系
            </span>
            <div
              className="chip-options"
              role="group"
              aria-labelledby="contact-relation-label"
            >
              {RELATIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`chip-option${relation === item ? ' is-active' : ''}`}
                  aria-pressed={relation === item}
                  onClick={() => {
                    setRelation(item);
                    clearError('relation');
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
            {errors.relation ? (
              <p className="field-error" role="alert">
                {errors.relation}
              </p>
            ) : null}
          </div>

          <div className="field">
            <div className="field-label-row">
              <label className="field-label" htmlFor="contact-note">
                备注 <span className="field-optional">选填</span>
              </label>
              <span className="char-count">{note.length}/120</span>
            </div>
            <textarea
              id="contact-note"
              rows={3}
              maxLength={120}
              placeholder="例如：大学室友、市场部同事、住在对门"
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                clearError('note');
              }}
              aria-invalid={errors.note ? true : undefined}
              aria-describedby={errors.note ? 'contact-note-error' : undefined}
            />
            {errors.note ? (
              <p className="field-error" id="contact-note-error" role="alert">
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
            <button type="submit" className="btn btn-primary btn-submit" disabled={submitting}>
              {submitting ? (
                <>
                  <LoaderCircle size={16} className="spin" aria-hidden="true" />
                  保存中
                </>
              ) : (
                <>
                  <Check size={17} aria-hidden="true" />
                  {contact ? '保存修改' : '新增对象'}
                </>
              )}
            </button>
          </footer>
        </form>
      </div>
    </Dialog>
  );
}
