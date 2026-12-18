// Page heading hidden since the ERP topbar already displays the active module title.

export default function PageHeader({ actions }) {
  if (!actions) return null;
  return (
    <div className="page-header">
      <div className="page-header-actions">{actions}</div>
    </div>
  );
}
