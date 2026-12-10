import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { getPool, withTransaction } from './pool.js';
import { runMigrations } from './migrate.js';

dotenv.config();

export async function runSeed() {
  await runMigrations();

  const pool = getPool();
  const [existing] = await pool.query('SELECT COUNT(*) AS cnt FROM branches');
  if (existing[0].cnt > 0) {
    console.log('Database already seeded. Skipping duplicate seed.');
    return { seeded: false };
  }

  const defaultPassHash = await bcrypt.hash('password123', 10);

  await withTransaction(async (conn) => {
    // 1. Branches
    await conn.execute(
      `INSERT INTO branches (code, name, city, address, phone, email) VALUES
       ('PNQ', 'Pune Main', 'Pune', 'FC Road, Shivajinagar, Pune 411004', '+91 20 2553 1100', 'pune@streamlinetech.edu'),
       ('MUM', 'Mumbai', 'Mumbai', 'Andheri West, Link Road, Mumbai 400053', '+91 22 2673 4400', 'mumbai@streamlinetech.edu'),
       ('BLR', 'Bangalore', 'Bangalore', 'Indiranagar 100 Ft Rd, Bengaluru 560038', '+91 80 4123 7700', 'bangalore@streamlinetech.edu')`
    );

    const [branchRows] = await conn.query('SELECT id, code, name FROM branches');
    const bMap = Object.fromEntries(branchRows.map((b) => [b.name, b.id]));

    // 2. Users (All 6 RBAC roles)
    await conn.execute(
      `INSERT INTO users (user_code, name, email, password_hash, role, primary_branch_id, auth_provider, two_factor_enabled, two_factor_method) VALUES
       ('USR-01', 'Soham Deshpande', 'admin@apexacademy.edu', ?, 'Super Admin', NULL, 'Email', 0, 'Email OTP'),
       ('USR-02', 'Rajeshwari Patil', 'accounts@apexacademy.edu', ?, 'Accountant', NULL, 'Email', 0, 'Email OTP'),
       ('USR-03', 'Vikramaditya Rao', 'owner.pune@apexacademy.edu', ?, 'Branch Owner', ?, 'Email', 0, 'Email OTP'),
       ('USR-04', 'Aarav Kulkarni', 'aarav.kulkarni@academy.edu', ?, 'Student', ?, 'Email', 0, 'Email OTP'),
       ('USR-05', 'Prof. Siddharth Gokhale', 'siddharth.trainer@apexacademy.edu', ?, 'Trainer', ?, 'Email', 0, 'Email OTP'),
       ('USR-06', 'TechNova Solutions Pvt. Ltd.', 'hr@technova.com', ?, 'Company', NULL, 'Email', 0, 'Email OTP'),
       ('USR-07', 'Rohan Nair', 'rohan.nair@academy.edu', ?, 'Student', ?, 'Email', 0, 'Email OTP')`,
      [
        defaultPassHash,
        defaultPassHash,
        defaultPassHash,
        bMap['Pune Main'],
        defaultPassHash,
        bMap['Pune Main'],
        defaultPassHash,
        bMap['Pune Main'],
        defaultPassHash,
        defaultPassHash,
        bMap['Bangalore'],
      ]
    );

    const [userRows] = await conn.query('SELECT id, user_code, email, role FROM users');
    const uMap = Object.fromEntries(userRows.map((u) => [u.user_code, u.id]));

    // Branch Owner assignment
    await conn.execute(
      `INSERT INTO user_branches (user_id, branch_id) VALUES (?, ?)`,
      [uMap['USR-03'], bMap['Pune Main']]
    );

    // 3. Courses & Course Fee Structures
    await conn.execute(
      `INSERT INTO courses (course_code, name, duration, description) VALUES
       ('CRS-01', 'Full Stack Web Development', '6 Months', 'MERN & TypeScript enterprise engineering track'),
       ('CRS-02', 'Data Science & AI', '8 Months', 'Applied ML, Python, SQL, and LLM engineering track'),
       ('CRS-03', 'Cloud & DevOps Engineering', '5 Months', 'AWS, Docker, Kubernetes, and CI/CD pipelines'),
       ('CRS-04', 'UI/UX Product Design', '4 Months', 'Figma systems, user research, and design engineering')`
    );
    const [courseRows] = await conn.query('SELECT id, course_code, name FROM courses');
    const cMap = Object.fromEntries(courseRows.map((c) => [c.name, c.id]));

    await conn.execute(
      `INSERT INTO course_fee_structures (course_id, branch_id, tuition_fee, registration_fee, exam_material_fee, default_installments_count) VALUES
       (?, NULL, 70000.00, 10000.00, 5000.00, 3),
       (?, NULL, 90000.00, 15000.00, 5000.00, 3),
       (?, NULL, 60000.00, 12000.00, 3000.00, 2),
       (?, NULL, 48000.00, 8000.00, 4000.00, 2)`,
      [
        cMap['Full Stack Web Development'],
        cMap['Data Science & AI'],
        cMap['Cloud & DevOps Engineering'],
        cMap['UI/UX Product Design'],
      ]
    );

    const [cfsRows] = await conn.query('SELECT id, course_id FROM course_fee_structures');
    const cfsMap = Object.fromEntries(cfsRows.map((r) => [r.course_id, r.id]));

    // 4. Students
    const studentDefs = [
      { code: 'STU-2026-001', uid: uMap['USR-04'], name: 'Aarav Kulkarni', email: 'aarav.kulkarni@academy.edu', phone: '+91 98230 11223', branch: 'Pune Main', course: 'Full Stack Web Development', date: '2026-09-01', total: 85000, conc: 5000, paid: 55000, status: 'Partial', sms: 1, wa: 1, voice: 1 },
      { code: 'STU-2026-002', uid: null, name: 'Sneha Deshmukh', email: 'sneha.deshmukh@academy.edu', phone: '+91 98190 44556', branch: 'Mumbai', course: 'Data Science & AI', date: '2026-08-10', total: 110000, conc: 0, paid: 110000, status: 'Paid', sms: 1, wa: 1, voice: 0 },
      { code: 'STU-2026-003', uid: uMap['USR-07'], name: 'Rohan Nair', email: 'rohan.nair@academy.edu', phone: '+91 97400 77889', branch: 'Bangalore', course: 'Cloud & DevOps Engineering', date: '2026-09-15', total: 75000, conc: 0, paid: 40000, status: 'Overdue', sms: 1, wa: 1, voice: 1 },
      { code: 'STU-2026-004', uid: null, name: 'Priya Sharma', email: 'priya.sharma@academy.edu', phone: '+91 98220 33441', branch: 'Pune Main', course: 'UI/UX Product Design', date: '2026-10-01', total: 60000, conc: 3000, paid: 30000, status: 'Partial', sms: 1, wa: 0, voice: 1 },
      { code: 'STU-2026-005', uid: null, name: 'Vikram Joshi', email: 'vikram.joshi@academy.edu', phone: '+91 99201 55667', branch: 'Mumbai', course: 'Data Science & AI', date: '2026-08-25', total: 110000, conc: 10000, paid: 45000, status: 'Overdue', sms: 1, wa: 1, voice: 1 },
      { code: 'STU-2026-006', uid: null, name: 'Ananya Verma', email: 'ananya.verma@academy.edu', phone: '+91 96111 99002', branch: 'Bangalore', course: 'Full Stack Web Development', date: '2026-11-20', total: 85000, conc: 0, paid: 0, status: 'Pending', sms: 1, wa: 1, voice: 0 },
      { code: 'STU-2026-007', uid: null, name: 'Kabir Mehta', email: 'kabir.mehta@academy.edu', phone: '+91 98902 12345', branch: 'Pune Main', course: 'Cloud & DevOps Engineering', date: '2026-09-05', total: 75000, conc: 5000, paid: 70000, status: 'Paid', sms: 1, wa: 1, voice: 1 },
    ];

    const stuIdMap = {};
    const sfaIdMap = {};
    for (const s of studentDefs) {
      const [sRes] = await conn.execute(
        `INSERT INTO students (student_code, user_id, name, email, phone, branch_id, course_id, enrollment_date, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active')`,
        [s.code, s.uid, s.name, s.email, s.phone, bMap[s.branch], cMap[s.course], s.date]
      );
      const stuId = sRes.insertId;
      stuIdMap[s.code] = stuId;

      const [sfaRes] = await conn.execute(
        `INSERT INTO student_fee_accounts (student_id, course_fee_structure_id, tuition_fee, registration_fee, exam_material_fee, total_fee, total_concession, total_paid, fee_status)
         VALUES (?, ?, ?, 0, 0, ?, ?, ?, ?)`,
        [stuId, cfsMap[cMap[s.course]], s.total, s.total, s.conc, s.paid, s.status]
      );
      sfaIdMap[s.code] = sfaRes.insertId;

      await conn.execute(
        `INSERT INTO student_reminder_preferences (student_id, sms_opt_in, whatsapp_opt_in, voice_call_opt_in, email_opt_in, updated_by)
         VALUES (?, ?, ?, ?, 1, ?)`,
        [stuId, s.sms, s.wa, s.voice, uMap['USR-02']]
      );
    }

    // Installments & Fee Payments + Central Ledger
    const instDefs = [
      { stu: 'STU-2026-001', no: 1, label: 'Installment 1 (Admission)', amt: 30000, paid: 30000, due: '2026-09-10', paidDate: '2026-09-08', status: 'Paid', rcp: 'RCP-1041', mode: 'UPI', ref: 'UPI-901041' },
      { stu: 'STU-2026-001', no: 2, label: 'Installment 2 (Mid-Term)', amt: 25000, paid: 25000, due: '2026-11-10', paidDate: '2026-11-09', status: 'Paid', rcp: 'RCP-1182', mode: 'Online', ref: 'PG-RZP-881231' },
      { stu: 'STU-2026-001', no: 3, label: 'Installment 3 (Final)', amt: 25000, paid: 0, due: '2026-12-11', paidDate: null, status: 'Pending' },

      { stu: 'STU-2026-002', no: 1, label: 'Installment 1 (Admission)', amt: 45000, paid: 45000, due: '2026-08-15', paidDate: '2026-08-14', status: 'Paid', rcp: 'RCP-1009', mode: 'Bank Transfer', ref: 'NEFT-1009' },
      { stu: 'STU-2026-002', no: 2, label: 'Installment 2 (Mid-Term)', amt: 35000, paid: 35000, due: '2026-10-15', paidDate: '2026-10-12', status: 'Paid', rcp: 'RCP-1102', mode: 'UPI', ref: 'UPI-1102' },
      { stu: 'STU-2026-002', no: 3, label: 'Installment 3 (Final)', amt: 30000, paid: 30000, due: '2026-11-25', paidDate: '2026-11-22', status: 'Paid', rcp: 'RCP-1211', mode: 'Online', ref: 'PG-RZP-992104' },

      { stu: 'STU-2026-003', no: 1, label: 'Installment 1 (Admission)', amt: 40000, paid: 40000, due: '2026-09-20', paidDate: '2026-09-19', status: 'Paid', rcp: 'RCP-1054', mode: 'UPI', ref: 'UPI-1054' },
      { stu: 'STU-2026-003', no: 2, label: 'Installment 2 (Final)', amt: 35000, paid: 0, due: '2026-11-28', paidDate: null, status: 'Overdue' },

      { stu: 'STU-2026-004', no: 1, label: 'Installment 1 (Admission)', amt: 30000, paid: 30000, due: '2026-10-05', paidDate: '2026-10-04', status: 'Paid', rcp: 'RCP-1089', mode: 'Cash', ref: 'CASH-1089' },
      { stu: 'STU-2026-004', no: 2, label: 'Installment 2 (Final)', amt: 27000, paid: 0, due: '2026-12-09', paidDate: null, status: 'Pending' },

      { stu: 'STU-2026-005', no: 1, label: 'Installment 1 (Admission)', amt: 45000, paid: 45000, due: '2026-09-01', paidDate: '2026-09-01', status: 'Paid', rcp: 'RCP-1022', mode: 'Bank Transfer', ref: 'NEFT-1022' },
      { stu: 'STU-2026-005', no: 2, label: 'Installment 2 (Mid-Term)', amt: 30000, paid: 0, due: '2026-11-20', paidDate: null, status: 'Overdue' },
      { stu: 'STU-2026-005', no: 3, label: 'Installment 3 (Final)', amt: 25000, paid: 0, due: '2026-12-28', paidDate: null, status: 'Pending' },

      { stu: 'STU-2026-006', no: 1, label: 'Installment 1 (Admission)', amt: 35000, paid: 0, due: '2026-12-11', paidDate: null, status: 'Pending' },
      { stu: 'STU-2026-006', no: 2, label: 'Installment 2 (Mid-Term)', amt: 25000, paid: 0, due: '2027-01-15', paidDate: null, status: 'Pending' },
      { stu: 'STU-2026-006', no: 3, label: 'Installment 3 (Final)', amt: 25000, paid: 0, due: '2027-02-20', paidDate: null, status: 'Pending' },

      { stu: 'STU-2026-007', no: 1, label: 'Installment 1 (Admission)', amt: 40000, paid: 40000, due: '2026-09-12', paidDate: '2026-09-11', status: 'Paid', rcp: 'RCP-1048', mode: 'Online', ref: 'PG-RZP-1048' },
      { stu: 'STU-2026-007', no: 2, label: 'Installment 2 (Final)', amt: 30000, paid: 30000, due: '2026-11-12', paidDate: '2026-11-10', status: 'Paid', rcp: 'RCP-1190', mode: 'UPI', ref: 'UPI-781203911' },
    ];

    let txnSeq = 9001;
    for (const inst of instDefs) {
      const stu = studentDefs.find((d) => d.code === inst.stu);
      const stuId = stuIdMap[inst.stu];
      const branchId = bMap[stu.branch];
      const [iRes] = await conn.execute(
        `INSERT INTO student_installments (student_fee_account_id, student_id, installment_no, label, amount, paid_amount, due_date, paid_date, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [sfaIdMap[inst.stu], stuId, inst.no, inst.label, inst.amt, inst.paid, inst.due, inst.paidDate, inst.status]
      );
      if (inst.status === 'Paid') {
        const txnCode = `TXN-${txnSeq++}`;
        const [tRes] = await conn.execute(
          `INSERT INTO financial_transactions (txn_code, txn_date, txn_type, direction, branch_id, party_name, entity_type, entity_id, amount, payment_mode, reference_no, status, is_verified, verified_by, verified_at, created_by)
           VALUES (?, ?, 'Fee', 'INFLOW', ?, ?, 'fee_payment', 0, ?, ?, ?, 'Successful', 1, ?, NOW(), ?)`,
          [txnCode, inst.paidDate, branchId, `${stu.name} (${stu.code})`, inst.paid, inst.mode, inst.ref, uMap['USR-02'], uMap['USR-02']]
        );
        const [fpRes] = await conn.execute(
          `INSERT INTO fee_payments (receipt_no, student_id, installment_id, branch_id, amount, payment_channel, payment_mode, reference_no, payment_date, notes, recorded_by, ledger_transaction_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [inst.rcp, stuId, iRes.insertId, branchId, inst.paid, inst.mode === 'Cash' ? 'Offline' : 'Online', inst.mode, inst.ref, inst.paidDate, inst.label, uMap['USR-02'], tRes.insertId]
        );
        await conn.execute('UPDATE financial_transactions SET entity_id = ? WHERE id = ?', [fpRes.insertId, tRes.insertId]);
      }
    }

    // 5. Reminder Rules, Logs, Callback Queue
    await conn.execute(
      `INSERT INTO reminder_rules (rule_code, trigger_type, trigger_label, action_label, channel, days_offset, max_retries, retry_delay_minutes, template_text, enabled, sent_count) VALUES
       ('RULE-1', 'BEFORE_DUE', '2 days before due date', 'SMS / WhatsApp Reminder', 'SMS & WhatsApp', -2, 1, 240, 'Dear {{student_name}}, gentle reminder that your fee installment of {{amount}} is due on {{due_date}}. Please pay on time.', 1, 148),
       ('RULE-2', 'ON_DUE', 'On due date', 'AI Voice Call', 'AI Voice Call', 0, 2, 240, 'Hello {{student_name}}, this is an automated reminder from Streamline Tech Academy regarding your fee of {{amount}} due today ({{due_date}}).', 1, 64),
       ('RULE-3', 'AFTER_DUE', 'After due date', 'Overdue Alert', 'WhatsApp + Email', 1, 3, 1440, 'Dear {{student_name}}, your fee installment of {{amount}} due on {{due_date}} is overdue. Kindly clear it to avoid disruption.', 1, 39),
       ('RULE-4', 'PAYMENT_RECEIVED', 'Payment received', 'Auto-stop Sequence', 'System', 0, 0, 0, 'Automatically cancels all queued reminders once payment clears.', 1, 210),
       ('RULE-5', 'CALL_RETRY', 'Call unsuccessful', 'Retry in 4 hours', 'AI Voice Call', 0, 2, 240, 'Follow-up AI voice call for {{student_name}} regarding pending fee of {{amount}} due {{due_date}}.', 1, 27)`
    );

    const [ruleRows] = await conn.query('SELECT id, rule_code FROM reminder_rules');
    const rMap = Object.fromEntries(ruleRows.map((r) => [r.rule_code, r.id]));

    await conn.execute(
      `INSERT INTO reminder_dispatch_logs (log_code, rule_id, student_id, branch_id, channel, recipient, message_content, status, provider_name, is_escalated, dispatched_at) VALUES
       ('LOG-501', ?, ?, ?, 'AI Voice Call', '+91 97400 77889', 'Hello Rohan Nair, your fee of ₹35,000 due 28 Nov 2026 is overdue.', 'Unanswered', 'ai_voice_sandbox', 1, '2026-12-03 10:15:00'),
       ('LOG-502', ?, ?, ?, 'SMS', '+91 98220 33441', 'Dear Priya Sharma, your fee installment of ₹27,000 is due soon.', 'Delivered', 'sms_sandbox', 0, '2026-12-03 09:30:00'),
       ('LOG-503', ?, ?, ?, 'WhatsApp', '+91 99201 55667', 'Dear Vikram Joshi, your installment of ₹30,000 is overdue.', 'Delivered', 'whatsapp_sandbox', 1, '2026-12-02 16:45:00'),
       ('LOG-504', ?, ?, ?, 'AI Voice Call', '+91 96111 99002', 'Reminder for Ananya Verma regarding ₹35,000 due.', 'Failed', 'ai_voice_sandbox', 0, '2026-12-02 14:10:00'),
       ('LOG-505', ?, ?, ?, 'WhatsApp', '+91 98230 11223', 'Dear Aarav Kulkarni, installment of ₹25,000 due 11 Dec 2026.', 'Delivered', 'whatsapp_sandbox', 0, '2026-12-01 11:00:00')`,
      [
        rMap['RULE-3'], stuIdMap['STU-2026-003'], bMap['Bangalore'],
        rMap['RULE-1'], stuIdMap['STU-2026-004'], bMap['Pune Main'],
        rMap['RULE-3'], stuIdMap['STU-2026-005'], bMap['Mumbai'],
        rMap['RULE-1'], stuIdMap['STU-2026-006'], bMap['Bangalore'],
        rMap['RULE-1'], stuIdMap['STU-2026-001'], bMap['Pune Main'],
      ]
    );

    await conn.execute(
      `INSERT INTO student_callback_requests (callback_code, student_id, branch_id, phone, preferred_time, reason, status) VALUES
       ('CB-101', ?, ?, '+91 97400 77889', 'Today, 4:00 PM - 6:00 PM', 'Requested 5-day extension for Installment 2', 'Open'),
       ('CB-102', ?, ?, '+91 99201 55667', 'Tomorrow, 11:00 AM', 'NEFT bank transfer confirmation check', 'Open'),
       ('CB-103', ?, ?, '+91 98220 33441', 'Today, 2:30 PM', 'Clarification on scholarship concession amount', 'Resolved')`,
      [
        stuIdMap['STU-2026-003'], bMap['Bangalore'],
        stuIdMap['STU-2026-005'], bMap['Mumbai'],
        stuIdMap['STU-2026-004'], bMap['Pune Main'],
      ]
    );

    // 6. Employees, Salary Structures, Attendance, Advances, Payroll Runs
    const empDefs = [
      { code: 'EMP-101', uid: uMap['USR-05'], name: 'Prof. Siddharth Gokhale', email: 'siddharth.trainer@apexacademy.edu', desig: 'Lead Full Stack Trainer', type: 'Trainer', branch: 'Pune Main', bank: 'HDFC Bank', acct: 'HDFC **** 4821', basic: 55000, hra: 8000, conv: 2000, spec: 2000, bonus: 5000, pf: 1800, tds: 1200, pt: 200, unpaid: 0, adv: 0, status: 'Paid', paidDate: '2026-11-30', ref: 'NEFT-SAL-88201' },
      { code: 'EMP-102', uid: null, name: 'Meera Krishnan', email: 'meera.k@apexacademy.edu', desig: 'AI & Data Science Mentor', type: 'Trainer', branch: 'Bangalore', bank: 'ICICI Bank', acct: 'ICICI **** 9104', basic: 62000, hra: 10000, conv: 2000, spec: 2000, bonus: 4000, pf: 1800, tds: 1600, pt: 200, unpaid: 1, adv: 0, status: 'Paid', paidDate: '2026-11-30', ref: 'NEFT-SAL-88202' },
      { code: 'EMP-103', uid: uMap['USR-02'], name: 'Rajeshwari Patil', email: 'accounts@apexacademy.edu', desig: 'Senior Branch Accountant', type: 'Accountant', branch: 'Pune Main', bank: 'SBI', acct: 'SBI **** 3372', basic: 42000, hra: 5000, conv: 1500, spec: 1500, bonus: 2500, pf: 1200, tds: 700, pt: 200, unpaid: 0, adv: 5000, status: 'Pending', paidDate: null, ref: null },
      { code: 'EMP-104', uid: null, name: 'Karan Malhotra', email: 'karan.m@apexacademy.edu', desig: 'Cloud & DevOps Instructor', type: 'Trainer', branch: 'Mumbai', bank: 'AXIS Bank', acct: 'AXIS **** 7740', basic: 58000, hra: 7000, conv: 2000, spec: 2000, bonus: 3000, pf: 1800, tds: 1100, pt: 200, unpaid: 1, adv: 0, status: 'Pending', paidDate: null, ref: null },
      { code: 'EMP-105', uid: null, name: 'Neha Kulkarni', email: 'neha.k@apexacademy.edu', desig: 'Student Counselor & Admin', type: 'Staff', branch: 'Mumbai', bank: 'HDFC Bank', acct: 'HDFC **** 6155', basic: 30000, hra: 4000, conv: 1000, spec: 1000, bonus: 1500, pf: 1000, tds: 300, pt: 200, unpaid: 0, adv: 2000, status: 'Paid', paidDate: '2026-11-30', ref: 'NEFT-SAL-88203' },
      { code: 'EMP-106', uid: null, name: 'Arjun Shetty', email: 'arjun.s@apexacademy.edu', desig: 'Lab Coordinator', type: 'Staff', branch: 'Bangalore', bank: 'Kotak Bank', acct: 'KOTAK **** 2289', basic: 28000, hra: 3000, conv: 1000, spec: 1000, bonus: 1000, pf: 800, tds: 200, pt: 200, unpaid: 0.5, adv: 0, status: 'Pending', paidDate: null, ref: null },
    ];

    const empIdMap = {};
    for (const e of empDefs) {
      const [eRes] = await conn.execute(
        `INSERT INTO employees (emp_code, user_id, name, email, designation, employee_type, branch_id, bank_name, bank_account_masked, joining_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '2025-04-01')`,
        [e.code, e.uid, e.name, e.email, e.desig, e.type, bMap[e.branch], e.bank, e.acct]
      );
      const empId = eRes.insertId;
      empIdMap[e.code] = empId;

      await conn.execute(
        `INSERT INTO employee_salary_structures (employee_id, basic_salary, hra_allowance, conveyance_allowance, special_allowance, pf_deduction, tds_deduction, professional_tax, default_bonus, effective_from)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '2026-04-01')`,
        [empId, e.basic, e.hra, e.conv, e.spec, e.pf, e.tds, e.pt, e.bonus]
      );

      await conn.execute(
        `INSERT INTO employee_attendance_monthly (employee_id, period_year, period_month, working_days, present_days, approved_paid_leaves, unpaid_leaves)
         VALUES (?, 2026, 11, 26.00, ?, 1.00, ?)`,
        [empId, 25 - e.unpaid, e.unpaid]
      );

      if (e.adv > 0) {
        await conn.execute(
          `INSERT INTO salary_advances (advance_code, employee_id, branch_id, principal_amount, monthly_emi, remaining_balance, issued_date, reason, status, issued_by)
           VALUES (?, ?, ?, ?, ?, ?, '2026-10-15', 'Staff Festival Advance', 'Active', ?)`,
          [`ADV-${e.code}`, empId, bMap[e.branch], e.adv * 3, e.adv, e.status === 'Paid' ? e.adv : e.adv * 2, uMap['USR-01']]
        );
      }

      const allowances = e.hra + e.conv + e.spec;
      const gross = e.basic + allowances + e.bonus;
      const stdDed = e.pf + e.tds + e.pt;
      const leaveDed = e.unpaid === 1 ? (e.code === 'EMP-102' ? 2000 : 1500) : e.unpaid === 0.5 ? 500 : 0;
      const net = gross - stdDed - leaveDed - e.adv;

      let ledgerId = null;
      if (e.status === 'Paid') {
        const txnCode = `TXN-${txnSeq++}`;
        const [tRes] = await conn.execute(
          `INSERT INTO financial_transactions (txn_code, txn_date, txn_type, direction, branch_id, party_name, entity_type, entity_id, amount, payment_mode, reference_no, status, is_verified, verified_by, verified_at, created_by)
           VALUES (?, ?, 'Salary', 'OUTFLOW', ?, ?, 'payroll_run', 0, ?, 'Bank Transfer', ?, 'Successful', 1, ?, NOW(), ?)`,
          [txnCode, e.paidDate, bMap[e.branch], e.name, net, e.ref, uMap['USR-02'], uMap['USR-02']]
        );
        ledgerId = tRes.insertId;
      }

      const [prRes] = await conn.execute(
        `INSERT INTO payroll_runs (payroll_code, employee_id, branch_id, period_year, period_month, working_days, payable_days, unpaid_leaves, basic_salary, allowances, bonuses, gross_salary, standard_deductions, leave_deduction, advance_recovery, net_payable, status, paid_date, payment_mode, payment_ref, ledger_transaction_id, generated_by, paid_by)
         VALUES (?, ?, ?, 2026, 11, 26.00, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `PAY-202611-${e.code}`, empId, bMap[e.branch], 26 - e.unpaid, e.unpaid,
          e.basic, allowances, e.bonus, gross, stdDed, leaveDed, e.adv, net,
          e.status, e.paidDate, e.status === 'Paid' ? 'Bank Transfer' : null, e.ref,
          ledgerId, uMap['USR-02'], e.status === 'Paid' ? uMap['USR-02'] : null
        ]
      );
      if (ledgerId) {
        await conn.execute('UPDATE financial_transactions SET entity_id = ? WHERE id = ?', [prRes.insertId, ledgerId]);
      }
    }

    // 7. Branch Expenses
    const expDefs = [
      { code: 'EXP-301', branch: 'Pune Main', cat: 'Infrastructure', vendor: 'TechEdge AV Solutions', desc: 'Classroom Smartboard & Projector Upgrade', amt: 48000, date: '2026-11-18', status: 'Paid', mode: 'Bank Transfer', ref: 'RTGS-449012', file: 'INV-TE-8821.pdf' },
      { code: 'EXP-302', branch: 'Mumbai', cat: 'Utilities', vendor: 'Adani Electricity Mumbai', desc: 'Monthly Electricity & AC Power Bill', amt: 32500, date: '2026-11-24', status: 'Approved', mode: 'Online', ref: null, file: 'ELEC-MUM-NOV.pdf' },
      { code: 'EXP-303', branch: 'Bangalore', cat: 'Internet', vendor: 'ACT Enterprise', desc: '1 Gbps Leased Fiber Line (Lab & Campus)', amt: 14500, date: '2026-11-26', status: 'Paid', mode: 'UPI', ref: 'UPI-633910421', file: 'ACT-BLR-1126.pdf' },
      { code: 'EXP-304', branch: 'Pune Main', cat: 'Marketing', vendor: 'GrowthPulse Media', desc: 'Winter Bootcamp Meta & Google Ads', amt: 28000, date: '2026-11-29', status: 'Pending', mode: 'Online', ref: null, file: 'GPM-ADV-402.pdf' },
      { code: 'EXP-305', branch: 'Mumbai', cat: 'Maintenance', vendor: 'PowerCare Services', desc: 'Server Rack Cooling & UPS Battery Service', amt: 19200, date: '2026-12-01', status: 'Pending', mode: 'Cash', ref: null, file: 'PCS-2219.jpg' },
      { code: 'EXP-306', branch: 'Bangalore', cat: 'Stationery', vendor: 'PrintCraft Bangalore', desc: 'Printed Workbooks & Welcome Kits (60 Students)', amt: 16800, date: '2026-11-15', status: 'Rejected', mode: 'UPI', ref: null, file: 'PC-901.pdf' },
      { code: 'EXP-307', branch: 'Pune Main', cat: 'Transportation', vendor: 'Deccan Travels', desc: 'Industrial Visit Bus Hire (Hinjewadi IT Park)', amt: 12400, date: '2026-11-22', status: 'Paid', mode: 'UPI', ref: 'UPI-DT-774', file: 'DT-774.pdf' },
    ];

    const expIdMap = {};
    for (const ex of expDefs) {
      let ledgerId = null;
      if (ex.status === 'Paid') {
        const txnCode = `TXN-${txnSeq++}`;
        const [tRes] = await conn.execute(
          `INSERT INTO financial_transactions (txn_code, txn_date, txn_type, direction, branch_id, party_name, entity_type, entity_id, amount, payment_mode, reference_no, status, is_verified, verified_by, verified_at, created_by)
           VALUES (?, ?, 'Expense', 'OUTFLOW', ?, ?, 'branch_expense', 0, ?, ?, ?, 'Successful', 1, ?, NOW(), ?)`,
          [txnCode, ex.date, bMap[ex.branch], `${ex.vendor} (${ex.cat})`, ex.amt, ex.mode, ex.ref, uMap['USR-02'], uMap['USR-02']]
        );
        ledgerId = tRes.insertId;
      }

      const [exRes] = await conn.execute(
        `INSERT INTO branch_expenses (expense_code, branch_id, category, vendor_name, description, amount, expense_date, payment_mode, status, payment_ref, paid_date, bill_file_name, submitted_by, approved_by, approved_at, ledger_transaction_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ex.code, bMap[ex.branch], ex.cat, ex.vendor, ex.desc, ex.amt, ex.date, ex.mode, ex.status,
          ex.ref, ex.status === 'Paid' ? ex.date : null, ex.file, uMap['USR-02'],
          ['Approved', 'Paid'].includes(ex.status) ? uMap['USR-01'] : null,
          ['Approved', 'Paid'].includes(ex.status) ? new Date() : null,
          ledgerId,
        ]
      );
      expIdMap[ex.code] = exRes.insertId;
      if (ledgerId) {
        await conn.execute('UPDATE financial_transactions SET entity_id = ? WHERE id = ?', [exRes.insertId, ledgerId]);
      }
    }

    // 8. Branch Budgets & Categories (Nov & Dec 2026)
    const budgetDefs = [
      {
        code: 'BUD-PNQ-202611', branch: 'Pune Main', month: 11, total: 110000,
        cats: { Infrastructure: 45000, Marketing: 30000, Utilities: 12000, Internet: 8000, Transportation: 15000 }
      },
      {
        code: 'BUD-MUM-202611', branch: 'Mumbai', month: 11, total: 100000,
        cats: { Utilities: 32000, Maintenance: 22000, Marketing: 25000, Internet: 10000, Stationery: 11000 }
      },
      {
        code: 'BUD-BLR-202611', branch: 'Bangalore', month: 11, total: 75000,
        cats: { Internet: 20000, Stationery: 15000, Marketing: 22000, Utilities: 10000, Miscellaneous: 8000 }
      },
      {
        code: 'BUD-PNQ-202612', branch: 'Pune Main', month: 12, total: 120000,
        cats: { Infrastructure: 50000, Marketing: 35000, Utilities: 15000, Internet: 8000, Transportation: 12000 }
      },
      {
        code: 'BUD-MUM-202612', branch: 'Mumbai', month: 12, total: 105000,
        cats: { Utilities: 35000, Maintenance: 25000, Marketing: 25000, Internet: 10000, Stationery: 10000 }
      },
      {
        code: 'BUD-BLR-202612', branch: 'Bangalore', month: 12, total: 80000,
        cats: { Internet: 20000, Stationery: 18000, Marketing: 22000, Utilities: 12000, Miscellaneous: 8000 }
      },
    ];

    let pnqNovBudgetId = null;
    for (const bd of budgetDefs) {
      const [bRes] = await conn.execute(
        `INSERT INTO branch_budgets (budget_code, branch_id, period_type, fiscal_year, period_month, total_allocated, status, created_by)
         VALUES (?, ?, 'Monthly', 2026, ?, ?, 'Active', ?)`,
        [bd.code, bMap[bd.branch], bd.month, bd.total, uMap['USR-01']]
      );
      if (bd.code === 'BUD-PNQ-202611') pnqNovBudgetId = bRes.insertId;
      for (const [cat, amt] of Object.entries(bd.cats)) {
        await conn.execute(
          `INSERT INTO branch_budget_categories (budget_id, category, allocated_amount, alert_threshold_pct) VALUES (?, ?, ?, 85)`,
          [bRes.insertId, cat, amt]
        );
      }
    }

    // Budget Revision Request
    const [revRes] = await conn.execute(
      `INSERT INTO budget_revision_requests (revision_code, budget_id, branch_id, category, requested_increase, reason, status, requested_by)
       VALUES ('REV-101', ?, ?, 'Infrastructure', 15000.00, 'Requested due to smartboard installation overrun', 'Pending', ?)`,
      [pnqNovBudgetId, bMap['Pune Main'], uMap['USR-02']]
    );

    // 9. Unified Approval Requests
    await conn.execute(
      `INSERT INTO approval_requests (approval_code, request_type, entity_type, entity_id, branch_id, title, details, amount, status, requested_by) VALUES
       ('APR-701', 'Branch Expense', 'branch_expense', ?, ?, 'Winter Bootcamp Meta & Google Ads', 'Expense ID EXP-304 | Invoice GPM-ADV-402.pdf attached', 28000.00, 'Pending', ?),
       ('APR-702', 'Branch Expense', 'branch_expense', ?, ?, 'Server Rack Cooling & UPS Battery Service', 'Expense ID EXP-305 | Receipt PCS-2219.jpg attached', 19200.00, 'Pending', ?),
       ('APR-704', 'Budget Revision', 'budget_revision', ?, ?, 'Increase Infrastructure Cap (+₹15,000)', 'Requested due to smartboard installation overrun', 15000.00, 'Pending', ?)`,
      [
        expIdMap['EXP-304'], bMap['Pune Main'], uMap['USR-02'],
        expIdMap['EXP-305'], bMap['Mumbai'], uMap['USR-02'],
        revRes.insertId, bMap['Pune Main'], uMap['USR-02'],
      ]
    );

    // 10. Audit Logs, Findings, Notifications
    await conn.execute(
      `INSERT INTO financial_audit_logs (log_code, actor_id, actor_name, actor_role, action, entity_type, entity_id, branch_id, audit_flag, attachment_ref) VALUES
       ('AUD-401', ?, 'Rajeshwari Patil', 'Accountant', 'UPDATE', 'payroll_run', 'PAY-202611-EMP-104', ?, 'Normal', 'PAY-NOV-104.pdf'),
       ('AUD-402', ?, 'Soham Deshpande', 'Super Admin', 'APPROVE', 'payroll_run', 'EMP-101, EMP-102, EMP-105', NULL, 'Normal', 'NEFT-BATCH-NOV26.pdf'),
       ('AUD-403', ?, 'Rajeshwari Patil', 'Accountant', 'CREATE', 'branch_expense', 'EXP-305', ?, 'Missing Bill', 'PCS-2219.jpg')`,
      [uMap['USR-02'], bMap['Mumbai'], uMap['USR-01'], uMap['USR-02'], bMap['Mumbai']]
    );

    await conn.execute(
      `INSERT INTO notifications (target_role, branch_id, alert_type, severity, title, message) VALUES
       ('Accountant', ?, 'BUDGET_OVERRUN', 'critical', 'Infrastructure Budget Overrun (Pune Main)', 'Pune Main Infrastructure actual spend ₹48,000 exceeded ₹45,000 cap (107%).'),
       ('Accountant', ?, 'OVERDUE_ESCALATION', 'warning', 'Overdue Fee Escalation (Bangalore)', 'Rohan Nair (STU-2026-003) has ₹35,000 overdue since 28 Nov 2026.'),
       ('Super Admin', NULL, 'AUDIT_ALERT', 'info', '3 Pending Approvals Awaiting Review', 'Branch expenses and budget revision requests require action in Approvals Queue.')`,
      [bMap['Pune Main'], bMap['Bangalore']]
    );

    // 11. CA Profile & Historical Monthly Submissions
    const [caRes] = await conn.execute(
      `INSERT INTO ca_profiles (ca_name, firm_name, firm_reg_no, email, backup_email, phone, schedule_day_of_month, schedule_time, auto_collect_enabled, updated_by)
       VALUES ('CA Arvind Deshpande', 'CA Arvind Deshpande & Associates', 'FRN-114920W', 'audit.desk@deshpandeca.in', 'arvind@deshpandeca.in', '+91 98225 60900', 5, '09:00:00', 1, ?)`,
      [uMap['USR-01']]
    );

    const checklistOct = JSON.stringify([
      { id: 'CHK-1', branch: 'Pune Main', item: 'Student Fee Register & GST Summary', ready: true },
      { id: 'CHK-2', branch: 'Mumbai', item: 'Fee Ledger & TDS Deduction Sheet', ready: true },
      { id: 'CHK-3', branch: 'Bangalore', item: 'Payroll & PF Compliance Sheet', ready: true },
      { id: 'CHK-4', branch: 'All Branches', item: 'Consolidated Trial Balance', ready: true },
    ]);

    const summaryOct = JSON.stringify({
      totalFeeIncome: 205000,
      totalPayrollCost: 225400,
      totalBranchExpenses: 62000,
      netSurplus: -82400,
      transactionCount: 14,
    });

    await conn.execute(
      `INSERT INTO ca_monthly_submissions (submission_code, ca_profile_id, period_year, period_month, period_label, summary_json, checklist_json, verification_status, verified_by, verified_at, delivery_status, submitted_by, submitted_at, ca_acknowledged, ca_acknowledged_at, ca_feedback_notes)
       VALUES
       ('CA-SUB-2026-10', ?, 2026, 10, 'October 2026', ?, ?, 'Verified & Approved for CA', ?, '2026-11-05 08:45:00', 'Delivered', ?, '2026-11-05 09:02:00', 1, '2026-11-11 14:20:00', 'Verified & GST GSTR-1 filed on 11 Nov'),
       ('CA-SUB-2026-09', ?, 2026, 9, 'September 2026', ?, ?, 'Verified & Approved for CA', ?, '2026-10-05 08:30:00', 'Delivered', ?, '2026-10-05 09:00:00', 1, '2026-10-09 11:15:00', 'Q2 Audit notes cleared')`,
      [
        caRes.insertId, summaryOct, checklistOct, uMap['USR-02'], uMap['USR-02'],
        caRes.insertId, summaryOct, checklistOct, uMap['USR-01'], uMap['USR-01'],
      ]
    );
  });

  console.log('Seed completed successfully.');
  return { seeded: true };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exit(1);
    });
}
