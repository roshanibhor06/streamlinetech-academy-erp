import { useEffect, useMemo, useState } from "react";

import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import StatusBadge from "../components/common/StatusBadge";
import DataTable from "../components/common/DataTable";
import FormField from "../components/common/FormField";
import FormModal from "../components/common/FormModal";
import Info from "../components/common/InfoItem";
import Toast from "../components/common/Toast";
import UpiQrCard from "../../../components/common/UpiQrCard";

import { useStudent } from "../context/StudentContext";
import {
  buildPaymentReminders,
  deriveVerifiedReceipts,
  formatINR,
  getStudentFeeProfile,
  processInstallmentPayment,
  resetStudentFeePreview,
} from "../services/feeService";
import { downloadCSV, downloadFeeReceiptPDF } from "../utils/downloads";
import { daysUntil, formatDate } from "../utils/formatters";

const TABS = [
  { id: "schedule", label: "Fee schedule", icon: "bi-receipt-cutoff" },
  { id: "history", label: "Payments & receipts", icon: "bi-clock-history" },
];

const PAYMENT_METHODS = ["UPI", "Debit / Credit Card", "NetBanking"];

const FEE_STATUS_VARIANT = {
  Paid: "success",
  "Verification Pending": "primary",
  Pending: "warning",
  Overdue: "danger",
  Failed: "danger",
};

export default function FeesPayments() {
  const { student } = useStudent();
  const studentId = student?.id || "STL-2026-0142";

  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [feeData, setFeeData] = useState({
    courseStructures: [],
    installments: [],
    payments: [],
    notifications: [],
    gatewayConfigured: false,
  });
  const [tab, setTab] = useState("schedule");
  const [toast, setToast] = useState("");

  const [payingInstallment, setPayingInstallment] = useState(null);
  const [payMethod, setPayMethod] = useState("UPI");
  const [upiRef, setUpiRef] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState(null);

  const refreshFees = async () => {
    const data = await getStudentFeeProfile(studentId);
    setFeeData(data);
    setLoaded(true);
  };

  useEffect(() => {
    let active = true;
    getStudentFeeProfile(studentId)
      .then((data) => {
        if (!active) return;
        setFeeData(data);
        setLoaded(true);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [studentId]);

  const receipts = useMemo(
    () => deriveVerifiedReceipts(feeData.payments),
    [feeData.payments],
  );

  const reminders = useMemo(
    () => buildPaymentReminders(feeData.installments),
    [feeData.installments],
  );

  const openReceiptForInstallment = (instId) => {
    const match = receipts.find((r) => r.installmentId === instId);
    if (match) setViewingReceipt(match);
  };

  const handlePaySubmit = async (outcome) => {
    if (!payingInstallment || submittingPay) return;
    setSubmittingPay(true);
    try {
      const { newPayment } = await processInstallmentPayment({
        studentId,
        installment: payingInstallment,
        method: payMethod,
        upiRef: upiRef.trim(),
        outcome,
        currentPayments: feeData.payments,
        currentNotifications: feeData.notifications,
      });
      await refreshFees();
      setPayingInstallment(null);

      if (newPayment.status === "Paid") {
        setToast(
          `Payment verified. Receipt ${newPayment.receiptNo} is ready in Payments & receipts.`,
        );
      } else if (newPayment.status === "Failed") {
        setToast(`Payment failed (${newPayment.transactionId}).`);
      } else {
        setToast(
          `Payment submitted (${newPayment.transactionId}). Awaiting Accountant verification.`,
        );
      }
    } catch (err) {
      setToast(`Could not process payment: ${err.message}`);
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleResetDemo = async () => {
    resetStudentFeePreview(studentId);
    await refreshFees();
    setToast("Reset demo payments.");
  };

  if (error) {
    return (
      <div className="alert alert-danger">
        Could not load fee details: {error}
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

  const totalNetFee = feeData.courseStructures.reduce(
    (s, c) => s + c.netFee,
    0,
  );
  const totalDiscount = feeData.courseStructures.reduce(
    (s, c) => s + (c.discountAmount || 0),
    0,
  );
  const totalPaid = feeData.courseStructures.reduce(
    (s, c) => s + c.paidAmount,
    0,
  );
  const totalPending = Math.max(0, totalNetFee - totalPaid);
  const overdueAmount = feeData.installments
    .filter((i) => i.status === "Overdue")
    .reduce((s, i) => s + i.amount, 0);
  const paidPercent = totalNetFee
    ? Math.round((totalPaid / totalNetFee) * 100)
    : 0;

  const nextDue = [...feeData.installments]
    .filter((i) => i.status !== "Paid")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  const topReminder = reminders[0] || null;
  const latestNotice = feeData.notifications[0] || null;
  const courses = [
    ...new Set(feeData.courseStructures.map((c) => c.courseName)),
  ];

  const installmentColumns = [
    {
      key: "label",
      label: "Installment",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.label}
          </div>
          <div className="small text-muted">{r.courseName}</div>
        </div>
      ),
    },
    {
      key: "dueDate",
      label: "Due Date",
      sortable: true,
      render: (r) => {
        const d = daysUntil(r.dueDate);
        return (
          <div>
            <div>{formatDate(r.dueDate)}</div>
            {r.status !== "Paid" && (
              <div
                className={`small ${d < 0 ? "text-danger fw-semibold" : "text-muted"}`}
              >
                {d < 0
                  ? `${Math.abs(d)}d overdue`
                  : d === 0
                    ? "Due today"
                    : `In ${d} days`}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: "amount",
      label: "Amount",
      sortable: true,
      render: (r) => <strong>{formatINR(r.amount)}</strong>,
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (r) => (
        <StatusBadge
          status={r.status}
          variant={FEE_STATUS_VARIANT[r.status] || "neutral"}
        />
      ),
    },
  ];

  const historyColumns = [
    {
      key: "date",
      label: "Date",
      sortable: true,
      render: (r) => formatDate(r.date),
    },
    {
      key: "installmentLabel",
      label: "Payment & Course",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.installmentLabel}
          </div>
          <div className="small text-muted">{r.courseName}</div>
        </div>
      ),
    },
    {
      key: "method",
      label: "Method & Ref",
      render: (r) => (
        <div>
          <div>{r.method}</div>
          <div className="small text-muted font-monospace">
            {r.transactionId}
          </div>
        </div>
      ),
    },
    {
      key: "amount",
      label: "Amount",
      sortable: true,
      render: (r) => <strong>{formatINR(r.amount)}</strong>,
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (r) => (
        <StatusBadge
          status={r.status}
          variant={FEE_STATUS_VARIANT[r.status] || "neutral"}
        />
      ),
    },
  ];

  const tabsWithCounts = TABS.map((t) =>
    t.id === "schedule"
      ? { ...t, count: feeData.installments.length }
      : { ...t, count: feeData.payments.length },
  );

  const hasCustomPayments =
    feeData.payments.length > 4 || feeData.notifications.length > 0;

  return (
    <>
      {/* 4 Clean Overview Cards */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-wallet2"
            label="Total course fees"
            value={formatINR(totalNetFee)}
            sub={
              totalDiscount > 0
                ? `Includes ${formatINR(totalDiscount)} discount`
                : "Net payable"
            }
            color="navy"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-check2-circle"
            label="Amount paid"
            value={formatINR(totalPaid)}
            sub={`${paidPercent}% completed`}
            color="success"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-hourglass-split"
            label="Pending amount"
            value={formatINR(totalPending)}
            sub={
              overdueAmount > 0
                ? `${formatINR(overdueAmount)} overdue`
                : "Nothing overdue"
            }
            color={overdueAmount > 0 ? "danger" : "warning"}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-calendar-event"
            label="Next due date"
            value={nextDue ? formatDate(nextDue.dueDate) : "Cleared"}
            sub={nextDue ? formatINR(nextDue.amount) : "All fees paid"}
            color="primary"
          />
        </div>
      </div>

      {/* Single Concise Reminder / Latest Update Strip */}
      {(topReminder || latestNotice) && (
        <div
          className={`alert alert-${
            latestNotice?.kind === "danger" || topReminder?.kind === "danger"
              ? "warning"
              : "info"
          } d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 px-3 mb-3`}
        >
          <div className="small">
            <i
              className={`bi ${
                (latestNotice || topReminder).icon
              } me-2`}
            />
            <strong>{(latestNotice || topReminder).title}:</strong>{" "}
            {(latestNotice || topReminder).message}
          </div>
          <div className="d-flex align-items-center gap-2">
            {latestNotice?.receiptNo && (
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={() => {
                  const match = receipts.find(
                    (r) => r.receiptNo === latestNotice.receiptNo,
                  );
                  if (match) setViewingReceipt(match);
                }}
              >
                View Receipt
              </button>
            )}
            {topReminder?.installmentId && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const target = feeData.installments.find(
                    (i) => i.id === topReminder.installmentId,
                  );
                  if (target) {
                    setPayMethod("UPI");
                    setPayingInstallment(target);
                  }
                }}
              >
                Pay Now
              </button>
            )}
          </div>
        </div>
      )}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
        <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />
        {hasCustomPayments && (
          <button
            type="button"
            className="btn btn-outline-primary btn-sm mb-3"
            onClick={handleResetDemo}
          >
            Reset demo
          </button>
        )}
      </div>

      {/* Tab 1: Simple Course Fee Summary + Installments */}
      {tab === "schedule" && (
        <>
          <div className="row g-3 mb-3">
            {feeData.courseStructures.map((c) => (
              <div className="col-lg-6" key={c.id}>
                <div className="card h-100">
                  <div className="card-body">
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <div>
                        <div
                          className="fw-semibold"
                          style={{ color: "var(--navy)" }}
                        >
                          {c.courseName}
                        </div>
                        <div className="small text-muted">
                          Tuition {formatINR(c.tuitionFee)} · Reg{" "}
                          {formatINR(c.registrationFee)} · Exam{" "}
                          {formatINR(c.examFee)} · Lab{" "}
                          {formatINR(c.otherCharges)}
                          {c.discountAmount > 0
                            ? ` · Discount -${formatINR(c.discountAmount)}`
                            : ""}
                        </div>
                      </div>
                      <StatusBadge
                        status={c.pendingAmount === 0 ? "Paid" : "Partial"}
                        variant={c.pendingAmount === 0 ? "success" : "warning"}
                      />
                    </div>
                    <div className="d-flex justify-content-between small pt-2 border-top">
                      <span>
                        Net: <strong>{formatINR(c.netFee)}</strong>
                      </span>
                      <span className="text-success">
                        Paid: <strong>{formatINR(c.paidAmount)}</strong>
                      </span>
                      <span className="text-muted">
                        Pending: <strong>{formatINR(c.pendingAmount)}</strong>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
              <span>Installment Schedule</span>
              <span className="small text-muted fw-normal">
                Managed by Academy Accountant
              </span>
            </div>
            <div className="card-body">
              <DataTable
                columns={installmentColumns}
                data={feeData.installments}
                searchKeys={["label", "courseName"]}
                filters={[
                  {
                    key: "status",
                    label: "Status",
                    options: [
                      "Paid",
                      "Pending",
                      "Overdue",
                      "Verification Pending",
                    ],
                  },
                  { key: "courseName", label: "Course", options: courses },
                ]}
                pageSize={8}
                emptyTitle="No installments"
                emptyText="No installments match your filters."
                actions={(row) => {
                  if (row.status === "Paid") {
                    return (
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => openReceiptForInstallment(row.id)}
                      >
                        Receipt
                      </button>
                    );
                  }
                  if (row.status === "Verification Pending") {
                    return (
                      <span className="small text-muted">Pending verify</span>
                    );
                  }
                  return (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setPayMethod("UPI");
                        setUpiRef("");
                        setPayingInstallment(row);
                      }}
                    >
                      Pay Now
                    </button>
                  );
                }}
              />
            </div>
          </div>
        </>
      )}

      {/* Tab 2: Combined Payment History & Verified Receipts */}
      {tab === "history" && (
        <div className="card">
          <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
            <span>Payment History &amp; Receipts</span>
            <span className="small text-muted fw-normal">
              Receipts are issued only after Accountant / payment verification
            </span>
          </div>
          <div className="card-body">
            <DataTable
              columns={historyColumns}
              data={feeData.payments}
              searchKeys={[
                "installmentLabel",
                "courseName",
                "transactionId",
                "receiptNo",
              ]}
              filters={[
                {
                  key: "status",
                  label: "Status",
                  options: ["Paid", "Pending", "Failed"],
                },
                { key: "courseName", label: "Course", options: courses },
              ]}
              pageSize={8}
              emptyTitle="No payments yet"
              emptyText="No payment transactions match your filters."
              toolbar={
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() =>
                    downloadCSV("payment-history.csv", feeData.payments, [
                      { key: "date", label: "Date" },
                      { key: "courseName", label: "Course" },
                      { key: "installmentLabel", label: "Installment" },
                      { key: "amount", label: "Amount" },
                      { key: "method", label: "Method" },
                      { key: "transactionId", label: "Transaction ID" },
                      { key: "status", label: "Status" },
                      { key: "receiptNo", label: "Receipt No" },
                    ])
                  }
                >
                  <i className="bi bi-download me-1" /> Export CSV
                </button>
              }
              actions={(row) =>
                row.status === "Paid" && row.receiptNo ? (
                  <div className="d-flex gap-1">
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => setViewingReceipt(row)}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => downloadFeeReceiptPDF(row, student)}
                    >
                      PDF
                    </button>
                  </div>
                ) : (
                  <span className="small text-muted">
                    {row.status === "Pending" ? "Verifying" : "-"}
                  </span>
                )
              }
            />
          </div>
        </div>
      )}

      {/* Pay Now Modal */}
      <FormModal
        show={!!payingInstallment}
        title="Pay Installment"
        onClose={() => setPayingInstallment(null)}
        hideFooter
      >
        {payingInstallment && (
          <>
            <div className="info-grid mb-3">
              <Info label="Course" value={payingInstallment.courseName} />
              <Info label="Installment" value={payingInstallment.label} />
              <Info label="Amount" value={formatINR(payingInstallment.amount)} />
              <Info
                label="Due date"
                value={formatDate(payingInstallment.dueDate)}
              />
            </div>

            <FormField label="Payment method" name="payMethod">
              <select
                className="form-select"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </FormField>

            {payMethod === "UPI" && (
              <div className="mt-3 space-y-3">
                <UpiQrCard
                  amount={payingInstallment.amount}
                  studentId={studentId}
                  studentName={student?.fullName}
                  compact
                />
                <FormField label="UPI Transaction / UTR Reference No." name="upiRef">
                  <input
                    type="text"
                    className="form-control"
                    value={upiRef}
                    onChange={(e) => setUpiRef(e.target.value)}
                    placeholder="Enter 12-digit UTR / UPI Ref ID after paying via QR"
                  />
                </FormField>
              </div>
            )}

            <div className="small text-muted mt-3 mb-3">
              {feeData.gatewayConfigured
                ? "Official receipt is generated automatically after payment confirmation."
                : "Frontend preview mode: receipts are only issued once payment is verified."}
            </div>

            {feeData.gatewayConfigured ? (
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={() => setPayingInstallment(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={submittingPay}
                  onClick={() => handlePaySubmit("pending_verification")}
                >
                  {submittingPay ? "Processing..." : "Proceed to Pay"}
                </button>
              </div>
            ) : (
              <div className="d-flex flex-wrap justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  disabled={submittingPay}
                  onClick={() => handlePaySubmit("failed")}
                >
                  Simulate Failed
                </button>
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  disabled={submittingPay}
                  onClick={() => handlePaySubmit("pending_verification")}
                >
                  Submit Pending
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={submittingPay}
                  onClick={() => handlePaySubmit("verified_demo")}
                >
                  Verify &amp; Pay (Demo)
                </button>
              </div>
            )}
          </>
        )}
      </FormModal>

      {/* Receipt Preview Modal */}
      <FormModal
        show={!!viewingReceipt}
        title="Fee Receipt"
        onClose={() => setViewingReceipt(null)}
        hideFooter
      >
        {viewingReceipt && (
          <>
            <div className="d-flex justify-content-between align-items-start mb-3">
              <div>
                <h5 className="mb-1">{viewingReceipt.receiptNo}</h5>
                <div className="small text-muted">
                  Streamline Tech Academy · Fee Receipt
                </div>
              </div>
              <StatusBadge status="Verified · Paid" variant="success" />
            </div>

            <div className="info-grid mb-3">
              <Info label="Student" value={`${student.fullName} (${student.id})`} />
              <Info
                label="Course"
                value={`${viewingReceipt.courseName} (${viewingReceipt.batchCode || student.batch})`}
              />
              <Info label="Fee item" value={viewingReceipt.installmentLabel} />
              <Info
                label="Amount paid"
                value={formatINR(viewingReceipt.amount)}
              />
              <Info
                label="Payment date"
                value={formatDate(viewingReceipt.date)}
              />
              <Info
                label="Method & Ref"
                value={`${viewingReceipt.method} · ${viewingReceipt.transactionId}`}
              />
            </div>

            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={() => setViewingReceipt(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => downloadFeeReceiptPDF(viewingReceipt, student)}
              >
                <i className="bi bi-file-earmark-pdf me-1" /> Download PDF
              </button>
            </div>
          </>
        )}
      </FormModal>

      <Toast message={toast} onClose={() => setToast("")} />
    </>
  );
}
