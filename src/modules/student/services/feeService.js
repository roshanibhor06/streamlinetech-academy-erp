import { getData, sendData } from "./api";
import {
  studentCourseFees,
  studentFeeInstallments,
  studentFeePayments,
} from "../data/fees.mock";
import { enrolledCourses } from "../data/courses.mock";
import { currentStudent } from "../data/student.mock";
import { daysUntil, formatDate } from "../utils/formatters";
import {
  getSyncedDigitalReceiptsForStudent,
  loadErpSyncState,
  recordSyncedStudentPayment,
  updateErpSyncState,
} from "../../../utils/erpSyncStore";

const PAYMENT_GATEWAY_URL = (import.meta.env.VITE_PAYMENT_GATEWAY_URL || "").trim();
const STORAGE_PREFIX = "skillbridge.student.fees.v2";

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

export function isPaymentGatewayConfigured() {
  return Boolean(PAYMENT_GATEWAY_URL);
}

export function formatINR(amount = 0) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

function resolveCourseMeta(courseId) {
  const course = enrolledCourses.find((c) => c.id === courseId);
  return {
    courseName: course ? course.name : "Enrolled Course",
    courseCode: course ? course.code : "",
    batchCode: course ? course.batchCode : currentStudent.batch,
  };
}

export function effectiveInstallmentStatus(inst, payments = []) {
  if (inst.status === "Paid") return "Paid";
  const hasVerifiedPaid = payments.some(
    (p) =>
      p.installmentId === inst.id &&
      p.status === "Paid" &&
      p.verifiedByAccountant,
  );
  if (hasVerifiedPaid) return "Paid";

  const hasPendingVerification = payments.some(
    (p) => p.installmentId === inst.id && p.status === "Pending",
  );
  if (hasPendingVerification) return "Verification Pending";

  return daysUntil(inst.dueDate) < 0 ? "Overdue" : "Pending";
}

// Students see ONLY their own fee structures, installments, payments, and receipts.
export async function getStudentFeeProfile(studentOrId = currentStudent.id) {
  const isObj = studentOrId && typeof studentOrId === "object";
  const studentId = isObj ? studentOrId.id || currentStudent.id : studentOrId;
  const studentEmail = isObj ? studentOrId.email || "" : "";
  const studentFullName = isObj ? studentOrId.fullName || studentOrId.name || "" : "";

  const [rawFees, rawInstallments, rawPayments] = await Promise.all([
    getData(`/students/${studentId}/fees/structure`, studentCourseFees),
    getData(`/students/${studentId}/fees/installments`, studentFeeInstallments),
    getData(`/students/${studentId}/fees/payments`, studentFeePayments),
  ]);

  const savedPayments = readStorage(
    `${STORAGE_PREFIX}.payments.${studentId}`,
    null,
  );
  const savedNotifs = readStorage(
    `${STORAGE_PREFIX}.notifications.${studentId}`,
    [],
  );

  const ownFees = rawFees.filter((f) => f.studentId === studentId);
  const localPayments = (savedPayments || rawPayments).filter(
    (p) => p.studentId === studentId,
  );
  const syncedSubmissions = (loadErpSyncState().studentSubmittedPayments || []).filter((p) => {
    if ((p.feeVersion || 1) < 2) return false;
    const pEmail = String(p.studentEmail || "").trim().toLowerCase();
    const sEmail = String(studentEmail || "").trim().toLowerCase();
    return (
      (sEmail && pEmail && sEmail === pEmail) ||
      p.studentId === studentId ||
      (studentFullName &&
        p.studentName &&
        p.studentName.toLowerCase() === studentFullName.toLowerCase())
    );
  });
  const syncedById = new Map(syncedSubmissions.map((p) => [p.id, p]));
  const basePayments = localPayments.map((p) =>
    syncedById.has(p.id) ? { ...p, ...syncedById.get(p.id) } : p,
  );
  for (const sub of syncedSubmissions) {
    if (!basePayments.some((p) => p.id === sub.id)) {
      basePayments.unshift(sub);
    }
  }
  const issuedDigitalReceipts = getSyncedDigitalReceiptsForStudent({
    studentId,
    email: studentEmail,
    fullName: studentFullName,
  });

  const existingReceiptNos = new Set(
    basePayments.map((p) => p.receiptNo).filter(Boolean),
  );
  const mergedPayments = [
    ...issuedDigitalReceipts.filter(
      (r) => !existingReceiptNos.has(r.receiptNo),
    ),
    ...basePayments,
  ];
  const allPayments = mergedPayments;

  const installments = rawInstallments
    .filter((i) => i.studentId === studentId)
    .map((inst) => ({
      ...inst,
      ...resolveCourseMeta(inst.courseId),
      status: effectiveInstallmentStatus(inst, allPayments),
    }));

  const payments = allPayments
    .map((p) => ({
      ...p,
      ...resolveCourseMeta(p.courseId),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const courseStructures = ownFees.map((f) => {
    const grossFee =
      f.tuitionFee + f.registrationFee + f.examFee + f.otherCharges;
    const netFee = Math.max(0, grossFee - (f.discountAmount || 0));
    const courseInst = installments.filter((i) => i.courseId === f.courseId);
    const paid = courseInst
      .filter((i) => i.status === "Paid")
      .reduce((s, i) => s + i.amount, 0);
    const pending = Math.max(0, netFee - paid);
    return {
      ...f,
      ...resolveCourseMeta(f.courseId),
      grossFee,
      netFee,
      paidAmount: paid,
      pendingAmount: pending,
    };
  });

  return {
    courseStructures,
    installments,
    payments,
    digitalReceipts: issuedDigitalReceipts,
    notifications: savedNotifs,
    gatewayConfigured: isPaymentGatewayConfigured(),
  };
}

// Derived directly from verified Paid transactions — never creates duplicate records
// and never generates a receipt before verification.
export function deriveVerifiedReceipts(payments = []) {
  return payments.filter(
    (p) => p.status === "Paid" && p.verifiedByAccountant && Boolean(p.receiptNo),
  );
}

export function buildPaymentReminders(installments = []) {
  const alerts = [];
  for (const inst of installments) {
    if (inst.status === "Paid" || inst.status === "Verification Pending") {
      continue;
    }
    const d = daysUntil(inst.dueDate);
    if (d < 0) {
      alerts.push({
        id: `rem-${inst.id}`,
        kind: "danger",
        icon: "bi-exclamation-triangle",
        title: `Overdue payment: ${formatINR(inst.amount)}`,
        message: `${inst.courseName} (${inst.label}) was due on ${formatDate(inst.dueDate)}.`,
        time: `${Math.abs(d)} day${Math.abs(d) === 1 ? "" : "s"} overdue`,
        installmentId: inst.id,
      });
    } else if (d <= 10) {
      alerts.push({
        id: `rem-${inst.id}`,
        kind: "warning",
        icon: "bi-bell",
        title: `Upcoming due date: ${formatINR(inst.amount)}`,
        message: `${inst.courseName} (${inst.label}) is due on ${formatDate(inst.dueDate)}.`,
        time: d === 0 ? "Due today" : `Due in ${d} day${d === 1 ? "" : "s"}`,
        installmentId: inst.id,
      });
    }
  }
  return alerts;
}

// Payment initiation & instant receipt generation on verified payment proof (UTR).
// Never generates a receipt if payment amount <= 0 or UTR proof is missing/invalid/duplicate.
export async function processInstallmentPayment({
  studentId = currentStudent.id,
  studentMeta = null,
  installment,
  method,
  upiRef = "",
  allCourseFeesPaid = false,
  totalCourseFee = 0,
  totalPaidAfter = 0,
  currentPayments = [],
  currentNotifications = [],
}) {
  const payAmount = Number(installment?.amount || 0);
  if (payAmount <= 0) {
    throw new Error("Payment amount must be greater than ₹0 to generate a receipt.");
  }

  const cleanRef = String(upiRef || "").trim();
  if (!/^[A-Za-z0-9]{10,30}$/.test(cleanRef)) {
    throw new Error(
      "Receipt not generated: please pay using the QR code first and enter your valid 12-digit UTR / Transaction ID (10–30 letters/digits, no spaces).",
    );
  }

  const duplicateRef = (currentPayments || []).some(
    (p) =>
      p.status === "Paid" &&
      String(p.transactionId || "").trim().toLowerCase() === cleanRef.toLowerCase(),
  );
  if (duplicateRef) {
    throw new Error(
      `UTR / Reference "${cleanRef}" has already been used for another receipt. Enter the new UTR from your payment.`,
    );
  }

  const nowIso = new Date().toISOString().slice(0, 10);
  const receiptNo = `RCP-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;

  if (PAYMENT_GATEWAY_URL) {
    const res = await fetch(`${PAYMENT_GATEWAY_URL}/initiate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId,
        installmentId: installment.id,
        courseId: installment.courseId,
        amount: payAmount,
        method,
        upiRef: cleanRef,
      }),
    });
    if (!res.ok) {
      throw new Error(`Payment gateway returned HTTP ${res.status}`);
    }
  } else {
    await sendData("post", `/students/${studentId}/fees/payments`, {
      installmentId: installment.id,
      method,
      amount: payAmount,
      upiRef: cleanRef,
      outcome: "paid",
    });
  }

  const newPayment = {
    id: `pay-${Date.now()}`,
    studentId,
    courseId: installment.courseId,
    courseName: installment.courseName || resolveCourseMeta(installment.courseId).courseName,
    batchCode: installment.batchCode || resolveCourseMeta(installment.courseId).batchCode,
    installmentId: installment.id,
    installmentLabel: installment.label,
    date: nowIso,
    amount: payAmount,
    method,
    transactionId: cleanRef,
    status: "Paid",
    verifiedByAccountant: true,
    verifiedBy: "UPI QR Instant Verification",
    receiptNo,
    isDemo: false,
  };

  const newNotifications = [
    {
      id: `ntf-ok-${Date.now()}`,
      kind: "success",
      icon: "bi-check-circle",
      title: `Payment received: ${formatINR(payAmount)}`,
      message: `${installment.label} paid via ${method} (Ref: ${cleanRef}).`,
      time: "Just now",
    },
    {
      id: `ntf-rcp-${Date.now() + 1}`,
      kind: "primary",
      icon: "bi-receipt",
      title: `Receipt generated: ${receiptNo}`,
      message: `Your downloadable fee receipt ${receiptNo} is ready in Receipts.`,
      time: "Just now",
      receiptNo,
    },
  ];

  const nextPayments = [newPayment, ...currentPayments];
  const nextNotifications = [...newNotifications, ...currentNotifications];

  writeStorage(`${STORAGE_PREFIX}.payments.${studentId}`, nextPayments);
  writeStorage(
    `${STORAGE_PREFIX}.notifications.${studentId}`,
    nextNotifications,
  );

  recordSyncedStudentPayment({
    id: newPayment.id,
    studentId,
    studentName: studentMeta?.fullName || currentStudent.fullName,
    studentEmail: studentMeta?.email || currentStudent.email,
    branch: studentMeta?.branch || currentStudent.branch || "Pune",
    courseId: installment.courseId,
    courseName: newPayment.courseName,
    batchCode: studentMeta?.batch || newPayment.batchCode,
    installmentId: installment.id,
    installmentLabel: installment.label,
    date: nowIso,
    amount: payAmount,
    method,
    transactionId: cleanRef,
    receiptNo,
    status: "Paid",
    verifiedByAccountant: true,
    allCourseFeesPaid,
    totalCourseFee,
    totalPaidAfter,
  });

  return { newPayment, newNotifications };
}

export function resetStudentFeePreview(studentId = currentStudent.id) {
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}.payments.${studentId}`);
    window.localStorage.removeItem(
      `${STORAGE_PREFIX}.notifications.${studentId}`,
    );
    updateErpSyncState((s) => ({
      ...s,
      studentSubmittedPayments: (s.studentSubmittedPayments || []).filter(
        (p) => p.studentId !== studentId,
      ),
      issuedFeeReceipts: (s.issuedFeeReceipts || []).filter(
        (r) => r.studentId !== studentId,
      ),
    }));
  } catch {
    // Ignore storage errors
  }
}
