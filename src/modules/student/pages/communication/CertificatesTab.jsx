import StatusBadge from "../../components/common/StatusBadge";
import EmptyState from "../../components/common/EmptyState";

import { formatDate } from "../../utils/formatters";
import { downloadCertificatePNG } from "../../utils/downloads";

export default function CertificatesTab({ certificates, student, notify }) {
  const download = (c) => {
    downloadCertificatePNG({
      studentName: student.fullName,
      title: c.title,
      date: formatDate(c.issuedOn),
      certId: c.certId,
    });
    notify("Certificate downloaded");
  };

  if (certificates.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon="bi-patch-check"
          title="No certificates"
          text="Certificates appear here after you complete a course."
        />
      </div>
    );
  }

  return (
    <div className="row g-3">
      {certificates.map((c) => {
        const issued = c.status === "Issued";
        return (
          <div className="col-md-6 col-xl-4" key={c.id}>
            <div className={`card cert-card ${issued ? "issued" : "pending"}`}>
              <div className="card-body d-flex flex-column gap-2">
                <div className="d-flex gap-3 align-items-start">
                  <div className="cert-icon">
                    <i
                      className={`bi ${issued ? "bi-patch-check-fill" : "bi-hourglass-split"}`}
                    />
                  </div>
                  <div className="flex-grow-1">
                    <div
                      className="fw-semibold"
                      style={{ color: "var(--navy)" }}
                    >
                      {c.title}
                    </div>
                    <div className="small text-muted">{c.issuedBy}</div>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
                <div className="small text-muted">
                  {issued
                    ? `Issued on ${formatDate(c.issuedOn)} · ${c.certId}`
                    : "Issued after the course is completed and approved."}
                </div>
                <div className="mt-auto pt-2">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    disabled={!issued}
                    onClick={() => download(c)}
                  >
                    <i className="bi bi-download me-1" /> Download PNG
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
