import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import Toast from "../components/common/Toast";

import NotificationsTab from "./communication/NotificationsTab";
import AnnouncementsTab from "./communication/AnnouncementsTab";
import QueriesTab from "./communication/QueriesTab";
import CertificatesTab from "./communication/CertificatesTab";
import ReportsTab from "./communication/ReportsTab";

import {
  getCertificates,
  getDownloadableReports,
} from "../services/communicationService";
import {
  ERP_SYNC_EVENT,
  getNotificationsForRole,
  loadErpSyncState,
  markAllErpNotificationsRead,
  submitSyncedStudentQuery,
} from "../../../utils/erpSyncStore";
import { queryCategories } from "../data/mockData";
import { useStudent } from "../context/StudentContext";

const TABS = [
  { id: "notifications", label: "Notifications", icon: "bi-bell" },
  { id: "announcements", label: "Announcements", icon: "bi-megaphone" },
  { id: "queries", label: "Student queries", icon: "bi-question-circle" },
  { id: "certificates", label: "Certificates", icon: "bi-patch-check" },
  {
    id: "reports",
    label: "Downloadable reports",
    icon: "bi-file-earmark-arrow-down",
  },
];

export default function CommunicationDocuments() {
  const { student } = useStudent();
  const location = useLocation();

  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [queries, setQueries] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [reports, setReports] = useState([]);
  const [tab, setTab] = useState(() => location.state?.tab || "notifications");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    const syncComm = () => {
      if (!active) return;
      const sync = loadErpSyncState();
      setNotifications(getNotificationsForRole("Student", {
        names: [student?.fullName].filter(Boolean),
        codes: [student?.id].filter(Boolean),
      }));
      setAnnouncements(sync.announcements);
      setQueries(sync.studentQueries);
    };

    Promise.all([getCertificates(), getDownloadableReports()])
      .then(([c, r]) => {
        if (!active) return;
        syncComm();
        setCertificates(c);
        setReports(r);
        setLoaded(true);
      })
      .catch((err) => active && setError(err.message));

    window.addEventListener(ERP_SYNC_EVENT, syncComm);
    window.addEventListener("storage", syncComm);
    return () => {
      active = false;
      window.removeEventListener(ERP_SYNC_EVENT, syncComm);
      window.removeEventListener("storage", syncComm);
    };
  }, [student?.fullName, student?.id]);

  const handleMarkAll = async () => {
    try {
      markAllErpNotificationsRead("Student");
      setNotifications(getNotificationsForRole("Student"));
      setToast("All notifications marked as read");
    } catch (err) {
      setToast(`Action failed: ${err.message}`);
    }
  };

  const handleSubmitQuery = async (data) => {
    try {
      submitSyncedStudentQuery({
        ...data,
        studentId: student?.id || "STL-2026-0142",
        studentName: student?.fullName || "Rohan Deshmukh",
        branch: student?.city || "Pune",
      });
      setQueries(loadErpSyncState().studentQueries);
      setToast("Query submitted to Admin. Replies will appear here.");
      return true;
    } catch (err) {
      setToast(`Could not submit: ${err.message}`);
      return false;
    }
  };

  if (error)
    return (
      <div className="alert alert-danger">
        Could not load communication data: {error}
      </div>
    );

  if (!loaded || !student) {
    return (
      <div className="page-loading">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const unread = notifications.filter((n) => !n.read).length;
  const openQueries = queries.filter((q) => q.status === "Open").length;
  const issued = certificates.filter((c) => c.status === "Issued").length;

  const tabsWithCounts = TABS.map((t) => {
    if (t.id === "notifications") return { ...t, count: unread };
    if (t.id === "announcements") return { ...t, count: announcements.length };
    if (t.id === "queries") return { ...t, count: queries.length };
    if (t.id === "certificates") return { ...t, count: certificates.length };
    return t;
  });

  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-bell"
            label="Unread notifications"
            value={unread}
            sub={`${notifications.length} total`}
            color="primary"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-megaphone"
            label="Announcements"
            value={announcements.length}
            sub={`${announcements.filter((a) => a.pinned).length} pinned`}
            color="navy"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-question-circle"
            label="Open queries"
            value={openQueries}
            sub={`${queries.length} submitted`}
            color={openQueries ? "warning" : "success"}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-patch-check"
            label="Certificates"
            value={issued}
            sub={`${certificates.length - issued} pending`}
            color="success"
          />
        </div>
      </div>

      <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

      {tab === "notifications" && (
        <NotificationsTab
          items={notifications}
          setItems={setNotifications}
          onMarkAll={handleMarkAll}
          notify={setToast}
        />
      )}
      {tab === "announcements" && (
        <AnnouncementsTab announcements={announcements} />
      )}
      {tab === "queries" && (
        <QueriesTab
          queries={queries}
          categories={queryCategories}
          onSubmit={handleSubmitQuery}
        />
      )}
      {tab === "certificates" && (
        <CertificatesTab
          certificates={certificates}
          student={student}
          notify={setToast}
        />
      )}
      {tab === "reports" && (
        <ReportsTab reports={reports} student={student} notify={setToast} />
      )}

      <Toast message={toast} onClose={() => setToast("")} />
    </>
  );
}
