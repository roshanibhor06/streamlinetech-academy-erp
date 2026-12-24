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
    <script>window.onload = function () { window.print(); };</script>
    </body></html>`);
  win.document.close();
}

// Opens a clean print-to-PDF offer letter window for issued company offers.
export function downloadOfferLetterPDF(offer, student) {
  const win = window.open("", "_blank", "width=860,height=740");
  if (!win) {
    alert("Please allow pop-ups to download the offer letter as PDF.");
    return;
  }

  const issuedDate = offer.releasedOn
    ? new Date(offer.releasedOn).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";
  const joiningDate = offer.joiningDate
    ? new Date(offer.joiningDate).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

  win.document.write(`<!doctype html><html><head><title>Offer Letter - ${cleanHtml(offer.id)}</title>
    <style>
      body { font-family: Inter, Arial, sans-serif; color: #142b4a; padding: 36px; background: #ffffff; line-height: 1.55; }
      .letter { max-width: 720px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 10px; padding: 32px; }
      .head { display: flex; justify-content: space-between; border-bottom: 2px solid #142b4a; padding-bottom: 14px; margin-bottom: 22px; }
      .company { font-size: 20px; font-weight: 700; color: #142b4a; }
      .meta { font-size: 12px; color: #64748b; }
      .summary { background: #f3f6fb; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin: 18px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 13px; }
      .lbl { font-size: 11px; text-transform: uppercase; color: #64748b; }
      .val { font-weight: 600; }
      .foot { margin-top: 28px; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
    </style></head><body>
    <div class="letter">
      <div class="head">
        <div>
          <div class="company">${cleanHtml(offer.companyName)}</div>
          <div class="meta">Official Offer Letter · Partner via Streamline Tech Academy</div>
        </div>
        <div style="text-align:right" class="meta">
          <div>Ref: <strong>${cleanHtml(offer.id)}</strong></div>
          <div>Issued: ${cleanHtml(issuedDate)}</div>
        </div>
      </div>

      <p>Dear <strong>${cleanHtml(student?.fullName)}</strong> (${cleanHtml(student?.id)}),</p>
      <p>We are pleased to offer you the position of <strong>${cleanHtml(offer.roleTitle)}</strong> (${cleanHtml(offer.offerType)}) with <strong>${cleanHtml(offer.companyName)}</strong> following your successful selection through the Streamline Tech Industry Portal.</p>

      <div class="summary">
        <div><div class="lbl">Offered Role</div><div class="val">${cleanHtml(offer.roleTitle)}</div></div>
        <div><div class="lbl">Offer Type</div><div class="val">${cleanHtml(offer.offerType)}</div></div>
        <div><div class="lbl">Stipend / Salary</div><div class="val">${cleanHtml(offer.compensation)}</div></div>
        <div><div class="lbl">Joining Date</div><div class="val">${cleanHtml(joiningDate)}</div></div>
        <div><div class="lbl">Location</div><div class="val">${cleanHtml(offer.location)}</div></div>
        <div><div class="lbl">Offer Status</div><div class="val">${cleanHtml(offer.status)}</div></div>
      </div>

      <p>${cleanHtml(offer.notes || "Please confirm your acceptance through the Student Portal prior to the joining date.")}</p>
      <p style="margin-top:22px">Sincerely,<br/><strong>${cleanHtml(offer.contactPerson || "Talent Acquisition Team")}</strong><br/>${cleanHtml(offer.companyName)}</p>

      <div class="foot">
        <span>${offer.isDemo ? "Demonstration sample offer letter." : "Verified Company Offer Letter."}</span>
        <span>Choose "Save as PDF" in the print dialog to save.</span>
      </div>
    </div>
    <script>window.onload = function () { window.print(); };</script>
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

function cleanHtml(val) {
  return String(val ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}

function buildReceiptHtml(receipt, student, autoPrint = true) {
  const formattedAmount = `₹${Number(receipt.amount || 0).toLocaleString("en-IN")}`;
  const formattedDate = receipt.date
    ? new Date(receipt.date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";

  return `<!doctype html><html><head><title>Fee Receipt - ${cleanHtml(receipt.receiptNo)}</title>
    <style>
      body { font-family: Inter, Arial, sans-serif; color: #142b4a; padding: 36px; background: #ffffff; }
      .box { max-width: 720px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 10px; padding: 28px; }
      .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #142b4a; padding-bottom: 16px; margin-bottom: 20px; }
      .brand { font-size: 20px; font-weight: 700; color: #142b4a; }
      .sub { font-size: 12px; color: #64748b; margin-top: 2px; }
      .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #dcfce7; color: #166534; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; font-size: 13px; }
      .lbl { font-size: 11px; text-transform: uppercase; color: #64748b; }
      .val { font-weight: 600; margin-top: 2px; }
      table { width: 100%; border-collapse: collapse; margin-top: 12px; }
      th, td { border: 1px solid #e2e8f0; padding: 10px 12px; font-size: 13px; text-align: left; }
      th { background: #f3f6fb; }
      .total { text-align: right; font-weight: 700; font-size: 16px; }
      .foot { margin-top: 24px; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
    </style></head><body>
    <div class="box">
      <div class="top">
        <div>
          <div class="brand">Streamline Tech Academy</div>
          <div class="sub">Official Digital Fee Payment Receipt</div>
        </div>
        <div style="text-align:right">
          <div class="badge">VERIFIED · PAID</div>
          <div class="sub" style="margin-top:6px">Receipt No: <strong>${cleanHtml(receipt.receiptNo)}</strong></div>
        </div>
      </div>

      <div class="grid">
        <div><div class="lbl">Student Name</div><div class="val">${cleanHtml(student?.fullName || receipt.studentName)}</div></div>
        <div><div class="lbl">Student ID</div><div class="val">${cleanHtml(student?.id || receipt.studentId)}</div></div>
        <div><div class="lbl">Batch / Branch</div><div class="val">${cleanHtml(receipt.batchCode || student?.batch || receipt.branch || "Pune")}</div></div>
        <div><div class="lbl">Course</div><div class="val">${cleanHtml(receipt.courseName)}</div></div>
        <div><div class="lbl">Payment Date</div><div class="val">${cleanHtml(formattedDate)}</div></div>
        <div><div class="lbl">Payment Method</div><div class="val">${cleanHtml(receipt.method)}</div></div>
        <div><div class="lbl">Transaction Reference</div><div class="val">${cleanHtml(receipt.transactionId)}</div></div>
        <div><div class="lbl">Issued / Verified By</div><div class="val">${cleanHtml(receipt.verifiedBy || "Accountant")}</div></div>
      </div>

      <table>
        <thead><tr><th>Fee Description</th><th style="text-align:right">Amount</th></tr></thead>
        <tbody>
          <tr><td>${cleanHtml(receipt.installmentLabel)}</td><td style="text-align:right">${cleanHtml(formattedAmount)}</td></tr>
          <tr><td class="total">Total Paid</td><td class="total">${cleanHtml(formattedAmount)}</td></tr>
        </tbody>
      </table>

      <div class="foot">
        <span>${receipt.isDemo ? "Demonstration sample receipt." : "Official Accountant-Verified Digital Fee Receipt."}</span>
        <span>${autoPrint ? 'Choose "Save as PDF" in the print dialog to save.' : "Streamline Tech Academy ERP"}</span>
      </div>
    </div>
    ${autoPrint ? "<script>window.onload = function () { window.print(); };</script>" : ""}
    </body></html>`;
}

// Downloads the digital receipt directly as a printable HTML file (works without popup permission).
export function downloadDigitalReceiptFile(receipt, student) {
  const html = buildReceiptHtml(receipt, student, false);
  const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
  const safeNo = String(receipt.receiptNo || "receipt").replace(/[^a-zA-Z0-9_-]/g, "_");
  downloadBlob(blob, `${safeNo}-digital-fee-receipt.html`);
}

// Opens a clean print-to-PDF fee receipt window for verified payments.
export function downloadFeeReceiptPDF(receipt, student) {
  const win = window.open("", "_blank", "width=860,height=720");
  if (!win) {
    downloadDigitalReceiptFile(receipt, student);
    return;
  }
  win.document.write(buildReceiptHtml(receipt, student, true));
  win.document.close();
}
