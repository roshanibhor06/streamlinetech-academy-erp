import { useEffect, useState } from "react";

import PageHeader from "../components/layout/PageHeader";
import MockDataBanner from "../components/common/MockDataBanner";
import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import Toast from "../components/common/Toast";

import NotificationsTab from "./communication/NotificationsTab";
import AnnouncementsTab from "./communication/AnnouncementsTab";
import QueriesTab from "./communication/QueriesTab";
import CertificatesTab from "./communication/CertificatesTab";
import ReportsTab from "./communication/ReportsTab";

import {
  getNotifications,
  markAllNotificationsRead,
  getAnnouncements,
  getStudentQueries,
  submitQuery,
  getCertificates,
  getDownloadableReports,
} from "../services/communicationService";
import { queryCategories } from "../data/mockData";
import { useStudent } from "../context/StudentContext";
import { todayISO } from "../utils/projectHelpers";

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

  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [queries, setQueries] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [reports, setReports] = useState([]);
  const [tab, setTab] = useState("notifications");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getNotifications(),
      getAnnouncements(),
      getStudentQueries(),
      getCertificates(),
      getDownloadableReports(),
    ])
      .then(([n, a, q, c, r]) => {
        if (!active) return;
        setNotifications(n);
        setAnnouncements(a);
        setQueries(q);
        setCertificates(c);
        setReports(r);
        setLoaded(true);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setToast("All notifications marked as read");
    } catch (err) {
      setToast(`Action failed: ${err.message}`);
    }
  };

  const handleSubmitQuery = async (data) => {
    try {
      await submitQuery(data);
      setQueries((prev) => [
        {
          id: `qr${Date.now()}`,
          ...data,
          status: "Open",
          submittedOn: todayISO(),
          response: "",
          respondedBy: "",
        },
        ...prev,
      ]);
      setToast("Query submitted. The academy will reply here.");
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
      <PageHeader
        title="Communication & Documents"
        subtitle="Notifications, announcements, queries, certificates and reports."
      />

      <MockDataBanner />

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
