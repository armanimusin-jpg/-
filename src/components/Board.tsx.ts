import { useRef, useState, useMemo } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from '@dnd-kit/core';
import { STATUSES, priorityLabel } from '../types';
import { api } from '../api';

interface Props {
  tasks: any[];
  onTaskClick: (t: any) => void;
  onAdd: (status?: string) => void;
  onStatusChange: (id: number, status: string) => Promise<void> | void;
  onToast: (m: { type: string; text: string }) => void;
}

export default function Board({ tasks, onTaskClick, onAdd, onStatusChange, onToast }: Props) {
  const [search, setSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const dragRef = useRef(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const assignees = useMemo(() => {
    const m = new Map<number, string>();
    for (const t of tasks) if (t.assignee_id) m.set(t.assignee_id, t.assignee_name || '—');
    return Array.from(m.entries());
  }, [tasks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (q && !((t.title || '').toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q)))
        return false;
      if (assigneeFilter && String(t.assignee_id || '') !== assigneeFilter) return false;
      if (priorityFilter && t.priority !== priorityFilter) return false;
      if (onlyOverdue) {
        const overdue = new Date(t.due_at).getTime() < Date.now() && t.status !== 'done';
        if (!overdue) return false;
      }
      return true;
    });
  }, [tasks, search, assigneeFilter, priorityFilter, onlyOverdue]);

  const byStatus = useMemo(() => {
    const map: Record<string, any[]> = { new: [], in_progress: [], review: [], done: [] };
    for (const t of filtered) map[t.status]?.push(t);
    return map;
  }, [filtered]);

  const handleDragStart = (_e: DragStartEvent) => {
    dragRef.current = true;
  };

  const handleDragEnd = async (e: DragEndEvent) => {
    dragRef.current = false;
    const { active, over } = e;
    if (!over) return;
    const taskId = Number(active.id);
    const newStatus = String(over.id);
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === newStatus) return;
    try {
      await onStatusChange(taskId, newStatus);
    } catch (err: any) {
      onToast({ type: 'error', text: String(err?.message || err) });
    }
  };

  return (
    <div className="board-page">
      <div className="board-toolbar">
        <input
          className="input"
          placeholder="Поиск по названию и описанию…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input select" value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)}>
          <option value="">Все исполнители</option>
          {assignees.map(([id, name]) => (
            <option key={id} value={String(id)}>
              {name}
            </option>
          ))}
        </select>
        <select className="input select" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
          <option value="">Все приоритеты</option>
          <option value="low">Низкий</option>
          <option value="normal">Обычный</option>
          <option value="urgent">Срочно</option>
        </select>
        <label className="checkbox">
          <input type="checkbox" checked={onlyOverdue} onChange={(e) => setOnlyOverdue(e.target.checked)} />
          Только просроченные
        </label>
        <div className="spacer" />
        <button className="btn" onClick={() => api.tasksDemoGenerate().then(() => onToast({ type: 'success', text: 'Демо-задачи созданы' }))}>
          Сгенерировать демо-задачи
        </button>
        <button
          className="btn"
          onClick={async () => {
            if (!window.confirm('Удалить все демо-задачи?')) return;
            const r = await api.tasksDemoClear();
            onToast({ type: 'success', text: `Удалено демо-задач: ${r.count}` });
          }}
        >
          Очистить демо
        </button>
        <button className="btn" onClick={() => api.tasksAddTest().then(() => onToast({ type: 'success', text: 'Тестовая задача создана' }))}>
          + Тестовая задача
        </button>
      </div>

      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="board">
          {STATUSES.map((s) => (
            <Column
              key={s.key}
              status={s.key}
              label={s.label}
              tasks={byStatus[s.key] || []}
              onTaskClick={onTaskClick}
              onAdd={onAdd}
              dragRef={dragRef}
            />
          ))}
        </div>
      </DndContext>
    </div>
  );
}

function Column({
  status,
  label,
  tasks,
  onTaskClick,
  onAdd,
  dragRef,
}: {
  status: string;
  label: string;
  tasks: any[];
  onTaskClick: (t: any) => void;
  onAdd: (s: string) => void;
  dragRef: React.MutableRefObject<boolean>;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div ref={setNodeRef} className={`column ${isOver ? 'over' : ''}`}>
      <div className="column-header">
        <span>{label}</span>
        <span className="count">{tasks.length}</span>
      </div>
      <div className="column-body">
        {tasks.length === 0 && <div className="empty">Перетащите задачу сюда или создайте новую</div>}
        {tasks.map((t) => (
          <TaskCard key={t.id} task={t} onClick={() => onTaskClick(t)} dragRef={dragRef} />
        ))}
      </div>
      <button className="add-btn" onClick={() => onAdd(status)}>
        + Задача
      </button>
    </div>
  );
}

function TaskCard({
  task,
  onClick,
  dragRef,
}: {
  task: any;
  onClick: () => void;
  dragRef: React.MutableRefObject<boolean>;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const downPos = useRef({ x: 0, y: 0 });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: isDragging ? 1000 : undefined }
    : {};

  const overdue = new Date(task.due_at).getTime() < Date.now() && task.status !== 'done';
  const due = new Date(task.due_at);
  const dueStr = due.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`card ${overdue ? 'overdue' : ''} ${isDragging ? 'dragging' : ''}`}
      {...listeners}
      {...attributes}
      onPointerDown={(e) => {
        downPos.current = { x: e.clientX, y: e.clientY };
        listeners?.onPointerDown?.(e as any);
      }}
      onClick={(e) => {
        const dx = e.clientX - downPos.current.x;
        const dy = e.clientY - downPos.current.y;
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5 && !dragRef.current) onClick();
      }}
    >
      <div className="card-title">{task.title}</div>
      <div className="card-meta">
        <span>👤 {task.assignee_name || 'Не назначен'}</span>
        <span>⏰ {dueStr}</span>
      </div>
      <div className="card-badges">
        <span className={`badge priority-${task.priority}`}>{priorityLabel(task.priority)}</span>
        {overdue && <span className="badge overdue-badge">Просрочено</span>}
        {task.reminder_before_minutes != null && (
          <span className="badge reminder-badge">🔔 {task.reminder_before_minutes} мин</span>
        )}
      </div>
    </div>
  );
}