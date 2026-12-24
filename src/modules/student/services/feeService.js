import { getData, sendData } from "./api";
import {
  studentCourseFees,
  studentFeeInstallments,
  studentFeePayments,
} from "../data/fees.mock";
import { enrolledCourses } from "../data/courses.mock";
import { currentStudent } from "../data/student.mock";
import { daysUntil, formatDate } from "../utils/formatters";

const PAYMENT_GATEWAY_URL = (import.meta.env.VITE_PAYMENT_GATEWAY_URL || "").trim();
const STORAGE_PREFIX = "skillbridge.student.fees";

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
export async function getStudentFeeProfile(studentId = currentStudent.id) {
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
  const allPayments = (savedPayments || rawPayments).filter(
    (p) => p.studentId === studentId,
  );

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

// Payment initiation & verification handling.
// outcome: "pending_verification" | "verified_demo" | "failed"
export async function processInstallmentPayment({
  studentId = currentStudent.id,
  installment,
  method,
  upiRef = "",
  outcome = "pending_verification",
  currentPayments = [],
  currentNotifications = [],
}) {
  const nowIso = new Date().toISOString().slice(0, 10);
  const txnId =
    (upiRef && upiRef.trim()) ||
    `TXN-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;

  if (PAYMENT_GATEWAY_URL) {
    const res = await fetch(`${PAYMENT_GATEWAY_URL}/initiate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId,
        installmentId: installment.id,
        courseId: installment.courseId,
        amount: installment.amount,
        method,
      }),
    });
    if (!res.ok) {
      throw new Error(`Payment gateway returned HTTP ${res.status}`);
    }
  } else {
    await sendData("post", `/students/${studentId}/fees/payments`, {
      installmentId: installment.id,
      method,
      amount: installment.amount,
      outcome,
    });
  }

  let newPayment;
  const newNotifications = [];

  if (outcome === "verified_demo") {
    const receiptNo = `RCP-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    newPayment = {
      id: `pay-${Date.now()}`,
      studentId,
      courseId: installment.courseId,
      installmentId: installment.id,
      installmentLabel: installment.label,
      date: nowIso,
      amount: installment.amount,
      method,
      transactionId: txnId,
      status: "Paid",
      verifiedByAccountant: true,
      verifiedBy: "Payment Gateway / Accountant (Demo Verification)",
      receiptNo,
      isDemo: true,
    };
    newNotifications.push(
      {
        id: `ntf-ok-${Date.now()}`,
        kind: "success",
        icon: "bi-check-circle",
        title: `Payment successful: ${formatINR(installment.amount)}`,
        message: `${installment.label} verified (${txnId} via ${method}).`,
        time: "Just now",
      },
      {
        id: `ntf-rcp-${Date.now() + 1}`,
        kind: "primary",
        icon: "bi-receipt",
        title: `New receipt available: ${receiptNo}`,
        message: `You can now view and download receipt ${receiptNo} as PDF.`,
        time: "Just now",
        receiptNo,
      },
    );
  } else if (outcome === "failed") {
    newPayment = {
      id: `pay-${Date.now()}`,
      studentId,
      courseId: installment.courseId,
      installmentId: installment.id,
      installmentLabel: installment.label,
      date: nowIso,
      amount: installment.amount,
      method,
      transactionId: txnId,
      status: "Failed",
      verifiedByAccountant: false,
      verifiedBy: null,
      receiptNo: null,
      failureReason: "Payment authorization declined or timed out.",
      isDemo: true,
    };
    newNotifications.push({
      id: `ntf-fail-${Date.now()}`,
      kind: "danger",
      icon: "bi-x-circle",
      title: `Payment failed: ${formatINR(installment.amount)}`,
      message: `Transaction ${txnId} (${method}) could not be completed. No receipt generated.`,
      time: "Just now",
    });
  } else {
    // Pending confirmation — never mark Paid or issue a receipt before verification
    newPayment = {
      id: `pay-${Date.now()}`,
      studentId,
      courseId: installment.courseId,
      installmentId: installment.id,
      installmentLabel: installment.label,
      date: nowIso,
      amount: installment.amount,
      method,
      transactionId: txnId,
      status: "Pending",
      verifiedByAccountant: false,
      verifiedBy: null,
      receiptNo: null,
      isDemo: !PAYMENT_GATEWAY_URL,
    };
    newNotifications.push({
      id: `ntf-pend-${Date.now()}`,
      kind: "warning",
      icon: "bi-hourglass-split",
      title: `Payment submitted for verification (${txnId})`,
      message: `${formatINR(installment.amount)} via ${method} is awaiting Accountant / gateway confirmation before a receipt is issued.`,
      time: "Just now",
    });
  }

  const nextPayments = [newPayment, ...currentPayments];
  const nextNotifications = [...newNotifications, ...currentNotifications];

  writeStorage(`${STORAGE_PREFIX}.payments.${studentId}`, nextPayments);
  writeStorage(
    `${STORAGE_PREFIX}.notifications.${studentId}`,
    nextNotifications,
  );

  return { newPayment, newNotifications };
}

export function resetStudentFeePreview(studentId = currentStudent.id) {
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}.payments.${studentId}`);
    window.localStorage.removeItem(
      `${STORAGE_PREFIX}.notifications.${studentId}`,
    );
  } catch {
    // Ignore storage errors
  }
}
