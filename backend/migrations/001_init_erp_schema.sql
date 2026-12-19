-- ============================================================================
-- Streamline Tech Academy ERP - Python + MySQL 8.0 Schema
-- Branches: Pune, Nashik, Bangalore
-- Includes: Auth/RBAC, Accountant Branch Isolation, Fees, WhatsApp Reminders,
--           Payroll, Expenses, Ledger, CA Details Approval, Branch Access Grants
-- Note: Budget & Planning and Student Reminder Consent Preferences excluded.
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS schema_migrations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL UNIQUE,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 1. Branches, Users & RBAC / Branch Scoping
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS branches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL UNIQUE,
  city VARCHAR(80) NOT NULL,
  manager_name VARCHAR(120) NULL,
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
  role ENUM('Super Admin', 'Accountant', 'Branch Owner', 'Trainer', 'Student', 'CA') NOT NULL,
  primary_branch_id INT NULL,
  auth_provider ENUM('Email', 'Google') NOT NULL DEFAULT 'Email',
  two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0,
  two_factor_method ENUM('Authenticator App', 'Email OTP') NOT NULL DEFAULT 'Email OTP',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_branch (primary_branch_id),
  CONSTRAINT fk_users_primary_branch FOREIGN KEY (primary_branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Branches assigned to Accountants (and primary/extra branches for users)
CREATE TABLE IF NOT EXISTS user_branches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  branch_id INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_branch (user_id, branch_id),
  CONSTRAINT fk_ub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ub_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Courses, Students & Fee Management
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS courses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  course_code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  duration VARCHAR(60) NOT NULL,
  tuition_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (tuition_fee >= 0),
  lab_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (lab_fee >= 0),
  exam_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (exam_fee >= 0),
  total_fee DECIMAL(12,2) GENERATED ALWAYS AS (tuition_fee + lab_fee + exam_fee) STORED,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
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
  total_fee DECIMAL(12,2) NOT NULL CHECK (total_fee >= 0),
  concession DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (concession >= 0),
  paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (paid_amount >= 0),
  fee_status ENUM('Paid', 'Partial', 'Pending', 'Overdue') NOT NULL DEFAULT 'Pending',
  enrollment_date DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_stu_branch (branch_id),
  INDEX idx_stu_status (fee_status),
  CONSTRAINT fk_stu_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_stu_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_stu_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_installments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  installment_no INT NOT NULL,
  label VARCHAR(120) NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (paid_amount >= 0),
  due_date DATE NOT NULL,
  paid_date DATE NULL,
  receipt_no VARCHAR(40) NULL,
  payment_mode ENUM('Cash', 'UPI', 'Bank Transfer', 'Online') NULL,
  status ENUM('Pending', 'Partial', 'Paid', 'Overdue') NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_inst_stu (student_id),
  INDEX idx_inst_due (due_date, status),
  CONSTRAINT fk_inst_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fee_payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  receipt_no VARCHAR(40) NOT NULL UNIQUE,
  student_id INT NOT NULL,
  installment_id INT NULL,
  branch_id INT NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  payment_type ENUM('Online', 'Offline', 'Refund') NOT NULL DEFAULT 'Online',
  payment_mode ENUM('Cash', 'UPI', 'Bank Transfer', 'Online') NOT NULL,
  reference_no VARCHAR(100) NOT NULL UNIQUE,
  payment_date DATE NOT NULL,
  notes VARCHAR(255) NULL,
  recorded_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fp_branch (branch_id, payment_date),
  CONSTRAINT fk_fp_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fp_inst FOREIGN KEY (installment_id) REFERENCES student_installments(id) ON DELETE SET NULL,
  CONSTRAINT fk_fp_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fp_user FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. WhatsApp & SMS Fee Reminder Automation (No Student Consent table)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reminder_rules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rule_code VARCHAR(30) NOT NULL UNIQUE,
  trigger_type ENUM('BEFORE_DUE', 'ON_DUE', 'AFTER_DUE', 'PAYMENT_RECEIVED', 'MESSAGE_RETRY') NOT NULL UNIQUE,
  trigger_label VARCHAR(120) NOT NULL,
  action_label VARCHAR(120) NOT NULL,
  channel ENUM('SMS', 'WhatsApp', 'WhatsApp + Email', 'System', 'WhatsApp Retry') NOT NULL,
  days_offset INT NOT NULL DEFAULT 0,
  description VARCHAR(255) NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  sent_count INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reminder_dispatch_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  log_code VARCHAR(40) NOT NULL UNIQUE,
  rule_id INT NULL,
  student_id INT NULL,
  branch_id INT NOT NULL,
  channel ENUM('SMS', 'WhatsApp', 'Email') NOT NULL,
  recipient VARCHAR(150) NOT NULL,
  rule_label VARCHAR(140) NOT NULL,
  message_content TEXT NOT NULL,
  status ENUM('Queued', 'Delivered', 'Failed') NOT NULL,
  provider_name VARCHAR(60) NOT NULL,
  provider_ref VARCHAR(120) NULL,
  error_message VARCHAR(255) NULL,
  dispatched_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_rdl_branch (branch_id, status),
  CONSTRAINT fk_rdl_rule FOREIGN KEY (rule_id) REFERENCES reminder_rules(id) ON DELETE SET NULL,
  CONSTRAINT fk_rdl_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL,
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
  status ENUM('Open', 'Resolved') NOT NULL DEFAULT 'Open',
  resolved_by INT NULL,
  resolved_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_scr_branch (branch_id, status),
  CONSTRAINT fk_scr_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_scr_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_scr_user FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Employees, Payroll & Branch Expenses
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS employees (
  id INT AUTO_INCREMENT PRIMARY KEY,
  emp_code VARCHAR(30) NOT NULL UNIQUE,
  user_id INT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  designation VARCHAR(120) NOT NULL,
  branch_id INT NOT NULL,
  bank_account_masked VARCHAR(40) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_emp_branch (branch_id),
  CONSTRAINT fk_emp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_emp_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payroll_runs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  payroll_code VARCHAR(40) NOT NULL UNIQUE,
  employee_id INT NOT NULL,
  branch_id INT NOT NULL,
  period_label VARCHAR(20) NOT NULL,
  basic_salary DECIMAL(12,2) NOT NULL CHECK (basic_salary >= 0),
  allowances DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (allowances >= 0),
  bonuses DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (bonuses >= 0),
  deductions DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (deductions >= 0),
  leave_deduction DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (leave_deduction >= 0),
  salary_advance DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (salary_advance >= 0),
  net_payable DECIMAL(12,2) GENERATED ALWAYS AS (basic_salary + allowances + bonuses - deductions - leave_deduction - salary_advance) STORED,
  status ENUM('Pending', 'Paid') NOT NULL DEFAULT 'Pending',
  paid_date DATE NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_pr_branch (branch_id, status),
  CONSTRAINT fk_pr_emp FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_pr_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
  receipt_name VARCHAR(255) NULL,
  submitted_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_be_branch (branch_id, expense_date, status),
  CONSTRAINT fk_be_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_be_user FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Central Transaction Ledger
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS financial_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  txn_code VARCHAR(40) NOT NULL UNIQUE,
  txn_date DATE NOT NULL,
  txn_type ENUM('Fee', 'Salary', 'Expense', 'Refund') NOT NULL,
  branch_id INT NOT NULL,
  party_name VARCHAR(180) NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  payment_mode ENUM('Cash', 'UPI', 'Bank Transfer', 'Online') NOT NULL,
  reference_no VARCHAR(100) NOT NULL,
  status ENUM('Completed', 'Pending', 'Failed', 'Flagged Duplicate') NOT NULL DEFAULT 'Completed',
  created_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ft_branch_date (branch_id, txn_date, txn_type),
  CONSTRAINT fk_ft_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ft_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. CA Details (with Super Admin Approval), CA Submissions, Branch Access Grants
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ca_details (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ca_code VARCHAR(30) NOT NULL UNIQUE,
  user_id INT NULL,
  name VARCHAR(150) NOT NULL,
  firm_name VARCHAR(150) NOT NULL,
  reg_number VARCHAR(80) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  branch_id INT NULL,
  notes VARCHAR(255) NULL,
  status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  requested_by INT NOT NULL,
  reviewed_by INT NULL,
  review_remark VARCHAR(255) NULL,
  reviewed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_ca_status (status),
  INDEX idx_ca_branch (branch_id),
  CONSTRAINT fk_ca_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_ca_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_ca_req FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ca_rev FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ca_monthly_submissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  submission_code VARCHAR(30) NOT NULL UNIQUE,
  ca_id INT NOT NULL,
  branch_id INT NULL,
  period_label VARCHAR(40) NOT NULL,
  remarks VARCHAR(255) NULL,
  delivery_status ENUM('Ready to Send', 'Sent', 'Failed', 'CA Acknowledged') NOT NULL DEFAULT 'Sent',
  submitted_by INT NOT NULL,
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_cms_ca (ca_id),
  CONSTRAINT fk_cms_ca FOREIGN KEY (ca_id) REFERENCES ca_details(id) ON DELETE RESTRICT,
  CONSTRAINT fk_cms_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_cms_user FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS branch_access_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_code VARCHAR(30) NOT NULL UNIQUE,
  branch_owner_id INT NOT NULL,
  target_branch_id INT NOT NULL,
  reason VARCHAR(255) NULL,
  status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  reviewed_by INT NULL,
  review_remark VARCHAR(255) NULL,
  reviewed_at DATETIME NULL,
  expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_bar_owner_target (branch_owner_id, target_branch_id, status),
  INDEX idx_bar_status (status),
  CONSTRAINT fk_bar_owner FOREIGN KEY (branch_owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_bar_branch FOREIGN KEY (target_branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_bar_rev FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS branch_access_grants (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_owner_id INT NOT NULL,
  branch_id INT NOT NULL,
  request_id INT NULL,
  approved_by INT NOT NULL,
  approved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_owner_branch_grant (branch_owner_id, branch_id),
  CONSTRAINT fk_bag_owner FOREIGN KEY (branch_owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_bag_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_bag_req FOREIGN KEY (request_id) REFERENCES branch_access_requests(id) ON DELETE SET NULL,
  CONSTRAINT fk_bag_app FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Unified Approvals, Audit Trail & Notifications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS approval_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  approval_code VARCHAR(30) NOT NULL UNIQUE,
  request_type ENUM('Branch Expense', 'Salary Run', 'Refund', 'Trainer Claim', 'Leave', 'New CA Details', 'Branch Access Request') NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id INT NOT NULL,
  branch_id INT NULL,
  title VARCHAR(200) NOT NULL,
  details TEXT NULL,
  amount DECIMAL(12,2) NULL,
  status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  requested_by INT NOT NULL,
  reviewed_by INT NULL,
  remarks VARCHAR(255) NULL,
  reviewed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ar_status_type (status, request_type),
  INDEX idx_ar_created (created_at),
  CONSTRAINT fk_ar_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_ar_req FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ar_rev FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS financial_audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  log_code VARCHAR(40) NOT NULL UNIQUE,
  actor_id INT NULL,
  actor_name VARCHAR(120) NOT NULL,
  actor_role VARCHAR(40) NOT NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(60) NOT NULL,
  branch_id INT NULL,
  old_values_json JSON NULL,
  new_values_json JSON NULL,
  audit_flag ENUM('Normal', 'Duplicate Warning', 'Missing Bill', 'Access Control') NOT NULL DEFAULT 'Normal',
  attachment_ref VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fal_created (created_at),
  INDEX idx_fal_branch (branch_id),
  CONSTRAINT fk_fal_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_fal_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  target_role VARCHAR(40) NULL,
  branch_id INT NULL,
  alert_type VARCHAR(60) NOT NULL,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user (user_id, is_read),
  INDEX idx_notif_role (target_role, is_read),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
