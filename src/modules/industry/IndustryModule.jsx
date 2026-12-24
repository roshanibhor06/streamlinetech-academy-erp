import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { IndustryProvider, useIndustry } from "./context/IndustryContext";
import DashboardPage from "./pages/DashboardPage";
import InternshipManagementPage from "./pages/InternshipManagementPage";
import TalentPoolPage from "./pages/TalentPoolPage";
import HiringPipelinePage from "./pages/HiringPipelinePage";
import CompanyUpdatesPage from "./pages/CompanyUpdatesPage";
import CandidateProfileModal from "./components/CandidateProfileModal";

function ToastBar({ toast, onDismiss }) {
  if (!toast) return null;

  const styles =
    toast.type === "error"
      ? "border-rose-200 bg-rose-50 text-rose-800"
      : toast.type === "warning"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : toast.type === "info"
          ? "border-sky-200 bg-sky-50 text-sky-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800";

  const Icon =
    toast.type === "error" || toast.type === "warning"
      ? AlertCircle
      : toast.type === "info"
        ? Info
        : CheckCircle2;

  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-lg ${styles}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="ml-1 rounded-full p-0.5 hover:bg-black/5 cursor-pointer"
        aria-label="Dismiss message"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function IndustryWorkspace({
  activeModule,
  onNavigate,
  toast,
  onDismissToast,
  loggedInUser,
  corporateInvoices,
  placementDrives,
  onPayCorporateInvoice,
  onAddPlacementDrive,
}) {
  const { loading } = useIndustry();
  const [interviewPrefill, setInterviewPrefill] = useState(null);
  const [selectedOpportunityId, setSelectedOpportunityId] = useState("");

  const handleScheduleFromProfile = (candidateId, opportunityId) => {
    setInterviewPrefill({ candidateId, opportunityId });
    onNavigate?.("industry-hiring");
  };

  const handleViewApplications = (oppId) => {
    setSelectedOpportunityId(oppId);
    onNavigate?.("industry-hiring");
  };

  if (loading) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-xs font-medium text-slate-500">
        Loading recruitment workspace...
      </div>
    );
  }

  let page = null;
  switch (activeModule) {
    case "industry-dashboard":
      page = <DashboardPage />;
      break;
    case "industry-opportunities":
      page = (
        <InternshipManagementPage
          onViewApplications={handleViewApplications}
        />
      );
      break;
    case "industry-talent":
      page = <TalentPoolPage />;
      break;
    case "industry-hiring":
      page = (
        <HiringPipelinePage
          externalInterviewPrefill={interviewPrefill}
          onClearExternalInterviewPrefill={() => setInterviewPrefill(null)}
          initialOpportunityId={selectedOpportunityId}
          onClearOpportunityFilter={() => setSelectedOpportunityId("")}
        />
      );
      break;
    case "industry-company":
      page = (
        <CompanyUpdatesPage
          corporateInvoices={corporateInvoices}
          placementDrives={placementDrives}
          loggedInUser={loggedInUser}
          onPayCorporateInvoice={onPayCorporateInvoice}
          onAddPlacementDrive={onAddPlacementDrive}
        />
      );
      break;
    default:
      page = <DashboardPage />;
      break;
  }

  return (
    <div className="min-h-full">
      {page}
      <CandidateProfileModal onScheduleInterview={handleScheduleFromProfile} />
      <ToastBar toast={toast} onDismiss={onDismissToast} />
    </div>
  );
}

export default function IndustryModule({
  activeModule = "industry-dashboard",
  onSelectModule,
  onNavigate,
  loggedInUser,
  corporateInvoices = [],
  placementDrives = [],
  onPayCorporateInvoice,
  onAddPlacementDrive,
}) {
  const [toast, setToast] = useState(null);
  const handleNavigate = onSelectModule || onNavigate;

  const handleNotify = useCallback((message, type = "success") => {
    setToast({ id: Date.now(), message, type });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <IndustryProvider
      onNavigate={handleNavigate}
      loggedInUser={loggedInUser}
      onNotify={handleNotify}
    >
      <IndustryWorkspace
        activeModule={activeModule}
        onNavigate={handleNavigate}
        toast={toast}
        onDismissToast={() => setToast(null)}
        loggedInUser={loggedInUser}
        corporateInvoices={corporateInvoices}
        placementDrives={placementDrives}
        onPayCorporateInvoice={onPayCorporateInvoice}
        onAddPlacementDrive={onAddPlacementDrive}
      />
    </IndustryProvider>
  );
}
