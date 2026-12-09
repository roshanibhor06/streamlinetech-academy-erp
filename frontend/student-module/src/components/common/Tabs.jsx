// tabs: [{ id, label, icon?, count? }]

export default function Tabs({ tabs, active, onChange }) {
  return (
    <div className="app-tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          className={`app-tab ${active === t.id ? "active" : ""}`}
          onClick={() => onChange(t.id)}
        >
          {t.icon && <i className={`bi ${t.icon}`} />}
          {t.label}
          {t.count !== undefined && (
            <span className="tab-count">{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
