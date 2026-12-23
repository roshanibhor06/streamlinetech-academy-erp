import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import NotificationPanel from "./NotificationPanel";
import { NAV_ITEMS } from "../../config/navigation";
import { useStudent } from "../../context/StudentContext";
import { notifications as initialNotifications } from "../../data/communication.mock";
import {
  ERP_SYNC_EVENT,
  getNotificationsForRole,
} from "../../../utils/erpSyncStore";

export default function Topbar({ onMenuClick }) {
  const { student: currentStudent } = useStudent();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [showNotif, setShowNotif] = useState(false);
  const [notifs, setNotifs] = useState(() => [
    ...getNotificationsForRole("Student", { names: [currentStudent?.fullName].filter(Boolean), codes: [currentStudent?.id].filter(Boolean) }).map((item) => ({
      ...item,
      icon: item.type === "announcement" ? "bi-megaphone" : "bi-bell",
    })),
    ...initialNotifications,
  ]);

  useEffect(() => {
    const syncNotifications = () => {
      const shared = getNotificationsForRole("Student", { names: [currentStudent?.fullName].filter(Boolean), codes: [currentStudent?.id].filter(Boolean) }).map((item) => ({
        ...item,
        icon: item.type === "announcement" ? "bi-megaphone" : "bi-bell",
      }));
      setNotifs([...shared, ...initialNotifications]);
    };
    syncNotifications();
    window.addEventListener(ERP_SYNC_EVENT, syncNotifications);
    window.addEventListener("storage", syncNotifications);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, syncNotifications);
      window.removeEventListener("storage", syncNotifications);
    };
  }, [currentStudent?.fullName, currentStudent?.id]);

  const notifRef = useRef(null);
  const searchRef = useRef(null);

  const unreadCount = notifs.filter((n) => !n.read).length;

  // Search across module names and their submodules
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.submodules.some((s) => s.toLowerCase().includes(q)),
    ).slice(0, 6);
  }, [query]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotif(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const markAllRead = () =>
    setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));

  const goTo = (path) => {
    navigate(path);
    setQuery("");
  };

  const initials = currentStudent
    ? `${currentStudent.firstName[0]}${currentStudent.lastName[0]}`
    : "";

  return (
    <header className="topbar">
      <button
        type="button"
        className="topbar-toggle"
        onClick={onMenuClick}
        aria-label="Open menu"
      >
        <i className="bi bi-list" />
      </button>

      <div className="topbar-search" ref={searchRef}>
        <i className="bi bi-search" />
        <input
          type="text"
          className="form-control"
          placeholder="Search modules and features..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {results.length > 0 && (
          <div className="search-results">
            {results.map((item) => (
              <button
                key={item.id}
                type="button"
                className="search-result-item"
                onClick={() => goTo(item.path)}
              >
                <i
                  className={`bi ${item.icon}`}
                  style={{ color: "var(--primary)" }}
                />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="topbar-actions">
        <div className="notif-wrapper" ref={notifRef}>
          <button
            type="button"
            className="icon-btn"
            aria-label="Notifications"
            onClick={() => setShowNotif((v) => !v)}
          >
            <i className="bi bi-bell" />
            {unreadCount > 0 && (
              <span className="badge-dot">{unreadCount}</span>
            )}
          </button>

          {showNotif && (
            <NotificationPanel
              items={notifs}
              onMarkAllRead={markAllRead}
              onClose={() => setShowNotif(false)}
            />
          )}
        </div>

        <div className="user-chip">
          {currentStudent && (
            <div className="user-chip">
              <div className="avatar">
                {currentStudent.photoUrl ? (
                  <img
                    src={currentStudent.photoUrl}
                    alt={currentStudent.fullName}
                  />
                ) : (
                  initials
                )}
              </div>
              <div className="user-meta">
                <div className="name">{currentStudent.fullName}</div>
                <div className="role">Student · {currentStudent.id}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
