export default function EmptyState({
  icon = "bi-inbox",
  title = "Nothing to show",
  text = "No records match your criteria.",
}) {
  return (
    <div className="empty-state">
      <i className={`bi ${icon}`} />
      <h6>{title}</h6>
      <div className="small">{text}</div>
    </div>
  );
}
