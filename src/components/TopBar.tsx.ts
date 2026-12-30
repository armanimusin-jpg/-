export type TabKey = 'board' | 'calendar' | 'employees' | 'settings' | 'emailLog';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'board', label: 'Доска' },
  { key: 'calendar', label: 'Календарь' },
  { key: 'employees', label: 'Сотрудники' },
  { key: 'settings', label: 'Настройки' },
  { key: 'emailLog', label: 'Журнал писем' },
];

export default function TopBar({
  tab,
  onTab,
  onAdd,
}: {
  tab: TabKey;
  onTab: (t: TabKey) => void;
  onAdd: () => void;
}) {
  return (
    <header className="topbar">
      <div className="brand">Юридическое управление</div>
      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`tab ${tab === t.key ? 'active' : ''}`}
            onClick={() => onTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <div className="topbar-actions">
        <button className="btn primary" onClick={onAdd}>
          + Задача
        </button>
      </div>
    </header>
  );
}