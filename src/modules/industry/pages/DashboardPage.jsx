import React from "react";
import {
  Briefcase,
  CalendarClock,
  Award,
  Users,
  ArrowRight,
} from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import { RECRUITMENT_MONTHLY_TREND } from "../data/industry.mock";
import IndustryHeader from "../components/IndustryHeader";
import StatCard from "../components/StatCard";
import StatusPill from "../components/StatusPill";
import { HorizontalBarList, RecruitmentTrendChart } from "../components/Charts";

export default function DashboardPage() {
  const {
    profile,
    opportunities,
    candidates,
    applications,
    interviews,
    notifications,
    navigate,
    setViewingCandidateId,
    markNotificationRead,
  } = useIndustry();

  const activeOpenings = opportunities.filter((o) => o.status === "Active");
  const jobsCount = activeOpenings.filter((o) => o.kind === "Job").length;
  const internCount = activeOpenings.filter((o) => o.kind === "Internship").length;
  const shortlistedOrInt = applications.filter((a) =>
    ["Shortlisted", "Interview Scheduled"].includes(a.stage),
  ).length;
  const selectedCount = applications.filter((a) =>
    ["Selected", "Offer Released", "Joined"].includes(a.stage),
  ).length;
  const upcomingInterviews = interviews.filter((i) => i.status === "Scheduled");

  const stageCounts = [
    {
      label: "New / Under Review",
      value: applications.filter((a) =>
        ["New Application", "Under Review"].includes(a.stage),
      ).length,
      color: "#8EC5F5",
    },
    {
      label: "Shortlisted",
      value: applications.filter((a) => a.stage === "Shortlisted").length,
      color: "#3478C8",
    },
    {
      label: "Interview Scheduled",
      value: applications.filter((a) => a.stage === "Interview Scheduled").length,
      color: "#6366F1",
    },
    {
      label: "Selected / Offer / Joined",
      value: selectedCount,
      color: "#142B4A",
    },
  ];

  const candidateOf = (id) => candidates.find((c) => c.id === id);
  const oppOf = (id) => opportunities.find((o) => o.id === id);

  return (
    <div className="space-y-6">
      <IndustryHeader
        title={`Welcome, ${profile?.name || "Industry Partner"}`}
        subtitle="Simple overview of your active openings, student talent, interviews, and offers."
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate("industry-opportunities")}
              className="rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              + Post Opening
            </button>
            <button
              type="button"
              onClick={() => navigate("industry-talent")}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
            >
              Browse Talent
            </button>
          </>
        }
      />

      {/* 4 Clean Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active Openings"
          value={activeOpenings.length}
          sub={`${jobsCount} Jobs · ${internCount} Internships`}
          icon={Briefcase}
          onClick={() => navigate("industry-opportunities")}
        />
        <StatCard
          label="Available Talent"
          value={candidates.length}
          sub="Consent-verified students"
          icon={Users}
          accent="bg-[#8EC5F5]/30 text-[#142B4A]"
          onClick={() => navigate("industry-talent")}
        />
        <StatCard
          label="Shortlisted & Interviews"
          value={shortlistedOrInt}
          sub={`${upcomingInterviews.length} upcoming interviews`}
          icon={CalendarClock}
          accent="bg-indigo-50 text-indigo-600"
          onClick={() => navigate("industry-hiring")}
        />
        <StatCard
          label="Selected & Placed"
          value={selectedCount}
          sub="Offers & joined candidates"
          icon={Award}
          accent="bg-emerald-50 text-emerald-600"
          onClick={() => navigate("industry-hiring")}
        />
      </div>

      {/* 2 Charts Side-by-Side */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#142B4A] mb-1">
            Hiring &amp; Application Trend
          </h3>
          <p className="text-xs text-slate-500 mb-2">
            Monthly applications, interviews, and selections
          </p>
          <RecruitmentTrendChart data={RECRUITMENT_MONTHLY_TREND} />
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-[#142B4A]">
                Pipeline Summary
              </h3>
              <p className="text-xs text-slate-500">
                Current applicants by stage
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("industry-hiring")}
              className="text-xs font-semibold text-[#3478C8] hover:underline"
            >
              Open Pipeline
            </button>
          </div>
          <HorizontalBarList items={stageCounts} />
        </div>
      </div>

      {/* 2 Clean Action Lists */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#142B4A]">
              Recent Applications
            </h3>
            <button
              type="button"
              onClick={() => navigate("industry-hiring")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#3478C8] hover:underline"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {applications.slice(0, 5).map((app) => {
              const cand = candidateOf(app.candidateId);
              const opp = oppOf(app.opportunityId);
              return (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <button
                    type="button"
                    onClick={() => cand && setViewingCandidateId(cand.id)}
                    className="flex items-center gap-3 text-left min-w-0 hover:opacity-80"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#142B4A] text-xs font-bold text-white">
                      {cand?.initials || "ST"}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#142B4A] truncate">
                        {cand?.name || app.candidateId}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {opp?.title} · {app.matchScore}% match
                      </p>
                    </div>
                  </button>
                  <StatusPill status={app.stage} />
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#142B4A]">
              Upcoming Interviews &amp; Updates
            </h3>
            <button
              type="button"
              onClick={() => navigate("industry-company")}
              className="text-xs font-semibold text-[#3478C8] hover:underline"
            >
              All Updates
            </button>
          </div>
          <div className="space-y-2.5">
            {upcomingInterviews.slice(0, 2).map((intv) => {
              const cand = candidateOf(intv.candidateId);
              return (
                <div
                  key={intv.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#142B4A]">
                      Interview: {cand?.name}
                    </p>
                    <p className="text-slate-500">
                      {intv.round} · {intv.mode}
                    </p>
                  </div>
                  <span className="font-semibold text-[#3478C8] shrink-0">
                    {intv.date} · {intv.time}
                  </span>
                </div>
              );
            })}

            {notifications.slice(0, 2).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  markNotificationRead(n.id);
                  navigate("industry-company");
                }}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-left text-xs hover:bg-[#F3F6FB]"
              >
                <p className="font-bold text-[#142B4A]">{n.title}</p>
                <p className="text-slate-500 mt-0.5">{n.detail}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
