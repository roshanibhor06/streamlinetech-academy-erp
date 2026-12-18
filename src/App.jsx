import StudentModule from "./modules/student/StudentModule";
import React, { useState } from "react";
import {
  INITIAL_STUDENTS,
  INITIAL_REMINDER_RULES,
  INITIAL_REMINDER_LOGS,
  INITIAL_CALLBACK_QUEUE,
  INITIAL_EMPLOYEES,
  INITIAL_EXPENSES,
  INITIAL_BUDGETS,
  INITIAL_TRANSACTIONS,
  INITIAL_APPROVALS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CA_DATA,
  INITIAL_USERS,
  INITIAL_TRAINER_BATCHES,
  INITIAL_TRAINER_CLAIMS,
  INITIAL_CORPORATE_INVOICES,
  INITIAL_PLACEMENT_DRIVES,
} from "./data/mockData";

import Sidebar, {
  ADMIN_NAV_ITEMS,
  BRANCH_OWNER_NAV_ITEMS,
  STUDENT_NAV_ITEMS,
  TRAINER_NAV_ITEMS,
  INDUSTRY_NAV_ITEMS,
} from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";
import Footer from "./components/layout/Footer";
import Toast from "./components/common/Toast";
import AuthPage from "./components/auth/AuthPage";
import SuperAdminApp from "./modules/super-admin/SuperAdminApp";
import BranchOwnerPages from "./modules/branch-owner/BranchOwnerPages";

import DashboardOverview from "./components/modules/DashboardOverview";
import StudentFeeModule from "./components/modules/StudentFeeModule";
import AiReminderModule from "./components/modules/AiReminderModule";
import PayrollModule from "./components/modules/PayrollModule";
import ExpenseModule from "./components/modules/ExpenseModule";
import BudgetModule from "./components/modules/BudgetModule";
import TransactionModule from "./components/modules/TransactionModule";
import ReportsModule from "./components/modules/ReportsModule";
import ApprovalsAuditCAModule from "./components/modules/ApprovalsAuditCAModule";
import StudentPortalView from "./components/modules/StudentPortalView";
import TrainerPortalView from "./components/modules/TrainerPortalView";
import IndustryModule from "./modules/industry/IndustryModule";
import TrainerDashboard from "./trainer/pages/Dashboard";
import TrainerStudents from "./trainer/pages/Students";
import TrainerCoursesBatches from "./trainer/pages/CoursesBatches";
import TrainerAttendance from "./trainer/pages/Attendance";
import TrainerLessons from "./trainer/pages/Lessons";
import TrainerAssignments from "./trainer/pages/Assignments";
import TrainerExtraPage, { isTrainerExtraId } from "./trainer/TrainerExtraPages";

function getDefaultModuleForRole(role) {
  if (role === "Branch Owner") return "bo-dashboard";
  if (role === "Student") return "student-dashboard";
  if (role === "Trainer / Mentor") return "trainer-payroll";
  if (role === "Industry / Company") return "industry-dashboard";
  return "dashboard";
}

const USERS_STORAGE_KEY = "erp_registered_users_v1";
const SESSION_STORAGE_KEY = "erp_active_session_v1";

function sanitizeSessionUser(userObj) {
  if (!userObj) return null;
  const { password: _password, ...safeUser } = userObj;
  return safeUser;
}

function loadSavedSession() {
  try {
    const raw =
      localStorage.getItem(SESSION_STORAGE_KEY) ||
      sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.email || !parsed.role) return null;
    if (parsed.twoFactorEnabled !== false && !parsed.twoFactorVerified) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function persistSessionUser(userObj) {
  try {
    const safeUser = sanitizeSessionUser(userObj);
    localStorage.removeItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    if (!safeUser) return;
    const targetStorage =
      safeUser.rememberMe === false ? sessionStorage : localStorage;
    targetStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(safeUser));
  } catch {
    // Ignore storage quota issues
  }
}

function loadInitialUsers() {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) return INITIAL_USERS;
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) return INITIAL_USERS;
    const merged = [...INITIAL_USERS];
    for (const user of saved) {
      if (
        !merged.some((m) => m.email.toLowerCase() === user.email.toLowerCase())
      ) {
        merged.push(user);
      } else {
        const idx = merged.findIndex(
          (m) => m.email.toLowerCase() === user.email.toLowerCase(),
        );
        merged[idx] = { ...merged[idx], ...user };
      }
    }
    return merged;
  } catch {
    return INITIAL_USERS;
  }
}

export default function App() {
  // Authentication & Registered Users State
  const [registeredUsers, setRegisteredUsers] = useState(loadInitialUsers);
  const [initialSession] = useState(loadSavedSession);
  const [loggedInUser, setLoggedInUser] = useState(initialSession);

  // RBAC & Global Filter State (Module 11)
  const [currentRole, setCurrentRole] = useState(
    initialSession?.role || "Super Admin",
  );
  const [selectedBranch, setSelectedBranch] = useState(
    initialSession
      ? initialSession.role === "Branch Owner"
        ? "Pune Main"
        : initialSession.branch || "All Branches"
      : "All Branches",
  );
  const [activeModule, setActiveModule] = useState(
    initialSession ? getDefaultModuleForRole(initialSession.role) : "dashboard",
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Core ERP Module States (React useState + Mock JSON)
  const [students, setStudents] = useState(INITIAL_STUDENTS);
  const [reminderRules, setReminderRules] = useState(INITIAL_REMINDER_RULES);
  const [reminderLogs, setReminderLogs] = useState(INITIAL_REMINDER_LOGS);
  const [callbacks, setCallbacks] = useState(INITIAL_CALLBACK_QUEUE);
  const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
  const [expenses, setExpenses] = useState(INITIAL_EXPENSES);
  const [budgets, setBudgets] = useState(INITIAL_BUDGETS);
  const [transactions, setTransactions] = useState(INITIAL_TRANSACTIONS);
  const [approvals, setApprovals] = useState(INITIAL_APPROVALS);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);
  const [caData, setCaData] = useState(INITIAL_CA_DATA);

  // New Role States: Trainer / Mentor & Industry / Company
  const [trainerClaims, setTrainerClaims] = useState(INITIAL_TRAINER_CLAIMS);
  const [corporateInvoices, setCorporateInvoices] = useState(
    INITIAL_CORPORATE_INVOICES,
  );
  const [placementDrives, setPlacementDrives] = useState(
    INITIAL_PLACEMENT_DRIVES,
  );

  // Toast feedback state
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  // Auth Handlers
  const persistUsers = (nextUsers) => {
    try {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(nextUsers));
    } catch {
      // Ignore storage quota issues
    }
  };

  const handleRegisterUser = (newUser) => {
    setRegisteredUsers((prev) => {
      const next = [...prev, newUser];
      persistUsers(next);
      return next;
    });
  };

  const applyAuthenticatedSession = (userObj, isGoogle = false) => {
    // Enforce 2FA verification whenever 2FA is enabled for the user
    if (userObj.twoFactorEnabled !== false && !userObj.twoFactorVerified) {
      showToast(
        "Two-Factor Authentication verification is required.",
        "warning",
      );
      return;
    }

    const safeUser = sanitizeSessionUser(userObj);
    persistSessionUser(safeUser);
    setLoggedInUser(safeUser);
    setCurrentRole(safeUser.role);
    setSelectedBranch(
      safeUser.role === "Branch Owner"
        ? "Pune Main"
        : safeUser.branch || "All Branches",
    );
    setActiveModule(getDefaultModuleForRole(safeUser.role));
    showToast(
      isGoogle
        ? `Signed in with Google (${userObj.email}) as ${userObj.role}`
        : `Welcome back, ${userObj.name} (${userObj.role})`,
    );
  };

  const handleLoginSuccess = (userObj) => {
    applyAuthenticatedSession(userObj, false);
  };

  const handleGoogleLoginSuccess = (googleUser) => {
    setRegisteredUsers((prev) => {
      const exists = prev.some(
        (u) => u.email.toLowerCase() === googleUser.email.toLowerCase(),
      );
      const next = exists
        ? prev.map((u) =>
            u.email.toLowerCase() === googleUser.email.toLowerCase()
              ? { ...u, ...googleUser }
              : u,
          )
        : [...prev, googleUser];
      persistUsers(next);
      return next;
    });
    applyAuthenticatedSession(googleUser, true);
  };

  const handleLogout = () => {
    persistSessionUser(null);
    setLoggedInUser(null);
    setToast(null);
  };

  const handleUpdateTwoFactor = ({ twoFactorEnabled, twoFactorMethod }) => {
    if (!loggedInUser) return;
    const updatedUser = {
      ...loggedInUser,
      twoFactorEnabled,
      twoFactorMethod,
    };
    persistSessionUser(updatedUser);
    setLoggedInUser(updatedUser);
    setRegisteredUsers((prev) => {
      const next = prev.map((u) =>
        u.email.toLowerCase() === loggedInUser.email.toLowerCase()
          ? { ...u, twoFactorEnabled, twoFactorMethod }
          : u,
      );
      persistUsers(next);
      return next;
    });
    showToast(
      twoFactorEnabled
        ? `Two-Factor Authentication enabled (${twoFactorMethod}).`
        : "Two-Factor Authentication disabled for your account.",
    );
  };

  // Derived RBAC flags
  const isReadOnly = currentRole === "Branch Owner";
  const effectiveBranch =
    currentRole === "Branch Owner" ? "Pune Main" : selectedBranch;

  // Helper: Append Audit Log entry
  const addAuditLog = (
    action,
    target,
    branch,
    flag = "Normal",
    invoiceLink = "SYSTEM-REC.pdf",
  ) => {
    const newLog = {
      id: `AUD-${405 + auditLogs.length}`,
      timestamp: "2026-12-03 Just Now",
      actor: `${loggedInUser?.name || currentRole} (${currentRole})`,
      action,
      target,
      branch,
      flag,
      invoiceLink,
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  // Module 2 Handler: Record Payment / Concession / Refund
  const handleRecordPayment = ({
    studentId,
    amount,
    concession,
    paymentType,
    mode,
    note,
  }) => {
    const isRefund = paymentType === "Refund";
    const targetStudent = students.find((s) => s.id === studentId);
    if (!targetStudent) return;

    const todayStr = "2026-12-03";
    const receiptNo = `RCP-${1250 + transactions.length}`;

    setStudents((prev) =>
      prev.map((student) => {
        if (student.id !== studentId) return student;

        const nextConcession = student.concession + (isRefund ? 0 : concession);
        const nextPaid = isRefund
          ? Math.max(0, student.paidAmount - amount)
          : student.paidAmount + amount;
        const netPayable = student.totalFee - nextConcession;

        let remainingToApply = isRefund ? 0 : amount;
        const updatedInstallments = student.installments.map((inst) => {
          if (!isRefund && inst.status !== "Paid" && remainingToApply > 0) {
            remainingToApply -= inst.amount;
            return {
              ...inst,
              status: "Paid",
              paidDate: todayStr,
              receiptNo,
              mode,
            };
          }
          return inst;
        });

        let nextStatus = "Pending";
        if (nextPaid >= netPayable) nextStatus = "Paid";
        else if (nextPaid > 0) nextStatus = "Partial";

        const nextDueInst = updatedInstallments.find(
          (i) => i.status !== "Paid",
        );

        return {
          ...student,
          concession: nextConcession,
          paidAmount: nextPaid,
          status: nextStatus,
          nextDueDate: nextDueInst ? nextDueInst.dueDate : null,
          installments: updatedInstallments,
        };
      }),
    );

    if (amount > 0) {
      const newTx = {
        id: `TXN-${9010 + transactions.length}`,
        date: todayStr,
        type: isRefund ? "Expense" : "Fee",
        party: `${targetStudent.name} (${targetStudent.id})${isRefund ? " - Refund" : ""}`,
        branch: targetStudent.branch,
        amount,
        mode,
        refId: `${mode.toUpperCase().replace(/\s+/g, "")}-${Date.now().toString().slice(-6)}`,
        status: "Completed",
      };
      setTransactions((prev) => [newTx, ...prev]);
    }

    addAuditLog(
      isRefund ? "Processed Fee Refund" : "Recorded Fee Payment",
      `${targetStudent.name} (${note || paymentType})`,
      targetStudent.branch,
      "Normal",
      `${receiptNo}.pdf`,
    );

    showToast(
      isRefund
        ? `Refund of ₹${amount} recorded for ${targetStudent.name}`
        : `Payment of ₹${amount} recorded for ${targetStudent.name}`,
    );
  };

  // Module 3 Handlers: AI Reminders
  const handleToggleRule = (ruleId) => {
    setReminderRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r)),
    );
    showToast("AI Reminder automation rule updated.");
  };

  const handleResolveCallback = (callbackId) => {
    setCallbacks((prev) =>
      prev.map((cb) =>
        cb.id === callbackId ? { ...cb, status: "Resolved" } : cb,
      ),
    );
    showToast("Callback request marked as Resolved.");
  };

  const handleToggleConsent = (studentId, channel) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId
          ? { ...s, consent: { ...s.consent, [channel]: !s.consent[channel] } }
          : s,
      ),
    );
    showToast("Student communication consent preference updated.");
  };

  const handleSendWhatsAppReminder = async ({
    phone,
    studentName,
    amount,
    dueDate,
    triggerType = "BEFORE_DUE",
  }) => {
    const ruleLabel =
      triggerType === "ON_DUE"
        ? "On due date -> WhatsApp Due-Day Reminder"
        : triggerType === "AFTER_DUE"
        ? "After due date -> Overdue Alert"
        : "3 days before due date -> WhatsApp Reminder";

    try {
      const response = await fetch("/api/reminders/send-whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          studentName,
          amount,
          dueDate,
          triggerType,
          forceLive: true,
        }),
      });
      const data = await response.json();

      const newLog = {
        id: `LOG-${510 + reminderLogs.length}`,
        studentId: "WA-MSG",
        studentName: `${studentName} (${data.phone || phone})`,
        branch:
          effectiveBranch === "All Branches" ? "Pune Main" : effectiveBranch,
        channel: "WhatsApp",
        rule: ruleLabel,
        timestamp: new Date().toLocaleString("en-IN"),
        status: data.ok ? (data.status || "Delivered") : "Failed",
      };
      setReminderLogs((prev) => [newLog, ...prev]);

      if (!data.ok) {
        showToast(
          data.errorMessage || data.error || "WhatsApp reminder failed.",
          "warning",
        );
        return { ok: false, ...data };
      }

      showToast(
        data.status === "Queued"
          ? `WhatsApp queued to ${data.phone}. Click Refresh Delivery Status to verify.`
          : `WhatsApp delivered to ${data.phone}.`,
      );
      return { ok: true, ...data };
    } catch (err) {
      const msg =
        "Backend server on port 4000 is unreachable. Run 'npm run dev' (not only vite) and retry.";
      showToast(`${msg} (${err?.message || "Failed to fetch"})`, "warning");
      return { ok: false, error: msg };
    }
  };

  const handleTriggerTestReminder = async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const rule3DaysEnabled = reminderRules.find(
      (r) => r.id === "RULE-1",
    )?.enabled;
    const ruleOnDueEnabled = reminderRules.find(
      (r) => r.id === "RULE-2",
    )?.enabled;

    const matches = [];
    for (const student of students) {
      if (!student.consent?.whatsapp) continue;
      for (const inst of student.installments || []) {
        if (inst.status === "Paid") continue;
        const due = new Date(`${inst.dueDate}T00:00:00`);
        const diffDays = Math.round(
          (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
        );
        if (diffDays === 3 && rule3DaysEnabled) {
          matches.push({ student, inst, triggerType: "BEFORE_DUE" });
        } else if (diffDays === 0 && ruleOnDueEnabled) {
          matches.push({ student, inst, triggerType: "ON_DUE" });
        }
      }
    }

    if (matches.length === 0) {
      const fallbackStudent =
        students.find(
          (s) =>
            s.consent?.whatsapp &&
            (s.installments || []).some((i) => i.status !== "Paid"),
        ) || students[0];
      const fallbackInst =
        (fallbackStudent.installments || []).find((i) => i.status !== "Paid") || {
          amount: 25000,
          dueDate: "2026-12-18",
        };
      await handleSendWhatsAppReminder({
        phone: fallbackStudent.phone,
        studentName: fallbackStudent.name,
        amount: fallbackInst.amount,
        dueDate: fallbackInst.dueDate,
        triggerType: "BEFORE_DUE",
      });
      return;
    }

    for (const m of matches) {
      await handleSendWhatsAppReminder({
        phone: m.student.phone,
        studentName: m.student.name,
        amount: m.inst.amount,
        dueDate: m.inst.dueDate,
        triggerType: m.triggerType,
      });
    }
  };

  // Module 4 Handlers: Payroll
  const handleUpdateSalary = (empId, updatedFields) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id === empId ? { ...emp, ...updatedFields } : emp,
      ),
    );
    const emp = employees.find((e) => e.id === empId);
    addAuditLog(
      "Updated Salary Breakdown",
      `${emp?.name || empId}`,
      emp?.branch || "All Branches",
    );
    showToast("Employee salary breakdown recalculated and saved.");
  };

  const handleMarkSalaryPaid = (empId) => {
    const emp = employees.find((e) => e.id === empId);
    if (!emp) return;
    const net =
      emp.basic +
      emp.allowances +
      emp.bonuses -
      emp.deductions -
      emp.leaveDeduction -
      emp.salaryAdvance;

    setEmployees((prev) =>
      prev.map((e) =>
        e.id === empId ? { ...e, status: "Paid", paidDate: "2026-12-03" } : e,
      ),
    );
    setTransactions((prev) => [
      {
        id: `TXN-${9010 + prev.length}`,
        date: "2026-12-03",
        type: "Salary",
        party: emp.name,
        branch: emp.branch,
        amount: net,
        mode: "Bank Transfer",
        refId: `NEFT-SAL-${Date.now().toString().slice(-5)}`,
        status: "Completed",
      },
      ...prev,
    ]);
    addAuditLog("Disbursed Employee Salary", emp.name, emp.branch);
    showToast(`Salary marked Paid for ${emp.name}.`);
  };

  // Module 5 Handler: Add / Edit Branch Expense
  const handleSaveExpense = (expensePayload) => {
    if (expensePayload.id) {
      setExpenses((prev) =>
        prev.map((ex) =>
          ex.id === expensePayload.id ? { ...ex, ...expensePayload } : ex,
        ),
      );
      addAuditLog(
        "Edited Branch Expense",
        expensePayload.id,
        expensePayload.branch,
      );
      showToast(`Expense ${expensePayload.id} updated.`);
    } else {
      const newId = `EXP-${308 + expenses.length}`;
      const newExpense = {
        ...expensePayload,
        id: newId,
        status: "Pending",
      };
      setExpenses((prev) => [newExpense, ...prev]);

      setApprovals((prev) => [
        {
          id: `APR-${705 + prev.length}`,
          type: "Branch Expense",
          title: expensePayload.description,
          branch: expensePayload.branch,
          requestedBy: loggedInUser?.name || currentRole,
          amount: expensePayload.amount,
          date: expensePayload.date,
          details: `Expense ID ${newId} | Receipt ${expensePayload.receiptName}`,
          status: "Pending",
          linkedExpenseId: newId,
        },
        ...prev,
      ]);

      setTransactions((prev) => [
        {
          id: `TXN-${9010 + prev.length}`,
          date: expensePayload.date,
          type: "Expense",
          party: `${expensePayload.vendor} (${expensePayload.category})`,
          branch: expensePayload.branch,
          amount: expensePayload.amount,
          mode: expensePayload.paymentMode,
          refId: `VCH-${newId}`,
          status: "Pending",
        },
        ...prev,
      ]);

      addAuditLog(
        "Created Expense Voucher",
        `${newId} (${expensePayload.category})`,
        expensePayload.branch,
        "Normal",
        expensePayload.receiptName,
      );
      showToast(`Expense ${newId} submitted for approval.`);
    }
  };

  // Module 6 Handler: Submit Budget Revision Request
  const handleBudgetRevisionRequest = ({
    branch,
    category,
    requestedIncrease,
    reason,
  }) => {
    const newApr = {
      id: `APR-${705 + approvals.length}`,
      type: "Budget Revision",
      title: `Increase ${category} Cap (+₹${requestedIncrease.toLocaleString("en-IN")})`,
      branch,
      requestedBy: loggedInUser?.name || currentRole,
      amount: requestedIncrease,
      date: "2026-12-03",
      details: reason,
      status: "Pending",
    };
    setApprovals((prev) => [newApr, ...prev]);
    addAuditLog("Requested Budget Revision", `${branch} - ${category}`, branch);
    showToast("Budget revision request sent to Approvals Queue.");
  };

  // Module 9 Handlers: Approvals, Audit & CA Reporting
  const handleApprovalAction = (approvalId, decision) => {
    const target = approvals.find((a) => a.id === approvalId);
    setApprovals((prev) =>
      prev.map((a) => (a.id === approvalId ? { ...a, status: decision } : a)),
    );

    if (target?.linkedExpenseId) {
      setExpenses((prev) =>
        prev.map((ex) =>
          ex.id === target.linkedExpenseId ? { ...ex, status: decision } : ex,
        ),
      );
    }

    if (decision === "Approved" && target?.type === "Budget Revision") {
      setBudgets((prev) =>
        prev.map((b) =>
          b.branch === target.branch
            ? {
                ...b,
                monthlyBudget: b.monthlyBudget + target.amount,
                yearlyBudget: b.yearlyBudget + target.amount * 12,
              }
            : b,
        ),
      );
    }

    addAuditLog(
      `${decision} Request`,
      `${approvalId} (${target?.title || ""})`,
      target?.branch || "All Branches",
    );
    showToast(`Request ${approvalId} marked as ${decision}.`);
  };

  const handleToggleChecklist = (chkId) => {
    setCaData((prev) => ({
      ...prev,
      checklist: prev.checklist.map((c) =>
        c.id === chkId ? { ...c, ready: !c.ready } : c,
      ),
    }));
  };

  const handleSendCAEmail = (isResend) => {
    setCaData((prev) => ({
      ...prev,
      deliveryStatus: "Sent",
      pastSubmissions: [
        {
          id: `CA-SUB-${11 + prev.pastSubmissions.length}`,
          month: prev.currentPeriod,
          sentOn: "2026-12-03 Just Now",
          sentBy: loggedInUser?.name || currentRole,
          status: "Sent",
          remarks: isResend
            ? "Resent consolidated package via email"
            : "Dispatched monthly statements package",
        },
        ...prev.pastSubmissions.filter((p) => p.month !== prev.currentPeriod),
      ],
    }));
    addAuditLog(
      "Dispatched Monthly CA Package",
      caData.currentPeriod,
      "All Branches",
    );
    showToast(
      isResend
        ? `CA Report resent to ${caData.profile.email}!`
        : `Monthly CA Report sent to ${caData.profile.email}!`,
    );
  };

  const handleUpdateCAStatus = (nextStatus) => {
    setCaData((prev) => ({
      ...prev,
      deliveryStatus: nextStatus,
    }));
    showToast(
      `CA delivery status updated to "${nextStatus}".`,
      nextStatus === "Failed" ? "warning" : "success",
    );
  };

  // Trainer / Mentor Portal Handlers
  const handleSubmitTrainerClaim = ({ title, batch, amount }) => {
    const newClaim = {
      id: `CLM-${403 + trainerClaims.length}`,
      date: "2026-12-03",
      title,
      batch,
      amount,
      status: "Pending",
    };
    setTrainerClaims((prev) => [newClaim, ...prev]);
    setApprovals((prev) => [
      {
        id: `APR-${705 + prev.length}`,
        type: "Trainer Claim",
        title,
        branch: "Pune Main",
        requestedBy: loggedInUser?.name || "Prof. Siddharth Gokhale",
        amount,
        date: "2026-12-03",
        details: `Batch: ${batch} | Claim ID ${newClaim.id}`,
        status: "Pending",
      },
      ...prev,
    ]);
    showToast(`Claim ${newClaim.id} submitted for Finance approval.`);
  };

  // Industry / Company Portal Handlers
  const handlePayCorporateInvoice = (invoiceId) => {
    const inv = corporateInvoices.find((i) => i.id === invoiceId);
    if (!inv) return;

    setCorporateInvoices((prev) =>
      prev.map((i) => (i.id === invoiceId ? { ...i, status: "Paid" } : i)),
    );
    setTransactions((prev) => [
      {
        id: `TXN-${9010 + prev.length}`,
        date: "2026-12-03",
        type: "Fee",
        party: `${inv.company} (${inv.id})`,
        branch: inv.branch,
        amount: inv.amount,
        mode: "Bank Transfer",
        refId: `CORP-${Date.now().toString().slice(-6)}`,
        status: "Completed",
      },
      ...prev,
    ]);
    addAuditLog(
      "Settled Corporate Invoice",
      `${inv.id} (${inv.company})`,
      inv.branch,
    );
    showToast(`Corporate invoice ${inv.id} settled successfully.`);
  };

  const handleAddPlacementDrive = ({
    roleTitle,
    branch,
    driveDate,
    ctcPackage,
  }) => {
    const newDrive = {
      id: `DRV-${303 + placementDrives.length}`,
      roleTitle,
      branch,
      driveDate,
      shortlisted: 0,
      selected: 0,
      ctcPackage,
      status: "Open",
    };
    setPlacementDrives((prev) => [newDrive, ...prev]);
    showToast(`Placement drive "${roleTitle}" published for ${branch}.`);
  };

  // Show Login / Register Screen if not signed in
  if (!loggedInUser) {
    return (
      <AuthPage
        registeredUsers={registeredUsers}
        onRegisterUser={handleRegisterUser}
        onLoginSuccess={handleLoginSuccess}
        onGoogleLoginSuccess={handleGoogleLoginSuccess}
      />
    );
  }
  if (loggedInUser.role === "Super Admin") {
    return <SuperAdminApp user={loggedInUser} onLogout={handleLogout} />;
  }

  const pendingApprovalsCount = approvals.filter(
    (a) => a.status === "Pending",
  ).length;

  const allNavItems = [
    ...ADMIN_NAV_ITEMS,
    ...BRANCH_OWNER_NAV_ITEMS,
    ...STUDENT_NAV_ITEMS,
    ...TRAINER_NAV_ITEMS,
    ...INDUSTRY_NAV_ITEMS,
  ];
  const roleNavItems =
    currentRole === "Branch Owner" ? BRANCH_OWNER_NAV_ITEMS : allNavItems;
  const activeNavMeta =
    roleNavItems.find((n) => n.id === activeModule) ||
    allNavItems.find((n) => n.id === activeModule);
  const pageTitle = activeNavMeta
    ? activeNavMeta.label
    : activeModule === "bo-exam"
      ? "Examination"
      : "Dashboard & Overview";

  return (
    <div className="flex min-h-screen bg-[#F3F6FB] text-[#142B4A]">
      {/* Left Sidebar Navigation */}
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        currentRole={currentRole}
        loggedInUser={loggedInUser}
        onLogout={handleLogout}
        pendingApprovalsCount={pendingApprovalsCount}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Right Content Shell */}
      <div className="flex flex-1 flex-col min-w-0">
        <Topbar
          pageTitle={pageTitle}
          currentRole={currentRole}
          loggedInUser={loggedInUser}
          onUpdateTwoFactor={handleUpdateTwoFactor}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        {/* Read-Only Banner for Branch Owner */}
        {isReadOnly && !activeModule.startsWith("bo-") && (
          <div className="bg-[#8EC5F5]/30 border-b border-[#8EC5F5] px-6 py-2 text-xs font-semibold text-[#142B4A]">
            Read-Only Branch Owner Mode — Showing financial data filtered to{" "}
            <span className="underline">Pune Main</span>. Editing & approval
            actions are hidden.
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6">
          {currentRole === "Student" ? (
            <StudentModule
              activeModule={activeModule}
              onSelectModule={setActiveModule}
            />
          ) : currentRole === "Trainer / Mentor" ? (
            activeModule === "trainer-dashboard" ? (
              <TrainerDashboard />
            ) : activeModule === "trainer-students" ? (
              <TrainerStudents />
                          ) : activeModule === 'trainer-courses' ? (
              <TrainerCoursesBatches />
                          ) : activeModule === 'trainer-attendance' ? (
              <TrainerAttendance />
                          ) : activeModule === 'trainer-lessons' ? (
              <TrainerLessons />
                          ) : activeModule === 'trainer-assignments' ? (
              <TrainerAssignments />
                          ) : isTrainerExtraId(activeModule) ? (
              <TrainerExtraPage id={activeModule} />
            ) : (
              <TrainerPortalView
                employee={employees[0]}
                trainerBatches={INITIAL_TRAINER_BATCHES}
                trainerClaims={trainerClaims}
                activeTrainerTab={activeModule}
                loggedInUser={loggedInUser}
                onSubmitClaim={handleSubmitTrainerClaim}
              />
            )
          ) : currentRole === "Industry / Company" ? (
            <IndustryModule
              corporateInvoices={corporateInvoices}
              placementDrives={placementDrives}
              activeModule={activeModule}
              onSelectModule={setActiveModule}
              loggedInUser={loggedInUser}
              onPayCorporateInvoice={handlePayCorporateInvoice}
              onAddPlacementDrive={handleAddPlacementDrive}
              onNotify={showToast}
            />
          ) : currentRole === "Branch Owner" && activeModule.startsWith("bo-") ? (
            <BranchOwnerPages
              activeModule={activeModule}
              onSelectModule={setActiveModule}
              user={loggedInUser}
            />
          ) : (
            <>
              {activeModule === "dashboard" && (
                <DashboardOverview
                  students={students}
                  employees={employees}
                  expenses={expenses}
                  transactions={transactions}
                  approvals={approvals}
                  caData={caData}
                  selectedBranch={effectiveBranch}
                  isReadOnly={isReadOnly}
                  onNavigate={setActiveModule}
                />
              )}

              {activeModule === "student-fees" && (
                <StudentFeeModule
                  students={students}
                  selectedBranch={effectiveBranch}
                  isReadOnly={isReadOnly}
                  onRecordPayment={handleRecordPayment}
                />
              )}

              {activeModule === "ai-reminders" && !isReadOnly && (
                <AiReminderModule
                  rules={reminderRules}
                  logs={reminderLogs}
                  callbacks={callbacks}
                  students={students}
                  selectedBranch={effectiveBranch}
                  onToggleRule={handleToggleRule}
                  onResolveCallback={handleResolveCallback}
                  onToggleConsent={handleToggleConsent}
                  onTriggerTestReminder={handleTriggerTestReminder}
                  onSendWhatsAppReminder={handleSendWhatsAppReminder}
                />
              )}

              {activeModule === "payroll" && (
                <PayrollModule
                  employees={employees}
                  selectedBranch={effectiveBranch}
                  isReadOnly={isReadOnly}
                  onUpdateSalary={handleUpdateSalary}
                  onMarkPaid={handleMarkSalaryPaid}
                />
              )}

              {activeModule === "expenses" && (
                <ExpenseModule
                  expenses={expenses}
                  selectedBranch={effectiveBranch}
                  isReadOnly={isReadOnly}
                  onSaveExpense={handleSaveExpense}
                />
              )}

              {activeModule === "budgets" && !isReadOnly && (
                <BudgetModule
                  budgets={budgets}
                  selectedBranch={effectiveBranch}
                  isReadOnly={isReadOnly}
                  onSubmitRevisionRequest={handleBudgetRevisionRequest}
                />
              )}

              {activeModule === "transactions" && (
                <TransactionModule
                  transactions={transactions}
                  selectedBranch={effectiveBranch}
                  isReadOnly={isReadOnly}
                  onNotify={showToast}
                />
              )}

              {activeModule === "reports" && !isReadOnly && (
                <ReportsModule
                  students={students}
                  employees={employees}
                  expenses={expenses}
                  budgets={budgets}
                  selectedBranch={effectiveBranch}
                  isReadOnly={isReadOnly}
                  onNotify={showToast}
                />
              )}

              {activeModule === "approvals-ca" && !isReadOnly && (
                <ApprovalsAuditCAModule
                  approvals={approvals}
                  auditLogs={auditLogs}
                  caData={caData}
                  selectedBranch={effectiveBranch}
                  onApprovalAction={handleApprovalAction}
                  onToggleChecklist={handleToggleChecklist}
                  onSendCAEmail={handleSendCAEmail}
                  onUpdateCAStatus={handleUpdateCAStatus}
                />
              )}
            </>
          )}
        </main>

        <Footer />
      </div>

      {/* Global Toast Notification */}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

// create an array of 5 stud display all stud name using a loop add one new student at the end remove the first stud display the updated array
