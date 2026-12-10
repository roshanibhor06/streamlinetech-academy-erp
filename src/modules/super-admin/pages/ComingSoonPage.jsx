export default function ComingSoonPage({ title }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#8EC5F5] bg-white p-10 text-center">
      <h2 className="text-xl font-bold text-[#142B4A]">{title}</h2>
      <p className="mt-2 text-sm text-slate-500">This module is under development.</p>
    </div>
  );
}