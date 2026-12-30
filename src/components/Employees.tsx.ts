import { useState } from 'react';
import { api } from '../api';

interface Props {
  employees: any[];
  onReload: () => void;
  onToast: (m: { type: string; text: string }) => void;
}

export default function Employees({ employees, onReload, onToast }: Props) {
  const [editing, setEditing] = useState<any | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <div className="employees-page">
      <div className="page-header">
        <h2>Сотрудники</h2>
        <button className="btn primary" onClick={() => setCreating(true)}>
          + Сотрудник
        </button>
      </div>

      {employees.length === 0 ? (
        <div className="empty big">Справочник пуст. Добавьте первого сотрудника.</div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>ФИО</th>
              <th>Должность</th>
              <th>Email</th>
              <th>Статус</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {employees.map((e) => (
              <tr key={e.id} className={e.is_active ? '' : 'inactive'}>
                <td>{e.full_name}</td>
                <td>{e.position || '—'}</td>
                <td>{e.email || '—'}</td>
                <td>
                  {e.is_active ? <span className="pill green">Активен</span> : <span className="pill gray">Неактивен</span>}
                </td>
                <td className="actions">
                  <button className="btn small" onClick={() => setEditing(e)}>
                    Изменить
                  </button>
                  <button
                    className="btn small danger"
                    onClick={async () => {
                      if (!window.confirm(`Удалить сотрудника «${e.full_name}»?`)) return;
                      await api.employeesDelete(e.id);
                      onToast({ type: 'success', text: 'Сотрудник удалён' });
                      onReload();
                    }}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {(creating || editing) && (
        <EmployeeModal
          employee={editing}
          onClose={() => {
            setEditing(null);
            setCreating(false);
          }}
          onSave={async (data: any) => {
            try {
              if (editing) {
                await api.employeesUpdate(editing.id, data);
                onToast({ type: 'success', text: 'Сотрудник обновлён' });
              } else {
                await api.employeesCreate(data);
                onToast({ type: 'success', text: 'Сотрудник добавлен' });
              }
              setEditing(null);
              setCreating(false);
              onReload();
            } catch (err: any) {
              onToast({ type: 'error', text: String(err?.message || err) });
            }
          }}
        />
      )}
    </div>
  );
}

function EmployeeModal({
  employee,
  onClose,
  onSave,
}: {
  employee: any | null;
  onClose: () => void;
  onSave: (data: any) => void;
}) {
  const [fullName, setFullName] = useState(employee?.full_name || '');
  const [position, setPosition] = useState(employee?.position || '');
  const [email, setEmail] = useState(employee?.email || '');
  const [active, setActive] = useState(employee ? !!employee.is_active : true);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal small">
        <div className="modal-header">
          <h3>{employee ? 'Редактировать сотрудника' : 'Новый сотрудник'}</h3>
          <button className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <label className="field">
            <span>ФИО *</span>
            <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
          </label>
          <label className="field">
            <span>Должность</span>
            <input className="input" value={position} onChange={(e) => setPosition(e.target.value)} />
          </label>
          <label className="field">
            <span>Email</span>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="checkbox">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Активен
          </label>
        </div>
        <div className="modal-footer">
          <div className="spacer" />
          <button className="btn" onClick={onClose}>
            Отмена
          </button>
          <button
            className="btn primary"
            onClick={() =>
              onSave({
                full_name: fullName,
                position: position || null,
                email: email || null,
                is_active: active,
              })
            }
          >
            Сохранить
          </button>
        </div>
      </div>
    </div>
  );
}