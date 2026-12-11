import { useState } from "react";
import { Link } from "react-router-dom";

import PageHeader from "../components/layout/PageHeader";
import MockDataBanner from "../components/common/MockDataBanner";
import Tabs from "../components/common/Tabs";
import DataTable from "../components/common/DataTable";
import ProgressRing from "../components/charts/ProgressRing";

import { useStudent } from "../context/StudentContext";
import { calculateProfileCompletion } from "../utils/calculations";
import { formatDate, initialsOf } from "../utils/formatters";

const TABS = [
  { id: "personal", label: "Personal information", icon: "bi-person" },
  { id: "education", label: "Educational details", icon: "bi-mortarboard" },
  { id: "contact", label: "Contact information", icon: "bi-geo-alt" },
  { id: "photo", label: "Profile photo", icon: "bi-camera" },
];

// Read-only label and value pair
function Info({ label, value }) {
  return (
    <div className="info-item">
      <div className="label">{label}</div>
      <div className="value">{value || "-"}</div>
    </div>
  );
}

function LockedBadge() {
  return (
    <span className="status-badge neutral">
      <i className="bi bi-lock-fill me-1" /> Locked
    </span>
  );
}

/* ---------------- Tab 1: Personal information ---------------- */
function PersonalTab({ student }) {
  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>Personal information</span>
        <LockedBadge />
      </div>
      <div className="card-body">
        <div className="info-grid">
          <Info label="First name" value={student.firstName} />
          <Info label="Last name" value={student.lastName} />
          <Info label="Student ID" value={student.id} />
          <Info label="Gender" value={student.gender} />
          <Info label="Date of birth" value={formatDate(student.dob)} />
          <Info label="Nationality" value={student.nationality} />
          <Info label="Course" value={student.course} />
          <Info label="Batch" value={student.batch} />
          <Info
            label="Admission date"
            value={formatDate(student.enrollmentDate)}
          />
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tab 2: Educational details ---------------- */
function EducationTab({ education }) {
  const columns = [
    { key: "level", label: "Level", sortable: true },
    { key: "institution", label: "Institution", sortable: true },
    { key: "board", label: "Board / University" },
    { key: "field", label: "Field" },
    { key: "year", label: "Year", sortable: true },
    { key: "score", label: "Score" },
  ];

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>Educational details</span>
        <LockedBadge />
      </div>
      <div className="card-body">
        <DataTable
          columns={columns}
          data={education}
          searchKeys={["level", "institution", "field"]}
          pageSize={6}
          emptyTitle="No education records"
          emptyText="No qualifications were recorded at admission."
        />
      </div>
    </div>
  );
}

/* ---------------- Tab 3: Contact information ---------------- */
function ContactTab({ student }) {
  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>Contact information</span>
        <LockedBadge />
      </div>
      <div className="card-body">
        <div className="info-grid">
          <Info label="Email" value={student.email} />
          <Info label="Phone" value={student.phone} />
          <Info label="Alternate phone" value={student.alternatePhone} />
          <Info label="Address" value={student.address} />
          <Info label="City" value={student.city} />
          <Info label="State" value={student.state} />
          <Info label="Pincode" value={student.pincode} />
          <Info label="Guardian name" value={student.guardianName} />
          <Info label="Guardian phone" value={student.guardianPhone} />
          <Info label="GitHub" value={student.github} />
          <Info label="LinkedIn" value={student.linkedin} />
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tab 4: Profile photo ---------------- */
function PhotoTab({ student }) {
  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>Profile photo</span>
        <LockedBadge />
      </div>
      <div className="card-body">
        <div className="photo-stage">
          <div className="photo-preview">
            {student.photoUrl ? (
              <img src={student.photoUrl} alt={student.fullName} />
            ) : (
              <i className="bi bi-person" />
            )}
          </div>

          <div className="photo-controls">
            <div className="fw-semibold" style={{ color: "var(--navy)" }}>
              {student.fullName}
            </div>
            <div className="text-muted mb-3">{student.id}</div>
            <p className="mb-0">
              {student.photoUrl
                ? "This photo was captured by the admissions office at the time of admission."
                : "No photo was recorded at admission yet."}
            </p>
            <div className="small text-muted mt-2">
              To change your photo, send a request from Student queries.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Page ---------------- */
export default function ProfileManagement() {
  const { student, education, loading, error } = useStudent();
  const [tab, setTab] = useState("personal");

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="alert alert-danger">Could not load profile: {error}</div>
    );
  }

  const completion = calculateProfileCompletion(student, education);
  const tabsWithCounts = TABS.map((t) =>
    t.id === "education" ? { ...t, count: education.length } : t,
  );

  return (
    <>
      <PageHeader
        title="My Profile"
        subtitle="Your admission details, as recorded by the academy."
      />

      <MockDataBanner />

      <div className="alert alert-info d-flex gap-2 align-items-start">
        <i className="bi bi-lock-fill mt-1" />
        <div>
          <strong>These details are locked.</strong> They were recorded by the{" "}
          {student.recordedBy} when you were admitted on{" "}
          {formatDate(student.enrollmentDate)}, and students cannot change them.
          If something is wrong, send a correction request from{" "}
          <Link to="/communication">Communication & Documents</Link> (Student
          queries, category Administrative).
        </div>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <div className="profile-hero">
            <div className="profile-avatar-lg">
              {student.photoUrl ? (
                <img src={student.photoUrl} alt={student.fullName} />
              ) : (
                initialsOf(student.fullName)
              )}
            </div>
            <div className="flex-grow-1">
              <h2>{student.fullName}</h2>
              <div className="text-muted">
                {student.id} · {student.course} · Batch {student.batch}
              </div>
            </div>
            <div className="d-flex align-items-center gap-3">
              <ProgressRing
                value={completion.percentage}
                size={72}
                stroke={8}
              />
              <div>
                <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                  Profile completion
                </div>
                <div className="small text-muted">
                  {completion.missing.length
                    ? `Missing: ${completion.missing.join(", ")}`
                    : "All sections complete"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

      {tab === "personal" && <PersonalTab student={student} />}
      {tab === "education" && <EducationTab education={education} />}
      {tab === "contact" && <ContactTab student={student} />}
      {tab === "photo" && <PhotoTab student={student} />}
    </>
  );
}
