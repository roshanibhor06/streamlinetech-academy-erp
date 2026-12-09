export default function ConfirmModal({
  show,
  title = "Are you sure?",
  message = "This action cannot be undone.",
  confirmLabel = "Delete",
  onConfirm,
  onCancel,
}) {
  if (!show) return null;

  return (
    <div
      className="app-modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div className="app-modal sm">
        <div className="app-modal-body text-center pt-4">
          <div className="confirm-icon">
            <i className="bi bi-exclamation-triangle" />
          </div>
          <h5>{title}</h5>
          <p className="text-muted mb-0">{message}</p>
        </div>
        <div className="app-modal-footer justify-content-center">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
