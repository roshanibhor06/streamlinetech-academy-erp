import { ArrowRight, Building2, MapPin } from 'lucide-react';

export default function BranchModulePicker({
  moduleTitle,
  branches,
  loading,
  error,
  onSelect,
}) {
  if (loading) {
    return <p className="text-sm text-slate-500">Loading branches...</p>;
  }

  if (error) {
    return <p className="text-sm font-medium text-rose-600">{error}</p>;
  }

  if (branches.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#8EC5F5] bg-white p-10 text-center">
        <p className="text-sm text-slate-500">No active branches are available.</p>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-[#142B4A]">Choose a branch</h2>
        <p className="text-sm text-slate-500">
          Select a branch to view its {moduleTitle.toLowerCase()} data.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {branches.map((branch) => (
          <button
            key={branch.id}
            type="button"
            onClick={() => onSelect(branch)}
            className="group rounded-2xl border border-[#E2E8F0] bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#8EC5F5] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#3478C8]"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8EC5F5]/30 text-[#3478C8]">
                <Building2 className="h-5 w-5" />
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                Active
              </span>
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#142B4A]">{branch.name}</h3>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="h-4 w-4 shrink-0" />
              {branch.city || branch.name}
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#3478C8]">
              View {moduleTitle}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
