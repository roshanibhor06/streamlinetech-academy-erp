-- ============================================================================
-- Streamline Tech Academy ERP - Accountant & Financial Management Module
-- Migration 001: Normalized MySQL 8.0 Schema (UTF8MB4, DECIMAL(12,2), ACID FKs)
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 0. Migration Tracking
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS schema_migrations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL UNIQUE,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 1. Organization, Auth & RBAC Core
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS branches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL UNIQUE,
  city VARCHAR(80) NOT NULL,
  address VARCHAR(255) NULL,
  phone VARCHAR(30) NULL,
  email VARCHAR(150) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,
  role ENUM('Super Admin', 'Accountant', 'Branch Owner', 'Student', 'Trainer', 'Company') NOT NULL,
  primary_branch_id INT NULL,
  auth_provider ENUM('Email', 'Google') NOT NULL DEFAULT 'Email',
  two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0,
  two_factor_method ENUM('Authenticator App', 'Email OTP') NOT NULL DEFAULT 'Email OTP',
  totp_secret VARCHAR(128) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_branch (primary_branch_id),
  CONSTRAINT fk_users_primary_branch FOREIGN KEY (primary_branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_branches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  branch_id INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_branch (user_id, branch_id),
  CONSTRAINT fk_ub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ub_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS courses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  course_code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  duration VARCHAR(60) NOT NULL,
  description TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS course_fee_structures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  course_id INT NOT NULL,
  branch_id INT NULL,
  tuition_fee DECIMAL(12,2) NOT NULL CHECK (tuition_fee >= 0),
  registration_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (registration_fee >= 0),
  exam_material_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (exam_material_fee >= 0),
  total_fee DECIMAL(12,2) GENERATED ALWAYS AS (tuition_fee + registration_fee + exam_material_fee) STORED,
  default_installments_count TINYINT NOT NULL DEFAULT 3 CHECK (default_installments_count >= 1),
  installment_template_json JSON NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_course_branch_fee (course_id, branch_id),
  CONSTRAINT fk_cfs_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  CONSTRAINT fk_cfs_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_code VARCHAR(30) NOT NULL UNIQUE,
  user_id INT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  branch_id INT NOT NULL,
  course_id INT NOT NULL,
  enrollment_date DATE NOT NULL,
  status ENUM('Active', 'Completed', 'Withdrawn', 'Suspended') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_students_branch (branch_id),
  INDEX idx_students_course (course_id),
  INDEX idx_students_email (email),
  CONSTRAINT fk_students_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_students_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_students_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS employees (
  id INT AUTO_INCREMENT PRIMARY KEY,
  emp_code VARCHAR(30) NOT NULL UNIQUE,
  user_id INT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NULL,
  designation VARCHAR(120) NOT NULL,
  employee_type ENUM('Trainer', 'Manager', 'Accountant', 'Staff') NOT NULL DEFAULT 'Staff',
  branch_id INT NOT NULL,
  bank_name VARCHAR(80) NULL,
  bank_account_masked VARCHAR(40) NULL,
  ifsc_code VARCHAR(20) NULL,
  pan_number VARCHAR(20) NULL,
  joining_date DATE NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_employees_branch (branch_id),
  INDEX idx_employees_type (employee_type),
  CONSTRAINT fk_employees_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_employees_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS employee_attendance_monthly (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id INT NOT NULL,
  period_year SMALLINT NOT NULL,
  period_month TINYINT NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  working_days DECIMAL(5,2) NOT NULL DEFAULT 26.00 CHECK (working_days > 0),
  present_days DECIMAL(5,2) NOT NULL DEFAULT 26.00 CHECK (present_days >= 0),
  approved_paid_leaves DECIMAL(5,2) NOT NULL DEFAULT 0.00 CHECK (approved_paid_leaves >= 0),
  unpaid_leaves DECIMAL(5,2) NOT NULL DEFAULT 0.00 CHECK (unpaid_leaves >= 0),
  payable_days DECIMAL(5,2) GENERATED ALWAYS AS (GREATEST(0, present_days + approved_paid_leaves)) STORED,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_emp_att_period (employee_id, period_year, period_month),
  CONSTRAINT fk_eam_emp FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Module 2: Student Fee Management
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_fee_accounts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL UNIQUE,
  course_fee_structure_id INT NULL,
  tuition_fee DECIMAL(12,2) NOT NULL CHECK (tuition_fee >= 0),
  registration_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (registration_fee >= 0),
  exam_material_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (exam_material_fee >= 0),
  override_amount DECIMAL(12,2) NULL,
  total_fee DECIMAL(12,2) NOT NULL CHECK (total_fee >= 0),
  total_concession DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (total_concession >= 0),
  total_paid DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (total_paid >= 0),
  total_refunded DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (total_refunded >= 0),
  fee_status ENUM('Paid', 'Partial', 'Pending', 'Overdue') NOT NULL DEFAULT 'Pending',
  remarks VARCHAR(255) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_sfa_status (fee_status),
  CONSTRAINT fk_sfa_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_sfa_cfs FOREIGN KEY (course_fee_structure_id) REFERENCES course_fee_structures(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_installments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_fee_account_id INT NOT NULL,
  student_id INT NOT NULL,
  installment_no INT NOT NULL,
  label VARCHAR(120) NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (paid_amount >= 0),
  due_date DATE NOT NULL,
  paid_date DATE NULL,
  status ENUM('Pending', 'Partial', 'Paid', 'Overdue') NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_inst_due_status (due_date, status),
  INDEX idx_inst_student (student_id),
  CONSTRAINT fk_inst_sfa FOREIGN KEY (student_fee_account_id) REFERENCES student_fee_accounts(id) ON DELETE CASCADE,
  CONSTRAINT fk_inst_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fee_payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  receipt_no VARCHAR(40) NOT NULL UNIQUE,
  student_id INT NOT NULL,
  installment_id INT NULL,
  branch_id INT NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  payment_channel ENUM('Online', 'Offline') NOT NULL DEFAULT 'Online',
  payment_mode ENUM('Cash', 'UPI', 'Bank Transfer', 'Online') NOT NULL,
  reference_no VARCHAR(100) NOT NULL UNIQUE,
  payment_date DATE NOT NULL,
  notes VARCHAR(255) NULL,
  recorded_by INT NOT NULL,
  ledger_transaction_id INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fp_student_date (student_id, payment_date),
  INDEX idx_fp_branch (branch_id),
  CONSTRAINT fk_fp_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fp_inst FOREIGN KEY (installment_id) REFERENCES student_installments(id) ON DELETE SET NULL,
  CONSTRAINT fk_fp_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fp_user FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fee_concessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  concession_code VARCHAR(30) NOT NULL UNIQUE,
  student_id INT NOT NULL,
  branch_id INT NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  reason VARCHAR(255) NOT NULL,
  status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  requested_by INT NOT NULL,
  approved_by INT NULL,
  approved_at DATETIME NULL,
  applied TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fc_student (student_id),
  INDEX idx_fc_status (status),
  CONSTRAINT fk_fc_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_fc_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fc_req_user FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fc_app_user FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fee_refunds (
  id INT AUTO_INCREMENT PRIMARY KEY,
  refund_code VARCHAR(30) NOT NULL UNIQUE,
  student_id INT NOT NULL,
  branch_id INT NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  adjustment_type ENUM('Refund', 'Credit Adjustment') NOT NULL DEFAULT 'Refund',
  payment_mode ENUM('Cash', 'UPI', 'Bank Transfer', 'Online') NOT NULL DEFAULT 'Bank Transfer',
  reference_no VARCHAR(100) NULL,
  reason VARCHAR(255) NOT NULL,
  status ENUM('Pending', 'Approved', 'Rejected', 'Processed') NOT NULL DEFAULT 'Pending',
  requested_by INT NOT NULL,
  approved_by INT NULL,
  processed_at DATETIME NULL,
  ledger_transaction_id INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fr_student (student_id),
  INDEX idx_fr_status (status),
  CONSTRAINT fk_fr_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_fr_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fr_req_user FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fr_app_user FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Module 3: AI Fee Reminder & Follow-up Automation
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reminder_rules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rule_code VARCHAR(30) NOT NULL UNIQUE,
  trigger_type ENUM('BEFORE_DUE', 'ON_DUE', 'AFTER_DUE', 'PAYMENT_RECEIVED', 'CALL_RETRY') NOT NULL UNIQUE,
  trigger_label VARCHAR(120) NOT NULL,
  action_label VARCHAR(120) NOT NULL,
  channel ENUM('SMS', 'WhatsApp', 'SMS & WhatsApp', 'AI Voice Call', 'Email', 'WhatsApp + Email', 'System') NOT NULL,
  days_offset INT NOT NULL DEFAULT 0,
  max_retries TINYINT NOT NULL DEFAULT 2,
  retry_delay_minutes INT NOT NULL DEFAULT 240,
  quiet_hours_start TIME NOT NULL DEFAULT '21:00:00',
  quiet_hours_end TIME NOT NULL DEFAULT '08:00:00',
  template_text TEXT NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  sent_count INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_reminder_preferences (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL UNIQUE,
  sms_opt_in TINYINT(1) NOT NULL DEFAULT 1,
  whatsapp_opt_in TINYINT(1) NOT NULL DEFAULT 1,
  voice_call_opt_in TINYINT(1) NOT NULL DEFAULT 1,
  email_opt_in TINYINT(1) NOT NULL DEFAULT 1,
  consent_updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by INT NULL,
  CONSTRAINT fk_srp_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_srp_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reminder_jobs_queue (
  id INT AUTO_INCREMENT PRIMARY KEY,
  job_code VARCHAR(40) NOT NULL UNIQUE,
  rule_id INT NOT NULL,
  student_id INT NOT NULL,
  installment_id INT NOT NULL,
  branch_id INT NOT NULL,
  channel ENUM('SMS', 'WhatsApp', 'AI Voice Call', 'Email') NOT NULL,
  scheduled_for DATETIME NOT NULL,
  attempt_no TINYINT NOT NULL DEFAULT 1,
  max_attempts TINYINT NOT NULL DEFAULT 3,
  personalized_payload TEXT NOT NULL,
  status ENUM('Queued', 'Processing', 'Completed', 'Cancelled', 'Failed') NOT NULL DEFAULT 'Queued',
  cancel_reason VARCHAR(120) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_rjq_sched (status, scheduled_for),
  INDEX idx_rjq_inst (installment_id, status),
  CONSTRAINT fk_rjq_rule FOREIGN KEY (rule_id) REFERENCES reminder_rules(id) ON DELETE CASCADE,
  CONSTRAINT fk_rjq_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_rjq_inst FOREIGN KEY (installment_id) REFERENCES student_installments(id) ON DELETE CASCADE,
  CONSTRAINT fk_rjq_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reminder_dispatch_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  log_code VARCHAR(40) NOT NULL UNIQUE,
  job_id INT NULL,
  rule_id INT NULL,
  student_id INT NOT NULL,
  installment_id INT NULL,
  branch_id INT NOT NULL,
  channel ENUM('SMS', 'WhatsApp', 'AI Voice Call', 'Email') NOT NULL,
  recipient VARCHAR(150) NOT NULL,
  message_content TEXT NOT NULL,
  status ENUM('Queued', 'Delivered', 'Failed', 'Answered', 'Unanswered') NOT NULL,
  provider_name VARCHAR(60) NOT NULL,
  provider_ref VARCHAR(120) NULL,
  error_message VARCHAR(255) NULL,
  is_escalated TINYINT(1) NOT NULL DEFAULT 0,
  dispatched_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_rdl_branch_status (branch_id, status),
  INDEX idx_rdl_student (student_id),
  CONSTRAINT fk_rdl_job FOREIGN KEY (job_id) REFERENCES reminder_jobs_queue(id) ON DELETE SET NULL,
  CONSTRAINT fk_rdl_rule FOREIGN KEY (rule_id) REFERENCES reminder_rules(id) ON DELETE SET NULL,
  CONSTRAINT fk_rdl_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_rdl_inst FOREIGN KEY (installment_id) REFERENCES student_installments(id) ON DELETE SET NULL,
  CONSTRAINT fk_rdl_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_callback_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  callback_code VARCHAR(30) NOT NULL UNIQUE,
  student_id INT NOT NULL,
  branch_id INT NOT NULL,
  phone VARCHAR(30) NOT NULL,
  preferred_time VARCHAR(120) NOT NULL,
  reason VARCHAR(255) NOT NULL,
  status ENUM('Open', 'In Progress', 'Resolved') NOT NULL DEFAULT 'Open',
  assigned_to INT NULL,
  resolution_notes VARCHAR(255) NULL,
  resolved_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_scr_branch_status (branch_id, status),
  CONSTRAINT fk_scr_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_scr_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_scr_user FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Module 4: Employee Salary & Payroll Management
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS employee_salary_structures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id INT NOT NULL UNIQUE,
  basic_salary DECIMAL(12,2) NOT NULL CHECK (basic_salary >= 0),
  hra_allowance DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (hra_allowance >= 0),
  conveyance_allowance DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (conveyance_allowance >= 0),
  special_allowance DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (special_allowance >= 0),
  pf_deduction DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (pf_deduction >= 0),
  tds_deduction DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (tds_deduction >= 0),
  professional_tax DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (professional_tax >= 0),
  default_bonus DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (default_bonus >= 0),
  effective_from DATE NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ess_emp FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS salary_advances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  advance_code VARCHAR(30) NOT NULL UNIQUE,
  employee_id INT NOT NULL,
  branch_id INT NOT NULL,
  principal_amount DECIMAL(12,2) NOT NULL CHECK (principal_amount > 0),
  monthly_emi DECIMAL(12,2) NOT NULL CHECK (monthly_emi > 0),
  remaining_balance DECIMAL(12,2) NOT NULL CHECK (remaining_balance >= 0),
  issued_date DATE NOT NULL,
  reason VARCHAR(255) NULL,
  status ENUM('Active', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Active',
  issued_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sa_emp_status (employee_id, status),
  CONSTRAINT fk_sa_emp FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_sa_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sa_user FOREIGN KEY (issued_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payroll_runs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  payroll_code VARCHAR(40) NOT NULL UNIQUE,
  employee_id INT NOT NULL,
  branch_id INT NOT NULL,
  period_year SMALLINT NOT NULL,
  period_month TINYINT NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  working_days DECIMAL(5,2) NOT NULL DEFAULT 26.00,
  payable_days DECIMAL(5,2) NOT NULL DEFAULT 26.00,
  unpaid_leaves DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  basic_salary DECIMAL(12,2) NOT NULL CHECK (basic_salary >= 0),
  allowances DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (allowances >= 0),
  bonuses DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (bonuses >= 0),
  gross_salary DECIMAL(12,2) NOT NULL CHECK (gross_salary >= 0),
  standard_deductions DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (standard_deductions >= 0),
  leave_deduction DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (leave_deduction >= 0),
  advance_recovery DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (advance_recovery >= 0),
  net_payable DECIMAL(12,2) NOT NULL CHECK (net_payable >= 0),
  status ENUM('Pending', 'Approved', 'Paid') NOT NULL DEFAULT 'Pending',
  paid_date DATE NULL,
  payment_mode ENUM('Bank Transfer', 'Cash', 'UPI', 'Online') NULL,
  payment_ref VARCHAR(100) NULL,
  ledger_transaction_id INT NULL,
  generated_by INT NOT NULL,
  paid_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_payroll_emp_period (employee_id, period_year, period_month),
  INDEX idx_payroll_branch_period (branch_id, period_year, period_month),
  INDEX idx_payroll_status (status),
  CONSTRAINT fk_pr_emp FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT,
  CONSTRAINT fk_pr_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_pr_gen_user FOREIGN KEY (generated_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_pr_paid_user FOREIGN KEY (paid_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Module 5: Branch Expense Management
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS branch_expenses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  expense_code VARCHAR(30) NOT NULL UNIQUE,
  branch_id INT NOT NULL,
  category ENUM('Infrastructure', 'Utilities', 'Internet', 'Maintenance', 'Stationery', 'Marketing', 'Transportation', 'Miscellaneous') NOT NULL,
  vendor_name VARCHAR(150) NOT NULL,
  description VARCHAR(255) NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  expense_date DATE NOT NULL,
  payment_mode ENUM('Cash', 'UPI', 'Bank Transfer', 'Online') NOT NULL DEFAULT 'UPI',
  status ENUM('Pending', 'Approved', 'Rejected', 'Paid') NOT NULL DEFAULT 'Pending',
  payment_ref VARCHAR(100) NULL,
  paid_date DATE NULL,
  bill_file_name VARCHAR(255) NULL,
  bill_file_path VARCHAR(500) NULL,
  bill_mime_type VARCHAR(100) NULL,
  bill_file_size INT NULL,
  submitted_by INT NOT NULL,
  approved_by INT NULL,
  approved_at DATETIME NULL,
  rejection_remarks VARCHAR(255) NULL,
  ledger_transaction_id INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_be_branch_date_status (branch_id, expense_date, status),
  INDEX idx_be_category (category),
  CONSTRAINT fk_be_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_be_sub_user FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_be_app_user FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Module 6: Budget & Financial Planning
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS branch_budgets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  budget_code VARCHAR(30) NOT NULL UNIQUE,
  branch_id INT NOT NULL,
  period_type ENUM('Monthly', 'Yearly') NOT NULL DEFAULT 'Monthly',
  fiscal_year SMALLINT NOT NULL,
  period_month TINYINT NULL CHECK (period_month IS NULL OR period_month BETWEEN 1 AND 12),
  total_allocated DECIMAL(12,2) NOT NULL CHECK (total_allocated >= 0),
  status ENUM('Active', 'Closed') NOT NULL DEFAULT 'Active',
  created_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_budget_branch_period (branch_id, period_type, fiscal_year, period_month),
  CONSTRAINT fk_bb_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bb_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS branch_budget_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  budget_id INT NOT NULL,
  category ENUM('Infrastructure', 'Utilities', 'Internet', 'Maintenance', 'Stationery', 'Marketing', 'Transportation', 'Miscellaneous') NOT NULL,
  allocated_amount DECIMAL(12,2) NOT NULL CHECK (allocated_amount >= 0),
  alert_threshold_pct TINYINT NOT NULL DEFAULT 85 CHECK (alert_threshold_pct BETWEEN 1 AND 100),
  UNIQUE KEY uq_bbc_cat (budget_id, category),
  CONSTRAINT fk_bbc_budget FOREIGN KEY (budget_id) REFERENCES branch_budgets(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS budget_revision_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  revision_code VARCHAR(30) NOT NULL UNIQUE,
  budget_id INT NOT NULL,
  branch_id INT NOT NULL,
  category ENUM('Infrastructure', 'Utilities', 'Internet', 'Maintenance', 'Stationery', 'Marketing', 'Transportation', 'Miscellaneous') NOT NULL,
  requested_increase DECIMAL(12,2) NOT NULL CHECK (requested_increase > 0),
  reason VARCHAR(255) NOT NULL,
  status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  requested_by INT NOT NULL,
  reviewed_by INT NULL,
  review_remarks VARCHAR(255) NULL,
  reviewed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_brr_budget FOREIGN KEY (budget_id) REFERENCES branch_budgets(id) ON DELETE CASCADE,
  CONSTRAINT fk_brr_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_brr_req_user FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_brr_rev_user FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Module 7: Centralized Immutable Transaction & Payment Ledger
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS financial_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  txn_code VARCHAR(40) NOT NULL UNIQUE,
  txn_date DATE NOT NULL,
  txn_type ENUM('Fee', 'Salary', 'Expense', 'Refund') NOT NULL,
  direction ENUM('INFLOW', 'OUTFLOW') NOT NULL,
  branch_id INT NOT NULL,
  party_name VARCHAR(180) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id INT NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  payment_mode ENUM('Cash', 'UPI', 'Bank Transfer', 'Online') NOT NULL,
  reference_no VARCHAR(100) NOT NULL UNIQUE,
  idempotency_key VARCHAR(100) NULL UNIQUE,
  status ENUM('Successful', 'Pending', 'Failed') NOT NULL DEFAULT 'Successful',
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  verified_by INT NULL,
  verified_at DATETIME NULL,
  notes VARCHAR(255) NULL,
  created_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ft_date_branch_type (txn_date, branch_id, txn_type),
  INDEX idx_ft_entity (entity_type, entity_id),
  INDEX idx_ft_status (status),
  CONSTRAINT fk_ft_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ft_ver_user FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_ft_cre_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Module 9: Approvals, Internal Audit, Notifications & Monthly CA Reporting
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS approval_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  approval_code VARCHAR(30) NOT NULL UNIQUE,
  request_type ENUM('Branch Expense', 'Salary Payout', 'Student Refund', 'Student Concession', 'Budget Revision') NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id INT NOT NULL,
  branch_id INT NULL,
  title VARCHAR(200) NOT NULL,
  details TEXT NULL,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  requested_by INT NOT NULL,
  reviewed_by INT NULL,
  remarks VARCHAR(255) NULL,
  reviewed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ar_status_type (status, request_type),
  INDEX idx_ar_branch (branch_id),
  CONSTRAINT fk_ar_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_ar_req_user FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ar_rev_user FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS financial_audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  log_code VARCHAR(40) NOT NULL UNIQUE,
  actor_id INT NULL,
  actor_name VARCHAR(120) NOT NULL,
  actor_role VARCHAR(40) NOT NULL,
  action ENUM('CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT', 'VOID', 'DISPATCH', 'VERIFY') NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(60) NOT NULL,
  branch_id INT NULL,
  old_values_json JSON NULL,
  new_values_json JSON NULL,
  audit_flag ENUM('Normal', 'Duplicate Warning', 'Missing Bill', 'Missing Ledger', 'Correction') NOT NULL DEFAULT 'Normal',
  ip_address VARCHAR(45) NULL,
  attachment_ref VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fal_entity (entity_type, entity_id),
  INDEX idx_fal_created (created_at),
  INDEX idx_fal_branch (branch_id),
  CONSTRAINT fk_fal_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_fal_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_findings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  finding_code VARCHAR(40) NOT NULL UNIQUE,
  check_type ENUM('MISSING_LEDGER', 'DUPLICATE_TXN', 'SUSPICIOUS_DUPLICATE', 'MISSING_BILL', 'SEQUENCE_GAP') NOT NULL,
  severity ENUM('High', 'Medium', 'Low') NOT NULL DEFAULT 'Medium',
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(60) NOT NULL,
  branch_id INT NULL,
  description TEXT NOT NULL,
  status ENUM('Open', 'Resolved', 'Dismissed') NOT NULL DEFAULT 'Open',
  resolution_notes VARCHAR(255) NULL,
  resolved_by INT NULL,
  resolved_at DATETIME NULL,
  detected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_af_status (status, severity),
  CONSTRAINT fk_af_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_af_user FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  target_role VARCHAR(40) NULL,
  branch_id INT NULL,
  alert_type ENUM('BUDGET_OVERRUN', 'OVERDUE_ESCALATION', 'APPROVAL_DECISION', 'CA_EMAIL_FAILED', 'AUDIT_ALERT', 'CALLBACK_REQUEST') NOT NULL,
  severity ENUM('info', 'warning', 'critical') NOT NULL DEFAULT 'warning',
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_role_read (target_role, is_read),
  INDEX idx_notif_user_read (user_id, is_read),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ca_profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ca_name VARCHAR(150) NOT NULL,
  firm_name VARCHAR(150) NOT NULL,
  firm_reg_no VARCHAR(60) NULL,
  email VARCHAR(150) NOT NULL,
  backup_email VARCHAR(150) NULL,
  phone VARCHAR(30) NOT NULL,
  schedule_day_of_month TINYINT NOT NULL DEFAULT 5 CHECK (schedule_day_of_month BETWEEN 1 AND 28),
  schedule_time TIME NOT NULL DEFAULT '09:00:00',
  auto_collect_enabled TINYINT(1) NOT NULL DEFAULT 1,
  updated_by INT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cap_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ca_monthly_submissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  submission_code VARCHAR(30) NOT NULL UNIQUE,
  ca_profile_id INT NOT NULL,
  period_year SMALLINT NOT NULL,
  period_month TINYINT NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  period_label VARCHAR(40) NOT NULL,
  summary_json JSON NOT NULL,
  checklist_json JSON NOT NULL,
  pdf_bundle_path VARCHAR(500) NULL,
  xlsx_bundle_path VARCHAR(500) NULL,
  verification_status ENUM('Draft', 'Verified & Approved for CA') NOT NULL DEFAULT 'Draft',
  verified_by INT NULL,
  verified_at DATETIME NULL,
  delivery_status ENUM('Pending', 'Sent', 'Delivered', 'Failed') NOT NULL DEFAULT 'Pending',
  submitted_by INT NULL,
  submitted_at DATETIME NULL,
  error_diagnostics TEXT NULL,
  ca_acknowledged TINYINT(1) NOT NULL DEFAULT 0,
  ca_acknowledged_at DATETIME NULL,
  ca_feedback_notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ca_period (period_year, period_month),
  CONSTRAINT fk_cms_profile FOREIGN KEY (ca_profile_id) REFERENCES ca_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_cms_ver_user FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_cms_sub_user FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ca_email_delivery_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  submission_id INT NOT NULL,
  attempt_no INT NOT NULL,
  recipient_email VARCHAR(150) NOT NULL,
  cc_email VARCHAR(150) NULL,
  status ENUM('Pending', 'Sent', 'Delivered', 'Failed') NOT NULL,
  smtp_message_id VARCHAR(200) NULL,
  error_message TEXT NULL,
  triggered_by INT NULL,
  is_auto_scheduled TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_cedl_sub (submission_id),
  CONSTRAINT fk_cedl_sub FOREIGN KEY (submission_id) REFERENCES ca_monthly_submissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_cedl_user FOREIGN KEY (triggered_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
