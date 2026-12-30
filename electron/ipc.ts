import { ipcMain, BrowserWindow, dialog, app, shell } from 'electron';
import path from 'path';
import fs from 'fs';
import { getDb, getSettings, setSetting, saveSmtpPassword } from './db';
import { IPC } from './types';
import { isSmtpConfigured, testSmtp, sendEmail } from './smtp';

export function registerIpcHandlers(win: BrowserWindow) {
  const d = () => getDb();

  // ================== TASKS ==================
  ipcMain.handle(IPC.TASKS_LIST, () => {
    return d()
      .prepare(
        `SELECT t.*, e.full_name AS assignee_name, e.email AS assignee_email
         FROM tasks t LEFT JOIN employees e ON e.id = t.assignee_id
         ORDER BY t.due_at ASC`
      )
      .all();
  });

  ipcMain.handle(IPC.TASKS_GET, (_e, id: number) => {
    return d()
      .prepare(
        `SELECT t.*, e.full_name AS assignee_name, e.email AS assignee_email
         FROM tasks t LEFT JOIN employees e ON e.id = t.assignee_id WHERE t.id = ?`
      )
      .get(id);
  });

  ipcMain.handle(IPC.TASKS_CREATE, (_e, data: any) => {
    validateTask(data);
    const now = new Date().toISOString();
    const info = d()
      .prepare(
        `INSERT INTO tasks (title, description, assignee_id, due_at, priority, status,
          reminder_before_minutes, comment, is_demo, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(
        data.title.trim(),
        data.description || null,
        data.assignee_id || null,
        data.due_at,
        data.priority || 'normal',
        data.status || 'new',
        data.reminder_before_minutes ?? null,
        data.comment || null,
        now,
        now
      );
    win.webContents.send(IPC.EVENT_REFRESH);
    return { id: Number(info.lastInsertRowid) };
  });

  ipcMain.handle(IPC.TASKS_UPDATE, (_e, id: number, data: any) => {
    validateTask(data);
    const now = new Date().toISOString();
    d()
      .prepare(
        `UPDATE tasks SET title=?, description=?, assignee_id=?, due_at=?, priority=?, status=?,
           reminder_before_minutes=?, comment=?, updated_at=? WHERE id=?`
      )
      .run(
        data.title.trim(),
        data.description || null,
        data.assignee_id || null,
        data.due_at,
        data.priority || 'normal',
        data.status || 'new',
        data.reminder_before_minutes ?? null,
        data.comment || null,
        now,
        id
      );
    win.webContents.send(IPC.EVENT_REFRESH);
    return { ok: true };
  });

  ipcMain.handle(IPC.TASKS_DELETE, (_e, id: number) => {
    d().prepare('DELETE FROM tasks WHERE id=?').run(id);
    win.webContents.send(IPC.EVENT_REFRESH);
    return { ok: true };
  });

  ipcMain.handle(IPC.TASKS_UPDATE_STATUS, (_e, id: number, status: string) => {
    if (!['new', 'in_progress', 'review', 'done'].includes(status)) throw new Error('Некорректный статус');
    const now = new Date().toISOString();
    d().prepare('UPDATE tasks SET status=?, updated_at=? WHERE id=?').run(status, now, id);
    win.webContents.send(IPC.EVENT_REFRESH);
    return { ok: true };
  });

  ipcMain.handle(IPC.TASKS_DEMO_GENERATE, () => generateDemoTasks(win));

  ipcMain.handle(IPC.TASKS_DEMO_CLEAR, () => {
    const info = d().prepare('DELETE FROM tasks WHERE is_demo=1').run();
    win.webContents.send(IPC.EVENT_REFRESH);
    return { ok: true, count: info.changes };
  });

  ipcMain.handle(IPC.TASKS_ADD_TEST, () => {
    const now = new Date();
    const emps = d().prepare('SELECT * FROM employees WHERE is_active=1').all() as any[];
    const emp = emps[0];
    const due = new Date(now.getTime() + 2 * 3600_000);
    const info = d()
      .prepare(
        `INSERT INTO tasks (title, description, assignee_id, due_at, priority, status,
          reminder_before_minutes, comment, is_demo, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(
        'Тестовая задача',
        'Создана для проверки напоминаний (срок через 2 часа)',
        emp?.id || null,
        due.toISOString(),
        'normal',
        'new',
        30,
        null,
        now.toISOString(),
        now.toISOString()
      );
    win.webContents.send(IPC.EVENT_REFRESH);
    return { id: Number(info.lastInsertRowid) };
  });

  // ================== EMPLOYEES ==================
  ipcMain.handle(IPC.EMPLOYEES_LIST, () => {
    return d().prepare('SELECT * FROM employees ORDER BY full_name ASC').all();
  });

  ipcMain.handle(IPC.EMPLOYEES_CREATE, (_e, data: any) => {
    if (!data.full_name?.trim()) throw new Error('ФИО обязательно');
    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw new Error('Некорректный email');
    const now = new Date().toISOString();
    const info = d()
      .prepare('INSERT INTO employees (full_name, position, email, is_active, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(data.full_name.trim(), data.position || null, data.email || null, data.is_active ? 1 : 0, now);
    win.webContents.send(IPC.EVENT_REFRESH);
    return { id: Number(info.lastInsertRowid) };
  });

  ipcMain.handle(IPC.EMPLOYEES_UPDATE, (_e, id: number, data: any) => {
    if (!data.full_name?.trim()) throw new Error('ФИО обязательно');
    d()
      .prepare('UPDATE employees SET full_name=?, position=?, email=?, is_active=? WHERE id=?')
      .run(data.full_name.trim(), data.position || null, data.email || null, data.is_active ? 1 : 0, id);
    win.webContents.send(IPC.EVENT_REFRESH);
    return { ok: true };
  });

  ipcMain.handle(IPC.EMPLOYEES_DELETE, (_e, id: number) => {
    d().prepare('DELETE FROM employees WHERE id=?').run(id);
    win.webContents.send(IPC.EVENT_REFRESH);
    return { ok: true };
  });

  // ================== SETTINGS ==================
  ipcMain.handle(IPC.SETTINGS_GET, () => {
    const s = getSettings();
    return {
      smtpHost: s.smtp_host || '',
      smtpPort: s.smtp_port || '587',
      smtpSecure: s.smtp_secure === '1',
      smtpLogin: s.smtp_login || '',
      smtpFromName: s.smtp_from_name || '',
      smtpFromEmail: s.smtp_from_email || '',
      smtpPasswordSet: !!s.smtp_password_enc,
      smtpPasswordEncrypted: s.smtp_password_encrypted === '1',
      reminderLevels: s.reminder_levels || '[1440,120,30]',
      dataPath: app.getPath('userData'),
    };
  });

  ipcMain.handle(IPC.SETTINGS_SET, (_e, key: string, value: string) => {
    if (typeof key !== 'string' || typeof value !== 'string') throw new Error('Неверные параметры');
    setSetting(key, value);
    return { ok: true };
  });

  ipcMain.handle(IPC.SETTINGS_SAVE_SMTP, (_e, data: any) => {
    setSetting('smtp_host', data.host || '');
    setSetting('smtp_port', String(data.port || 587));
    setSetting('smtp_secure', data.secure ? '1' : '0');
    setSetting('smtp_login', data.login || '');
    setSetting('smtp_from_name', data.fromName || '');
    setSetting('smtp_from_email', data.fromEmail || '');
    let encrypted = true;
    if (data.password) {
      const r = saveSmtpPassword(String(data.password));
      encrypted = r.encrypted;
    }
    return { ok: true, encrypted };
  });

  ipcMain.handle(IPC.SETTINGS_TEST_SMTP, async () => await testSmtp());

  ipcMain.handle(IPC.SETTINGS_SEND_TEST_EMAIL, async (_e, to: string) => {
    if (!isSmtpConfigured()) return { ok: false, error: 'SMTP не настроен' };
    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { ok: false, error: 'Некорректный email' };
    try {
      await sendEmail(
        to,
        'Тестовое письмо — Юридическое управление',
        '<p>Это тестовое письмо. Если вы его видите — SMTP настроен корректно.</p>'
      );
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: String(e?.message || e) };
    }
  });

  ipcMain.handle(IPC.SETTINGS_OPEN_DATA_FOLDER, () => {
    shell.openPath(app.getPath('userData'));
    return { ok: true };
  });

  ipcMain.handle(IPC.SETTINGS_EXPORT, async () => {
    const res = await dialog.showSaveDialog(win, {
      title: 'Экспорт данных в JSON',
      defaultPath: path.join(
        app.getPath('documents'),
        `legal-tasks-export-${new Date().toISOString().slice(0, 10)}.json`
      ),
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    const data = {
      exportedAt: new Date().toISOString(),
      version: 1,
      employees: d().prepare('SELECT * FROM employees').all(),
      tasks: d().prepare('SELECT * FROM tasks').all(),
    };
    fs.writeFileSync(res.filePath, JSON.stringify(data, null, 2), 'utf-8');
    return { ok: true, path: res.filePath, counts: { tasks: data.tasks.length, employees: data.employees.length } };
  });

  ipcMain.handle(IPC.SETTINGS_IMPORT, async () => {
    const res = await dialog.showOpenDialog(win, {
      title: 'Импорт из JSON',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return { ok: false, canceled: true };
    try {
      const raw = fs.readFileSync(res.filePaths[0], 'utf-8');
      const data = JSON.parse(raw);
      const now = new Date().toISOString();
      let importedEmp = 0;
      let importedTasks = 0;
      const tx = d().transaction(() => {
        if (Array.isArray(data.employees)) {
          const stmt = d().prepare(
            'INSERT INTO employees(full_name, position, email, is_active, created_at) VALUES (?, ?, ?, ?, ?)'
          );
          for (const e of data.employees) {
            if (e.full_name) {
              stmt.run(e.full_name, e.position || null, e.email || null, e.is_active ? 1 : 0, e.created_at || now);
              importedEmp++;
            }
          }
        }
        if (Array.isArray(data.tasks)) {
          const stmt = d().prepare(
            `INSERT INTO tasks(title, description, assignee_id, due_at, priority, status,
              reminder_before_minutes, comment, is_demo, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
          );
          for (const t of data.tasks) {
            if (!t.title || !t.due_at) continue;
            stmt.run(
              t.title,
              t.description || null,
              t.assignee_id || null,
              t.due_at,
              t.priority || 'normal',
              t.status || 'new',
              t.reminder_before_minutes ?? null,
              t.comment || null,
              t.created_at || now,
              t.updated_at || now
            );
            importedTasks++;
          }
        }
      });
      tx();
      win.webContents.send(IPC.EVENT_REFRESH);
      return { ok: true, imported: { employees: importedEmp, tasks: importedTasks } };
    } catch (e: any) {
      return { ok: false, error: String(e?.message || e) };
    }
  });

  // ================== EMAIL LOG ==================
  ipcMain.handle(IPC.EMAIL_LOG_LIST, () => {
    return d()
      .prepare(
        `SELECT el.*, t.title AS task_title FROM email_log el
         LEFT JOIN tasks t ON t.id = el.task_id
         ORDER BY el.sent_at DESC LIMIT 1000`
      )
      .all();
  });
}

function validateTask(data: any) {
  if (!data || typeof data !== 'object') throw new Error('Нет данных');
  if (!data.title || !String(data.title).trim()) throw new Error('Название задачи обязательно');
  if (!data.due_at) throw new Error('Срок выполнения обязателен');
  if (isNaN(new Date(data.due_at).getTime())) throw new Error('Некорректный формат срока');
  if (data.priority && !['low', 'normal', 'urgent'].includes(data.priority)) throw new Error('Некорректный приоритет');
  if (data.status && !['new', 'in_progress', 'review', 'done'].includes(data.status)) throw new Error('Некорректный статус');
}

function generateDemoTasks(win: BrowserWindow) {
  const d = getDb();
  const now = new Date();
  let emps = d.prepare('SELECT * FROM employees WHERE is_active=1').all() as any[];
  if (emps.length === 0) {
    const demoEmps = [
      { full_name: 'Иванов Иван Иванович', position: 'Ведущий юрист', email: 'ivanov@example.com' },
      { full_name: 'Петров Пётр Петрович', position: 'Старший юрист', email: 'petrov@example.com' },
      { full_name: 'Сидорова Анна Сергеевна', position: 'Юрисконсульт', email: 'sidorova@example.com' },
    ];
    const es = d.prepare('INSERT INTO employees(full_name, position, email, is_active, created_at) VALUES (?, ?, ?, 1, ?)');
    for (const e of demoEmps) es.run(e.full_name, e.position, e.email, now.toISOString());
    emps = d.prepare('SELECT * FROM employees WHERE is_active=1').all() as any[];
  }

  const demoTasks = [
    { title: 'Подготовить договор поставки', description: 'Согласовать условия с контрагентом', status: 'new', priority: 'normal', hours: 24 },
    { title: 'Проверить исковое заявление', description: 'Проверить подсудность и реквизиты', status: 'in_progress', priority: 'urgent', hours: 2 },
    { title: 'Консультация по трудовому спору', description: 'Подготовить правовую позицию', status: 'review', priority: 'normal', hours: 48 },
    { title: 'Подготовить апелляционную жалобу', description: 'Обжаловать решение суда', status: 'new', priority: 'urgent', hours: -2 },
    { title: 'Проверить устав ООО', description: 'Соответствие 312-ФЗ', status: 'done', priority: 'low', hours: 72 },
    { title: 'Ответ на претензию', description: 'Подготовить ответ в установленный срок', status: 'in_progress', priority: 'normal', hours: 30 },
    { title: 'Соглашение о расторжении', description: 'Проверить условия расторжения', status: 'new', priority: 'normal', hours: 96 },
    { title: 'Правовое заключение по сделке', description: 'Анализ рисков и структуры сделки', status: 'review', priority: 'urgent', hours: -1 },
  ];

  const stmt = d.prepare(
    `INSERT INTO tasks(title, description, assignee_id, due_at, priority, status,
      reminder_before_minutes, comment, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );
  const nowIso = now.toISOString();
  for (let i = 0; i < demoTasks.length; i++) {
    const t = demoTasks[i];
    const due = new Date(now.getTime() + t.hours * 3600_000);
    const emp = emps[i % emps.length];
    stmt.run(t.title, t.description, emp?.id || null, due.toISOString(), t.priority, t.status, null, null, nowIso, nowIso);
  }
  win.webContents.send(IPC.EVENT_REFRESH);
  return { ok: true, count: demoTasks.length };
}