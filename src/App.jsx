import StudentModule from "./modules/student/StudentModule";
import React, { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import {
  BRANCH_LIST,
  INITIAL_STUDENTS,
  INITIAL_REMINDER_RULES,
  INITIAL_REMINDER_LOGS,
  INITIAL_CALLBACK_QUEUE,
  INITIAL_EMPLOYEES,
  INITIAL_EXPENSES,
  INITIAL_TRANSACTIONS,
  INITIAL_APPROVALS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CA_DATA,
  INITIAL_CA_DETAILS,
  INITIAL_USERS,
  INITIAL_TRAINER_BATCHES,
  INITIAL_TRAINER_CLAIMS,
  INITIAL_CORPORATE_INVOICES,
  INITIAL_PLACEMENT_DRIVES,
} from "./data/mockData";
import { APPROVALS_SEED } from "./modules/super-admin/data/approvalsMock";
import {
  ERP_USERS_EVENT,
  loadGovernanceState,
  saveGovernanceState,
} from "./modules/super-admin/api/superAdminApi";
import { apiRequest, getAuthToken, setAuthToken } from "./utils/apiClient";
import {
  ERP_SYNC_EVENT,
  decideSyncedStudentPayment,
  issueSyncedDigitalReceipt,
  loadErpSyncState,
} from "./utils/erpSyncStore";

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
import TransactionModule from "./components/modules/TransactionModule";
import ReportsModule from "./components/modules/ReportsModule";
import ApprovalsAuditCAModule from "./components/modules/ApprovalsAuditCAModule";
import BranchOwnerFinanceOverview, {
  normalizeOwnerBranchName,
} from "./components/modules/BranchOwnerFinanceOverview";
import StudentPortalView from "./components/modules/StudentPortalView";
import TrainerPortalView from "./components/modules/TrainerPortalView";
import IndustryModule from "./modules/industry/IndustryModule";
import TrainerDashboard from "./trainer/pages/Dashboard";
import TrainerStudents from "./trainer/pages/Students";
import TrainerAttendance from "./trainer/pages/Attendance";
import TrainerLessons from "./trainer/pages/Lessons";
import TrainerAssignments from "./trainer/pages/Assignments";
import TrainerProjects from "./trainer/pages/TrainerProjects";
import TrainerInternships from "./trainer/pages/TrainerInternships";
import TrainerCommunication from "./trainer/pages/TrainerCommunication";
import TrainerExtraPage, {
  isTrainerExtraId,
} from "./trainer/TrainerExtraPages";

function getDefaultModuleForRole(role) {
  if (role === "Branch Owner") return "bo-dashboard";
  if (role === "Student") return "student-dashboard";
  if (role === "Trainer / Mentor") return "trainer-dashboard";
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
        ? initialSession.branch || "Pune"
        : "All Branches"
      : "All Branches",
  );
  const [activeModule, setActiveModule] = useState(
    initialSession ? getDefaultModuleForRole(initialSession.role) : "dashboard",
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [dbBranches, setDbBranches] = useState(
    BRANCH_LIST.map((name, idx) => ({ id: idx + 1, name })),
  );
  const [caDetails, setCaDetails] = useState(() => {
    const gov = loadGovernanceState();
    return gov?.caDetails || INITIAL_CA_DETAILS;
  });
  const [branchAccessRequests, setBranchAccessRequests] = useState(() => {
    const gov = loadGovernanceState();
    return gov?.branchAccessRequests || [];
  });
  const [branchAccessGrants, setBranchAccessGrants] = useState(() => {
    const gov = loadGovernanceState();
    return gov?.branchAccessGrants || [];
  });

  // Core ERP Module States (React useState + Mock JSON)
  const [students, setStudents] = useState(INITIAL_STUDENTS);
  const [reminderRules, setReminderRules] = useState(INITIAL_REMINDER_RULES);
  const [reminderLogs, setReminderLogs] = useState(INITIAL_REMINDER_LOGS);
  const [callbacks, setCallbacks] = useState(INITIAL_CALLBACK_QUEUE);
  const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
  const [expenses, setExpenses] = useState(INITIAL_EXPENSES);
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
  const [syncSnapshot, setSyncSnapshot] = useState(() => loadErpSyncState());

  useEffect(() => {
    const refreshSync = () => setSyncSnapshot(loadErpSyncState());
    window.addEventListener(ERP_SYNC_EVENT, refreshSync);
    window.addEventListener("storage", refreshSync);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, refreshSync);
      window.removeEventListener("storage", refreshSync);
    };
  }, []);

  const issuedReceipts = syncSnapshot?.issuedFeeReceipts || [];
  const submittedStudentPayments = syncSnapshot?.studentSubmittedPayments || [];
  const pendingStudentPayments = submittedStudentPayments.filter(
    (p) => p.status === "Pending",
  );

  // Merge registered Student Portal accounts (e.g. soham / STL-2026-0142) and QR payments into Student Fees
  const syncedStudents = React.useMemo(() => {
    const list = [...students];
    const hasEmail = (email) =>
      email && list.some((s) => String(s.email || "").toLowerCase() === String(email).toLowerCase());

    registeredUsers
      .filter((u) => u.role === "Student" && !hasEmail(u.email))
      .forEach((u, idx) => {
        list.push({
          id: u.studentId || `STU-2026-${110 + idx}`,
          name: u.name || u.email.split("@")[0],
          email: u.email,
          phone: u.phone || "+91 98000 00000",
          course: "Full Stack Development with Python",
          branch: normalizeOwnerBranchName(u.branch || "Pune"),
          totalFee: 72002,
          concession: 8000,
          paidAmount: 64000,
          nextDueDate: "2026-12-10",
          status: "Partial",
          installments: [
            { id: "INST-1", label: "Installment 1 · Admission & Tuition", amount: 30000, dueDate: "2026-06-15", paidDate: "2026-06-15", status: "Paid", receiptNo: "RCP-2026-1041", mode: "UPI" },
            { id: "INST-2", label: "Installment 2 · Mid-Term & Lab", amount: 22000, dueDate: "2026-09-15", paidDate: "2026-09-14", status: "Paid", receiptNo: "RCP-2026-1182", mode: "NetBanking" },
            { id: "INST-3", label: "Installment 1 · Registration & Modules", amount: 12000, dueDate: "2026-11-16", paidDate: "2026-11-15", status: "Paid", receiptNo: "RCP-2026-1208", mode: "UPI" },
            { id: "INST-4", label: "Installment 3 · Final & Exam Fee", amount: 1, dueDate: "2026-12-10", paidDate: null, status: "Overdue", receiptNo: null, mode: null },
            { id: "INST-5", label: "Installment 2 · Capstone & Exam", amount: 1, dueDate: "2026-12-22", paidDate: null, status: "Pending", receiptNo: null, mode: null },
          ],
        });
      });

    return list.map((stu) => {
      const matchingSubs = submittedStudentPayments.filter(
        (p) =>
          (p.studentEmail &&
            stu.email &&
            p.studentEmail.toLowerCase() === stu.email.toLowerCase()) ||
          p.studentId === stu.id ||
          (p.studentName &&
            stu.name &&
            p.studentName.toLowerCase() === stu.name.toLowerCase()),
      );
      if (matchingSubs.length === 0) return stu;

      const latestTotalPaid = matchingSubs.reduce(
        (max, p) => Math.max(max, Number(p.totalPaidAfter) || 0),
        stu.paidAmount,
      );
      const netPayable = Math.max(0, (stu.totalFee || 0) - (stu.concession || 0));
      const nextPaid = Math.min(netPayable, Math.max(stu.paidAmount || 0, latestTotalPaid));
      const allCleared =
        nextPaid >= netPayable || matchingSubs.some((p) => p.allCourseFeesPaid);
      const finalPaid = allCleared ? netPayable : nextPaid;

      return {
        ...stu,
        paidAmount: finalPaid,
        status: allCleared ? "Paid" : finalPaid > 0 ? "Partial" : stu.status,
        nextDueDate: allCleared ? null : stu.nextDueDate,
        installments: (stu.installments || []).map((inst) => {
          const hit = matchingSubs.find(
            (p) =>
              p.installmentId === inst.id ||
              (p.installmentLabel && inst.label && p.installmentLabel === inst.label),
          );
          if (allCleared || (hit && hit.status === "Paid")) {
            return {
              ...inst,
              status: "Paid",
              paidDate: hit?.date || inst.paidDate || new Date().toISOString().slice(0, 10),
              receiptNo: hit?.receiptNo || inst.receiptNo || "RCP-VERIFIED",
              mode: hit?.method || inst.mode || "UPI",
            };
          }
          return inst;
        }),
      };
    });
  }, [students, registeredUsers, submittedStudentPayments]);

  useEffect(() => {
    if (!loggedInUser || !getAuthToken()) return;
    let cancelled = false;
    apiRequest("/api/branches")
      .then((res) => {
        if (
          !cancelled &&
          res?.ok &&
          Array.isArray(res.branches) &&
          res.branches.length > 0
        ) {
          setDbBranches(res.branches);
        }
      })
      .catch(() => {});

    if (
      loggedInUser.role === "Accountant" ||
      loggedInUser.role === "Super Admin"
    ) {
      apiRequest("/api/ca/details")
        .then((res) => {
          if (!cancelled && res?.ok && Array.isArray(res.ca_details)) {
            setCaDetails(res.ca_details);
          }
        })
        .catch(() => {});
    }

    if (loggedInUser.role === "Branch Owner") {
      apiRequest("/api/branch-access/my-requests")
        .then((res) => {
          if (!cancelled && res?.ok) {
            setBranchAccessRequests(res.requests || []);
            setBranchAccessGrants(res.grants || []);
          }
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [loggedInUser]);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  // Auth Handlers
  useEffect(() => {
    const syncUsers = () => setRegisteredUsers(loadInitialUsers());
    window.addEventListener(ERP_USERS_EVENT, syncUsers);
    window.addEventListener("storage", syncUsers);
    return () => {
      window.removeEventListener(ERP_USERS_EVENT, syncUsers);
      window.removeEventListener("storage", syncUsers);
    };
  }, []);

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
        ? normalizeOwnerBranchName(safeUser.branch)
        : "All Branches",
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
    setAuthToken("");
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
  const branchOwnerOwnBranch = normalizeOwnerBranchName(loggedInUser?.branch);
  const accountantAssignedBranches =
    dbBranches.length > 0
      ? dbBranches.map((b) => b.name)
      : BRANCH_LIST;
  const effectiveBranch =
    currentRole === "Branch Owner"
      ? normalizeOwnerBranchName(selectedBranch)
      : selectedBranch;
  const selectedBranchId =
    effectiveBranch === "All Branches"
      ? null
      : dbBranches.find((b) => b.name === effectiveBranch)?.id || null;

  const isVisibleToAccountant = (branchName) =>
    currentRole !== "Accountant" ||
    branchName === "All Branches" ||
    accountantAssignedBranches.includes(branchName);

  const scopedStudents = syncedStudents.filter((s) =>
    isVisibleToAccountant(s.branch),
  );
  const scopedEmployees = employees.filter((e) =>
    isVisibleToAccountant(e.branch),
  );
  const scopedExpenses = expenses.filter((ex) =>
    isVisibleToAccountant(ex.branch),
  );
  const scopedTransactions = transactions.filter((t) =>
    isVisibleToAccountant(t.branch),
  );
  const scopedApprovals = approvals.filter((a) =>
    isVisibleToAccountant(a.branch),
  );
  const scopedAuditLogs = auditLogs.filter((l) =>
    isVisibleToAccountant(l.branch),
  );
  const scopedReminderLogs = reminderLogs.filter((l) =>
    isVisibleToAccountant(l.branch),
  );
  const scopedCallbacks = callbacks.filter((cb) =>
    isVisibleToAccountant(cb.branch),
  );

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
    refId,
    note,
    sendDigitalReceipt = true,
  }) => {
    const isRefund = paymentType === "Refund";
    const targetStudent = syncedStudents.find((s) => s.id === studentId);
    if (!targetStudent) return;

    const todayStr = new Date().toISOString().slice(0, 10);
    const receiptNo = `RCP-${new Date().getFullYear()}-${1250 + transactions.length}`;
    const nextConcessionTotal =
      (targetStudent.concession || 0) + (isRefund ? 0 : concession);
    const netPayableTotal = Math.max(
      0,
      (targetStudent.totalFee || 0) - nextConcessionTotal,
    );
    const nextPaidTotal = isRefund
      ? Math.max(0, (targetStudent.paidAmount || 0) - amount)
      : (targetStudent.paidAmount || 0) + amount;
    const clearedAllFees = !isRefund && nextPaidTotal >= netPayableTotal && netPayableTotal > 0;

    setStudents((prev) => {
      const existsInBase = prev.some((s) => s.id === studentId);
      const baseList = existsInBase ? prev : [...prev, targetStudent];
      return baseList.map((student) => {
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
      });
    });

    const resolvedRef =
      refId ||
      `${mode.toUpperCase().replace(/\s+/g, "")}-${Date.now().toString().slice(-6)}`;

    if (amount > 0) {
      const newTx = {
        id: `TXN-${9010 + transactions.length}`,
        date: todayStr,
        type: isRefund ? "Expense" : "Fee",
        party: `${targetStudent.name} (${targetStudent.id})${isRefund ? " - Refund" : ""}`,
        branch: targetStudent.branch,
        amount,
        mode,
        refId: resolvedRef,
        status: "Completed",
      };
      setTransactions((prev) => [newTx, ...prev]);
    }

    if (clearedAllFees && sendDigitalReceipt) {
      issueSyncedDigitalReceipt({
        studentId: targetStudent.id,
        studentName: targetStudent.name,
        studentEmail: targetStudent.email,
        branch: targetStudent.branch,
        courseName: targetStudent.course,
        installmentLabel: "Complete Course Fee Settlement (Digital Receipt)",
        amount: netPayableTotal,
        netPayable: netPayableTotal,
        totalPaid: nextPaidTotal,
        date: todayStr,
        method: mode,
        transactionId: resolvedRef,
        receiptNo,
        verifiedBy: `${loggedInUser?.name || "Rajeshwari Patil"} (${currentRole})`,
      });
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
        : clearedAllFees && sendDigitalReceipt
          ? `All fees settled! Payment recorded & Digital Fee Receipt ${receiptNo} sent to ${targetStudent.name}.`
          : `Payment of ₹${amount} recorded for ${targetStudent.name}`,
    );
  };

  const handleSendDigitalReceipt = (student) => {
    if (!student) return;
    const netPayable = Math.max(0, (student.totalFee || 0) - (student.concession || 0));
    if (student.paidAmount < netPayable || student.paidAmount <= 0) {
      showToast(
        `Cannot send final digital receipt yet — ${student.name} still has a pending balance.`,
        "warning",
      );
      return;
    }

    const paidInsts = (student.installments || []).filter((i) => i.status === "Paid");
    const latestInst = paidInsts[paidInsts.length - 1];
    const receipt = issueSyncedDigitalReceipt({
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      branch: student.branch,
      courseName: student.course,
      installmentLabel: "Complete Course Fee Settlement (Digital Receipt)",
      amount: netPayable,
      netPayable,
      totalPaid: student.paidAmount,
      date: latestInst?.paidDate || new Date().toISOString().slice(0, 10),
      method: latestInst?.mode || "UPI",
      transactionId: latestInst?.receiptNo || `SETTLED-${Date.now().toString().slice(-6)}`,
      receiptNo:
        latestInst?.receiptNo ||
        `RCP-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
      verifiedBy: `${loggedInUser?.name || "Rajeshwari Patil"} (${currentRole})`,
    });

    addAuditLog(
      "Sent Digital Fee Receipt",
      `${student.name} (${receipt.receiptNo})`,
      student.branch,
      "Normal",
      `${receipt.receiptNo}.pdf`,
    );
    showToast(
      `Digital fee receipt ${receipt.receiptNo} sent to ${student.name}'s Student Portal Receipts.`,
    );
  };

  const handleVerifyStudentPayment = (payment, approved) => {
    if (!payment) return;
    const receiptNo = approved
      ? `RCP-${new Date().getFullYear()}-${1250 + transactions.length}`
      : null;
    const verifier = `${loggedInUser?.name || "Rajeshwari Patil"} (${currentRole})`;
    const decided = decideSyncedStudentPayment(payment.id, {
      approved,
      receiptNo,
      verifiedBy: verifier,
    });

    if (approved && decided) {
      setTransactions((prev) => [
        {
          id: `TXN-${9010 + prev.length}`,
          date: decided.date || new Date().toISOString().slice(0, 10),
          type: "Fee",
          party: `${decided.studentName} (${decided.studentId})`,
          branch: decided.branch || "Pune",
          amount: Number(decided.amount || 0),
          mode: decided.method || "UPI",
          refId: decided.transactionId,
          status: "Completed",
        },
        ...prev,
      ]);

      addAuditLog(
        "Verified Student QR Payment",
        `${decided.studentName} (${decided.transactionId})`,
        decided.branch || "Pune",
        "Normal",
        `${decided.receiptNo}.pdf`,
      );
      showToast(
        `Verified ₹${Number(decided.amount || 0).toLocaleString("en-IN")} payment from ${decided.studentName}. Receipt ${decided.receiptNo} issued!`,
      );
    } else {
      addAuditLog(
        "Rejected Unverified QR Payment",
        `${payment.studentName} (${payment.transactionId})`,
        payment.branch || "Pune",
        "Normal",
        "-",
      );
      showToast(
        `Payment proof (${payment.transactionId}) rejected. No receipt generated.`,
        "warning",
      );
    }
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
      const raw = await response.json();
      const data =
        raw?.detail && typeof raw.detail === "object" ? raw.detail : raw;

      const newLog = {
        id: `LOG-${510 + reminderLogs.length}`,
        studentId: "WA-MSG",
        studentName: `${studentName} (${data.phone || phone})`,
        branch: effectiveBranch === "All Branches" ? "Pune" : effectiveBranch,
        channel: "WhatsApp",
        rule: ruleLabel,
        timestamp: new Date().toLocaleString("en-IN"),
        status: data.ok ? data.status || "Delivered" : "Failed",
      };
      setReminderLogs((prev) => [newLog, ...prev]);

      if (!response.ok || !data.ok) {
        const errMsg =
          data.errorMessage ||
          (typeof raw?.detail === "string" ? raw.detail : null) ||
          data.error ||
          "WhatsApp reminder failed.";
        showToast(errMsg, "warning");
        return { ok: false, ...data, errorMessage: errMsg };
      }

      showToast(
        data.status === "Queued"
          ? `WhatsApp queued to ${data.phone}. Click Refresh Delivery Status to verify.`
          : `WhatsApp delivered to ${data.phone} (${data.providerName || "whatsapp"}).`,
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
        students.find((s) =>
          (s.installments || []).some((i) => i.status !== "Paid"),
        ) || students[0];
      const fallbackInst = (fallbackStudent.installments || []).find(
        (i) => i.status !== "Paid",
      ) || {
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

  const buildLocalDueCandidates = (scope = "all_due") => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const list = [];
    for (const stu of scopedStudents) {
      for (const inst of stu.installments || []) {
        if (inst.status === "Paid") continue;
        const due = new Date(`${inst.dueDate}T00:00:00`);
        const diffDays = Math.round(
          (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
        );
        let triggerType = "UPCOMING_DUE";
        let dueBadge = `Due in ${diffDays}d`;
        if (diffDays === 3) {
          triggerType = "BEFORE_DUE";
          dueBadge = "3 Days Left";
        } else if (diffDays === 0) {
          triggerType = "ON_DUE";
          dueBadge = "Due Today";
        } else if (diffDays < 0) {
          triggerType = "AFTER_DUE";
          dueBadge = `Overdue (${Math.abs(diffDays)}d)`;
        }
        if (
          scope === "due_rules" &&
          !["BEFORE_DUE", "ON_DUE", "AFTER_DUE"].includes(triggerType)
        ) {
          continue;
        }
        if (
          scope === "upcoming_3_and_today" &&
          !["BEFORE_DUE", "ON_DUE"].includes(triggerType)
        ) {
          continue;
        }
        if (scope === "overdue" && triggerType !== "AFTER_DUE") {
          continue;
        }
        list.push({
          installment_id: inst.id,
          installment_label: inst.label,
          student_id: stu.id,
          student_code: stu.id,
          student_name: stu.name,
          phone: stu.phone,
          branch_name: stu.branch,
          pending_amount: Number(inst.amount) || 0,
          due_date: inst.dueDate,
          diff_days: diffDays,
          trigger_type: triggerType,
          due_badge: dueBadge,
          installment_status: inst.status,
        });
      }
    }
    return list;
  };

  const handleFetchDueCandidates = async (scope = "all_due") => {
    if (getAuthToken()) {
      try {
        const qs = new URLSearchParams({ scope });
        if (selectedBranchId) qs.set("branch_id", String(selectedBranchId));
        const res = await apiRequest(
          `/api/finance/reminders/due-candidates?${qs.toString()}`,
        );
        return {
          ok: true,
          candidates: res.candidates || [],
          providerStatus: res.provider_status || null,
          source: "mysql",
        };
      } catch {
        // Fall through to local scopedStudents scan if API token lacks backend DB session
      }
    }
    return {
      ok: true,
      candidates: buildLocalDueCandidates(scope),
      providerStatus: null,
      source: "local",
    };
  };

  const handleBulkSendWhatsApp = async ({
    scope = "all_due",
    installmentIds = null,
    overridePhone = "",
    provider = "",
    candidates = [],
  }) => {
    if (getAuthToken()) {
      try {
        const numericIds = Array.isArray(installmentIds)
          ? installmentIds
              .filter((id) => Number.isInteger(Number(id)))
              .map(Number)
          : null;
        const res = await apiRequest("/api/finance/reminders/send-bulk", {
          method: "POST",
          body: JSON.stringify({
            branch_id: selectedBranchId,
            scope,
            installment_ids: numericIds,
            override_phone: overridePhone.trim() || null,
            force_live: true,
            provider: provider || null,
          }),
        });
        const newLogs = (res.results || []).map((r, idx) => ({
          id: r.log_code || `LOG-${Date.now()}-${idx}`,
          studentId: String(r.student_id || "WA-BULK"),
          studentName: `${r.student_name} (${r.recipient})`,
          branch:
            r.branch_name ||
            (effectiveBranch === "All Branches" ? "Pune" : effectiveBranch),
          channel: "WhatsApp",
          rule: r.trigger_type || "Bulk Due-Date Reminder",
          timestamp: new Date().toLocaleString("en-IN"),
          status: r.ok ? "Delivered" : "Failed",
        }));
        if (newLogs.length > 0) {
          setReminderLogs((prev) => [...newLogs, ...prev]);
        }
        showToast(
          `Bulk WhatsApp finished: ${res.sent} sent, ${res.failed} failed out of ${res.matched} due installments.`,
          res.failed > 0 && res.sent === 0 ? "warning" : "success",
        );
        return res;
      } catch (err) {
        if (err?.status === 403) {
          showToast(err.message, "warning");
          return {
            ok: false,
            errorMessage: err.message,
            sent: 0,
            failed: 0,
            matched: 0,
            results: [],
          };
        }
      }
    }

    const targets =
      installmentIds && installmentIds.length > 0
        ? candidates.filter((c) => installmentIds.includes(c.installment_id))
        : candidates;
    const results = [];
    let sent = 0;
    let failed = 0;
    for (const c of targets) {
      const targetPhone = overridePhone.trim() || c.phone;
      const r = await handleSendWhatsAppReminder({
        phone: targetPhone,
        studentName: c.student_name,
        amount: c.pending_amount,
        dueDate: c.due_date,
        triggerType:
          c.trigger_type === "UPCOMING_DUE" ? "BEFORE_DUE" : c.trigger_type,
      });
      if (r.ok) sent += 1;
      else failed += 1;
      results.push({ ...c, recipient: targetPhone, ...r });
    }
    return {
      ok: true,
      matched: targets.length,
      sent,
      failed,
      skipped: 0,
      results,
    };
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

  // const handleSendCAEmail = async (isResend, caId) => {
  //   const approvedCA =
  //     caDetails.find((c) => (caId ? c.id === caId : c.status === "APPROVED")) || null;
  //   if (!approvedCA || approvedCA.status !== "APPROVED") {
  //     showToast(
  //       "CA report submission blocked: Super Admin must approve CA details first.",
  //       "warning",
  //     );
  //     return;
  //   }

  //   if (getAuthToken()) {
  //     try {
  //       await apiRequest("/api/ca/submissions", {
  //         method: "POST",
  //         body: JSON.stringify({
  //           ca_id: approvedCA.id,
  //           period_label: caData.currentPeriod,
  //           remarks: isResend
  //             ? "Resent consolidated package via email"
  //             : "Dispatched monthly statements package",
  //         }),
  //       });
  //     } catch (err) {
  //       showToast(err.message, "warning");
  //       return;
  //     }
  //   }

  //   setCaData((prev) => ({
  //     ...prev,
  //     deliveryStatus: "Sent",
  //     pastSubmissions: [
  //       {
  //         id: `CA-SUB-${11 + prev.pastSubmissions.length}`,
  //         month: prev.currentPeriod,
  //         sentOn: "2026-12-19 Just Now",
  //         sentBy: loggedInUser?.name || currentRole,
  //         status: "Sent",
  //         remarks: isResend
  //           ? "Resent consolidated package via email"
  //           : "Dispatched monthly statements package",
  //       },
  //       ...prev.pastSubmissions.filter((p) => p.month !== prev.currentPeriod),
  //     ],
  //   }));
  //   addAuditLog(
  //     "Dispatched Monthly CA Package",
  //     caData.currentPeriod,
  //     "All Branches",
  //   );
  //   showToast(
  //     isResend
  //       ? `CA Report resent to ${approvedCA.email || caData.profile.email}!`
  //       : `Monthly CA Report sent to ${approvedCA.email || caData.profile.email}!`,
  //   );
  // };

  // const handleSendCAEmail = async (isResend, caId) => {
  //   const approvedCA =
  //     caDetails.find((c) => (caId ? c.id === caId : c.status === "APPROVED")) ||
  //     null;
  //   if (!approvedCA || approvedCA.status !== "APPROVED") {
  //     showToast(
  //       "CA report submission blocked: Super Admin must approve CA details first.",
  //       "warning",
  //     );
  //     return;
  //   }

  const handleSendCAEmail = async (isResend, caId) => {
    if (!getAuthToken()) {
      showToast(
        "No backend auth token found. Sign out and log in with email/password to send real CA emails.",
        "warning",
      );
      return;
    }

    const isApproved = (c) =>
      String(c?.status || "")
        .trim()
        .toUpperCase() === "APPROVED";
    let liveCADetails = Array.isArray(caDetails) ? caDetails : [];

    let approvedCA =
      (caId != null
        ? liveCADetails.find(
            (c) => String(c.id) === String(caId) || c.ca_code === caId,
          )
        : null) ||
      liveCADetails.find(isApproved) ||
      null;

    if (!approvedCA || !isApproved(approvedCA)) {
      try {
        const freshRes = await apiRequest("/api/ca/details");
        if (Array.isArray(freshRes?.ca_details)) {
          liveCADetails = freshRes.ca_details;
          approvedCA =
            (caId != null
              ? liveCADetails.find(
                  (c) => String(c.id) === String(caId) || c.ca_code === caId,
                )
              : null) ||
            liveCADetails.find(isApproved) ||
            null;
        }
      } catch (err) {
        showToast(err.message, "warning");
        return;
      }
    }

    if (!approvedCA || !isApproved(approvedCA)) {
      showToast(
        "CA report submission blocked: Super Admin must approve CA details first.",
        "warning",
      );
      return;
    }

    const checklistItems = Array.isArray(caData.checklist)
      ? caData.checklist
          .map((item) =>
            typeof item === "string"
              ? item
              : item?.title || item?.label || item?.name || "",
          )
          .filter(Boolean)
      : [];

    let sendRes = null;
    if (getAuthToken()) {
      try {
        sendRes = await apiRequest("/api/ca/submissions", {
          method: "POST",
          body: JSON.stringify({
            ca_id: approvedCA.id,
            period_label: caData.currentPeriod,
            remarks: isResend
              ? "Resent consolidated package via email"
              : "Dispatched monthly statements package",
            checklist_items: checklistItems,
          }),
        });
      } catch (err) {
        showToast(err.message, "warning");
        return;
      }
    } else {
      showToast(
        "No backend auth token found. Sign out and log in with email/password to send real CA emails.",
        "warning",
      );
      return;
    }

    const deliveredTo =
      sendRes?.email?.recipient || approvedCA.email || caData.profile.email;
    const resendRef = sendRes?.email?.providerRef || "";
    const submissionId =
      sendRes?.submission?.submission_code ||
      `CA-SUB-${11 + (caData.pastSubmissions?.length || 0)}`;

    setCaData((prev) => ({
      ...prev,
      deliveryStatus: "Sent",
      pastSubmissions: [
        {
          id: submissionId,
          month: prev.currentPeriod,
          sentOn: `${new Date().toISOString().slice(0, 10)} Just Now`,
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
    const refSuffix = resendRef ? ` (Ref: ${resendRef})` : "";
    showToast(
      isResend
        ? `CA Report resent to ${deliveredTo}${refSuffix}!`
        : `Monthly CA Report sent to ${deliveredTo}${refSuffix}!`,
    );
  };

  const handleAddCADetails = async (formPayload) => {
    let createdCA = null;
    if (getAuthToken()) {
      const res = await apiRequest("/api/ca/details", {
        method: "POST",
        body: JSON.stringify({
          name: formPayload.name,
          firm_name: formPayload.firm_name,
          reg_number: formPayload.reg_number,
          email: formPayload.email,
          phone: formPayload.phone,
          branch_id: formPayload.branch_id || null,
          notes: formPayload.notes || "",
        }),
      });
      createdCA = res.ca_detail;
    } else {
      const nextId =
        caDetails.reduce((m, c) => Math.max(m, Number(c.id) || 0), 0) + 1;
      createdCA = {
        id: nextId,
        ca_code: `CA-${String(nextId).padStart(3, "0")}`,
        name: formPayload.name.trim(),
        firm_name: formPayload.firm_name.trim(),
        reg_number: formPayload.reg_number.trim().toUpperCase(),
        email: formPayload.email.trim().toLowerCase(),
        phone: formPayload.phone.trim(),
        branch_name: formPayload.branch || "All Branches",
        notes: formPayload.notes || "",
        status: "PENDING",
        review_remark: "",
        requested_by_name: loggedInUser?.name || currentRole,
      };
    }

    const nextCADetails = [createdCA, ...caDetails];
    setCaDetails(nextCADetails);

    const gov = loadGovernanceState() || {};
    const currentSuperApprovals = gov.superAdminApprovals || [
      ...APPROVALS_SEED,
    ];
    const nextAprId =
      currentSuperApprovals.reduce(
        (m, a) => Math.max(m, Number(a.id) || 0),
        0,
      ) + 1;
    const newSuperApr = {
      id: nextAprId,
      type: "New CA Details",
      title: `New CA Registration: ${createdCA.name} (${createdCA.firm_name})`,
      requested_by: loggedInUser?.name || currentRole,
      branch_id: formPayload.branch_id || null,
      amount: null,
      details: `Membership: ${createdCA.reg_number} | ${createdCA.email} | ${createdCA.phone}`,
      status: "Pending",
      created_at: new Date().toISOString().slice(0, 10),
      remarks: "",
      entity_id: createdCA.id,
      entity_code: createdCA.ca_code,
    };
    saveGovernanceState({
      ...gov,
      caDetails: nextCADetails,
      superAdminApprovals: [newSuperApr, ...currentSuperApprovals],
    });

    addAuditLog(
      "Added CA Details (PENDING)",
      `${createdCA.name} (${createdCA.reg_number})`,
      createdCA.branch_name || "All Branches",
    );
    showToast(
      "CA details saved as PENDING and sent to Super Admin for approval.",
    );
  };

  const handleRequestBranchAccess = async ({
    targetBranch,
    targetBranchId,
    reason,
  }) => {
    if (getAuthToken() && targetBranchId) {
      try {
        const res = await apiRequest("/api/branch-access/requests", {
          method: "POST",
          body: JSON.stringify({ target_branch_id: targetBranchId, reason }),
        });
        const nextReqs = [
          {
            id: Date.now(),
            ownerEmail: loggedInUser?.email,
            targetBranch,
            targetBranchId,
            reason,
            status: "PENDING",
            reviewRemark: "",
          },
          ...branchAccessRequests,
        ];
        setBranchAccessRequests(nextReqs);
        showToast(
          res.message ||
            "Access request sent to Super Admin, awaiting approval.",
        );
        return;
      } catch (err) {
        showToast(err.message, "warning");
        return;
      }
    }

    const reqId = Date.now();
    const newReq = {
      id: reqId,
      ownerEmail: loggedInUser?.email,
      ownerName: loggedInUser?.name || "Branch Owner",
      targetBranch,
      targetBranchId: targetBranchId || null,
      reason,
      status: "PENDING",
      reviewRemark: "",
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const nextReqs = [newReq, ...branchAccessRequests];
    setBranchAccessRequests(nextReqs);

    const gov = loadGovernanceState() || {};
    const currentSuperApprovals = gov.superAdminApprovals || [
      ...APPROVALS_SEED,
    ];
    const nextAprId =
      currentSuperApprovals.reduce(
        (m, a) => Math.max(m, Number(a.id) || 0),
        0,
      ) + 1;
    const newSuperApr = {
      id: nextAprId,
      type: "Branch Access Request",
      title: `Branch Access: ${loggedInUser?.name || "Branch Owner"} -> ${targetBranch}`,
      requested_by: loggedInUser?.name || "Branch Owner",
      branch_id: targetBranchId || null,
      amount: null,
      details: reason,
      status: "Pending",
      created_at: new Date().toISOString().slice(0, 10),
      remarks: "",
      entity_id: reqId,
    };
    saveGovernanceState({
      ...gov,
      branchAccessRequests: nextReqs,
      superAdminApprovals: [newSuperApr, ...currentSuperApprovals],
    });

    addAuditLog(
      "Requested Cross-Branch Access",
      `${targetBranch} (${reason})`,
      targetBranch,
    );
    showToast("Access request sent to Super Admin, awaiting approval.");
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
        branch: "Pune",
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
    return (
      <SuperAdminApp
        user={loggedInUser}
        financeData={{
          students,
          employees,
          expenses,
          transactions,
          approvals,
          caData,
        }}
        onLogout={handleLogout}
        onUpdateTwoFactor={handleUpdateTwoFactor}
      />
    );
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
          onNavigateTarget={
            currentRole === "Accountant"
              ? undefined
              : (target) => {
                  const t = String(target || "");
                  if (currentRole === "Branch Owner" && t.startsWith("/")) {
                    const clean = t.split("?")[0].slice(1);
                    setActiveModule(clean ? `bo-${clean}` : "bo-dashboard");
                  } else {
                    setActiveModule(t);
                  }
                }
          }
          onNotificationClick={
            currentRole === "Accountant"
              ? undefined
              : (n) => {
                  const type = String(n?.type || "").toLowerCase();
                  if (currentRole === "Student") {
                    if (type === "assignment") setActiveModule("student-assignments");
                    else if (type === "attendance" || type === "low-attendance") setActiveModule("student-attendance");
                    else if (type === "project") setActiveModule("student-projects");
                    else if (type === "internship") setActiveModule("student-internship");
                    else if (type === "syllabus" || type === "course") setActiveModule("student-courses");
                    else if (
                      type === "industry" ||
                      type === "application" ||
                      type === "interview" ||
                      type === "offer"
                    ) {
                      setActiveModule("student-industry-internship");
                    } else if (type === "profile") setActiveModule("student-profile");
                    else if (type === "query" || type === "announcement") setActiveModule("student-communication");
                  } else if (currentRole === "Trainer / Mentor") {
                    if (type === "assignment") setActiveModule("trainer-assignments");
                    else if (type === "attendance") setActiveModule("trainer-attendance");
                    else if (type === "project") setActiveModule("trainer-projects");
                    else if (type === "internship") setActiveModule("trainer-internships");
                    else if (type === "syllabus" || type === "course") setActiveModule("trainer-lessons");
                    else if (type === "query" || type === "profile" || type === "announcement") {
                      setActiveModule("trainer-communication");
                    }
                  } else if (currentRole === "Industry / Company") {
                    if (type === "application" || type === "interview" || type === "offer") {
                      setActiveModule("industry-hiring");
                    } else {
                      setActiveModule("industry-company");
                    }
                  } else if (currentRole === "Branch Owner") {
                    if (type === "syllabus" || type === "course") setActiveModule("bo-courses");
                    else if (type === "transfer") setActiveModule("bo-students");
                    else if (
                      type === "attendance" ||
                      type === "low-attendance" ||
                      type === "internship" ||
                      type === "project"
                    ) {
                      setActiveModule("bo-academic");
                    } else if (type === "query" || type === "announcement") {
                      setActiveModule("bo-communication");
                    } else if (type === "industry" || type === "offer") {
                      setActiveModule("bo-reports");
                    }
                  }
                }
          }
        />

        {/* Read-Only Banner for Branch Owner */}
        {isReadOnly &&
          !activeModule.startsWith("bo-") &&
          activeModule !== "dashboard" && (
            <div className="bg-[#8EC5F5]/30 border-b border-[#8EC5F5] px-6 py-2 text-xs font-semibold text-[#142B4A]">
              Read-Only Branch Owner Mode — Showing financial data filtered to{" "}
              <span className="underline">{effectiveBranch}</span>. Editing &
              approval actions are hidden.
            </div>
          )}

        {/* Accountant Branch Filter Bar */}
        {currentRole === "Accountant" && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-[#3478C8]" />
              <span>
                Branch:{" "}
                <strong className="text-[#142B4A]">
                  {selectedBranch === "All Branches"
                    ? `All (${accountantAssignedBranches.join(", ")})`
                    : selectedBranch}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="accountant-branch-filter"
                className="text-xs font-medium text-slate-500"
              >
                Switch branch
              </label>
              <select
                id="accountant-branch-filter"
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="rounded-lg border border-slate-200 bg-[#F3F6FB] px-2.5 py-1 text-xs font-semibold text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              >
                <option value="All Branches">All Branches</option>
                {accountantAssignedBranches.map((branchName) => (
                  <option key={branchName} value={branchName}>
                    {branchName}
                  </option>
                ))}
              </select>
            </div>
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
              <TrainerDashboard onNavigate={setActiveModule} />
            ) : activeModule === "trainer-students" ? (
              <TrainerStudents />
            ) : activeModule === "trainer-attendance" ? (
              <TrainerAttendance />
            ) : activeModule === "trainer-lessons" ? (
              <TrainerLessons loggedInUser={loggedInUser} />
            ) : activeModule === "trainer-assignments" ? (
              <TrainerAssignments />
            ) : activeModule === "trainer-projects" ? (
              <TrainerProjects />
            ) : activeModule === "trainer-internships" ? (
              <TrainerInternships />
            ) : activeModule === "trainer-communication" ? (
              <TrainerCommunication loggedInUser={loggedInUser} />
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
          ) : currentRole === "Branch Owner" &&
            activeModule.startsWith("bo-") ? (
            <BranchOwnerPages
              activeModule={activeModule}
              onSelectModule={setActiveModule}
              user={loggedInUser}
            />
          ) : (
            <>
              {activeModule === "dashboard" &&
                currentRole === "Branch Owner" && (
                  <BranchOwnerFinanceOverview
                    loggedInUser={loggedInUser}
                    branches={dbBranches}
                    students={students}
                    employees={employees}
                    expenses={expenses}
                    transactions={transactions}
                    approvals={approvals}
                    caData={caData}
                    branchAccessRequests={branchAccessRequests}
                    branchAccessGrants={branchAccessGrants}
                    selectedBranch={effectiveBranch}
                    onSelectBranch={setSelectedBranch}
                    onRequestBranchAccess={handleRequestBranchAccess}
                    onNavigate={setActiveModule}
                  />
                )}

              {activeModule === "dashboard" &&
                currentRole !== "Branch Owner" && (
                  <DashboardOverview
                    students={scopedStudents}
                    employees={scopedEmployees}
                    expenses={scopedExpenses}
                    transactions={scopedTransactions}
                    approvals={scopedApprovals}
                    caData={caData}
                    selectedBranch={effectiveBranch}
                    availableBranches={accountantAssignedBranches}
                    isReadOnly={isReadOnly}
                    onNavigate={setActiveModule}
                  />
                )}

              {activeModule === "student-fees" &&
                (currentRole === "Branch Owner" ? (
                  <BranchOwnerFinanceOverview
                    loggedInUser={loggedInUser}
                    branches={dbBranches}
                    branchAccessRequests={branchAccessRequests}
                    branchAccessGrants={branchAccessGrants}
                    selectedBranch={effectiveBranch}
                    onSelectBranch={setSelectedBranch}
                    sectionTitle="Student Fees"
                    sectionSubtitle={`Read-only student fee accounts synchronized from Accountant module (${branchOwnerOwnBranch} default access).`}
                    onRequestBranchAccess={handleRequestBranchAccess}
                  >
                    <StudentFeeModule
                      students={syncedStudents}
                      selectedBranch={effectiveBranch}
                      issuedReceipts={issuedReceipts}
                      isReadOnly
                      onRecordPayment={handleRecordPayment}
                    />
                  </BranchOwnerFinanceOverview>
                ) : (
                  <StudentFeeModule
                    students={scopedStudents}
                    selectedBranch={effectiveBranch}
                    issuedReceipts={issuedReceipts}
                    pendingStudentPayments={pendingStudentPayments.filter((p) =>
                      isVisibleToAccountant(p.branch),
                    )}
                    isReadOnly={isReadOnly}
                    onRecordPayment={handleRecordPayment}
                    onSendDigitalReceipt={handleSendDigitalReceipt}
                    onVerifyStudentPayment={handleVerifyStudentPayment}
                  />
                ))}

              {activeModule === "ai-reminders" && !isReadOnly && (
                <AiReminderModule
                  rules={reminderRules}
                  logs={scopedReminderLogs}
                  callbacks={scopedCallbacks}
                  students={scopedStudents}
                  selectedBranch={effectiveBranch}
                  selectedBranchId={selectedBranchId}
                  onToggleRule={handleToggleRule}
                  onResolveCallback={handleResolveCallback}
                  onTriggerTestReminder={handleTriggerTestReminder}
                  onSendWhatsAppReminder={handleSendWhatsAppReminder}
                  onFetchDueCandidates={handleFetchDueCandidates}
                  onBulkSendWhatsApp={handleBulkSendWhatsApp}
                />
              )}

              {activeModule === "payroll" &&
                (currentRole === "Branch Owner" ? (
                  <BranchOwnerFinanceOverview
                    loggedInUser={loggedInUser}
                    branches={dbBranches}
                    branchAccessRequests={branchAccessRequests}
                    branchAccessGrants={branchAccessGrants}
                    selectedBranch={effectiveBranch}
                    onSelectBranch={setSelectedBranch}
                    sectionTitle="Salary & Payroll"
                    sectionSubtitle={`Read-only payroll records (${branchOwnerOwnBranch} default access).`}
                    onRequestBranchAccess={handleRequestBranchAccess}
                  >
                    <PayrollModule
                      employees={employees}
                      selectedBranch={effectiveBranch}
                      isReadOnly
                      onUpdateSalary={handleUpdateSalary}
                      onMarkPaid={handleMarkSalaryPaid}
                    />
                  </BranchOwnerFinanceOverview>
                ) : (
                  <PayrollModule
                    employees={scopedEmployees}
                    selectedBranch={effectiveBranch}
                    isReadOnly={isReadOnly}
                    onUpdateSalary={handleUpdateSalary}
                    onMarkPaid={handleMarkSalaryPaid}
                  />
                ))}

              {activeModule === "expenses" &&
                (currentRole === "Branch Owner" ? (
                  <BranchOwnerFinanceOverview
                    loggedInUser={loggedInUser}
                    branches={dbBranches}
                    branchAccessRequests={branchAccessRequests}
                    branchAccessGrants={branchAccessGrants}
                    selectedBranch={effectiveBranch}
                    onSelectBranch={setSelectedBranch}
                    sectionTitle="Branch Expenses"
                    sectionSubtitle={`Read-only branch expense ledger (${branchOwnerOwnBranch} default access).`}
                    onRequestBranchAccess={handleRequestBranchAccess}
                  >
                    <ExpenseModule
                      expenses={expenses}
                      selectedBranch={effectiveBranch}
                      availableBranches={BRANCH_LIST}
                      isReadOnly
                      onSaveExpense={handleSaveExpense}
                    />
                  </BranchOwnerFinanceOverview>
                ) : (
                  <ExpenseModule
                    expenses={scopedExpenses}
                    selectedBranch={effectiveBranch}
                    availableBranches={accountantAssignedBranches}
                    isReadOnly={isReadOnly}
                    onSaveExpense={handleSaveExpense}
                  />
                ))}

              {activeModule === "transactions" &&
                (currentRole === "Branch Owner" ? (
                  <BranchOwnerFinanceOverview
                    loggedInUser={loggedInUser}
                    branches={dbBranches}
                    branchAccessRequests={branchAccessRequests}
                    branchAccessGrants={branchAccessGrants}
                    selectedBranch={effectiveBranch}
                    onSelectBranch={setSelectedBranch}
                    sectionTitle="Transactions"
                    sectionSubtitle={`Read-only financial transactions (${branchOwnerOwnBranch} default access).`}
                    onRequestBranchAccess={handleRequestBranchAccess}
                  >
                    <TransactionModule
                      transactions={transactions}
                      selectedBranch={effectiveBranch}
                      isReadOnly
                      onNotify={showToast}
                    />
                  </BranchOwnerFinanceOverview>
                ) : (
                  <TransactionModule
                    transactions={scopedTransactions}
                    selectedBranch={effectiveBranch}
                    isReadOnly={isReadOnly}
                    onNotify={showToast}
                  />
                ))}

              {activeModule === "reports" && !isReadOnly && (
                <ReportsModule
                  students={scopedStudents}
                  employees={scopedEmployees}
                  expenses={scopedExpenses}
                  selectedBranch={effectiveBranch}
                  availableBranches={accountantAssignedBranches}
                  isReadOnly={isReadOnly}
                  onNotify={showToast}
                />
              )}

              {activeModule === "approvals-ca" && !isReadOnly && (
                <ApprovalsAuditCAModule
                  approvals={scopedApprovals}
                  auditLogs={scopedAuditLogs}
                  caData={caData}
                  caDetails={caDetails}
                  branches={dbBranches}
                  selectedBranch={effectiveBranch}
                  onApprovalAction={handleApprovalAction}
                  onToggleChecklist={handleToggleChecklist}
                  onSendCAEmail={handleSendCAEmail}
                  onUpdateCAStatus={handleUpdateCAStatus}
                  onAddCADetails={handleAddCADetails}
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
