import { Link } from "react-router-dom";

export default function NotificationPanel({ items, onMarkAllRead, onClose }) {
  return (
    <div className="notif-panel">
      <div className="notif-header">
        <strong>Notifications</strong>
        <button
          type="button"
          className="btn btn-link btn-sm p-0 text-decoration-none"
          onClick={onMarkAllRead}
        >
          Mark all as read
        </button>
      </div>

      <div className="notif-list">
        {items.length === 0 && (
          <div className="p-4 text-center text-muted">
            You are all caught up.
          </div>
        )}

        {items.map((n) => (
          <div key={n.id} className={`notif-item ${n.read ? "" : "unread"}`}>
            <div className="notif-icon">
              <i className={`bi ${n.icon}`} />
            </div>
            <div>
              <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                {n.title}
              </div>
              <div className="small text-muted">{n.message}</div>
              <div className="small text-muted mt-1">{n.time}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="notif-footer">
        <Link to="/communication" onClick={onClose} className="small">
          View all notifications
        </Link>
      </div>
    </div>
  );
}
