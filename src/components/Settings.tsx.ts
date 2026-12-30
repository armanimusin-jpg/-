import { useEffect, useState } from 'react';
import { api } from '../api';

interface Props {
  onToast: (m: { type: string; text: string }) => void;
  onReload: () => void;
}

export default function Settings({ onToast, onReload }: Props) {
  const [s, setS] = useState<any>(null);
  const [host, setHost] = useState('');
  const [port, setPort] = useState('587');
  const [secure, setSecure] = useState(false);
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [fromName, setFromName] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [levels, setLevels] = useState('[1440,120,30]');
  const [testEmail, setTestEmail] = useState('');
  const [testing, setTesting] = useState(false);

  const load = async () => {
    const r = await api.settingsGet();
    setS(r);
    setHost(r.smtpHost);
    setPort(r.smtpPort);
    setSecure(r.smtpSecure);
    setLogin(r.smtpLogin);
    setFromName(r.smtpFromName);
    setFromEmail(r.smtpFromEmail);
    setLevels(r.reminderLevels);
    setPassword('');
  };

  useEffect(() => {
    load();
  }, []);

  if (!s) return <div className="settings-page">Загрузка…</div>;

  const saveSmtp = async () => {
    try {
      const r = await api.settingsSaveSmtp({
        host,
        port: Number(port) || 587,
        secure,
        login,
        password: password || undefined,
        fromName,
        fromEmail,
      });
      if (password && !r.encrypted) {
        onToast({
          type: 'warning',
          text: 'SMTP-пароль сохранён без шифрования (safeStorage недоступен)',
        });
      } else {
        onToast({ type: 'success', text: 'Настройки SMTP сохранены' });
      }
      setPassword('');
      load();
    } catch (e: any) {
      onToast({ type: 'error', text: String(e?.message || e) });
    }
  };

  const testConnection = async () => {
    setTesting(true);
    try {
      const r = await api.settingsTestSmtp();
      if (r.ok) onToast({ type: 'success', text: 'SMTP-соединение установлено' });
      else onToast({ type: 'error', text: 'Ошибка SMTP: ' + r.error });
    } catch (e: any) {
      onToast({ type: 'error', text: String(e?.message || e) });
    } finally {
      setTesting(false);
    }
  };

  const sendTest = async () => {
    if (!testEmail) {
      onToast({ type: 'error', text: 'Укажите email для теста' });
      return;
    }
    const r = await api.settingsSendTestEmail(testEmail);
    if (r.ok) onToast({ type: 'success', text: 'Тестовое письмо отправлено' });
    else onToast({ type: 'error', text: 'Ошибка: ' + r.error });
  };

  const saveLevels = async () => {
    try {
      const arr = JSON.parse(levels);
      if (!Array.isArray(arr) || !arr.every((n) => typeof n === 'number' && n > 0)) {
        throw new Error('Ожидается массив положительных чисел');
      }
      await api.settingsSet('reminder_levels', JSON.stringify(arr));
      onToast({ type: 'success', text: 'Уровни напоминаний сохранены' });
      load();
    } catch (e: any) {
      onToast({ type: 'error', text: 'Некорректный JSON: ' + String(e?.message || e) });
    }
  };

  return (
    <div className="settings-page">
      <h2>Настройки</h2>

      <section className="panel">
        <h3>SMTP</h3>
        {s.smtpPasswordSet && !s.smtpPasswordEncrypted && (
          <div className="warn">
            ⚠ Пароль SMTP сохранён без шифрования — safeStorage недоступен на этой машине.
          </div>
        )}
        <div className="row">
          <label className="field flex">
            <span>Host</span>
            <input className="input" value={host} onChange={(e) => setHost(e.target.value)} placeholder="smtp.example.com" />
          </label>
          <label className="field" style={{ width: 140 }}>
            <span>Port</span>
            <input className="input" value={port} onChange={(e) => setPort(e.target.value)} placeholder="587" />
          </label>
          <label className="checkbox" style={{ alignSelf: 'flex-end', marginBottom: 8 }}>
            <input type="checkbox" checked={secure} onChange={(e) => setSecure(e.target.checked)} />
            Secure (TLS 465)
          </label>
        </div>
        <div className="row">
          <label className="field flex">
            <span>Login</span>
            <input className="input" value={login} onChange={(e) => setLogin(e.target.value)} />
          </label>
          <label className="field flex">
            <span>Password {s.smtpPasswordSet ? '(сохранён — оставьте пустым)' : ''}</span>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={s.smtpPasswordSet ? '••••••••' : ''}
            />
          </label>
        </div>
        <div className="row">
          <label className="field flex">
            <span>From name</span>
            <input className="input" value={fromName} onChange={(e) => setFromName(e.target.value)} />
          </label>
          <label className="field flex">
            <span>From email</span>
            <input className="input" value={fromEmail} onChange={(e) => setFromEmail(e.target.value)} />
          </label>
        </div>
        <div className="row">
          <button className="btn primary" onClick={saveSmtp}>
            Сохранить SMTP
          </button>
          <button className="btn" onClick={testConnection} disabled={testing}>
            {testing ? 'Проверка…' : 'Проверить подключение'}
          </button>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <label className="field flex">
            <span>Email для тестового письма</span>
            <input className="input" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} />
          </label>
          <button className="btn" onClick={sendTest} style={{ alignSelf: 'flex-end' }}>
            Отправить тестовое письмо
          </button>
        </div>
      </section>

      <section className="panel">
        <h3>Правила напоминаний по умолчанию</h3>
        <p className="hint">
          JSON-массив значений в минутах до срока. Например [1440,120,30] = за 24 часа, за 2 часа, за 30 минут.
          Для каждой задачи добавляется её собственное <code>reminder_before_minutes</code>, если задано.
        </p>
        <div className="row">
          <input className="input" value={levels} onChange={(e) => setLevels(e.target.value)} style={{ maxWidth: 320 }} />
          <button className="btn primary" onClick={saveLevels}>
            Сохранить уровни
          </button>
        </div>
      </section>

      <section className="panel">
        <h3>Данные</h3>
        <div className="kv">
          <span>Папка БД:</span>
          <code>{s.dataPath}</code>
        </div>
        <div className="row">
          <button className="btn" onClick={() => api.settingsOpenDataFolder()}>
            Открыть папку с данными
          </button>
          <button
            className="btn"
            onClick={async () => {
              const r = await api.settingsExport();
              if (r.ok) onToast({ type: 'success', text: `Экспортировано: задач ${r.counts.tasks}, сотрудников ${r.counts.employees}` });
              else if (!r.canceled) onToast({ type: 'error', text: String(r.error || 'Ошибка экспорта') });
            }}
          >
            Экспорт в JSON
          </button>
          <button
            className="btn"
            onClick={async () => {
              if (!window.confirm('Импорт добавит записи к существующим. Продолжить?')) return;
              const r = await api.settingsImport();
              if (r.ok) {
                onToast({
                  type: 'success',
                  text: `Импортировано: задач ${r.imported.tasks}, сотрудников ${r.imported.employees}`,
                });
                onReload();
              } else if (!r.canceled) onToast({ type: 'error', text: String(r.error || 'Ошибка импорта') });
            }}
          >
            Импорт из JSON
          </button>
        </div>
      </section>
    </div>
  );
}