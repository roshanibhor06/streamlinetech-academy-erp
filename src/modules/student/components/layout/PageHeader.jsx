// Reusable heading used at the top of every module page.
// `actions` is optional and can hold buttons such as "Add New".

export default function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <div className="breadcrumb-line">Student Portal / {title}</div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </div>
  );
}
