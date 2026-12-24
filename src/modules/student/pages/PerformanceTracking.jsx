import { useEffect, useState } from "react";

import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import Toast from "../components/common/Toast";

import AcademicTab from "./performance/AcademicTab";
import SkillsTab from "./performance/SkillsTab";
import ReportsTab from "./performance/ReportsTab";
import TimelineTab from "./performance/TimelineTab";

import {
  getAcademicPerformance,
  getPerformanceTrend,
  getPerformanceReports,
  getProgressTimeline,
} from "../services/performanceService";
import { computeArenaSkillSync } from "../services/codingChallengeService";
import { buildStudent360Data } from "../../../utils/erpAggregators";
import { ERP_SYNC_EVENT } from "../../../utils/erpSyncStore";
import { useStudent } from "../context/StudentContext";
import { average } from "../utils/performanceHelpers";

const TABS = [
  { id: "academic", label: "Academic", icon: "bi-mortarboard" },
  { id: "technical", label: "Technical skills", icon: "bi-code-slash" },
  { id: "soft", label: "Soft skills", icon: "bi-people" },
  { id: "reports", label: "Reports", icon: "bi-file-earmark-bar-graph" },
  { id: "timeline", label: "Timeline", icon: "bi-clock-history" },
];

export default function PerformanceTracking() {
  const { student } = useStudent();

  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [academic, setAcademic] = useState([]);
  const [trend, setTrend] = useState([]);
  const [tech, setTech] = useState([]);
  const [soft, setSoft] = useState([]);
  const [arenaSummary, setArenaSummary] = useState(null);
  const [reports, setReports] = useState([]);
  const [events, setEvents] = useState([]);
  const [tab, setTab] = useState("academic");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    const refreshArenaSkills = () => {
      const synced = computeArenaSkillSync(student?.id);
      const live360 = buildStudent360Data({
        studentId: student?.id,
        studentName: student?.fullName,
        studentEmail: student?.email,
        fallbackStudent: student,
      });
      if (!active) return;
      setTech(synced.technicalSkills);
      setSoft(synced.softSkills);
      setArenaSummary(synced.summary);
      if (live360.timeline.length) {
        let savedCustom = [];
        try {
          const raw = window.localStorage.getItem(`skillbridge.student.customTimeline.${student?.id || "default"}`);
          const parsed = raw ? JSON.parse(raw) : [];
          savedCustom = Array.isArray(parsed) ? parsed : [];
        } catch {
          savedCustom = [];
        }
        const syncedRows = live360.timeline.map((ev) => ({
          id: ev.id,
          date: ev.date || new Date().toISOString().slice(0, 10),
          title: ev.title,
          detail: ev.detail || `${ev.category} (${ev.status})`,
          icon:
            ev.category === "Assignment"
              ? "bi-clipboard-check"
              : ev.category === "Project"
                ? "bi-diagram-3"
                : ev.category === "Attendance" || ev.category === "Leave"
                  ? "bi-calendar-check"
                  : ev.category === "Offer" || ev.category === "Placement"
                    ? "bi-briefcase"
                    : "bi-award",
          custom: false,
        }));
        setEvents([...savedCustom, ...syncedRows]);
      }
    };

    Promise.all([
      getAcademicPerformance(),
      getPerformanceTrend(),
      getPerformanceReports(),
      getProgressTimeline(),
    ])
      .then(([a, t, rp, tl]) => {
        if (!active) return;
        setAcademic(a);
        setTrend(t);
        setReports(rp);
        setEvents(tl);
        refreshArenaSkills();
        setLoaded(true);
      })
      .catch((err) => active && setError(err.message));

    window.addEventListener(ERP_SYNC_EVENT, refreshArenaSkills);
    window.addEventListener("storage", refreshArenaSkills);
    return () => {
      active = false;
      window.removeEventListener(ERP_SYNC_EVENT, refreshArenaSkills);
      window.removeEventListener("storage", refreshArenaSkills);
    };
  }, [student?.id]);

  if (error)
    return (
      <div className="alert alert-danger">
        Could not load performance data: {error}
      </div>
    );

  if (!loaded || !student) {
    return (
      <div className="page-loading">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const avgScore = average(academic, "score");
  const best = academic.reduce(
    (b, r) => (r.score > (b?.score ?? -1) ? r : b),
    null,
  );
  const first = trend[0];
  const last = trend[trend.length - 1];
  const change = first && last ? last.value - first.value : 0;

  const tabsWithCounts = TABS.map((t) => {
    if (t.id === "technical") return { ...t, count: tech.length };
    if (t.id === "soft") return { ...t, count: soft.length };
    if (t.id === "reports") return { ...t, count: reports.length };
    return t;
  });

  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-percent"
            label="Average score"
            value={`${avgScore}%`}
            sub={`${change >= 0 ? "+" : ""}${change} points since ${first ? first.label : "start"}`}
            color={change >= 0 ? "success" : "danger"}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-trophy"
            label="Best subject"
            value={best ? `${best.score}%` : "-"}
            sub={best ? best.subject : ""}
            color="primary"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-code-slash"
            label="Technical skills"
            value={`${average(tech, "level")}%`}
            sub={`${tech.length} skills tracked`}
            color="navy"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-people"
            label="Soft skills"
            value={`${average(soft, "level")}%`}
            sub={`${soft.length} skills tracked`}
            color="warning"
          />
        </div>
      </div>

      <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

      {tab === "academic" && <AcademicTab academic={academic} trend={trend} />}
      {tab === "technical" && (
        <SkillsTab
          kind="technical"
          skills={tech}
          arenaSummary={arenaSummary}
        />
      )}
      {tab === "soft" && (
        <SkillsTab
          kind="soft"
          skills={soft}
          arenaSummary={arenaSummary}
        />
      )}
      {tab === "reports" && (
        <ReportsTab
          reports={reports}
          setReports={setReports}
          student={student}
          academic={academic}
          tech={tech}
          soft={soft}
          notify={setToast}
        />
      )}
      {tab === "timeline" && (
        <TimelineTab
          events={events}
          setEvents={setEvents}
          studentId={student?.id}
          notify={setToast}
        />
      )}

      <Toast message={toast} onClose={() => setToast("")} />
    </>
  );
}
