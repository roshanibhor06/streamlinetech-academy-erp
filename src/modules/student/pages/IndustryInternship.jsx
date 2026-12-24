import { useEffect, useState } from "react";

import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import StatusBadge from "../components/common/StatusBadge";
import DataTable from "../components/common/DataTable";
import FormField from "../components/common/FormField";
import FormModal from "../components/common/FormModal";
import FileUpload from "../components/common/FileUpload";
import Info from "../components/common/InfoItem";
import EmptyState from "../components/common/EmptyState";
import Toast from "../components/common/Toast";

import { useStudent } from "../context/StudentContext";
import {
  getStudentIndustryPortalData,
  respondToOfferLetter,
  setDemoOfferPreview,
  submitStudentApplication,
} from "../services/industryPortalService";
import { downloadOfferLetterPDF } from "../utils/downloads";
import { daysUntil, formatDate } from "../utils/formatters";
import { ERP_SYNC_EVENT } from "../../../utils/erpSyncStore";

const TABS = [
  { id: "openings", label: "Openings", icon: "bi-briefcase" },
  { id: "applications", label: "My applications", icon: "bi-send-check" },
  { id: "offers", label: "Offer letters", icon: "bi-award" },
];

const APP_STATUS_VARIANT = {
  Applied: "neutral",
  "Under Review": "warning",
  Shortlisted: "primary",
  "Interview Scheduled": "primary",
  Selected: "success",
  "Offer Released": "success",
  Joined: "success",
  Rejected: "danger",
  Released: "primary",
  Accepted: "success",
  Declined: "danger",
};

export default function IndustryInternship() {
  const { student } = useStudent();
  const studentId = student?.id || "STL-2026-0142";

  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [portal, setPortal] = useState({
    company: null,
    openings: [],
    applications: [],
    interviews: [],
    offers: [],
    existingResume: "",
  });
  const [tab, setTab] = useState("openings");
  const [toast, setToast] = useState("");

  // Modals
  const [viewingOpp, setViewingOpp] = useState(null);
  const [applyingOpp, setApplyingOpp] = useState(null);
  const [resumeChoice, setResumeChoice] = useState("existing");
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [uploadKey, setUploadKey] = useState(0);
  const [coverNote, setCoverNote] = useState("");
  const [applyError, setApplyError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [viewingApp, setViewingApp] = useState(null);
  const [viewingOffer, setViewingOffer] = useState(null);

  const refreshPortal = async (activeStudent = student) => {
    const data = await getStudentIndustryPortalData(activeStudent);
    setPortal(data);
    setLoaded(true);
  };

  useEffect(() => {
    if (!student) return undefined;
    let active = true;
    const syncPortal = () => {
      getStudentIndustryPortalData(student)
        .then((data) => {
          if (!active) return;
          setPortal(data);
          setLoaded(true);
        })
        .catch((err) => active && setError(err.message));
    };
    syncPortal();
    window.addEventListener(ERP_SYNC_EVENT, syncPortal);
    window.addEventListener("storage", syncPortal);
    return () => {
      active = false;
      window.removeEventListener(ERP_SYNC_EVENT, syncPortal);
      window.removeEventListener("storage", syncPortal);
    };
  }, [student]);

  const appliedOppIds = new Set(portal.applications.map((a) => a.opportunityId));

  const openApplyModal = (opp) => {
    if (appliedOppIds.has(opp.id)) {
      setToast("You have already applied for this opportunity.");
      return;
    }
    setViewingOpp(null);
    setResumeChoice("existing");
    setUploadedFiles([]);
    setUploadKey((k) => k + 1);
    setCoverNote("");
    setApplyError("");
    setApplyingOpp(opp);
  };

  const handleApplySubmit = async () => {
    if (!applyingOpp || submitting) return;
    const chosenResume =
      resumeChoice === "existing"
        ? portal.existingResume
        : uploadedFiles[0]?.name;

    if (!chosenResume) {
      setApplyError("Please upload a resume file or select your profile resume.");
      return;
    }

    setSubmitting(true);
    setApplyError("");
    try {
      await submitStudentApplication({
        student,
        opportunity: applyingOpp,
        resumeFileName: chosenResume,
        coverNote,
        existingApplications: portal.applications,
      });
      await refreshPortal();
      setApplyingOpp(null);
      setToast(`Applied for ${applyingOpp.title} at ${applyingOpp.companyName}.`);
    } catch (err) {
      setApplyError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfferDecision = async (offer, decision) => {
    try {
      await respondToOfferLetter({
        studentId,
        offerId: offer.id,
        decision,
      });
      await refreshPortal();
      if (viewingOffer?.id === offer.id) {
        setViewingOffer((prev) => (prev ? { ...prev, status: decision } : null));
      }
      setToast(`Offer ${offer.id} marked as ${decision}.`);
    } catch (err) {
      setToast(`Could not update offer: ${err.message}`);
    }
  };

  const toggleSampleOffer = async (enabled) => {
    setDemoOfferPreview(studentId, enabled);
    await refreshPortal();
    setToast(
      enabled
        ? "Loaded sample company offer letter for preview."
        : "Cleared sample offer preview.",
    );
  };

  if (error) {
    return (
      <div className="alert alert-danger">
        Could not load industry opportunities: {error}
      </div>
    );
  }

  if (!loaded || !student) {
    return (
      <div className="page-loading">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const scheduledInterviewsCount = portal.interviews.filter(
    (i) => i.status === "Scheduled",
  ).length;
  const locations = [...new Set(portal.openings.map((o) => o.location))];

  const openingColumns = [
    {
      key: "title",
      label: "Role & Company",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.title}
          </div>
          <div className="small text-muted">
            {r.companyName} · {r.department}
          </div>
        </div>
      ),
    },
    {
      key: "kind",
      label: "Type & Location",
      sortable: true,
      render: (r) => (
        <div>
          <div>{r.kind}</div>
          <div className="small text-muted">
            {r.location} ({r.workMode})
          </div>
        </div>
      ),
    },
    {
      key: "skillsText",
      label: "Skills",
      render: (r) => (
        <div className="small text-muted">
          {(r.technicalSkills || []).slice(0, 3).join(", ")}
          {(r.technicalSkills || []).length > 3 ? " +" : ""}
        </div>
      ),
    },
    {
      key: "compensation",
      label: "Stipend / Salary",
      sortable: true,
      render: (r) => <strong>{r.compensation}</strong>,
    },
    {
      key: "deadline",
      label: "Deadline",
      sortable: true,
      render: (r) => {
        const left = daysUntil(r.deadline);
        return (
          <div>
            <div>{formatDate(r.deadline)}</div>
            <div className="small text-muted">
              {left >= 0 ? `${left}d left` : "Closed"}
            </div>
          </div>
        );
      },
    },
  ];

  const applicationColumns = [
    {
      key: "roleTitle",
      label: "Role & Company",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.roleTitle}
          </div>
          <div className="small text-muted">
            {r.companyName} · {r.opportunityKind}
          </div>
        </div>
      ),
    },
    {
      key: "appliedOn",
      label: "Applied On",
      sortable: true,
      render: (r) => formatDate(r.appliedOn),
    },
    {
      key: "resumeFileName",
      label: "Resume",
      render: (r) => <span className="small">{r.resumeFileName}</span>,
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (r) => (
        <StatusBadge
          status={r.status}
          variant={APP_STATUS_VARIANT[r.status] || "neutral"}
        />
      ),
    },
    {
      key: "interview",
      label: "Interview",
      render: (r) =>
        r.interview ? (
          <div className="small">
            <div>{formatDate(r.interview.date)}</div>
            <div className="text-muted">{r.interview.time}</div>
          </div>
        ) : (
          <span className="small text-muted">-</span>
        ),
    },
  ];

  const offerColumns = [
    {
      key: "roleTitle",
      label: "Offered Role & Company",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.roleTitle}
          </div>
          <div className="small text-muted">
            {r.companyName} · {r.offerType}
          </div>
        </div>
      ),
    },
    {
      key: "compensation",
      label: "Stipend / Salary",
      render: (r) => <strong>{r.compensation}</strong>,
    },
    {
      key: "joiningDate",
      label: "Joining Date",
      sortable: true,
      render: (r) => formatDate(r.joiningDate),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <StatusBadge
          status={r.status}
          variant={APP_STATUS_VARIANT[r.status] || "neutral"}
        />
      ),
    },
  ];

  const tabsWithCounts = TABS.map((t) => {
    if (t.id === "openings") return { ...t, count: portal.openings.length };
    if (t.id === "applications")
      return { ...t, count: portal.applications.length };
    if (t.id === "offers") return { ...t, count: portal.offers.length };
    return t;
  });

  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-briefcase"
            label="Openings"
            value={portal.openings.length}
            sub="Published by verified partners"
            color="primary"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-send-check"
            label="My applications"
            value={portal.applications.length}
            sub="Submitted by you"
            color="navy"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-calendar-event"
            label="Scheduled interviews"
            value={scheduledInterviewsCount}
            sub="Upcoming rounds"
            color="warning"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-award"
            label="Offer letters"
            value={portal.offers.length}
            sub="Issued by companies"
            color="success"
          />
        </div>
      </div>

      <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

      {/* Tab 1: Internship & Job Openings */}
      {tab === "openings" && (
        <div className="card">
          <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
            <span>Published Internship &amp; Job Openings</span>
            <span className="small text-muted fw-normal">
              Published via authorized partner companies in the Industry Module
            </span>
          </div>
          <div className="card-body">
            <DataTable
              columns={openingColumns}
              data={portal.openings}
              searchKeys={[
                "title",
                "companyName",
                "skillsText",
                "qualifications",
              ]}
              filters={[
                { key: "kind", label: "Type", options: ["Internship", "Job"] },
                {
                  key: "workMode",
                  label: "Work Mode",
                  options: ["Hybrid", "On-site", "Remote"],
                },
                { key: "location", label: "Location", options: locations },
              ]}
              pageSize={6}
              emptyTitle="No openings available"
              emptyText="No published openings match your search."
              actions={(row) => {
                const alreadyApplied = appliedOppIds.has(row.id);
                return (
                  <div className="d-flex gap-1">
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => setViewingOpp(row)}
                    >
                      Details
                    </button>
                    {alreadyApplied ? (
                      <StatusBadge status="Applied" variant="success" />
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openApplyModal(row)}
                      >
                        Apply
                      </button>
                    )}
                  </div>
                );
              }}
            />
          </div>
        </div>
      )}

      {/* Tab 2: My Applications */}
      {tab === "applications" && (
        <div className="card">
          <div className="card-header">My Applications &amp; Interviews</div>
          <div className="card-body">
            <DataTable
              columns={applicationColumns}
              data={portal.applications}
              searchKeys={["roleTitle", "companyName", "status"]}
              filters={[
                {
                  key: "status",
                  label: "Status",
                  options: [
                    "Applied",
                    "Under Review",
                    "Shortlisted",
                    "Interview Scheduled",
                    "Selected",
                    "Offer Released",
                    "Joined",
                    "Rejected",
                  ],
                },
              ]}
              pageSize={8}
              emptyTitle="No applications yet"
              emptyText="Browse Openings to apply for internships and jobs."
              actions={(row) => (
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => setViewingApp(row)}
                >
                  Track
                </button>
              )}
            />
          </div>
        </div>
      )}

      {/* Tab 3: Offer Letters */}
      {tab === "offers" && (
        <div className="card">
          <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
            <span>Offer Letters</span>
            {portal.offers.some((o) => o.isDemo) && (
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={() => toggleSampleOffer(false)}
              >
                Clear demo offer
              </button>
            )}
          </div>
          <div className="card-body">
            {portal.offers.length === 0 ? (
              <div className="text-center py-4">
                <EmptyState
                  icon="bi-award"
                  title="No offer letters yet"
                  text="Once a company selects you after interviews and issues an offer letter, it will appear here."
                />
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm mt-2"
                  onClick={() => toggleSampleOffer(true)}
                >
                  Preview Sample Offer Letter (Demo)
                </button>
              </div>
            ) : (
              <DataTable
                columns={offerColumns}
                data={portal.offers}
                searchKeys={["roleTitle", "companyName"]}
                pageSize={6}
                actions={(row) => (
                  <div className="d-flex flex-wrap gap-1">
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => setViewingOffer(row)}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => downloadOfferLetterPDF(row, student)}
                    >
                      PDF
                    </button>
                    {row.status === "Released" && (
                      <>
                        <button
                          type="button"
                          className="btn btn-outline-success btn-sm"
                          onClick={() => handleOfferDecision(row, "Accepted")}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => handleOfferDecision(row, "Declined")}
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                )}
              />
            )}
          </div>
        </div>
      )}

      {/* Opportunity Detail Modal */}
      <FormModal
        show={!!viewingOpp}
        title="Opportunity Details"
        size="lg"
        onClose={() => setViewingOpp(null)}
        hideFooter
      >
        {viewingOpp && (
          <>
            <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
              <div>
                <h5 className="mb-1">{viewingOpp.title}</h5>
                <div className="small text-muted">
                  {viewingOpp.companyName} · {viewingOpp.department}
                </div>
              </div>
              <StatusBadge status={viewingOpp.kind} variant="primary" />
            </div>

            <p className="small mb-3">{viewingOpp.description}</p>

            <div className="info-grid mb-3">
              <Info label="Stipend / Salary" value={viewingOpp.compensation} />
              <Info
                label="Location & Mode"
                value={`${viewingOpp.location} (${viewingOpp.workMode})`}
              />
              <Info label="Eligibility" value={viewingOpp.qualifications} />
              <Info label="Experience" value={viewingOpp.experience} />
              <Info
                label="Application Deadline"
                value={formatDate(viewingOpp.deadline)}
              />
              <Info label="Openings" value={viewingOpp.openings} />
            </div>

            <div className="mb-3">
              <div className="small fw-semibold text-muted mb-1">
                Required Skills
              </div>
              <div className="d-flex flex-wrap gap-1">
                {viewingOpp.skillsList.map((s) => (
                  <span className="chip" key={s}>
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={() => setViewingOpp(null)}
              >
                Close
              </button>
              {appliedOppIds.has(viewingOpp.id) ? (
                <StatusBadge status="Already Applied" variant="success" />
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => openApplyModal(viewingOpp)}
                >
                  Apply Now
                </button>
              )}
            </div>
          </>
        )}
      </FormModal>

      {/* Apply Modal */}
      <FormModal
        show={!!applyingOpp}
        title={applyingOpp ? `Apply: ${applyingOpp.title}` : "Apply"}
        onClose={() => setApplyingOpp(null)}
        hideFooter
      >
        {applyingOpp && (
          <>
            <div className="info-grid mb-3">
              <Info label="Applicant" value={`${student.fullName} (${student.id})`} />
              <Info label="Course & Batch" value={`${student.course} (${student.batch})`} />
              <Info label="Email" value={student.email} />
              <Info label="Company" value={applyingOpp.companyName} />
            </div>

            <div className="mb-3">
              <div className="small fw-semibold mb-2">Resume</div>
              <div className="d-flex flex-column gap-2">
                <label className="d-flex align-items-center gap-2 small">
                  <input
                    type="radio"
                    name="resumeChoice"
                    checked={resumeChoice === "existing"}
                    onChange={() => setResumeChoice("existing")}
                  />
                  <span>
                    Use profile resume (<strong>{portal.existingResume}</strong>)
                  </span>
                </label>
                <label className="d-flex align-items-center gap-2 small">
                  <input
                    type="radio"
                    name="resumeChoice"
                    checked={resumeChoice === "upload"}
                    onChange={() => setResumeChoice("upload")}
                  />
                  <span>Upload a new resume</span>
                </label>
              </div>
              {resumeChoice === "upload" && (
                <div className="mt-2">
                  <FileUpload
                    key={uploadKey}
                    accept=".pdf,.doc,.docx"
                    onFilesChange={setUploadedFiles}
                  />
                </div>
              )}
            </div>

            <FormField label="Short note to company (optional)" name="coverNote">
              <textarea
                rows={3}
                className="form-control"
                placeholder="Briefly highlight relevant projects or availability..."
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
              />
            </FormField>

            {applyError && (
              <div className="text-danger small mt-2">{applyError}</div>
            )}

            <div className="d-flex justify-content-end gap-2 mt-3">
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={() => setApplyingOpp(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={submitting}
                onClick={handleApplySubmit}
              >
                {submitting ? "Submitting..." : "Submit Application"}
              </button>
            </div>
          </>
        )}
      </FormModal>

      {/* Application Tracking & Interview Details Modal */}
      <FormModal
        show={!!viewingApp}
        title="Application Status"
        onClose={() => setViewingApp(null)}
        hideFooter
      >
        {viewingApp && (
          <>
            <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
              <div>
                <h5 className="mb-1">{viewingApp.roleTitle}</h5>
                <div className="small text-muted">
                  {viewingApp.companyName} · Applied{" "}
                  {formatDate(viewingApp.appliedOn)}
                </div>
              </div>
              <StatusBadge
                status={viewingApp.status}
                variant={APP_STATUS_VARIANT[viewingApp.status] || "neutral"}
              />
            </div>

            {viewingApp.interview && (
              <div className="p-3 rounded border mb-3 bg-light">
                <div
                  className="fw-semibold small mb-2"
                  style={{ color: "var(--navy)" }}
                >
                  <i className="bi bi-calendar-check text-primary me-1" />
                  Scheduled Interview Details
                </div>
                <div className="info-grid">
                  <Info
                    label="Date & Time"
                    value={`${formatDate(viewingApp.interview.date)} · ${viewingApp.interview.time}`}
                  />
                  <Info label="Round" value={viewingApp.interview.round} />
                  <Info label="Mode" value={viewingApp.interview.mode} />
                  <Info
                    label="Interviewer"
                    value={viewingApp.interview.interviewer}
                  />
                  <Info
                    label="Venue / Link"
                    value={viewingApp.interview.meetingLink || "Shared via email"}
                  />
                  <Info label="Status" value={viewingApp.interview.status} />
                </div>
              </div>
            )}

            <div className="small fw-semibold text-muted mb-2">
              Status History
            </div>
            <div className="d-flex flex-column gap-2">
              {viewingApp.history.map((h, idx) => (
                <div
                  key={`${h.date}-${idx}`}
                  className="p-2 rounded border small"
                >
                  <div className="d-flex justify-content-between fw-semibold">
                    <span>{h.stage}</span>
                    <span className="text-muted">{formatDate(h.date)}</span>
                  </div>
                  <div className="text-muted">{h.note}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </FormModal>

      {/* Offer Letter Modal */}
      <FormModal
        show={!!viewingOffer}
        title="Offer Letter"
        onClose={() => setViewingOffer(null)}
        hideFooter
      >
        {viewingOffer && (
          <>
            <div className="d-flex justify-content-between align-items-start mb-3">
              <div>
                <h5 className="mb-1">{viewingOffer.roleTitle}</h5>
                <div className="small text-muted">
                  {viewingOffer.companyName} · Ref {viewingOffer.id}
                </div>
              </div>
              <StatusBadge
                status={viewingOffer.status}
                variant={APP_STATUS_VARIANT[viewingOffer.status] || "neutral"}
              />
            </div>

            <div className="info-grid mb-3">
              <Info label="Candidate" value={`${student.fullName} (${student.id})`} />
              <Info label="Offer Type" value={viewingOffer.offerType} />
              <Info
                label="Stipend / Salary"
                value={viewingOffer.compensation}
              />
              <Info
                label="Joining Date"
                value={formatDate(viewingOffer.joiningDate)}
              />
              <Info label="Location" value={viewingOffer.location} />
              <Info
                label="Issued On"
                value={formatDate(viewingOffer.releasedOn)}
              />
            </div>

            <div className="p-3 rounded bg-light small mb-3">
              {viewingOffer.notes}
            </div>

            <div className="d-flex flex-wrap justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={() => downloadOfferLetterPDF(viewingOffer, student)}
              >
                <i className="bi bi-file-earmark-pdf me-1" /> Download PDF
              </button>
              {viewingOffer.status === "Released" && (
                <>
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    onClick={() => handleOfferDecision(viewingOffer, "Declined")}
                  >
                    Reject Offer
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleOfferDecision(viewingOffer, "Accepted")}
                  >
                    Accept Offer
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </FormModal>

      <Toast message={toast} onClose={() => setToast("")} />
    </>
  );
}
