import { useEffect, useMemo, useState } from "react";

import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import StatusBadge from "../components/common/StatusBadge";
import ProgressBar from "../components/common/ProgressBar";
import DataTable from "../components/common/DataTable";
import FormField from "../components/common/FormField";
import FormModal from "../components/common/FormModal";
import ConfirmModal from "../components/common/ConfirmModal";
import DonutChart from "../components/charts/DonutChart";
import Toast from "../components/common/Toast";

import {
  getAttendanceRecords,
  getHolidays,
  getLeaveRequests,
  applyForLeave,
  cancelLeave,
  mergeAttendanceWithSync,
  mergeLeavesWithSync,
} from "../services/attendanceService";
import { useStudent } from "../context/StudentContext";
import { ERP_SYNC_EVENT } from "../../../utils/erpSyncStore";
import { summarizeAttendance } from "../utils/calculations";
import { formatDate } from "../utils/formatters";
import { downloadCSV } from "../utils/downloads";
import {
  validate,
  required,
  futureOrToday,
  minLength,
} from "../utils/validators";

const TABS = [
  { id: "daily", label: "Daily attendance", icon: "bi-calendar-day" },
  { id: "monthly", label: "Monthly summary", icon: "bi-calendar3" },
  { id: "leave", label: "Leave request", icon: "bi-envelope-paper" },
  { id: "history", label: "Attendance history", icon: "bi-clock-history" },
];

const LEAVE_TYPES = ["Medical", "Personal", "Emergency", "Other"];
const REQUIRED_PERCENT = 75;
const WEEK_HEAD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/* ---------- helpers ---------- */
const pad = (n) => String(n).padStart(2, "0");

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseISO(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function monthLabel(key) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

function shortMonth(iso) {
  return parseISO(iso).toLocaleString("en-IN", {
    month: "short",
    year: "numeric",
  });
}

// Counts Monday to Friday days between two dates (inclusive)
function countWeekdays(from, to) {
  let count = 0;
  const cur = parseISO(from);
  const end = parseISO(to);
  while (cur <= end) {
    const w = cur.getDay();
    if (w !== 0 && w !== 6) count += 1;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

function statusBadge(status) {
  const variant =
    status === "Late" ? "warning" : status === "Leave" ? "primary" : undefined;
  return <StatusBadge status={status} variant={variant} />;
}

function Info({ label, value }) {
  return (
    <div className="info-item">
      <div className="label">{label}</div>
      <div className="value">{value || "-"}</div>
    </div>
  );
}

/* ---------------- Tab 1: Daily attendance ---------------- */
function DailyTab({ records, holidays }) {
  const today = todayISO();
  const todayRecord = records.find((r) => r.date === today);
  const holiday = holidays.find((h) => h.date === today);
  const dow = new Date().getDay();
  const isWeekend = dow === 0 || dow === 6;

  const sorted = useMemo(
    () => [...records].sort((a, b) => b.date.localeCompare(a.date)),
    [records],
  );
  const recent = sorted.slice(0, 7);
  const latest = sorted[0];

  let state;
  if (todayRecord) {
    const key = todayRecord.status.toLowerCase();
    state = {
      cls: key,
      icon:
        key === "present"
          ? "bi-check-lg"
          : key === "late"
            ? "bi-clock"
            : key === "leave"
              ? "bi-envelope-paper"
              : "bi-x-lg",
      title: `You are marked ${todayRecord.status} today`,
      text: `Check-in ${todayRecord.checkIn} · Check-out ${todayRecord.checkOut}`,
    };
  } else if (holiday) {
    state = {
      cls: "off",
      icon: "bi-balloon",
      title: `Holiday: ${holiday.name}`,
      text: "No classes today.",
    };
  } else if (isWeekend) {
    state = {
      cls: "off",
      icon: "bi-cup-hot",
      title: "No classes today",
      text: "Today is a weekend.",
    };
  } else {
    state = {
      cls: "off",
      icon: "bi-hourglass-split",
      title: "Not marked yet",
      text: "Attendance for today has not been recorded.",
    };
  }

  return (
    <div className="row g-3">
      <div className="col-lg-5">
        <div className="card h-100">
          <div className="card-header">Today · {formatDate(today)}</div>
          <div className="card-body">
            <div className="today-card">
              <div className={`today-icon ${state.cls}`}>
                <i className={`bi ${state.icon}`} />
              </div>
              <div>
                <div className="today-title">{state.title}</div>
                <div className="text-muted">{state.text}</div>
              </div>
            </div>

            {!todayRecord && latest && (
              <div
                className="mt-4 p-3 rounded"
                style={{ background: "var(--bg)" }}
              >
                <div className="small text-muted mb-1">Last recorded day</div>
                <div className="d-flex justify-content-between align-items-center">
                  <span
                    className="fw-semibold"
                    style={{ color: "var(--navy)" }}
                  >
                    {latest.day}, {formatDate(latest.date)}
                  </span>
                  {statusBadge(latest.status)}
                </div>
                <div className="small text-muted mt-1">
                  Check-in {latest.checkIn} · Check-out {latest.checkOut}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="col-lg-7">
        <div className="card h-100">
          <div className="card-header">Last 7 recorded days</div>
          <div className="card-body">
            {recent.map((r) => {
              const d = parseISO(r.date);
              return (
                <div className="day-row" key={r.id}>
                  <div className="date-block">
                    <div className="day">{d.getDate()}</div>
                    <div className="mon">
                      {d.toLocaleString("en-IN", { month: "short" })}
                    </div>
                  </div>
                  <div className="flex-grow-1">
                    <div
                      className="fw-semibold"
                      style={{ color: "var(--navy)" }}
                    >
                      {r.day}
                    </div>
                    <div className="small text-muted">
                      In {r.checkIn} · Out {r.checkOut}
                      {r.remarks ? ` · ${r.remarks}` : ""}
                    </div>
                  </div>
                  {statusBadge(r.status)}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tab 2: Monthly summary ---------------- */
function MonthlyTab({ records, holidays }) {
  const months = useMemo(
    () => [...new Set(records.map((r) => r.date.slice(0, 7)))].sort(),
    [records],
  );
  const [index, setIndex] = useState(Math.max(0, months.length - 1));
  const month = months[index];

  if (!month) return null;

  const monthRecords = records.filter((r) => r.date.startsWith(month));
  const summary = summarizeAttendance(monthRecords);

  const [y, m] = month.split("-").map(Number);
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7; // week starts on Monday
  const daysInMonth = new Date(y, m, 0).getDate();
  const byDate = Object.fromEntries(monthRecords.map((r) => [r.date, r]));
  const holidayMap = Object.fromEntries(holidays.map((h) => [h.date, h.name]));
  const today = todayISO();

  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push({ blank: true, key: `b${i}` });
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = `${y}-${pad(m)}-${pad(d)}`;
    const dow = new Date(y, m - 1, d).getDay();
    const rec = byDate[iso];
    let cls = "none";
    let tag = "";
    if (rec) {
      cls = rec.status.toLowerCase();
      tag = rec.status;
    } else if (holidayMap[iso]) {
      cls = "holiday";
      tag = holidayMap[iso];
    } else if (dow === 0 || dow === 6) {
      cls = "weekend";
    } else if (iso > today) {
      cls = "future";
    }
    cells.push({ key: iso, d, cls, tag, isToday: iso === today });
  }

  const donut = [
    { label: "Present", value: summary.Present, color: "#2e9e6b" },
    { label: "Late", value: summary.Late, color: "#e0a030" },
    { label: "Leave", value: summary.Leave, color: "#3478c8" },
    { label: "Absent", value: summary.Absent, color: "#d9534f" },
  ];
  const barColor =
    summary.percentage >= 85
      ? "success"
      : summary.percentage >= REQUIRED_PERCENT
        ? "warning"
        : "danger";

  return (
    <div className="row g-3">
      <div className="col-lg-8">
        <div className="card h-100">
          <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
            <span>Attendance calendar</span>
            <div className="cal-nav">
              <button
                type="button"
                className="action-btn"
                disabled={index === 0}
                onClick={() => setIndex(index - 1)}
                aria-label="Previous month"
              >
                <i className="bi bi-chevron-left" />
              </button>
              <span className="month-label">{monthLabel(month)}</span>
              <button
                type="button"
                className="action-btn"
                disabled={index === months.length - 1}
                onClick={() => setIndex(index + 1)}
                aria-label="Next month"
              >
                <i className="bi bi-chevron-right" />
              </button>
            </div>
          </div>
          <div className="card-body">
            <div className="cal-grid">
              {WEEK_HEAD.map((w) => (
                <div className="cal-head" key={w}>
                  {w}
                </div>
              ))}
              {cells.map((c) =>
                c.blank ? (
                  <div className="cal-cell blank" key={c.key} />
                ) : (
                  <div
                    key={c.key}
                    className={`cal-cell ${c.cls} ${c.isToday ? "is-today" : ""}`}
                    title={
                      c.tag
                        ? `${formatDate(c.key)}: ${c.tag}`
                        : formatDate(c.key)
                    }
                  >
                    <span className="num">{c.d}</span>
                    <span className="tag">{c.tag}</span>
                  </div>
                ),
              )}
            </div>

            <div className="cal-legend">
              {[
                ["Present", "rgba(46,158,107,0.35)"],
                ["Late", "rgba(224,160,48,0.45)"],
                ["Absent", "rgba(217,83,79,0.4)"],
                ["Leave", "rgba(52,120,200,0.35)"],
                ["Holiday", "#dccdf5"],
                ["Weekend", "#e8edf4"],
              ].map(([label, color]) => (
                <span key={label}>
                  <span className="sw" style={{ background: color }} />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-4">
        <div className="card h-100">
          <div className="card-header">{monthLabel(month)} summary</div>
          <div className="card-body">
            <div className="d-flex justify-content-center mb-3">
              <DonutChart
                data={donut}
                size={150}
                thickness={20}
                centerValue={`${summary.percentage}%`}
                centerLabel="attended"
              />
            </div>

            <ProgressBar
              label={`Attendance (minimum ${REQUIRED_PERCENT}%)`}
              value={summary.percentage}
              color={barColor}
            />

            <div
              className="info-grid mt-3"
              style={{ gridTemplateColumns: "1fr 1fr" }}
            >
              <Info label="Working days" value={summary.total} />
              <Info label="Attended" value={summary.attended} />
              <Info label="Absent" value={summary.Absent} />
              <Info label="Leave" value={summary.Leave} />
            </div>

            {summary.percentage < REQUIRED_PERCENT && (
              <div className="alert alert-warning small mt-3 mb-0">
                Attendance is below the required {REQUIRED_PERCENT}% this month.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tab 3: Leave request ---------------- */
const EMPTY_LEAVE = { type: "", fromDate: "", toDate: "", reason: "" };

function LeaveTab({ leaves, onApply, onCancel }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState(EMPTY_LEAVE);
  const [errors, setErrors] = useState({});
  const [viewing, setViewing] = useState(null);
  const [toCancel, setToCancel] = useState(null);
  const [saving, setSaving] = useState(false);

  const rules = {
    type: [required("Leave type")],
    fromDate: [required("Start date"), futureOrToday("Start date")],
    toDate: [
      required("End date"),
      (v, values) =>
        v && values.fromDate && v < values.fromDate
          ? "End date cannot be before the start date"
          : "",
    ],
    reason: [required("Reason"), minLength(10, "Reason")],
  };

  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const openApply = () => {
    setForm(EMPTY_LEAVE);
    setErrors({});
    setShow(true);
  };

  const submit = async () => {
    const errs = validate(form, rules);

    if (!errs.fromDate && !errs.toDate) {
      if (countWeekdays(form.fromDate, form.toDate) === 0) {
        errs.toDate = "The selected dates fall only on a weekend";
      } else {
        const clash = leaves.find(
          (l) =>
            (l.status === "Pending" || l.status === "Approved") &&
            form.fromDate <= l.toDate &&
            form.toDate >= l.fromDate,
        );
        if (clash) {
          errs.fromDate = `Overlaps with a ${clash.status.toLowerCase()} request (${formatDate(clash.fromDate)} to ${formatDate(clash.toDate)})`;
        }
      }
    }

    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    await onApply({
      ...form,
      reason: form.reason.trim(),
      days: countWeekdays(form.fromDate, form.toDate),
    });
    setSaving(false);
    setShow(false);
  };

  const confirmCancel = async () => {
    await onCancel(toCancel.id);
    setToCancel(null);
  };

  const count = (s) => leaves.filter((l) => l.status === s).length;
  const approvedDays = leaves
    .filter((l) => l.status === "Approved")
    .reduce((sum, l) => sum + l.days, 0);

  const columns = [
    { key: "type", label: "Type", sortable: true },
    {
      key: "fromDate",
      label: "From",
      sortable: true,
      render: (r) => formatDate(r.fromDate),
    },
    { key: "toDate", label: "To", render: (r) => formatDate(r.toDate) },
    { key: "days", label: "Days", sortable: true },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "appliedOn",
      label: "Applied on",
      sortable: true,
      render: (r) => formatDate(r.appliedOn),
    },
  ];

  return (
    <>
      <div className="row g-3 mb-3">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-hourglass-split"
            label="Pending"
            value={count("Pending")}
            color="warning"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-check-circle"
            label="Approved"
            value={count("Approved")}
            sub={`${approvedDays} days`}
            color="success"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-x-circle"
            label="Rejected"
            value={count("Rejected")}
            color="danger"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-envelope-paper"
            label="Total requests"
            value={leaves.length}
            color="primary"
          />
        </div>
      </div>

      <div className="card">
        <div className="card-header d-flex justify-content-between align-items-center">
          <span>My leave requests</span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={openApply}
          >
            <i className="bi bi-plus-lg me-1" /> Apply for leave
          </button>
        </div>
        <div className="card-body">
          <DataTable
            columns={columns}
            data={leaves}
            searchKeys={["type", "reason"]}
            filters={[
              {
                key: "status",
                label: "Status",
                options: ["Pending", "Approved", "Rejected"],
              },
              { key: "type", label: "Type", options: LEAVE_TYPES },
            ]}
            pageSize={6}
            emptyTitle="No leave requests"
            emptyText="Use Apply for leave to submit a request."
            actions={(row) => (
              <div className="row-actions">
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => setViewing(row)}
                  aria-label="View"
                >
                  <i className="bi bi-eye" />
                </button>
                {row.status === "Pending" && (
                  <button
                    type="button"
                    className="action-btn danger"
                    onClick={() => setToCancel(row)}
                    aria-label="Cancel request"
                  >
                    <i className="bi bi-x-circle" />
                  </button>
                )}
              </div>
            )}
          />
        </div>
      </div>

      <FormModal
        show={show}
        title="Apply for leave"
        onClose={() => setShow(false)}
        onSubmit={submit}
        submitLabel={saving ? "Submitting..." : "Submit request"}
      >
        <div className="row g-3">
          <FormField
            className="col-12"
            label="Leave type"
            name="type"
            type="select"
            required
            options={LEAVE_TYPES}
            value={form.type}
            onChange={onChange}
            error={errors.type}
          />
          <FormField
            className="col-md-6"
            label="From date"
            name="fromDate"
            type="date"
            required
            value={form.fromDate}
            onChange={onChange}
            error={errors.fromDate}
          />
          <FormField
            className="col-md-6"
            label="To date"
            name="toDate"
            type="date"
            required
            value={form.toDate}
            onChange={onChange}
            error={errors.toDate}
          />
          <FormField
            className="col-12"
            label="Reason"
            name="reason"
            type="textarea"
            required
            placeholder="Briefly explain the reason (at least 10 characters)"
            value={form.reason}
            onChange={onChange}
            error={errors.reason}
          />
          {form.fromDate && form.toDate && form.toDate >= form.fromDate && (
            <div className="col-12 small text-muted">
              Class days requested:{" "}
              <strong>{countWeekdays(form.fromDate, form.toDate)}</strong>{" "}
              (weekends are not counted)
            </div>
          )}
        </div>
      </FormModal>

      <FormModal
        show={!!viewing}
        title="Leave request details"
        onClose={() => setViewing(null)}
        hideFooter
      >
        {viewing && (
          <>
            <div className="info-grid mb-3">
              <Info label="Type" value={viewing.type} />
              <Info label="From" value={formatDate(viewing.fromDate)} />
              <Info label="To" value={formatDate(viewing.toDate)} />
              <Info label="Days" value={viewing.days} />
              <Info label="Applied on" value={formatDate(viewing.appliedOn)} />
              <Info label="Approver" value={viewing.approver} />
              <div className="info-item">
                <div className="label">Status</div>
                <div className="value">
                  <StatusBadge status={viewing.status} />
                </div>
              </div>
            </div>
            <div className="info-item">
              <div className="label">Reason</div>
              <div className="value">{viewing.reason}</div>
            </div>
          </>
        )}
      </FormModal>

      <ConfirmModal
        show={!!toCancel}
        title="Cancel this request?"
        message={
          toCancel
            ? `Your ${toCancel.type.toLowerCase()} leave request from ${formatDate(toCancel.fromDate)} will be withdrawn.`
            : ""
        }
        confirmLabel="Cancel request"
        onConfirm={confirmCancel}
        onCancel={() => setToCancel(null)}
      />
    </>
  );
}

/* ---------------- Tab 4: Attendance history ---------------- */
function HistoryTab({ records }) {
  // Newest first, with a month label for the filter
  const rows = useMemo(
    () =>
      [...records]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((r) => ({ ...r, month: shortMonth(r.date) })),
    [records],
  );
  const monthOptions = [...new Set(rows.map((r) => r.month))];

  const columns = [
    {
      key: "date",
      label: "Date",
      sortable: true,
      render: (r) => formatDate(r.date),
    },
    { key: "day", label: "Day" },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (r) => statusBadge(r.status),
    },
    { key: "checkIn", label: "Check-in" },
    { key: "checkOut", label: "Check-out" },
    { key: "remarks", label: "Remarks", render: (r) => r.remarks || "-" },
  ];

  const exportCsv = () =>
    downloadCSV("attendance-history.csv", rows, [
      { key: "date", label: "Date" },
      { key: "day", label: "Day" },
      { key: "status", label: "Status" },
      { key: "checkIn", label: "Check-in" },
      { key: "checkOut", label: "Check-out" },
      { key: "remarks", label: "Remarks" },
    ]);

  return (
    <div className="card">
      <div className="card-header">Attendance history</div>
      <div className="card-body">
        <DataTable
          columns={columns}
          data={rows}
          searchKeys={["date", "day", "status", "remarks"]}
          filters={[
            {
              key: "status",
              label: "Status",
              options: ["Present", "Late", "Absent", "Leave"],
            },
            { key: "month", label: "Month", options: monthOptions },
          ]}
          pageSize={10}
          emptyTitle="No records"
          emptyText="No attendance records match your filters."
          toolbar={
            <button
              type="button"
              className="btn btn-outline-primary"
              onClick={exportCsv}
            >
              <i className="bi bi-download me-1" /> Export all as CSV
            </button>
          }
        />
      </div>
    </div>
  );
}

/* ---------------- Page ---------------- */
export default function AttendanceManagement() {
  const { student } = useStudent();
  const studentId = student?.id || "STL-2026-0142";
  const studentName = student?.fullName || "Rohan Deshmukh";

  const [data, setData] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("daily");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getAttendanceRecords(undefined, studentId, studentName),
      getHolidays(),
      getLeaveRequests(studentId, studentName),
    ])
      .then(([records, holidays, leaveList]) => {
        if (!active) return;
        setData({ records, holidays });
        setLeaves(leaveList);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [studentId, studentName]);

  useEffect(() => {
    const syncAtt = () => {
      setData((prev) =>
        prev
          ? {
              ...prev,
              records: mergeAttendanceWithSync(
                prev.records,
                studentId,
                studentName,
              ),
            }
          : prev,
      );
      setLeaves((prev) => mergeLeavesWithSync(prev, studentId, studentName));
    };
    window.addEventListener(ERP_SYNC_EVENT, syncAtt);
    window.addEventListener("storage", syncAtt);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, syncAtt);
      window.removeEventListener("storage", syncAtt);
    };
  }, [studentId, studentName]);

  const handleApply = async (payload) => {
    try {
      const saved = await applyForLeave({
        ...payload,
        studentId,
        studentName,
        batch: student?.batch || "FSP-2026-A",
      });
      setLeaves((prev) => [saved, ...prev.filter((l) => l.id !== saved.id)]);
      setToast("Leave request sent to Trainer for review");
    } catch (err) {
      setToast(`Could not submit: ${err.message}`);
    }
  };

  const handleCancel = async (id) => {
    try {
      await cancelLeave(id);
      setLeaves((prev) => prev.filter((l) => l.id !== id));
      setToast("Leave request cancelled");
    } catch (err) {
      setToast(`Could not cancel: ${err.message}`);
    }
  };

  if (error) {
    return (
      <div className="alert alert-danger">
        Could not load attendance: {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="page-loading">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const { records, holidays } = data;
  const overall = summarizeAttendance(records);
  const overallColor =
    overall.percentage >= 85
      ? "success"
      : overall.percentage >= REQUIRED_PERCENT
        ? "warning"
        : "danger";
  const pending = leaves.filter((l) => l.status === "Pending").length;

  const tabsWithCounts = TABS.map((t) =>
    t.id === "leave" ? { ...t, count: leaves.length } : t,
  );

  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-percent"
            label="Overall attendance"
            value={`${overall.percentage}%`}
            sub={`Minimum required ${REQUIRED_PERCENT}%`}
            color={overallColor}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-check2-circle"
            label="Days attended"
            value={overall.attended}
            sub={`of ${overall.total} working days`}
            color="success"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-x-circle"
            label="Days absent"
            value={overall.Absent}
            sub={`${overall.Late} late arrivals`}
            color="danger"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-envelope-paper"
            label="Leave requests"
            value={leaves.length}
            sub={`${pending} pending`}
            color="primary"
          />
        </div>
      </div>

      <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

      {tab === "daily" && <DailyTab records={records} holidays={holidays} />}
      {tab === "monthly" && (
        <MonthlyTab records={records} holidays={holidays} />
      )}
      {tab === "leave" && (
        <LeaveTab
          leaves={leaves}
          onApply={handleApply}
          onCancel={handleCancel}
        />
      )}
      {tab === "history" && <HistoryTab records={records} />}

      <Toast message={toast} onClose={() => setToast("")} />
    </>
  );
}
