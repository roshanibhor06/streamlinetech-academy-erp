import { useEffect, useState } from "react";

import PageHeader from "../components/layout/PageHeader";
import MockDataBanner from "../components/common/MockDataBanner";
import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import Toast from "../components/common/Toast";

import AcademicTab from "./performance/AcademicTab";
import SkillsTab from "./performance/SkillsTab";
import PassportTab from "./performance/PassportTab";
import ReportsTab from "./performance/ReportsTab";
import TimelineTab from "./performance/TimelineTab";

import {
  getAcademicPerformance,
  getPerformanceTrend,
  getTechnicalSkills,
  getSoftSkills,
  getSkillPassport,
  getPerformanceReports,
  getProgressTimeline,
} from "../services/performanceService";
import { useStudent } from "../context/StudentContext";
import { average } from "../utils/performanceHelpers";

const TABS = [
  { id: "academic", label: "Academic", icon: "bi-mortarboard" },
  { id: "technical", label: "Technical skills", icon: "bi-code-slash" },
  { id: "soft", label: "Soft skills", icon: "bi-people" },
  { id: "passport", label: "Skill passport", icon: "bi-patch-check" },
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
  const [passport, setPassport] = useState([]);
  const [reports, setReports] = useState([]);
  const [events, setEvents] = useState([]);
  const [tab, setTab] = useState("academic");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getAcademicPerformance(),
      getPerformanceTrend(),
      getTechnicalSkills(),
      getSoftSkills(),
      getSkillPassport(),
      getPerformanceReports(),
      getProgressTimeline(),
    ])
      .then(([a, t, ts, ss, sp, rp, tl]) => {
        if (!active) return;
        setAcademic(a);
        setTrend(t);
        setTech(ts);
        setSoft(ss);
        setPassport(sp);
        setReports(rp);
        setEvents(tl);
        setLoaded(true);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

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
  const verifiedCount = passport.filter((p) => p.date).length;

  const tabsWithCounts = TABS.map((t) => {
    if (t.id === "technical") return { ...t, count: tech.length };
    if (t.id === "soft") return { ...t, count: soft.length };
    if (t.id === "passport") return { ...t, count: passport.length };
    if (t.id === "reports") return { ...t, count: reports.length };
    return t;
  });

  return (
    <>
      <PageHeader
        title="Performance & Skills"
        subtitle="Academic results, technical and soft skills, your skill passport, reports and progress."
      />

      <MockDataBanner />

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
            icon="bi-patch-check"
            label="Verified skills"
            value={`${verifiedCount}/${passport.length}`}
            sub="In your passport"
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
          setSkills={setTech}
          notify={setToast}
        />
      )}
      {tab === "soft" && (
        <SkillsTab
          kind="soft"
          skills={soft}
          setSkills={setSoft}
          notify={setToast}
        />
      )}
      {tab === "passport" && (
        <PassportTab
          passport={passport}
          setPassport={setPassport}
          tech={tech}
          student={student}
          notify={setToast}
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
          passport={passport}
          notify={setToast}
        />
      )}
      {tab === "timeline" && (
        <TimelineTab events={events} setEvents={setEvents} notify={setToast} />
      )}

      <Toast message={toast} onClose={() => setToast("")} />
    </>
  );
}
