import { useEffect, useState } from "react";

import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import Toast from "../components/common/Toast";

import DiaryTab from "./internship/DiaryTab";
import LogsTab from "./internship/LogsTab";
import EvidenceTab from "./internship/EvidenceTab";
import MentorTab from "./internship/MentorTab";
import CompletionTab from "./internship/CompletionTab";

import {
  getInternship,
  getEvidence,
  uploadEvidence,
} from "../services/internshipService";
import {
  deleteSyncedDiaryEntry,
  ERP_SYNC_EVENT,
  loadErpSyncState,
  saveSyncedDiaryEntry,
} from "../../../utils/erpSyncStore";
import { daysUntil } from "../utils/formatters";
import { todayISO } from "../utils/projectHelpers";
import { buildChecklist, totalHours } from "../utils/internshipHelpers";

const TABS = [
  { id: "diary", label: "Diary", icon: "bi-journal-text" },
  { id: "logs", label: "Activity logs", icon: "bi-list-check" },
  { id: "evidence", label: "Evidence", icon: "bi-paperclip" },
  { id: "mentor", label: "Mentor verification", icon: "bi-patch-check" },
  { id: "completion", label: "Completion", icon: "bi-flag" },
];

export default function InternshipManagement() {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [internship, setInternship] = useState(null);
  const [diary, setDiary] = useState([]);
  const [evidence, setEvidence] = useState([]);
  const [finalReport, setFinalReport] = useState(null);
  const [tab, setTab] = useState("diary");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    const syncDiary = () => {
      if (!active) return;
      setDiary(loadErpSyncState().diaryEntries);
    };
    Promise.all([getInternship(), getEvidence()])
      .then(([i, e]) => {
        if (!active) return;
        setInternship(i);
        setDiary(loadErpSyncState().diaryEntries);
        setEvidence(e);
        setLoaded(true);
      })
      .catch((err) => active && setError(err.message));
    window.addEventListener(ERP_SYNC_EVENT, syncDiary);
    window.addEventListener("storage", syncDiary);
    return () => {
      active = false;
      window.removeEventListener(ERP_SYNC_EVENT, syncDiary);
      window.removeEventListener("storage", syncDiary);
    };
  }, []);

  const attempt = async (call, success) => {
    try {
      await call();
      setToast(success);
      return true;
    } catch (err) {
      setToast(`Action failed: ${err.message}`);
      return false;
    }
  };

  const handleSaveEntry = (data, id) =>
    id
      ? attempt(async () => {
          saveSyncedDiaryEntry({ id, ...data });
          setDiary(loadErpSyncState().diaryEntries);
        }, "Diary entry updated and sent for trainer verification")
      : attempt(async () => {
          saveSyncedDiaryEntry(data);
          setDiary(loadErpSyncState().diaryEntries);
        }, "Diary entry added and sent to your trainer");

  const handleDeleteEntry = (id) =>
    attempt(async () => {
      deleteSyncedDiaryEntry(id);
      setDiary(loadErpSyncState().diaryEntries);
    }, "Diary entry deleted");

  const handleUploadEvidence = (item) =>
    attempt(async () => {
      await uploadEvidence(item);
      setEvidence((prev) => [item, ...prev]);
    }, "Evidence uploaded");

  const handleDeleteEvidence = (id) => {
    setEvidence((prev) => prev.filter((e) => e.id !== id));
    setToast("Evidence deleted");
  };

  const handleUploadReport = (name) =>
    attempt(async () => {
      setFinalReport({ name, date: todayISO() });
    }, "Final report submitted");

  if (error)
    return (
      <div className="alert alert-danger">
        Could not load internship data: {error}
      </div>
    );

  if (!loaded) {
    return (
      <div className="page-loading">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const hours = totalHours(internship, diary);
  const checklist = buildChecklist({
    internship,
    diary,
    evidence,
    finalReport,
  });
  const verified = diary.filter((e) => e.status === "Verified").length;
  const pending = diary.filter((e) => e.status === "Pending").length;
  const daysLeft = Math.max(0, daysUntil(internship.endDate));
  const hoursPercent = Math.min(
    100,
    Math.round((hours / internship.hoursRequired) * 100),
  );

  const tabsWithCounts = TABS.map((t) => {
    if (t.id === "diary") return { ...t, count: diary.length };
    if (t.id === "evidence") return { ...t, count: evidence.length };
    return t;
  });

  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-clock-history"
            label="Hours completed"
            value={hours}
            sub={`${hoursPercent}% of ${internship.hoursRequired} hours`}
            color="primary"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-patch-check"
            label="Entries verified"
            value={`${verified}/${diary.length}`}
            sub="By your mentor"
            color="success"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-hourglass-split"
            label="Awaiting review"
            value={pending}
            sub="Diary entries"
            color="warning"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-calendar-event"
            label="Days remaining"
            value={daysLeft}
            sub={`Mentor: ${internship.mentor}`}
            color="navy"
          />
        </div>
      </div>

      <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

      {tab === "diary" && (
        <DiaryTab
          entries={diary}
          internship={internship}
          onSave={handleSaveEntry}
          onDelete={handleDeleteEntry}
        />
      )}
      {tab === "logs" && <LogsTab entries={diary} evidence={evidence} />}
      {tab === "evidence" && (
        <EvidenceTab
          evidence={evidence}
          entries={diary}
          onUpload={handleUploadEvidence}
          onDelete={handleDeleteEvidence}
        />
      )}
      {tab === "mentor" && (
        <MentorTab
          internship={internship}
          entries={diary}
          evidence={evidence}
          goToDiary={() => setTab("diary")}
        />
      )}
      {tab === "completion" && (
        <CompletionTab
          internship={internship}
          hours={hours}
          checklist={checklist}
          finalReport={finalReport}
          onUploadReport={handleUploadReport}
        />
      )}

      <Toast message={toast} onClose={() => setToast("")} />
    </>
  );
}
