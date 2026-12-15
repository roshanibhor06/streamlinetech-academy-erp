import React, { useState } from "react";
import { Award, CalendarCheck, TrendingUp, UserCheck } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import ShortlistingPage from "./ShortlistingPage";
import InterviewManagementPage from "./InterviewManagementPage";
import SelectionOffersPage from "./SelectionOffersPage";
import PlacementTrackingPage from "./PlacementTrackingPage";

export default function HiringPipelinePage({
  placementDrives,
  onAddPlacementDrive,
  initialTab = "shortlist",
  externalInterviewPrefill = null,
  onClearExternalInterviewPrefill,
}) {
  const { applications, interviews, offers, placements } = useIndustry();
  const [tab, setTab] = useState(initialTab);
  const [interviewPrefill, setInterviewPrefill] = useState(
    externalInterviewPrefill,
  );

  const handleScheduleFromPipeline = (
    candidateId,
    opportunityId,
    applicationId = "",
  ) => {
    setInterviewPrefill({ candidateId, opportunityId, applicationId });
    setTab("interviews");
  };

  const tabs = [
    { id: "shortlist", label: `Applications (${applications.length})`, icon: UserCheck },
    { id: "interviews", label: `Interviews (${interviews.length})`, icon: CalendarCheck },
    { id: "offers", label: `Offers (${offers.length})`, icon: Award },
    { id: "placements", label: `Placements (${placements.length})`, icon: TrendingUp },
  ];

  return (
    <div className="space-y-5">
      <IndustryHeader
        title="Hiring Pipeline"
        subtitle="Manage applications, interviews, offers, and student placements in one place."
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[#142B4A] text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-[#F3F6FB]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "shortlist" && (
        <ShortlistingPage
          embedded
          onRequestScheduleInterview={handleScheduleFromPipeline}
        />
      )}
      {tab === "interviews" && (
        <InterviewManagementPage
          embedded
          key={
            interviewPrefill
              ? `${interviewPrefill.candidateId}-${interviewPrefill.opportunityId}`
              : "default"
          }
          prefill={interviewPrefill}
          onClearPrefill={() => {
            setInterviewPrefill(null);
            if (onClearExternalInterviewPrefill) onClearExternalInterviewPrefill();
          }}
        />
      )}
      {tab === "offers" && <SelectionOffersPage embedded />}
      {tab === "placements" && (
        <PlacementTrackingPage
          embedded
          placementDrives={placementDrives}
          onAddPlacementDrive={onAddPlacementDrive}
        />
      )}
    </div>
  );
}
