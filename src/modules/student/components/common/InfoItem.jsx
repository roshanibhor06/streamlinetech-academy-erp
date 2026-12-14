// Read-only label and value pair (same look as the profile page).
export default function InfoItem({ label, value }) {
  return (
    <div className="info-item">
      <div className="label">{label}</div>
      <div className="value">{value ?? "-"}</div>
    </div>
  );
}
