import React, { useState } from "react";
import { IndustryProvider, useIndustry } from "./context/IndustryContext";
import CandidateProfileModal from "./components/CandidateProfileModal";

import DashboardPage from "./pages/DashboardPage";
import InternshipManagementPage from "./pages/InternshipManagementPage";
import TalentPoolPage from "./pages/TalentPoolPage";
import HiringPipelinePage from "./pages/HiringPipelinePage";
import CompanyUpdatesPage from "./pages/CompanyUpdatesPage";

function IndustryWorkspace({
  activeModule,
  onSelectModule,
  loggedInUser,
  corporateInvoices,
  placementDrives,
  onPayCorporateInvoice,
  onAddPlacementDrive,
}) {
  const { loading } = useIndustry();
  const [hiringState, setHiringState] = useState({ tab: null, prefill: null });

  const handleRequestScheduleInterview = (
    candidateId,
    opportunityId,
    applicationId = "",
  ) => {
    setHiringState({
      tab: "interviews",
      prefill: { candidateId, opportunityId, applicationId },
    });
    if (onSelectModule) onSelectModule("industry-hiring");
  };

  if (loading) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center">
        <div className="text-center space-y-2">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-[#3478C8] border-t-transparent" />
          <p className="text-xs font-medium text-slate-500">
            Loading Industry &amp; Placement Workspace...
          </p>
        </div>
      </div>
    );
  }

  const isTalent =
    activeModule === "industry-talent" ||
    activeModule === "industry-students" ||
    activeModule === "industry-search" ||
    activeModule === "industry-compare";

  const isHiring =
    activeModule === "industry-hiring" ||
    activeModule === "industry-shortlist" ||
    activeModule === "industry-interviews" ||
    activeModule === "industry-offers" ||
    activeModule === "industry-placements";

  const isCompany =
    activeModule === "industry-company" ||
    activeModule === "industry-profile" ||
    activeModule === "industry-skills" ||
    activeModule === "industry-notifications" ||
    activeModule === "industry-invoices";

  const hiringInitialTab =
    hiringState.tab ||
    (activeModule === "industry-interviews"
      ? "interviews"
      : activeModule === "industry-offers"
        ? "offers"
        : activeModule === "industry-placements"
          ? "placements"
          : "shortlist");

  const companyInitialTab =
    activeModule === "industry-skills"
      ? "skills"
      : activeModule === "industry-notifications"
        ? "notifications"
        : activeModule === "industry-invoices"
          ? "invoices"
          : "profile";

  return (
    <>
      {activeModule === "industry-opportunities" ? (
        <InternshipManagementPage />
      ) : isTalent ? (
        <TalentPoolPage />
      ) : isHiring ? (
        <HiringPipelinePage
          key={`${hiringInitialTab}-${hiringState.prefill?.candidateId || ""}`}
          initialTab={hiringInitialTab}
          externalInterviewPrefill={hiringState.prefill}
          onClearExternalInterviewPrefill={() =>
            setHiringState({ tab: null, prefill: null })
          }
          placementDrives={placementDrives}
          onAddPlacementDrive={onAddPlacementDrive}
        />
      ) : isCompany ? (
        <CompanyUpdatesPage
          key={companyInitialTab}
          initialTab={companyInitialTab}
          corporateInvoices={corporateInvoices}
          placementDrives={placementDrives}
          loggedInUser={loggedInUser}
          onPayCorporateInvoice={onPayCorporateInvoice}
          onAddPlacementDrive={onAddPlacementDrive}
        />
      ) : (
        <DashboardPage />
      )}

      <CandidateProfileModal
        onRequestScheduleInterview={handleRequestScheduleInterview}
      />
    </>
  );
}

export default function IndustryModule(props) {
  return (
    <IndustryProvider
      loggedInUser={props.loggedInUser}
      onNavigate={props.onSelectModule}
      onNotify={props.onNotify}
    >
      <IndustryWorkspace {...props} />
    </IndustryProvider>
  );
}
