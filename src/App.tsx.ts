import { useEffect, useState, useCallback } from 'react';
import { api } from './api';
import TopBar, { TabKey } from './components/TopBar';
import Board from './components/Board';
import Calendar from './components/Calendar';
import Employees from './components/Employees';
import Settings from './components/Settings';
import EmailLog from './components/EmailLog';
import TaskModal from './components/TaskModal';
import Toast, { ToastMsg } from './components/Toast';

export default function App() {
  const [tab, setTab] = useState<TabKey>('board');
  const [tasks, setTasks] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [modal, setModal] = useState<{ open: boolean; task: any | null; defaultStatus?: string }>({
    open: false,
    task: null,
  });

  const showToast = useCallback((msg: ToastMsg) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 5000);
  }, []);

  const reload = useCallback(async () => {
    try {
      const [t, e] = await Promise.all([api.tasksList(), api.employeesList()]);
      setTasks(t);
      setEmployees(e);
    } catch (err: any) {
      showToast({ type: 'error', text: 'Ошибка загрузки: ' + String(err?.message || err) });
    }
  }, [showToast]);

  useEffect(() => {
    reload();
    const offRefresh = api.onRefresh(() => reload());
    const offToast = api.onToast((m: any) => showToast(m));
    return () => {
      offRefresh?.();
      offToast?.();
    };
  }, [reload, showToast]);

  const openCreate = (defaultStatus?: string) => setModal({ open: true, task: null, defaultStatus });
  const openEdit = (task: any) => setModal({ open: true, task });

  const handleSave = async (data: any) => {
    try {
      if (modal.task) {
        await api.tasksUpdate(modal.task.id, data);
        showToast({ type: 'success', text: 'Задача обновлена' });
      } else {
        await api.tasksCreate(data);
        showToast({ type: 'success', text: 'Задача создана' });
      }
      setModal({ open: false, task: null });
      reload();
    } catch (err: any) {
      showToast({ type: 'error', text: String(err?.message || err) });
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Удалить задачу? Действие необратимо.')) return;
    try {
      await api.tasksDelete(id);
      showToast({ type: 'success', text: 'Задача удалена' });
      setModal({ open: false, task: null });
      reload();
    } catch (err: any) {
      showToast({ type: 'error', text: String(err?.message || err) });
    }
  };

  return (
    <div className="app">
      <TopBar tab={tab} onTab={setTab} onAdd={() => openCreate()} />
      <main className="main">
        {tab === 'board' && (
          <Board
            tasks={tasks}
            onTaskClick={openEdit}
            onAdd={openCreate}
            onStatusChange={async (id: number, status: string) => {
              await api.tasksUpdateStatus(id, status);
              reload();
            }}
            onToast={showToast}
          />
        )}
        {tab === 'calendar' && <Calendar tasks={tasks} onTaskClick={openEdit} />}
        {tab === 'employees' && (
          <Employees employees={employees} onReload={reload} onToast={showToast} />
        )}
        {tab === 'settings' && <Settings onToast={showToast} onReload={reload} />}
        {tab === 'emailLog' && <EmailLog />}
      </main>

      {modal.open && (
        <TaskModal
          task={modal.task}
          defaultStatus={modal.defaultStatus}
          employees={employees.filter((e) => e.is_active)}
          onClose={() => setModal({ open: false, task: null })}
          onSave={handleSave}
          onDelete={modal.task ? () => handleDelete(modal.task.id) : undefined}
        />
      )}

      {toast && <Toast msg={toast} onClose={() => setToast(null)} />}
    </div>
  );
}