import { useEffect, useState } from 'react';
import { STATUSES, PRIORITIES } from '../types';

interface Props {
  task: any | null;
  defaultStatus?: string;
  employees: any[];
  onClose: () => void;
  onSave: (data: any) => void;
  onDelete?: () => void;
}

function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(v: string): string {
  if (!v) return '';
  return new Date(v).toISOString();
}

export default function TaskModal({ task, defaultStatus, employees, onClose, onSave, onDelete }: Props) {
  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [assigneeId, setAssigneeId] = useState<string>(task?.assignee_id ? String(task.assignee_id) : '');
  const [dueAt, setDueAt] = useState<string>(
    toLocalInput(task?.due_at) ||
      toLocalInput(new Date(Date.now() + 24 * 3600_000).toISOString())
  );
  const [priority, setPriority] = useState(task?.priority || 'normal');
  const [status, setStatus] = useState(task?.status || defaultStatus || 'new');
  const [reminder, setReminder] = useState<string>(
    task?.reminder_before_minutes != null ? String(task.reminder_before_minutes) : ''
  );
  const [comment, setComment] = useState(task?.comment || '');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = () => {
    if (!title.trim()) {
      setError('Укажите название задачи');
      return;
    }
    if (!dueAt) {
      setError('Укажите срок выполнения');
      return;
    }
    onSave({
      title: title.trim(),
      description: description.trim() || null,
      assignee_id: assigneeId ? Number(assigneeId) : null,
      due_at: fromLocalInput(dueAt),
      priority,
      status,
      reminder_before_minutes: reminder === '' ? null : Number(reminder),
      comment: comment.trim() || null,
    });
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3>{task ? 'Редактировать задачу' : 'Новая задача'}</h3>
          <button className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          {error && <div className="form-error">{error}</div>}

          <label className="field">
            <span>Название *</span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          </label>

          <label className="field">
            <span>Описание</span>
            <textarea className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>

          <div className="row">
            <label className="field flex">
              <span>Исполнитель</span>
              <select className="input select" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                <option value="">— Не назначен —</option>
                {employees.map((e) => (
                  <option key={e.id} value={String(e.id)}>
                    {e.full_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field flex">
              <span>Срок выполнения *</span>
              <input
                type="datetime-local"
                className="input"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
              />
            </label>
          </div>

          <div className="row">
            <label className="field flex">
              <span>Приоритет</span>
              <select className="input select" value={priority} onChange={(e) => setPriority(e.target.value)}>
                {PRIORITIES.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field flex">
              <span>Статус</span>
              <select className="input select" value={status} onChange={(e) => setStatus(e.target.value)}>
                {STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="field">
            <span>Напоминание за (минут) — необязательно, добавится к уровням из настроек</span>
            <input
              className="input"
              type="number"
              min={0}
              placeholder="например 30"
              value={reminder}
              onChange={(e) => setReminder(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Комментарий</span>
            <textarea className="input" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
          </label>
        </div>
        <div className="modal-footer">
          {onDelete && (
            <button className="btn danger" onClick={onDelete}>
              Удалить
            </button>
          )}
          <div className="spacer" />
          <button className="btn" onClick={onClose}>
            Отмена
          </button>
          <button className="btn primary" onClick={submit}>
            {task ? 'Сохранить' : 'Создать'}
          </button>
        </div>
      </div>
    </div>
  );
}