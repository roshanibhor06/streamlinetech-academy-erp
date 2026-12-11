import { useEffect } from "react";

// Generic modal. Pass a <form> body through children and an onSubmit handler.
// size: sm | md | lg

export default function FormModal({
  show,
  title,
  onClose,
  onSubmit,
  submitLabel = "Save",
  size = "md",
  hideFooter = false,
  children,
}) {
  // Close with the Escape key
  useEffect(() => {
    if (!show) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [show, onClose]);

  if (!show) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSubmit) onSubmit(e);
  };

  return (
    <div
      className="app-modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        className={`app-modal ${size === "md" ? "" : size}`}
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="app-modal-header">
          <h5>{title}</h5>
          <button
            type="button"
            className="app-modal-close"
            onClick={onClose}
            aria-label="Close"
          >
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <div className="app-modal-body">{children}</div>

        {!hideFooter && (
          <div className="app-modal-footer">
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {submitLabel}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
