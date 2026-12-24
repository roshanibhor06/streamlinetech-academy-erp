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
import { buildStudent360Data } from "../../../utils/erpAggregators";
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
  { id: "doc-centre", label: "Document Centre", icon: "bi-folder2-open" },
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
      {tab === "doc-centre" && (() => {
        const docSummary = buildStudent360Data({
          studentId: student?.id,
          studentName: student?.fullName,
          studentEmail: student?.email,
          fallbackStudent: student,
        });
        return (
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Document Centre (Submissions, Resumes, Offers &amp; Fee Receipts)</span>
              <span className="small text-muted">{docSummary.documents.length} tracked records</span>
            </div>
            <div className="card-body">
              <div className="row g-3 mb-3">
                <div className="col-md-4">
                  <div className="rounded-3 border p-3 bg-light">
                    <div className="small text-muted">Certificates Issued</div>
                    <div className="fs-5 fw-bold">{issued}</div>
                  </div>
                </div>
                <div className="col-md-4">
                  <div className="rounded-3 border p-3 bg-light">
                    <div className="small text-muted">Verified Fee Receipts</div>
                    <div className="fs-5 fw-bold">{docSummary.fees.receiptCount}</div>
                  </div>
                </div>
                <div className="col-md-4">
                  <div className="rounded-3 border p-3 bg-light">
                    <div className="small text-muted">Uploaded / Issued Files</div>
                    <div className="fs-5 fw-bold">{docSummary.documents.length}</div>
                  </div>
                </div>
              </div>
              {docSummary.documents.length === 0 ? (
                <p className="text-muted small mb-0">
                  No uploaded assignment deliverables, placement resumes, or company offer letters yet.
                </p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Document Name</th>
                        <th>Category</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {docSummary.documents.map((doc) => (
                        <tr key={doc.id}>
                          <td className="fw-semibold">{doc.name}</td>
                          <td>{doc.category}</td>
                          <td className="text-muted small">{doc.date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        );
      })()}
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
