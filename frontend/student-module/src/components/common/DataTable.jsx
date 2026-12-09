import { useMemo, useState } from "react";
import EmptyState from "./EmptyState";

/*
  Reusable table with search, dropdown filters, sorting and pagination.

  columns : [{ key, label, sortable?, render?(row), className? }]
  data    : array of row objects (each needs a unique `id`)
  searchKeys : keys searched by the search box
  filters : [{ key, label, options: ['A','B'] }]  (matches row[key] exactly)
  actions : (row) => JSX shown in a final column
  toolbar : extra JSX placed at the right of the toolbar
*/

export default function DataTable({
  columns,
  data,
  searchKeys = [],
  filters = [],
  pageSize = 8,
  actions,
  toolbar,
  emptyTitle,
  emptyText,
}) {
  const [query, setQuery] = useState("");
  const [filterValues, setFilterValues] = useState({});
  const [sort, setSort] = useState({ key: null, dir: "asc" });
  const [page, setPage] = useState(1);

  const processed = useMemo(() => {
    let rows = [...data];

    const q = query.trim().toLowerCase();
    if (q && searchKeys.length) {
      rows = rows.filter((row) =>
        searchKeys.some((k) =>
          String(row[k] ?? "")
            .toLowerCase()
            .includes(q),
        ),
      );
    }

    Object.entries(filterValues).forEach(([key, val]) => {
      if (val) rows = rows.filter((row) => String(row[key]) === val);
    });

    if (sort.key) {
      rows.sort((a, b) => {
        const av = a[sort.key];
        const bv = b[sort.key];
        let result;
        if (typeof av === "number" && typeof bv === "number") {
          result = av - bv;
        } else {
          result = String(av ?? "").localeCompare(String(bv ?? ""), undefined, {
            numeric: true,
          });
        }
        return sort.dir === "asc" ? result : -result;
      });
    }

    return rows;
  }, [data, query, filterValues, sort, searchKeys]);

  const totalPages = Math.max(1, Math.ceil(processed.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * pageSize;
  const pageRows = processed.slice(start, start + pageSize);

  const toggleSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" },
    );
  };

  const sortIcon = (key) => {
    if (sort.key !== key) return "bi-arrow-down-up";
    return sort.dir === "asc" ? "bi-sort-up" : "bi-sort-down";
  };

  return (
    <div>
      <div className="dt-toolbar">
        {searchKeys.length > 0 && (
          <div className="dt-search">
            <i className="bi bi-search" />
            <input
              type="text"
              className="form-control"
              placeholder="Search..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
        )}

        {filters.map((f) => (
          <select
            key={f.key}
            className="form-select"
            style={{ width: "auto" }}
            value={filterValues[f.key] || ""}
            onChange={(e) => {
              setFilterValues((prev) => ({ ...prev, [f.key]: e.target.value }));
              setPage(1);
            }}
          >
            <option value="">{f.label}: All</option>
            {f.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ))}

        {toolbar && <div className="ms-auto d-flex gap-2">{toolbar}</div>}
      </div>

      <div className="table-responsive">
        <table className="table app-table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={c.sortable ? "th-sortable" : ""}
                  onClick={c.sortable ? () => toggleSort(c.key) : undefined}
                >
                  {c.label}
                  {c.sortable && <i className={`bi ${sortIcon(c.key)}`} />}
                </th>
              ))}
              {actions && <th className="text-end">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={row.id}>
                {columns.map((c) => (
                  <td key={c.key} className={c.className || ""}>
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
                {actions && <td>{actions(row)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {processed.length === 0 && (
        <EmptyState title={emptyTitle} text={emptyText} />
      )}

      {processed.length > 0 && (
        <div className="dt-footer">
          <span>
            Showing {start + 1} to{" "}
            {Math.min(start + pageSize, processed.length)} of {processed.length}
          </span>

          {totalPages > 1 && (
            <div className="dt-pager">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
              >
                <i className="bi bi-chevron-left" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={p === currentPage ? "active" : ""}
                  onClick={() => setPage(p)}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setPage(currentPage + 1)}
              >
                <i className="bi bi-chevron-right" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
