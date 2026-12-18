import React, { useState } from "react";
import { Building2, Globe, Mail, MapPin, Phone, ShieldCheck, Edit3, Check } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import StatusPill from "../components/StatusPill";

export default function CompanyProfilePage({
  embedded = false,
  editing: controlledEditing,
  onEditingChange,
}) {
  const { profile, updateProfile } = useIndustry();
  const [internalEditing, setInternalEditing] = useState(false);
  const [form, setForm] = useState(profile);
  const [error, setError] = useState("");

  const isControlled =
    typeof controlledEditing === "boolean" &&
    typeof onEditingChange === "function";
  const editing = isControlled ? controlledEditing : internalEditing;
  const setEditing = (val) => {
    if (isControlled) {
      onEditingChange(val);
    } else {
      setInternalEditing(val);
    }
  };

  if (!profile) return null;

  const startEdit = () => {
    setForm(profile);
    setError("");
    setEditing(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.contactPerson.trim() || !form.contactEmail.includes("@")) {
      setError("Company name, contact person, and a valid contact email are required.");
      return;
    }
    await updateProfile({
      ...form,
      name: form.name.trim(),
      contactPerson: form.contactPerson.trim(),
      contactEmail: form.contactEmail.trim(),
    });
    setEditing(false);
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <IndustryHeader
          title="Company Profile"
          subtitle="Manage organization identity, industry domain, locations, and hiring contact details."
          actions={
            !editing && (
              <button
                type="button"
                onClick={startEdit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Profile
              </button>
            )
          }
        />
      )}

      {/* Organization Summary Banner */}
      <div className="rounded-2xl bg-[#142B4A] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#8EC5F5] text-[#142B4A]">
              <Building2 className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold">{profile.name}</h2>
                <StatusPill status={profile.verificationStatus} />
              </div>
              <p className="text-xs text-[#8EC5F5] mt-0.5">{profile.tagline}</p>
              <p className="text-xs text-slate-300 mt-1">
                {profile.industryType} · Partner since {profile.academyPartnerSince}
              </p>
            </div>
          </div>

          <div className="text-xs space-y-1 text-slate-200">
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#8EC5F5]" />
              {profile.headquarters}
            </p>
            <p className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-[#8EC5F5]" />
              {profile.website}
            </p>
          </div>
        </div>
      </div>

      {editing ? (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-[#142B4A]">
              Edit Company &amp; Contact Information
            </h3>
            {error && <span className="text-xs font-semibold text-rose-600">{error}</span>}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Company Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Tagline
              </label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Industry Type
              </label>
              <input
                type="text"
                value={form.industryType}
                onChange={(e) => setForm({ ...form, industryType: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Company Size
              </label>
              <select
                value={form.companySize}
                onChange={(e) => setForm({ ...form, companySize: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              >
                <option>1–50 Employees</option>
                <option>50–250 Employees</option>
                <option>250–500 Employees</option>
                <option>500+ Employees</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Headquarters Location
              </label>
              <input
                type="text"
                value={form.headquarters}
                onChange={(e) => setForm({ ...form, headquarters: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Official Website
              </label>
              <input
                type="url"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Contact Person *
              </label>
              <input
                type="text"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Contact Designation
              </label>
              <input
                type="text"
                value={form.contactDesignation}
                onChange={(e) =>
                  setForm({ ...form, contactDesignation: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Contact Email *
              </label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Contact Phone
              </label>
              <input
                type="text"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              About Company
            </label>
            <textarea
              rows={3}
              value={form.about}
              onChange={(e) => setForm({ ...form, about: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setForm(profile);
                setError("");
                setEditing(false);
              }}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              <Check className="h-3.5 w-3.5" />
              Save Changes
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-[#142B4A] border-b border-slate-100 pb-2.5">
              Company Information
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">{profile.about}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
              <div>
                <p className="text-slate-400 uppercase font-semibold text-[10px]">
                  Company Code
                </p>
                <p className="font-semibold text-[#142B4A] mt-0.5">{profile.id}</p>
              </div>
              <div>
                <p className="text-slate-400 uppercase font-semibold text-[10px]">
                  Industry Type
                </p>
                <p className="font-semibold text-[#142B4A] mt-0.5">
                  {profile.industryType}
                </p>
              </div>
              <div>
                <p className="text-slate-400 uppercase font-semibold text-[10px]">
                  Company Size &amp; Founded
                </p>
                <p className="font-semibold text-[#142B4A] mt-0.5">
                  {profile.companySize} (Est. {profile.foundedYear})
                </p>
              </div>
              <div>
                <p className="text-slate-400 uppercase font-semibold text-[10px]">
                  GSTIN
                </p>
                <p className="font-semibold text-[#142B4A] mt-0.5">
                  {profile.gstNumber}
                </p>
              </div>
              <div>
                <p className="text-slate-400 uppercase font-semibold text-[10px]">
                  Active Hiring Branches
                </p>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {profile.hiringBranches.map((b) => (
                    <span
                      key={b}
                      className="rounded-lg bg-[#8EC5F5]/25 px-2 py-0.5 font-semibold text-[#142B4A]"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-slate-400 uppercase font-semibold text-[10px]">
                  Preferred Work Modes
                </p>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {profile.preferredWorkModes.map((m) => (
                    <span
                      key={m}
                      className="rounded-lg border border-slate-200 bg-[#F3F6FB] px-2 py-0.5 font-medium text-slate-700"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-[#142B4A] border-b border-slate-100 pb-2.5">
              Primary Contact Person
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <p className="text-sm font-bold text-[#142B4A]">
                  {profile.contactPerson}
                </p>
                <p className="text-slate-500">{profile.contactDesignation}</p>
              </div>
              <div className="space-y-2 pt-1 text-slate-600">
                <p className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#3478C8]" />
                  {profile.contactEmail}
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-[#3478C8]" />
                  {profile.contactPhone}
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#3478C8]" />
                  {profile.headquarters}
                </p>
                <p className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-[#3478C8]" />
                  {profile.website}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800 flex items-start gap-2 mt-3">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Verified Streamline Tech Employer Account with consent-based candidate access.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
