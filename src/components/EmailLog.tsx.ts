import { useEffect, useState } from 'react';
import { api } from '../api';

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  sent: { text: 'Отправлено', cls: 'green' },
  error: { text: 'Ошибка', cls: 'red' },
  skipped: { text: 'Пропущено', cls: 'gray' },
};

export default function EmailLog() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.emailLogList();
      setRows(r);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const off = api.onRefresh(() => load());
    return () => off?.();
  }, []);

  return (
    <div className="emaillog-page">
      <div className="page-header">
        <h2>Журнал писем</h2>
        <button className="btn" onClick={load}>
          Обновить
        </button>
      </div>

      {loading ? (
        <div className="empty big">Загрузка…</div>
      ) : rows.length === 0 ? (
        <div className="empty big">Писем ещё не отправлялось.</div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Время</th>
              <th>Задача</th>
              <th>Получатель</th>
              <th>Тип напоминания</th>
              <th>Статус</th>
              <th>Ошибка</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const st = STATUS_LABEL[r.status] || { text: r.status, cls: 'gray' };
              return (
                <tr key={r.id}>
                  <td>{new Date(r.sent_at).toLocaleString('ru-RU')}</td>
                  <td>{r.task_title || `#${r.task_id}`}</td>
                  <td>{r.recipient || '—'}</td>
                  <td>{r.reminder_type}</td>
                  <td>
                    <span className={`pill ${st.cls}`}>{st.text}</span>
                  </td>
                  <td className="error-cell">{r.error || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}