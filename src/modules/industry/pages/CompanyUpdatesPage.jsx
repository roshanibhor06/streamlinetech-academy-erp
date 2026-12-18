import React, { useState } from "react";
import { Bell, Building2, CheckCheck, Edit3, FileText, Sparkles } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import CompanyProfilePage from "./CompanyProfilePage";
import SkillRequirementsPage from "./SkillRequirementsPage";
import NotificationsPage from "./NotificationsPage";
import IndustryPortalView from "../../../components/modules/IndustryPortalView";

export default function CompanyUpdatesPage({
  corporateInvoices,
  placementDrives,
  loggedInUser,
  onPayCorporateInvoice,
  onAddPlacementDrive,
  initialTab = "profile",
}) {
  const { notifications, markAllNotificationsRead } = useIndustry();
  const [tab, setTab] = useState(initialTab);
  const [editingProfile, setEditingProfile] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;

  const tabs = [
    { id: "profile", label: "Company Profile", icon: Building2 },
    { id: "skills", label: "Skill Requests", icon: Sparkles },
    {
      id: "notifications",
      label: unread > 0 ? `Updates & Messages (${unread})` : "Updates & Messages",
      icon: Bell,
    },
    { id: "invoices", label: "Corporate Invoices", icon: FileText },
  ];

  return (
    <div className="space-y-5">
      <IndustryHeader
        title="Company & Updates"
        subtitle="Company profile, academy skill suggestions, notifications, and corporate invoices."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  if (t.id !== "profile") setEditingProfile(false);
                }}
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

        {tab === "profile" && !editingProfile && (
          <button
            type="button"
            onClick={() => setEditingProfile(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Profile
          </button>
        )}

        {tab === "notifications" && unread > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
          >
            <CheckCheck className="h-3.5 w-3.5 text-[#3478C8]" />
            Mark All Read ({unread})
          </button>
        )}
      </div>

      {tab === "profile" && (
        <CompanyProfilePage
          embedded
          editing={editingProfile}
          onEditingChange={setEditingProfile}
        />
      )}
      {tab === "skills" && <SkillRequirementsPage embedded />}
      {tab === "notifications" && <NotificationsPage embedded />}
      {tab === "invoices" && (
        <IndustryPortalView
          corporateInvoices={corporateInvoices}
          placementDrives={placementDrives}
          activeIndustryTab="industry-invoices"
          loggedInUser={loggedInUser}
          onPayCorporateInvoice={onPayCorporateInvoice}
          onAddPlacementDrive={onAddPlacementDrive}
        />
      )}
    </div>
  );
}
