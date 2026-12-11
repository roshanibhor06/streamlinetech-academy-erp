// Frontend-only downloads. No backend needed.

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// rows: array of objects. columns: [{ key, label }]
export function downloadCSV(filename, rows, columns) {
  const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = columns.map((c) => escape(c.label)).join(",");
  const lines = rows.map((r) => columns.map((c) => escape(r[c.key])).join(","));
  const blob = new Blob([[header, ...lines].join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  downloadBlob(blob, filename);
}

// Opens a print-friendly page. Choose "Save as PDF" in the print dialog.
export function printReport(title, bodyHtml) {
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) {
    alert("Please allow pop-ups to print or save this report.");
    return;
  }
  win.document.write(`<!doctype html><html><head><title>${title}</title>
    <style>
      body { font-family: Inter, Arial, sans-serif; color: #334155; padding: 32px; }
      h1 { color: #142b4a; margin-bottom: 4px; }
      .sub { color: #64748b; margin-bottom: 24px; }
      table { width: 100%; border-collapse: collapse; margin-top: 16px; }
      th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; font-size: 13px; }
      th { background: #f3f6fb; color: #142b4a; }
      .note { margin-top: 28px; font-size: 11px; color: #64748b; }
    </style></head><body>
    <h1>Streamline Tech</h1>
    <div class="sub">${title}</div>
    ${bodyHtml}
    <div class="note">Demonstration document generated from sample data.</div>
    <script>window.onload = function () { window.print(); };<\/script>
    </body></html>`);
  win.document.close();
}

// Draws a certificate on a canvas and downloads it as a PNG image.
export function downloadCertificatePNG({ studentName, title, date, certId }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 990;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#142b4a";
  ctx.lineWidth = 14;
  ctx.strokeRect(30, 30, 1340, 930);
  ctx.strokeStyle = "#8ec5f5";
  ctx.lineWidth = 4;
  ctx.strokeRect(58, 58, 1284, 874);

  ctx.textAlign = "center";

  ctx.fillStyle = "#142b4a";
  ctx.font = "700 44px Inter, Arial, sans-serif";
  ctx.fillText("STREAMLINE TECH", 700, 170);

  ctx.fillStyle = "#3478c8";
  ctx.font = "500 24px Inter, Arial, sans-serif";
  ctx.fillText("TRAINING ACADEMY", 700, 210);

  ctx.fillStyle = "#142b4a";
  ctx.font = "700 64px Inter, Arial, sans-serif";
  ctx.fillText("Certificate of Achievement", 700, 330);

  ctx.fillStyle = "#64748b";
  ctx.font = "400 26px Inter, Arial, sans-serif";
  ctx.fillText("This is proudly presented to", 700, 410);

  ctx.fillStyle = "#3478c8";
  ctx.font = "700 70px Inter, Arial, sans-serif";
  ctx.fillText(studentName, 700, 520);

  ctx.fillStyle = "#64748b";
  ctx.font = "400 26px Inter, Arial, sans-serif";
  ctx.fillText("for successfully completing", 700, 600);

  ctx.fillStyle = "#142b4a";
  ctx.font = "600 38px Inter, Arial, sans-serif";
  ctx.fillText(title, 700, 665);

  ctx.fillStyle = "#64748b";
  ctx.font = "400 22px Inter, Arial, sans-serif";
  ctx.fillText(`Issued on ${date}   |   Certificate ID: ${certId}`, 700, 780);

  ctx.font = "400 18px Inter, Arial, sans-serif";
  ctx.fillText(
    "Demonstration certificate generated from sample data",
    700,
    880,
  );

  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, `certificate-${certId}.png`);
  });
}
