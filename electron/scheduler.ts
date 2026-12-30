import { BrowserWindow, Notification } from 'electron';
import { getDb, getSettings } from './db';
import { isSmtpConfigured, sendEmail } from './smtp';

let timer: NodeJS.Timeout | null = null;

export function startScheduler(win: BrowserWindow) {
  stopScheduler();
  const run = () => {
    checkReminders(win).catch((e) => console.error('[scheduler]', e));
  };
  run();
  timer = setInterval(run, 30_000);
}

export function stopScheduler() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

interface TaskRow {
  id: number;
  title: string;
  description: string | null;
  assignee_id: number | null;
  due_at: string;
  priority: string;
  status: string;
  reminder_before_minutes: number | null;
  comment: string | null;
  assignee_name: string | null;
  assignee_email: string | null;
  assignee_active: number | null;
}

export async function checkReminders(win: BrowserWindow): Promise<void> {
  const d = getDb();
  const rows = d
    .prepare(
      `SELECT t.*, e.full_name AS assignee_name, e.email AS assignee_email, e.is_active AS assignee_active
       FROM tasks t LEFT JOIN employees e ON e.id = t.assignee_id
       WHERE t.status != 'done'`
    )
    .all() as TaskRow[];

  const now = Date.now();
  for (const task of rows) {
    const due = new Date(task.due_at).getTime();
    if (isNaN(due)) continue;

    const levels = getReminderLevels(task);

    for (const level of levels) {
      const threshold = due - level * 60_000;
      if (now >= threshold && now < due) {
        await maybeSend(task, `remind_${level}`, 'remind', win);
      }
    }
    if (now >= due) {
      await maybeSend(task, 'overdue', 'overdue', win);
    }
  }
}

function getReminderLevels(task: TaskRow): number[] {
  const s = getSettings();
  let levels: number[] = [];
  try {
    if (s.reminder_levels) {
      const parsed = JSON.parse(s.reminder_levels);
      if (Array.isArray(parsed)) {
        levels = parsed.filter((n: any) => typeof n === 'number' && n > 0);
      }
    }
  } catch {}
  if (levels.length === 0) levels = [1440, 120, 30];
  if (typeof task.reminder_before_minutes === 'number' && task.reminder_before_minutes > 0) {
    if (!levels.includes(task.reminder_before_minutes)) levels.push(task.reminder_before_minutes);
  }
  return levels;
}

async function maybeSend(
  task: TaskRow,
  reminderType: string,
  kind: 'remind' | 'overdue',
  win: BrowserWindow
): Promise<void> {
  const d = getDb();

  // Дедупликация: не отправлять повторно (включая skipped)
  const exists = d
    .prepare("SELECT id FROM email_log WHERE task_id = ? AND reminder_type = ? AND status IN ('sent','skipped')")
    .get(task.id, reminderType);
  if (exists) return;

  // 1. Системное уведомление Windows + in-app toast (всегда)
  const title = kind === 'overdue' ? `Просрочено: ${task.title}` : `Напоминание: ${task.title}`;
  const body = `Срок: ${new Date(task.due_at).toLocaleString('ru-RU')}${
    task.assignee_name ? ', исполнитель: ' + task.assignee_name : ''
  }`;
  try {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
    }
  } catch {}
  safeSend(win, 'event:toast', { type: kind === 'overdue' ? 'error' : 'warning', text: title });

  // 2. Email
  const to = task.assignee_email;
  const active = !!task.assignee_active;
  if (!to || !active) {
    recordLog(task.id, to || null, reminderType, 'skipped', 'Нет активного исполнителя с email');
    safeSend(win, 'event:refresh');
    return;
  }
  if (!isSmtpConfigured()) {
    recordLog(task.id, to, reminderType, 'skipped', 'SMTP не настроен');
    safeSend(win, 'event:refresh');
    return;
  }
  try {
    const subject = kind === 'overdue' ? `Просрочено: ${task.title}` : `Напоминание: ${task.title}`;
    await sendEmail(to, subject, buildEmailHtml(task, kind));
    recordLog(task.id, to, reminderType, 'sent', null);
    safeSend(win, 'event:refresh');
  } catch (e: any) {
    recordLog(task.id, to, reminderType, 'error', String(e?.message || e));
    safeSend(win, 'event:refresh');
  }
}

function recordLog(
  taskId: number,
  recipient: string | null,
  reminderType: string,
  status: string,
  error: string | null
): void {
  getDb()
    .prepare(
      'INSERT INTO email_log(task_id, recipient, reminder_type, sent_at, status, error) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(taskId, recipient, reminderType, new Date().toISOString(), status, error);
}

function safeSend(win: BrowserWindow, channel: string, payload?: any) {
  try {
    if (!win.isDestroyed()) win.webContents.send(channel, payload);
  } catch {}
}

function buildEmailHtml(task: TaskRow, kind: 'remind' | 'overdue'): string {
  const pr: Record<string, string> = { low: 'Низкий', normal: 'Обычный', urgent: 'Срочно' };
  const esc = (s: string | null | undefined) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

  return `
  <div style="font-family: Arial, sans-serif; max-width: 620px; color: #222;">
    <h2 style="color:${kind === 'overdue' ? '#c0392b' : '#2c3e50'}; margin:0 0 12px;">
      ${kind === 'overdue' ? 'Задача просрочена' : 'Напоминание о задаче'}
    </h2>
    <h3 style="margin:0 0 8px;">${esc(task.title)}</h3>
    ${task.description ? `<p>${esc(task.description)}</p>` : ''}
    <table style="border-collapse:collapse; margin:12px 0;">
      <tr><td style="padding:4px 12px 4px 0; color:#666;">Исполнитель:</td><td>${esc(task.assignee_name || 'Не назначен')}</td></tr>
      <tr><td style="padding:4px 12px 4px 0; color:#666;">Срок:</td><td>${new Date(task.due_at).toLocaleString('ru-RU')}</td></tr>
      <tr><td style="padding:4px 12px 4px 0; color:#666;">Приоритет:</td><td>${pr[task.priority] || task.priority}</td></tr>
    </table>
    ${task.comment ? `<p><strong>Комментарий:</strong> ${esc(task.comment)}</p>` : ''}
    <hr style="border:none;border-top:1px solid #eee;margin:16px 0;" />
    <p style="color:#888; font-size:12px;">Откройте приложение «Юридическое управление» для просмотра задачи.</p>
  </div>`;
}