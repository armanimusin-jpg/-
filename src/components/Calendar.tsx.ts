import { useMemo, useState } from 'react';
import { priorityLabel } from '../types';

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function startOfWeek(d: Date): Date {
  const r = new Date(d);
  const day = (r.getDay() + 6) % 7; // Mon=0
  r.setDate(r.getDate() - day);
  r.setHours(0, 0, 0, 0);
  return r;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export default function Calendar({ tasks, onTaskClick }: { tasks: any[]; onTaskClick: (t: any) => void }) {
  const [view, setView] = useState<'month' | 'week'>('month');
  const [cursor, setCursor] = useState(new Date());

  const tasksByDay = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const t of tasks) {
      const d = new Date(t.due_at);
      if (isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      (map[key] ||= []).push(t);
    }
    for (const k in map) map[k].sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime());
    return map;
  }, [tasks]);

  const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  const monthDays = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = startOfWeek(first);
    const arr: Date[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      arr.push(d);
    }
    return arr;
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursor);
    const arr: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      arr.push(d);
    }
    return arr;
  }, [cursor]);

  const shift = (delta: number) => {
    const c = new Date(cursor);
    if (view === 'month') c.setMonth(c.getMonth() + delta);
    else c.setDate(c.getDate() + delta * 7);
    setCursor(c);
  };

  const monthLabel = cursor.toLocaleString('ru-RU', { month: 'long', year: 'numeric' });
  const weekStart = weekDays[0];
  const weekEnd = weekDays[6];
  const weekLabel = `${weekStart.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' })} — ${weekEnd.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' })}`;

  const today = new Date();

  return (
    <div className="calendar-page">
      <div className="calendar-toolbar">
        <button className="btn" onClick={() => shift(-1)}>
          ←
        </button>
        <div className="calendar-title">{view === 'month' ? monthLabel : weekLabel}</div>
        <button className="btn" onClick={() => shift(1)}>
          →
        </button>
        <button className="btn" onClick={() => setCursor(new Date())}>
          Сегодня
        </button>
        <div className="spacer" />
        <div className="segmented">
          <button className={view === 'month' ? 'active' : ''} onClick={() => setView('month')}>
            Месяц
          </button>
          <button className={view === 'week' ? 'active' : ''} onClick={() => setView('week')}>
            Неделя
          </button>
        </div>
      </div>

      {view === 'month' ? (
        <div className="month-grid">
          {DAYS.map((d) => (
            <div key={d} className="day-header">
              {d}
            </div>
          ))}
          {monthDays.map((d, i) => {
            const list = tasksByDay[dayKey(d)] || [];
            const isOther = d.getMonth() !== cursor.getMonth();
            const isToday = sameDay(d, today);
            return (
              <div key={i} className={`day-cell ${isOther ? 'other' : ''} ${isToday ? 'today' : ''}`}>
                <div className="day-num">{d.getDate()}</div>
                {list.slice(0, 3).map((t) => {
                  const overdue = new Date(t.due_at).getTime() < Date.now() && t.status !== 'done';
                  return (
                    <div
                      key={t.id}
                      className={`cal-task priority-bg-${t.priority} ${overdue ? 'overdue' : ''}`}
                      onClick={() => onTaskClick(t)}
                      title={`${t.title} — ${priorityLabel(t.priority)}`}
                    >
                      {t.title}
                    </div>
                  );
                })}
                {list.length > 3 && <div className="more">+{list.length - 3}</div>}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="week-grid">
          {weekDays.map((d, i) => {
            const list = tasksByDay[dayKey(d)] || [];
            const isToday = sameDay(d, today);
            return (
              <div key={i} className={`week-col ${isToday ? 'today' : ''}`}>
                <div className="week-col-header">
                  {DAYS[i]} {d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}
                </div>
                <div className="week-col-body">
                  {list.length === 0 && <div className="empty small">Нет задач</div>}
                  {list.map((t) => {
                    const overdue = new Date(t.due_at).getTime() < Date.now() && t.status !== 'done';
                    return (
                      <div
                        key={t.id}
                        className={`cal-task priority-bg-${t.priority} ${overdue ? 'overdue' : ''}`}
                        onClick={() => onTaskClick(t)}
                      >
                        <div>{t.title}</div>
                        <div className="cal-task-time">
                          {new Date(t.due_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} — {t.assignee_name || '—'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}