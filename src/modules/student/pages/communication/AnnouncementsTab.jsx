import { useState } from "react";

import StatusBadge from "../../components/common/StatusBadge";
import EmptyState from "../../components/common/EmptyState";
import { formatDate } from "../../utils/formatters";

const CATEGORY_VARIANT = {
  Academic: "primary",
  General: "neutral",
  Event: "success",
  Administrative: "warning",
};

export default function AnnouncementsTab({ announcements }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");

  const categories = [...new Set(announcements.map((a) => a.category))];
  const q = query.trim().toLowerCase();

  const list = announcements
    .filter((a) => !category || a.category === category)
    .filter(
      (a) =>
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.message.toLowerCase().includes(q),
    )
    .sort((a, b) =>
      a.pinned === b.pinned ? b.date.localeCompare(a.date) : a.pinned ? -1 : 1,
    );

  return (
    <>
      <div className="dt-toolbar">
        <div className="dt-search">
          <i className="bi bi-search" />
          <input
            className="form-control"
            placeholder="Search announcements..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          className="form-select"
          style={{ width: "auto" }}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Category: All</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {list.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bi-megaphone"
            title="No announcements"
            text="Nothing matches your search."
          />
        </div>
      ) : (
        <div className="d-grid gap-3">
          {list.map((a) => (
            <div
              className={`card ann-card ${a.pinned ? "pinned" : ""}`}
              key={a.id}
            >
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                  <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                    {a.pinned && (
                      <i className="bi bi-pin-angle-fill text-primary me-2" />
                    )}
                    {a.title}
                  </div>
                  <StatusBadge
                    status={a.category}
                    variant={CATEGORY_VARIANT[a.category]}
                  />
                </div>
                <div className="my-2">{a.message}</div>
                <div className="small text-muted">
                  Posted by {a.postedBy} on {formatDate(a.date)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
