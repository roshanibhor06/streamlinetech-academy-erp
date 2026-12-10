import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';

function pdfCurrency(val) {
  return `INR ${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function collectPdfBuffer(buildFn) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    buildFn(doc);
    doc.end();
  });
}

function drawPdfHeader(doc, title, subtitle) {
  doc.rect(40, 36, 515, 58).fill('#142B4A');
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(15).text('STREAMLINE TECH ACADEMY ERP', 54, 48);
  doc.fillColor('#8EC5F5').font('Helvetica').fontSize(9.5).text(title, 54, 68);
  doc.fillColor('#E2E8F0').fontSize(8.5).text(subtitle || '', 320, 52, { align: 'right', width: 220 });
  doc.fillColor('#142B4A');
  doc.y = 112;
}

export async function generateFeeReceiptPdf({ student, payment, feeAccount, branch }) {
  return collectPdfBuffer((doc) => {
    drawPdfHeader(doc, 'OFFICIAL STUDENT FEE RECEIPT', `Receipt No: ${payment.receipt_no}`);

    doc.font('Helvetica-Bold').fontSize(11).text('Student & Payment Details', 40, doc.y);
    doc.moveDown(0.5);

    const rows = [
      ['Receipt Number', payment.receipt_no],
      ['Payment Date', String(payment.payment_date)],
      ['Student Name', `${student.name} (${student.student_code})`],
      ['Course', student.course_name],
      ['Branch', branch?.name || student.branch_name],
      ['Installment', payment.installment_label || 'Fee Payment'],
      ['Payment Mode', `${payment.payment_mode} (${payment.payment_channel})`],
      ['Reference / UTR', payment.reference_no],
      ['Amount Paid', pdfCurrency(payment.amount)],
    ];

    let y = doc.y;
    for (const [label, value] of rows) {
      doc.rect(40, y, 515, 22).strokeColor('#CBD5E1').lineWidth(0.5).stroke();
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#475569').text(label, 50, y + 6, { width: 170 });
      doc.font('Helvetica').fontSize(9.5).fillColor('#142B4A').text(String(value || '-'), 230, y + 6, { width: 310 });
      y += 22;
    }

    y += 16;
    const netTotal = Number(feeAccount.total_fee) - Number(feeAccount.total_concession);
    const balance = Math.max(0, netTotal - Number(feeAccount.total_paid));

    doc.rect(40, y, 515, 48).fill('#F3F6FB');
    doc.fillColor('#142B4A').font('Helvetica-Bold').fontSize(9.5)
      .text(`Total Net Fee: ${pdfCurrency(netTotal)}`, 52, y + 10)
      .text(`Total Paid Till Date: ${pdfCurrency(feeAccount.total_paid)}`, 220, y + 10)
      .text(`Remaining Balance: ${pdfCurrency(balance)}`, 400, y + 10);
    doc.font('Helvetica').fontSize(8).fillColor('#64748B')
      .text('System-generated receipt verified by Streamline Tech Finance & Accounts.', 40, y + 68);
  });
}

export async function generateSalarySlipPdf({ employee, payroll, branch }) {
  return collectPdfBuffer((doc) => {
    const periodLabel = `${String(payroll.period_month).padStart(2, '0')}/${payroll.period_year}`;
    drawPdfHeader(doc, `EMPLOYEE SALARY SLIP (${periodLabel})`, `Payroll ID: ${payroll.payroll_code}`);

    doc.font('Helvetica-Bold').fontSize(10.5).text('Employee Summary', 40, doc.y);
    doc.moveDown(0.4);

    const meta = [
      ['Employee Name', `${employee.name} (${employee.emp_code})`],
      ['Designation', `${employee.designation} (${employee.employee_type})`],
      ['Branch', branch?.name || employee.branch_name],
      ['Bank Account', `${employee.bank_name || ''} ${employee.bank_account_masked || '-'}`.trim()],
      ['Payable / Working Days', `${payroll.payable_days} / ${payroll.working_days} (Unpaid Leaves: ${payroll.unpaid_leaves})`],
      ['Disbursement Status', `${payroll.status}${payroll.paid_date ? ` on ${payroll.paid_date}` : ''}${payroll.payment_ref ? ` | Ref: ${payroll.payment_ref}` : ''}`],
    ];

    let y = doc.y;
    for (const [k, v] of meta) {
      doc.rect(40, y, 515, 20).strokeColor('#CBD5E1').lineWidth(0.5).stroke();
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#475569').text(k, 50, y + 5, { width: 170 });
      doc.font('Helvetica').fontSize(9).fillColor('#142B4A').text(String(v), 230, y + 5, { width: 310 });
      y += 20;
    }

    y += 18;
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#142B4A').text('Earnings & Deductions', 40, y);
    y += 16;

    const breakdown = [
      ['Basic Salary', pdfCurrency(payroll.basic_salary), 'Standard Deductions (PF/TDS/PT)', pdfCurrency(payroll.standard_deductions)],
      ['Allowances (HRA/Conv/Spec)', pdfCurrency(payroll.allowances), 'Leave Deduction', pdfCurrency(payroll.leave_deduction)],
      ['Performance Bonuses', pdfCurrency(payroll.bonuses), 'Salary Advance Recovery', pdfCurrency(payroll.advance_recovery)],
      ['Gross Earnings', pdfCurrency(payroll.gross_salary), 'Total Deductions', pdfCurrency(Number(payroll.standard_deductions) + Number(payroll.leave_deduction) + Number(payroll.advance_recovery))],
    ];

    for (const [eLabel, eVal, dLabel, dVal] of breakdown) {
      doc.rect(40, y, 257, 22).strokeColor('#CBD5E1').lineWidth(0.5).stroke();
      doc.rect(297, y, 258, 22).strokeColor('#CBD5E1').lineWidth(0.5).stroke();
      doc.font('Helvetica').fontSize(8.5).fillColor('#334155').text(eLabel, 48, y + 6, { width: 140 });
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#142B4A').text(eVal, 195, y + 6, { width: 92, align: 'right' });
      doc.font('Helvetica').fontSize(8.5).fillColor('#334155').text(dLabel, 305, y + 6, { width: 145 });
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#991B1B').text(dVal, 455, y + 6, { width: 90, align: 'right' });
      y += 22;
    }

    y += 14;
    doc.rect(40, y, 515, 34).fill('#142B4A');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(12).text('NET PAYABLE SALARY', 52, y + 10);
    doc.fillColor('#8EC5F5').font('Helvetica-Bold').fontSize(12).text(pdfCurrency(payroll.net_payable), 350, y + 10, { width: 192, align: 'right' });
  });
}

export async function generateReportPdf({ title, subtitle, headers, rows }) {
  return collectPdfBuffer((doc) => {
    drawPdfHeader(doc, title, subtitle || `Generated ${new Date().toISOString().slice(0, 10)}`);

    const colCount = Math.max(1, headers.length);
    const tableWidth = 515;
    const colWidth = tableWidth / colCount;
    let y = doc.y;

    const renderHeaderRow = () => {
      doc.rect(40, y, tableWidth, 22).fill('#F3F6FB').strokeColor('#CBD5E1').stroke();
      headers.forEach((h, i) => {
        doc.fillColor('#142B4A').font('Helvetica-Bold').fontSize(7.5)
          .text(String(h), 44 + i * colWidth, y + 6, { width: colWidth - 8, ellipsis: true });
      });
      y += 22;
    };

    renderHeaderRow();

    for (const row of rows) {
      if (y > 755) {
        doc.addPage();
        y = 44;
        renderHeaderRow();
      }
      doc.rect(40, y, tableWidth, 20).strokeColor('#E2E8F0').lineWidth(0.4).stroke();
      row.forEach((cell, i) => {
        doc.fillColor('#1E293B').font('Helvetica').fontSize(7.5)
          .text(String(cell ?? ''), 44 + i * colWidth, y + 5, { width: colWidth - 8, ellipsis: true });
      });
      y += 20;
    }

    if (rows.length === 0) {
      doc.font('Helvetica').fontSize(9.5).fillColor('#64748B').text('No matching financial records for selected filters.', 40, y + 14);
    }
  });
}

export async function generateReportExcel({ sheetName = 'Report', title, subtitle, headers, rows }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Streamline Tech ERP';
  wb.created = new Date();

  const ws = wb.addWorksheet(sheetName.slice(0, 31));
  ws.addRow([title]);
  ws.getRow(1).font = { bold: true, size: 13, color: { argb: 'FF142B4A' } };
  if (subtitle) {
    ws.addRow([subtitle]);
    ws.getRow(2).font = { italic: true, size: 10, color: { argb: 'FF475569' } };
  }
  ws.addRow([]);

  const headerRow = ws.addRow(headers);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF142B4A' } };
  });

  for (const row of rows) {
    ws.addRow(row);
  }

  ws.columns.forEach((col) => {
    let maxLen = 12;
    col.eachCell({ includeEmpty: true }, (cell) => {
      const len = String(cell.value ?? '').length;
      if (len > maxLen) maxLen = Math.min(len + 4, 42);
    });
    col.width = maxLen;
  });

  const arrayBuf = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuf);
}

export async function generateCAPackagePdf({
  submission,
  caProfile,
  summary,
  branchSummary,
  feeRows,
  payrollRows,
  expenseRows,
  txnRows,
}) {
  return collectPdfBuffer((doc) => {
    drawPdfHeader(
      doc,
      `MONTHLY CA AUDIT & FINANCIAL PACKAGE - ${submission.period_label.toUpperCase()}`,
      `Submission: ${submission.submission_code}`
    );

    doc.font('Helvetica-Bold').fontSize(10).text(`Prepared For: ${caProfile.firm_name} (${caProfile.firm_reg_no || 'CA'})`, 40, doc.y);
    doc.font('Helvetica').fontSize(8.5).fillColor('#475569')
      .text(`Email: ${caProfile.email} | Verification: ${submission.verification_status}`, 40, doc.y + 3);
    doc.moveDown(1);

    doc.fillColor('#142B4A').font('Helvetica-Bold').fontSize(10.5).text('1. Executive Income & Expenditure Summary');
    doc.moveDown(0.4);
    const kpis = [
      ['Total Student Fee Collection', pdfCurrency(summary.totalFeeIncome)],
      ['Total Payroll Disbursement', pdfCurrency(summary.totalPayrollCost)],
      ['Total Branch Operational Expenses', pdfCurrency(summary.totalBranchExpenses)],
      ['Net Academy Surplus / (Deficit)', pdfCurrency(summary.netSurplus)],
      ['Pending & Overdue Student Fees', pdfCurrency(summary.totalPendingFees)],
      ['Ledger Transactions Count', String(summary.transactionCount)],
    ];
    let y = doc.y;
    for (const [k, v] of kpis) {
      doc.rect(40, y, 515, 20).strokeColor('#CBD5E1').lineWidth(0.5).stroke();
      doc.font('Helvetica').fontSize(9).fillColor('#334155').text(k, 48, y + 5);
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#142B4A').text(v, 330, y + 5, { width: 215, align: 'right' });
      y += 20;
    }

    y += 16;
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#142B4A').text('2. Branch-wise Profit & Loss Summary', 40, y);
    y += 16;
    const bCols = [130, 95, 95, 95, 100];
    const bHead = ['Branch', 'Fee Income', 'Payroll', 'Expenses', 'Net P&L'];
    doc.rect(40, y, 515, 20).fill('#F3F6FB').stroke('#CBD5E1');
    let x = 40;
    bHead.forEach((h, idx) => {
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#142B4A').text(h, x + 6, y + 5, { width: bCols[idx] - 10 });
      x += bCols[idx];
    });
    y += 20;
    for (const b of branchSummary) {
      doc.rect(40, y, 515, 20).stroke('#E2E8F0');
      const vals = [b.branchName, pdfCurrency(b.feeIncome), pdfCurrency(b.payrollCost), pdfCurrency(b.expenseCost), pdfCurrency(b.netPnl)];
      x = 40;
      vals.forEach((v, idx) => {
        doc.font('Helvetica').fontSize(8).fillColor('#1E293B').text(v, x + 6, y + 5, { width: bCols[idx] - 10 });
        x += bCols[idx];
      });
      y += 20;
    }

    y += 14;
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#142B4A').text(
      `3. Schedule Counts: ${feeRows.length} Fee Receipts | ${payrollRows.length} Payroll Entries | ${expenseRows.length} Expense Bills | ${txnRows.length} Ledger Entries`,
      40,
      y
    );

    if (expenseRows.length > 0) {
      y += 20;
      doc.font('Helvetica-Bold').fontSize(9.5).text('Supporting Expense Bills Manifest', 40, y);
      y += 14;
      for (const ex of expenseRows.slice(0, 15)) {
        if (y > 755) {
          doc.addPage();
          y = 44;
        }
        doc.font('Helvetica').fontSize(8).fillColor('#334155')
          .text(`${ex.expense_code} | ${ex.branch_name} | ${ex.category} | ${ex.vendor_name} | ${pdfCurrency(ex.amount)} | Bill: ${ex.bill_file_name || 'MISSING'}`, 40, y);
        y += 14;
      }
    }
  });
}

export async function generateCAPackageExcel({
  submission,
  summary,
  branchSummary,
  feeRows,
  payrollRows,
  expenseRows,
  txnRows,
}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Streamline Tech ERP';

  const addTableSheet = (name, headers, rows) => {
    const ws = wb.addWorksheet(name.slice(0, 31));
    const hr = ws.addRow(headers);
    hr.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF142B4A' } };
    });
    rows.forEach((r) => ws.addRow(r));
    ws.columns.forEach((c) => {
      c.width = 22;
    });
  };

  addTableSheet(
    'Executive Summary',
    ['Metric', 'Value'],
    [
      ['Period', submission.period_label],
      ['Submission Code', submission.submission_code],
      ['Total Fee Income', summary.totalFeeIncome],
      ['Total Payroll Cost', summary.totalPayrollCost],
      ['Total Branch Expenses', summary.totalBranchExpenses],
      ['Net Surplus / Deficit', summary.netSurplus],
      ['Pending & Overdue Fees', summary.totalPendingFees],
      ['Ledger Transactions', summary.transactionCount],
    ]
  );

  addTableSheet(
    'Branch P&L',
    ['Branch', 'Fee Income', 'Payroll Cost', 'Branch Expenses', 'Net P&L'],
    branchSummary.map((b) => [b.branchName, b.feeIncome, b.payrollCost, b.expenseCost, b.netPnl])
  );

  addTableSheet(
    'Fee Collection',
    ['Receipt No', 'Date', 'Student Code', 'Student Name', 'Branch', 'Mode', 'Reference', 'Amount'],
    feeRows.map((f) => [f.receipt_no, f.payment_date, f.student_code, f.student_name, f.branch_name, f.payment_mode, f.reference_no, f.amount])
  );

  addTableSheet(
    'Payroll Register',
    ['Payroll Code', 'Employee', 'Branch', 'Gross Salary', 'Deductions', 'Advance Recovery', 'Net Payable', 'Status', 'Paid Date'],
    payrollRows.map((p) => [p.payroll_code, p.employee_name, p.branch_name, p.gross_salary, Number(p.standard_deductions) + Number(p.leave_deduction), p.advance_recovery, p.net_payable, p.status, p.paid_date || '-'])
  );

  addTableSheet(
    'Expenses & Bills',
    ['Expense Code', 'Date', 'Branch', 'Category', 'Vendor', 'Amount', 'Status', 'Bill File'],
    expenseRows.map((e) => [e.expense_code, e.expense_date, e.branch_name, e.category, e.vendor_name, e.amount, e.status, e.bill_file_name || 'MISSING'])
  );

  addTableSheet(
    'Transaction Ledger',
    ['TXN Code', 'Date', 'Type', 'Direction', 'Branch', 'Party', 'Mode', 'Reference', 'Amount', 'Status', 'Verified'],
    txnRows.map((t) => [t.txn_code, t.txn_date, t.txn_type, t.direction, t.branch_name, t.party_name, t.payment_mode, t.reference_no, t.amount, t.status, t.is_verified ? 'Yes' : 'No'])
  );

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
