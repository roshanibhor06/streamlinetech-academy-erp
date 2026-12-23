import React, { useMemo } from "react";
import {
  Users,
  Briefcase,
  UserCheck,
  Award,
  CalendarClock,
  ArrowRight,
  Plus,
  Clock,
  MapPin,
  Sparkles,
} from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import { displayStatusLabel } from "../config/navigation";
import StatCard from "../components/StatCard";
import StatusPill from "../components/StatusPill";

export default function DashboardPage() {
  const {
    candidates,
    opportunities,
    applications,
    interviews,
    notifications,
    navigate,
    setViewingCandidateId,
    markNotificationRead,
  } = useIndustry();

  const stats = useMemo(() => {
    const consented = candidates.filter((c) => c.industryConsentApproved);
    const availableInterns = consented.filter((c) => c.internshipAvailable);
    const shortlisted = applications.filter((a) => a.stage === "Shortlisted");
    const selected = applications.filter((a) =>
      ["Selected", "Offer Released", "Joined"].includes(a.stage),
    );
    return {
      totalStudents: consented.length,
      availableInterns: availableInterns.length,
      shortlisted: shortlisted.length,
      selected: selected.length,
    };
  }, [candidates, applications]);

  const recentStudents = useMemo(
    () =>
      candidates
        .filter((c) => c.industryConsentApproved)
        .slice(0, 4),
    [candidates],
  );

  const recentApplications = useMemo(
    () =>
      [...applications]
        .sort((a, b) => (b.appliedDate || "").localeCompare(a.appliedDate || ""))
        .slice(0, 4)
        .map((app) => ({
          ...app,
          candidate: candidates.find((c) => c.id === app.candidateId),
          opportunity: opportunities.find((o) => o.id === app.opportunityId),
        })),
    [applications, candidates, opportunities],
  );

  const upcomingInterviews = useMemo(
    () =>
      interviews
        .filter((i) => i.status === "Scheduled")
        .slice(0, 4)
        .map((intv) => ({
          ...intv,
          candidate: candidates.find((c) => c.id === intv.candidateId),
          opportunity: opportunities.find((o) => o.id === intv.opportunityId),
        })),
    [interviews, candidates, opportunities],
  );

  const recentActivity = useMemo(
    () => notifications.slice(0, 4),
    [notifications],
  );

  return (
    <div className="space-y-5 font-['Inter',sans-serif]">
      {/* Simple Quick Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-xs">
        <div>
          <h2 className="text-base font-semibold text-[#142B4A]">
            Recruitment Overview
          </h2>
          <p className="text-xs text-slate-500">
            Browse verified students, review applications, and manage interviews in one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("industry-talent")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#142B4A] hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Users className="h-3.5 w-3.5 text-[#3478C8]" />
            Browse Students
          </button>
          <button
            type="button"
            onClick={() => navigate("industry-opportunities")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2a65ac] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Post Opportunity
          </button>
        </div>
      </div>

      {/* 4 Key Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Students"
          value={stats.totalStudents}
          sub="Verified & ready for hiring"
          icon={Users}
          accent="bg-[#3478C8]/10 text-[#3478C8]"
          onClick={() => navigate("industry-talent")}
        />
        <StatCard
          label="Available Interns"
          value={stats.availableInterns}
          sub="Open for immediate internships"
          icon={Briefcase}
          accent="bg-[#8EC5F5]/25 text-[#142B4A]"
          onClick={() => navigate("industry-talent")}
        />
        <StatCard
          label="Shortlisted Students"
          value={stats.shortlisted}
          sub="Ready for interview scheduling"
          icon={UserCheck}
          accent="bg-indigo-50 text-indigo-700"
          onClick={() => navigate("industry-hiring")}
        />
        <StatCard
          label="Selected Candidates"
          value={stats.selected}
          sub="Selected or offer released"
          icon={Award}
          accent="bg-emerald-50 text-emerald-700"
          onClick={() => navigate("industry-hiring")}
        />
      </div>

      {/* 4 Simple Actionable Lists */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Recently Added Students */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-3.5 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#142B4A]">
              Recently Added Students
            </h3>
            <button
              type="button"
              onClick={() => navigate("industry-talent")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#3478C8] hover:underline cursor-pointer"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {recentStudents.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No verified students available yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#142B4A] text-xs font-semibold text-white">
                      {stu.initials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#142B4A]">
                        {stu.name}
                      </p>
                      <p className="flex items-center gap-1.5 truncate text-[11px] text-slate-500">
                        <span>{stu.course}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="h-3 w-3" />
                          {stu.branch}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        stu.internshipAvailable
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {stu.internshipAvailable ? "Available" : "Full-Time"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewingCandidateId(stu.id)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#142B4A] hover:border-[#3478C8] hover:text-[#3478C8] transition-colors cursor-pointer"
                    >
                      View Profile
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Applications */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-3.5 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#142B4A]">
              Recent Applications
            </h3>
            <button
              type="button"
              onClick={() => navigate("industry-hiring")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#3478C8] hover:underline cursor-pointer"
            >
              Manage All <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {recentApplications.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No recent applications received yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentApplications.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        app.candidate && setViewingCandidateId(app.candidate.id)
                      }
                      className="truncate text-left text-xs font-semibold text-[#142B4A] hover:text-[#3478C8] cursor-pointer"
                    >
                      {app.candidate?.name || "Student"}
                    </button>
                    <p className="truncate text-[11px] text-slate-500">
                      {app.opportunity?.title || "Role"} · {app.candidate?.branch || "Branch"} · {app.appliedDate}
                    </p>
                  </div>
                  <StatusPill status={displayStatusLabel(app.stage)} />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Interviews */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-3.5 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#142B4A]">
              <CalendarClock className="h-4 w-4 text-[#3478C8]" />
              Upcoming Interviews
            </h3>
            <button
              type="button"
              onClick={() => navigate("industry-hiring")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#3478C8] hover:underline cursor-pointer"
            >
              Open Schedule <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {upcomingInterviews.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No upcoming interviews scheduled.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingInterviews.map((intv) => (
                <div
                  key={intv.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        intv.candidate && setViewingCandidateId(intv.candidate.id)
                      }
                      className="truncate text-left text-xs font-semibold text-[#142B4A] hover:text-[#3478C8] cursor-pointer"
                    >
                      {intv.candidate?.name || "Candidate"}
                    </button>
                    <p className="truncate text-[11px] text-slate-500">
                      {intv.opportunity?.title || "Interview"} · {intv.mode}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-semibold text-[#142B4A]">
                      {intv.date}
                    </p>
                    <p className="text-[11px] text-slate-500">{intv.time}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Recruitment Activity */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-3.5 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#142B4A]">
              <Sparkles className="h-4 w-4 text-[#3478C8]" />
              Recent Recruitment Activity
            </h3>
            <button
              type="button"
              onClick={() => navigate("industry-company")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#3478C8] hover:underline cursor-pointer"
            >
              Open Messages <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {recentActivity.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No recent recruitment activity.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivity.map((item) => (
                <div
                  key={item.id}
                  onClick={() => !item.read && markNotificationRead(item.id)}
                  className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0 cursor-pointer"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        item.read ? "bg-slate-300" : "bg-[#3478C8]"
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#142B4A]">
                        {item.title}
                      </p>
                      <p className="line-clamp-1 text-[11px] text-slate-500">
                        {item.detail || item.message}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-slate-400">
                    <Clock className="h-3 w-3" />
                    {item.timestamp || item.time}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
