import PageHeader from "../layout/PageHeader";

// Temporary page used until each module is built in its own step.
export default function ModulePlaceholder({ item }) {
  return (
    <>
      <PageHeader title={item.label} subtitle={item.description} />

      <div className="card">
        <div className="card-header">Features in this module</div>
        <div className="card-body">
          <ul className="submodule-list">
            {item.submodules.map((s) => (
              <li key={s}>
                <i className="bi bi-check2-circle" />
                {s}
              </li>
            ))}
          </ul>
          <p className="text-muted small mt-3 mb-0">
            This page is a placeholder and will be built in a later step.
          </p>
        </div>
      </div>
    </>
  );
}
