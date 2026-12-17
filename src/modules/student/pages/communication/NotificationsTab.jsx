import { useState } from "react";

import EmptyState from "../../components/common/EmptyState";

export default function NotificationsTab({
  items,
  setItems,
  onMarkAll,
  notify,
}) {
  const [view, setView] = useState("all");
  const [type, setType] = useState("");

  const types = [...new Set(items.map((n) => n.type))];
  const list = items.filter(
    (n) => (view === "all" || !n.read) && (!type || n.type === type),
  );
  const unread = items.filter((n) => !n.read).length;

  const toggle = (id) =>
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: !n.read } : n)),
    );

  const remove = (id) => {
    setItems((prev) => prev.filter((n) => n.id !== id));
    notify("Notification deleted");
  };

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span>Notifications · {unread} unread</span>
        <div className="d-flex gap-2 flex-wrap">
          <select
            className="form-select form-select-sm"
            style={{ width: "auto" }}
            value={view}
            onChange={(e) => setView(e.target.value)}
          >
            <option value="all">Show: All</option>
            <option value="unread">Show: Unread</option>
          </select>
          <select
            className="form-select form-select-sm"
            style={{ width: "auto" }}
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">Type: All</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            disabled={unread === 0}
            onClick={onMarkAll}
          >
            Mark all as read
          </button>
        </div>
      </div>
      <div className="card-body">
        {list.length === 0 ? (
          <EmptyState
            icon="bi-bell-slash"
            title="No notifications"
            text="You are all caught up."
          />
        ) : (
          list.map((n) => (
            <div className={`notif-row ${n.read ? "" : "unread"}`} key={n.id}>
              <div className="notif-icon">
                <i className={`bi ${n.icon}`} />
              </div>
              <div className="flex-grow-1">
                <div className="notif-title" style={{ color: "var(--navy)" }}>
                  {!n.read && <span className="unread-dot" />}
                  {n.title}
                </div>
                <div className="small">{n.message}</div>
                <div className="small text-muted">{n.time}</div>
              </div>
              <div className="d-flex gap-1">
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => toggle(n.id)}
                  title={n.read ? "Mark as unread" : "Mark as read"}
                  aria-label="Toggle read"
                >
                  <i
                    className={`bi ${n.read ? "bi-envelope" : "bi-envelope-open"}`}
                  />
                </button>
                <button
                  type="button"
                  className="action-btn danger"
                  onClick={() => remove(n.id)}
                  aria-label="Delete"
                >
                  <i className="bi bi-trash" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
