export type TaskStatus = 'new' | 'in_progress' | 'review' | 'done';
export type Priority = 'low' | 'normal' | 'urgent';

export const STATUSES: { key: TaskStatus; label: string }[] = [
  { key: 'new', label: 'Новые' },
  { key: 'in_progress', label: 'В работе' },
  { key: 'review', label: 'На проверке' },
  { key: 'done', label: 'Выполнено' },
];

export const PRIORITIES: { key: Priority; label: string }[] = [
  { key: 'low', label: 'Низкий' },
  { key: 'normal', label: 'Обычный' },
  { key: 'urgent', label: 'Срочно' },
];

export function priorityLabel(p: string): string {
  return PRIORITIES.find((x) => x.key === p)?.label || p;
}