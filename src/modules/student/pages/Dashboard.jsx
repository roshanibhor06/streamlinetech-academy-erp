import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import PageHeader from "../components/layout/PageHeader";
import MockDataBanner from "../components/common/MockDataBanner";
import StatCard from "../components/common/StatCard";
import ProgressBar from "../components/common/ProgressBar";
import StatusBadge from "../components/common/StatusBadge";
import EmptyState from "../components/common/EmptyState";
import ProgressRing from "../components/charts/ProgressRing";
import DonutChart from "../components/charts/DonutChart";
import LineChart from "../components/charts/LineChart";

import { getDashboard } from "../services/dashboardService";
import { getPerformanceTrend } from "../services/performanceService";
import { useStudent } from "../context/StudentContext";
import { calculateProfileCompletion } from "../utils/calculations";
import { daysUntil, formatDate } from "../utils/formatters";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function dueLabel(dateString) {
  const d = daysUntil(dateString);
  if (d < 0) return `${Math.abs(d)} day${Math.abs(d) === 1 ? "" : "s"} overdue`;
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  return `Due in ${d} days`;
}

function courseColor(progress) {
  if (progress >= 100) return "success";
  if (progress >= 60) return "primary";
  return "warning";
}

function DateBlock({ date }) {
  const d = new Date(date);
  const overdue = daysUntil(date) < 0;
  return (
    <div className={`date-block ${overdue ? "overdue" : ""}`}>
      <div className="day">{d.getDate()}</div>
      <div className="mon">{d.toLocaleString("en-IN", { month: "short" })}</div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [trend, setTrend] = useState([]);
  const [error, setError] = useState("");

  const { student, education } = useStudent();

  useEffect(() => {
    let active = true;
    Promise.all([getDashboard(), getPerformanceTrend()])
      .then(([dashboard, trendData]) => {
        if (!active) return;
        setData(dashboard);
        setTrend(trendData);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="alert alert-danger">
        Could not load the dashboard: {error}
      </div>
    );
  }

  if (!data || !student) {
    return (
      <div className="page-loading">
        <div className="text-center">
          <div className="spinner-border text-primary mb-2" role="status" />
          <div>Loading your dashboard...</div>
        </div>
      </div>
    );
  }

  const {
    attendance,
    totalCourses,
    courses,
    pendingAssignments,
    upcomingTests,
    academicProgress,
    averageScore,
    deadlines,
    recentActivities,
  } = data;

  const profile = calculateProfileCompletion(student, education);

  const overdueCount = pendingAssignments.filter(
    (a) => a.status === "Overdue",
  ).length;
  const attendanceColor =
    attendance.percentage >= 85
      ? "success"
      : attendance.percentage >= 75
        ? "warning"
        : "danger";

  const attendanceDonut = [
    { label: "Present", value: attendance.Present, color: "#2e9e6b" },
    { label: "Late", value: attendance.Late, color: "#e0a030" },
    { label: "Leave", value: attendance.Leave, color: "#3478c8" },
    { label: "Absent", value: attendance.Absent, color: "#d9534f" },
  ];

  return (
    <>
      <PageHeader
        title="Student Dashboard"
        subtitle="Your academic overview at a glance."
      />

      <MockDataBanner />

      {/* Welcome + profile completion */}
      <div className="welcome-banner">
        <div>
          <h2>
            {greeting()}, {student.firstName}!
          </h2>
          <p>
            Here is where you stand today. Keep going, you are making steady
            progress.
          </p>
          <div className="welcome-tags">
            <span className="welcome-tag">{student.course}</span>
            <span className="welcome-tag">Batch {student.batch}</span>
            <span className="welcome-tag">{student.id}</span>
          </div>
        </div>

        <div className="welcome-ring">
          <ProgressRing
            value={profile.percentage}
            size={84}
            stroke={9}
            color="#3478c8"
          />
          <div>
            <div className="title">Profile completion</div>
            {profile.missing.length > 0 ? (
              <div className="missing">
                Missing: {profile.missing.join(", ")}. Contact the admissions
                office to update.
              </div>
            ) : (
              <div className="missing">
                Your admission record is complete.{" "}
                <Link to="/profile">View profile</Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Key numbers */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-journal-bookmark"
            label="Enrolled courses"
            value={totalCourses}
            sub={`${courses.filter((c) => c.status === "In Progress").length} in progress`}
            color="primary"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-calendar-check"
            label="Attendance"
            value={`${attendance.percentage}%`}
            sub={`${attendance.attended} of ${attendance.total} days`}
            color={attendanceColor}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-clipboard-check"
            label="Pending assignments"
            value={pendingAssignments.length}
            sub={overdueCount ? `${overdueCount} overdue` : "None overdue"}
            color={overdueCount ? "danger" : "warning"}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-pencil-square"
            label="Upcoming assessments"
            value={upcomingTests.length}
            sub={
              upcomingTests[0]
                ? `Next: ${formatDate(upcomingTests[0].date)}`
                : "Nothing scheduled"
            }
            color="navy"
          />
        </div>
      </div>

      {/* Academic progress + attendance */}
      <div className="row g-3 mb-4">
        <div className="col-lg-8">
          <div className="card h-100">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Academic progress</span>
              <span className="small text-muted">
                Overall {academicProgress}% · Average score {averageScore}%
              </span>
            </div>
            <div className="card-body">
              <div className="row g-4">
                <div className="col-md-6">
                  <div className="small text-muted mb-1">
                    Score trend (last 6 months)
                  </div>
                  <LineChart data={trend} min={50} max={100} suffix="%" />
                </div>
                <div className="col-md-6">
                  <div className="small text-muted mb-2">Course completion</div>
                  <div className="d-grid gap-3">
                    {courses.map((c) => (
                      <ProgressBar
                        key={c.id}
                        label={c.name}
                        value={c.progress}
                        color={courseColor(c.progress)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card h-100">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Attendance summary</span>
              <Link to="/attendance" className="small fw-normal">
                View
              </Link>
            </div>
            <div className="card-body d-flex flex-column align-items-center justify-content-center">
              <DonutChart
                data={attendanceDonut}
                centerValue={`${attendance.percentage}%`}
                centerLabel="attended"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Assignments + deadlines + recent activities */}
      <div className="row g-3">
        <div className="col-lg-4">
          <div className="card h-100">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Pending assignments</span>
              <Link to="/assignments" className="small fw-normal">
                View all
              </Link>
            </div>
            <div className="card-body">
              {pendingAssignments.length === 0 ? (
                <EmptyState
                  icon="bi-check2-circle"
                  title="All caught up"
                  text="No pending assignments."
                />
              ) : (
                <ul className="dash-list">
                  {pendingAssignments.map((a) => (
                    <li key={a.id}>
                      <DateBlock date={a.dueDate} />
                      <div className="grow">
                        <div className="item-title">{a.title}</div>
                        <div className="item-sub">
                          {a.course} · {dueLabel(a.dueDate)}
                        </div>
                      </div>
                      <StatusBadge status={a.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card h-100">
            <div className="card-header">Upcoming deadlines</div>
            <div className="card-body">
              {deadlines.length === 0 ? (
                <EmptyState
                  icon="bi-calendar2-check"
                  title="No deadlines"
                  text="Nothing is due soon."
                />
              ) : (
                <ul className="dash-list">
                  {deadlines.slice(0, 6).map((d) => (
                    <li key={d.id}>
                      <DateBlock date={d.date} />
                      <div className="grow">
                        <div className="item-title">{d.title}</div>
                        <div className="item-sub">
                          {d.type} · {dueLabel(d.date)}
                        </div>
                      </div>
                      <StatusBadge
                        status={d.type}
                        variant={
                          d.type === "Test"
                            ? "primary"
                            : d.type === "Milestone"
                              ? "neutral"
                              : "warning"
                        }
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card h-100">
            <div className="card-header">Recent activities</div>
            <div className="card-body">
              <ul className="dash-list">
                {recentActivities.map((a) => (
                  <li key={a.id}>
                    <div className="round-icon">
                      <i className={`bi ${a.icon}`} />
                    </div>
                    <div className="grow">
                      <div className="item-title" style={{ fontWeight: 500 }}>
                        {a.text}
                      </div>
                      <div className="item-sub">{a.time}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
