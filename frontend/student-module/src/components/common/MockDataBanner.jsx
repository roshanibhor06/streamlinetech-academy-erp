// Shown on each page so nobody mistakes sample data for real records.

export default function MockDataBanner() {
  return (
    <div className="mock-banner">
      <i className="bi bi-info-circle" />
      <span>
        Demonstration data: the records shown here are samples for the
        Streamline Tech prototype, not real student information.
      </span>
    </div>
  );
}
