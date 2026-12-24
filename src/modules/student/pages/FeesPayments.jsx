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
import {
  downloadCSV,
  downloadDigitalReceiptFile,
  downloadFeeReceiptPDF,
} from "../utils/downloads";
import { ERP_SYNC_EVENT } from "../../../utils/erpSyncStore";
import { daysUntil, formatDate } from "../utils/formatters";

const TABS = [
  { id: "schedule", label: "Fee schedule", icon: "bi-receipt-cutoff" },
  { id: "history", label: "Receipts", icon: "bi-clock-history" },
  { id: "payments", label: "Payments", icon: "bi-qr-code-scan" },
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
    digitalReceipts: [],
    notifications: [],
    gatewayConfigured: false,
  });
  const [tab, setTab] = useState("schedule");
  const [toast, setToast] = useState("");

  const [payingInstallment, setPayingInstallment] = useState(null);
  const [selectedQrInstId, setSelectedQrInstId] = useState("");
  const [payMethod, setPayMethod] = useState("UPI");
  const [upiRef, setUpiRef] = useState("");
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [payError, setPayError] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState(null);

  const studentIdentity = useMemo(
    () => ({
      id: studentId,
      email: student?.email || "",
      fullName: student?.fullName || "",
      branch: student?.branch || "Pune",
      batch: student?.batch || "",
    }),
    [studentId, student?.email, student?.fullName, student?.branch, student?.batch],
  );

  const refreshFees = async () => {
    const data = await getStudentFeeProfile(studentIdentity);
    setFeeData(data);
    setLoaded(true);
  };

  useEffect(() => {
    let active = true;
    getStudentFeeProfile(studentIdentity)
      .then((data) => {
        if (!active) return;
        setFeeData(data);
        setLoaded(true);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    const onSync = () => {
      getStudentFeeProfile(studentIdentity)
        .then((data) => {
          if (active) setFeeData(data);
        })
        .catch(() => {});
    };
    window.addEventListener(ERP_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      active = false;
      window.removeEventListener(ERP_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [studentIdentity]);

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

  const handlePaySubmit = async (targetInstOverride = null) => {
    const instToPay = targetInstOverride || payingInstallment;
    if (!instToPay || submittingPay) return;

    const cleanUtr = upiRef.trim();
    if (!/^[A-Za-z0-9]{10,30}$/.test(cleanUtr)) {
      setPayError(
        "Payment not detected: scan the UPI QR code, complete the payment in your UPI app, and enter the valid 12-digit UTR / Transaction ID (10–30 characters, no spaces). No receipt is generated without payment.",
      );
      return;
    }
    if (!paymentConfirmed) {
      setPayError(
        "Please check the confirmation box after paying the amount via QR code to generate your receipt.",
      );
      return;
    }

    setPayError("");
    setSubmittingPay(true);
    try {
      const remainingAfter = Math.max(0, totalPending - (Number(instToPay.amount) || 0));
      const { newPayment } = await processInstallmentPayment({
        studentId,
        studentMeta: studentIdentity,
        installment: instToPay,
        method: payMethod,
        upiRef: cleanUtr,
        allCourseFeesPaid: remainingAfter === 0,
        totalCourseFee: totalNetFee,
        totalPaidAfter: totalPaid + (Number(instToPay.amount) || 0),
        currentPayments: feeData.payments,
        currentNotifications: feeData.notifications,
      });
      await refreshFees();
      setPayingInstallment(null);
      setUpiRef("");
      setPaymentConfirmed(false);
      setPayError("");
      setTab("history");
      setViewingReceipt(newPayment);

      setToast(
        `Payment successful (${newPayment.transactionId}). Receipt ${newPayment.receiptNo} generated and ready to download!`,
      );
    } catch (err) {
      setPayError(err.message);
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

  const unpaidInstallments = feeData.installments.filter(
    (i) => i.status !== "Paid" && i.status !== "Verification Pending",
  );
  const activeQrInstallment =
    unpaidInstallments.find((i) => String(i.id) === String(selectedQrInstId)) ||
    unpaidInstallments.find((i) => i.status === "Overdue") ||
    unpaidInstallments[0] ||
    null;

  const tabsWithCounts = TABS.map((t) =>
    t.id === "schedule"
      ? { ...t, count: feeData.installments.length }
      : t.id === "history"
        ? { ...t, count: feeData.payments.length }
        : { ...t, count: unpaidInstallments.length },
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
              <div className="d-flex align-items-center gap-2">
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => {
                    const target = feeData.installments.find(
                      (i) => i.id === topReminder.installmentId,
                    );
                    setSelectedQrInstId(topReminder.installmentId);
                    setPayMethod("UPI");
                    setUpiRef("");
                    setPaymentConfirmed(false);
                    setPayError("");
                    setTab("payments");
                    setTimeout(() => {
                      document
                        .getElementById("student-qr-payment-panel")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }, 50);
                    setToast(
                      `Loaded ${target?.label || "overdue fee"} in Payments QR view. Scan the QR code to pay.`,
                    );
                  }}
                >
                  <i className="bi bi-qr-code-scan me-1" /> QR Tab
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const target = feeData.installments.find(
                      (i) => i.id === topReminder.installmentId,
                    );
                    if (target) {
                      setPayMethod("UPI");
                      setUpiRef("");
                      setPaymentConfirmed(false);
                      setPayError("");
                      setPayingInstallment(target);
                    }
                  }}
                >
                  <i className="bi bi-qr-code me-1" /> Pay Now
                </button>
              </div>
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
                        setPaymentConfirmed(false);
                        setPayError("");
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

      {/* Tab 2: Verified Receipts */}
      {tab === "history" && (
        <div className="space-y-3">
          {(feeData.digitalReceipts || []).length > 0 && (
            <div className="card border-success">
              <div className="card-header bg-success-subtle text-success-emphasis d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span>
                  <i className="bi bi-patch-check-fill me-2" />
                  Official Digital Fee Receipts (Sent by Accountant)
                </span>
                <span className="small fw-normal">
                  All fees verified — ready to view or download
                </span>
              </div>
              <div className="card-body">
                <div className="row g-3">
                  {feeData.digitalReceipts.map((rcp) => (
                    <div className="col-md-6" key={rcp.id}>
                      <div className="border rounded p-3 bg-light d-flex flex-column gap-2">
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <div>
                            <div className="fw-bold" style={{ color: "var(--navy)" }}>
                              {rcp.receiptNo}
                            </div>
                            <div className="small text-muted">{rcp.courseName}</div>
                          </div>
                          <StatusBadge status="Paid · Digital Receipt" variant="success" />
                        </div>
                        <div className="small text-muted">
                          Amount Settled: <strong>{formatINR(rcp.amount)}</strong> · Issued by{" "}
                          <strong>{rcp.verifiedBy}</strong> on {formatDate(rcp.date)}
                        </div>
                        <div className="d-flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={() => setViewingReceipt(rcp)}
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={() => downloadDigitalReceiptFile(rcp, student)}
                          >
                            <i className="bi bi-download me-1" /> Download
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => downloadFeeReceiptPDF(rcp, student)}
                          >
                            <i className="bi bi-file-earmark-pdf me-1" /> PDF
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
              <span>Receipts</span>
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
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => downloadDigitalReceiptFile(row, student)}
                        title="Download Digital Receipt"
                      >
                        Download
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
        </div>
      )}

      {/* Tab 3: Payments (Direct QR Code Payment Section) */}
      {tab === "payments" && (
        <div id="student-qr-payment-panel" className="card">
          <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
            <span>
              <i className="bi bi-qr-code-scan me-2" />
              Pay Fees via UPI QR Code
            </span>
            <span className="small text-muted fw-normal">
              Scan the provided QR using Google Pay, PhonePe, Paytm, or any UPI app
            </span>
          </div>
          <div className="card-body">
            {unpaidInstallments.length === 0 ? (
              <div className="text-center py-5 text-muted">
                <i className="bi bi-check2-circle fs-2 text-success d-block mb-2" />
                <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                  All Course Fees Settled
                </div>
                <div className="small">
                  You have no pending or overdue installments right now.
                </div>
              </div>
            ) : (
              <div className="row g-4 align-items-start">
                <div className="col-lg-5">
                  <FormField label="Select Installment to Pay" name="qrInstallment">
                    <select
                      id="qrInstallment"
                      className="form-select bg-white text-dark border"
                      value={activeQrInstallment?.id || ""}
                      onChange={(e) => setSelectedQrInstId(e.target.value)}
                    >
                      {unpaidInstallments.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                          {inst.label} — {formatINR(inst.amount)} ({inst.status})
                        </option>
                      ))}
                    </select>
                  </FormField>

                  {activeQrInstallment && (
                    <div className="info-grid mt-3 mb-3">
                      <Info label="Course" value={activeQrInstallment.courseName} />
                      <Info label="Due date" value={formatDate(activeQrInstallment.dueDate)} />
                      <Info label="Amount" value={formatINR(activeQrInstallment.amount)} />
                      <Info label="Status" value={activeQrInstallment.status} />
                    </div>
                  )}

                  <FormField label="UPI Transaction / UTR Reference No. *" name="tabUpiRef">
                    <input
                      id="tabUpiRef"
                      type="text"
                      className="form-control bg-white text-dark border"
                      value={upiRef}
                      onChange={(e) => {
                        setUpiRef(e.target.value);
                        setPayError("");
                      }}
                      placeholder="Enter 12-digit UTR / Transaction ID from GPay/PhonePe"
                    />
                  </FormField>

                  <label className="d-flex align-items-start gap-2 small mt-3 p-2 border rounded bg-light" style={{ cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      className="form-check-input mt-0.5"
                      checked={paymentConfirmed}
                      onChange={(e) => {
                        setPaymentConfirmed(e.target.checked);
                        setPayError("");
                      }}
                    />
                    <span>
                      I confirm I have paid{" "}
                      <strong>{activeQrInstallment ? formatINR(activeQrInstallment.amount) : ""}</strong>{" "}
                      via the QR code above and entered the genuine UTR reference.
                    </span>
                  </label>

                  {payError && tab === "payments" && (
                    <div className="alert alert-danger py-2 px-3 small mt-3 mb-0">
                      {payError}
                    </div>
                  )}

                  <div className="small text-muted mt-2">
                    Receipt is generated immediately once payment is confirmed with a valid UTR.
                  </div>

                  <div className="d-flex flex-wrap gap-2 mt-3">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={submittingPay || !activeQrInstallment}
                      onClick={() => handlePaySubmit(activeQrInstallment)}
                    >
                      {submittingPay
                        ? "Generating Receipt..."
                        : "Confirm Payment & Generate Receipt"}
                    </button>
                  </div>
                </div>

                <div className="col-lg-7">
                  {activeQrInstallment && (
                    <UpiQrCard
                      amount={activeQrInstallment.amount}
                      studentId={studentId}
                      studentName={student?.fullName}
                    />
                  )}
                </div>
              </div>
            )}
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
                id="payMethod"
                className="form-select bg-white text-dark border"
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
                <FormField label="UPI Transaction / UTR Reference No. *" name="upiRef">
                  <input
                    id="upiRef"
                    type="text"
                    className="form-control bg-white text-dark border"
                    value={upiRef}
                    onChange={(e) => {
                      setUpiRef(e.target.value);
                      setPayError("");
                    }}
                    placeholder="Enter 12-digit UTR / Transaction ID from GPay/PhonePe"
                  />
                </FormField>
              </div>
            )}

            {payMethod !== "UPI" && (
              <div className="mt-3">
                <FormField label="Transaction / Payment Reference No. *" name="upiRef">
                  <input
                    id="upiRef"
                    type="text"
                    className="form-control bg-white text-dark border"
                    value={upiRef}
                    onChange={(e) => {
                      setUpiRef(e.target.value);
                      setPayError("");
                    }}
                    placeholder="Enter bank/card transaction reference ID (min 10 chars)"
                  />
                </FormField>
              </div>
            )}

            <label className="d-flex align-items-start gap-2 small mt-3 p-2 border rounded bg-light" style={{ cursor: "pointer" }}>
              <input
                type="checkbox"
                className="form-check-input mt-0.5"
                checked={paymentConfirmed}
                onChange={(e) => {
                  setPaymentConfirmed(e.target.checked);
                  setPayError("");
                }}
              />
              <span>
                I confirm I have paid <strong>{formatINR(payingInstallment.amount)}</strong> using the QR / payment method above.
              </span>
            </label>

            {payError && payingInstallment && (
              <div className="alert alert-danger py-2 px-3 small mt-3 mb-0">
                {payError}
              </div>
            )}

            <div className="small text-muted mt-2 mb-3">
              Your downloadable receipt is generated immediately after valid payment confirmation.
            </div>

            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={() => {
                  setPayingInstallment(null);
                  setPaymentConfirmed(false);
                  setPayError("");
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={submittingPay}
                onClick={() => handlePaySubmit()}
              >
                {submittingPay
                  ? "Generating Receipt..."
                  : "Confirm Payment & Generate Receipt"}
              </button>
            </div>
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
                className="btn btn-outline-primary"
                onClick={() => downloadDigitalReceiptFile(viewingReceipt, student)}
              >
                <i className="bi bi-download me-1" /> Download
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
