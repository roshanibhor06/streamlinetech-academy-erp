-- ============================================================================
-- Migration 004: Unified ERP Schema Across All 7 Modules
-- Connects Super Admin, Accountant, Branch Owner, Trainer, Student, Industry, CA
-- Shared single-source-of-truth tables (no duplicate role-prefixed tables)
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE users
  MODIFY COLUMN role ENUM(
    'Super Admin',
    'Accountant',
    'Branch Owner',
    'Trainer',
    'Trainer / Mentor',
    'Student',
    'CA',
    'Company',
    'Industry / Company'
  ) NOT NULL;

ALTER TABLE approval_requests
  MODIFY COLUMN request_type ENUM(
    'Branch Expense',
    'Salary Run',
    'Refund',
    'Trainer Claim',
    'Leave',
    'New CA Details',
    'Branch Access Request',
    'Student Transfer'
  ) NOT NULL;

-- ----------------------------------------------------------------------------
-- 1. Academics: Batches, Syllabus, Lessons, Transfers, Trainer Allocations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS batches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  batch_code VARCHAR(40) NOT NULL UNIQUE,
  branch_id INT NOT NULL,
  course_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  trainer_id INT NULL,
  capacity INT NOT NULL DEFAULT 30,
  schedule_time VARCHAR(80) NULL,
  start_date DATE NULL,
  end_date DATE NULL,
  status ENUM('Upcoming', 'Running', 'Completed', 'Paused') NOT NULL DEFAULT 'Running',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_batch_branch (branch_id),
  CONSTRAINT fk_batch_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_batch_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE RESTRICT,
  CONSTRAINT fk_batch_trainer FOREIGN KEY (trainer_id) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS syllabus_modules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  module_code VARCHAR(40) NOT NULL UNIQUE,
  branch_id INT NULL,
  course_id INT NOT NULL,
  title VARCHAR(160) NOT NULL,
  topics TEXT NULL,
  hours DECIMAL(6,2) NOT NULL DEFAULT 4.00,
  completion_pct INT NOT NULL DEFAULT 0,
  status ENUM('Pending', 'In Progress', 'Completed') NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_syl_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_syl_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lessons (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lesson_code VARCHAR(40) NOT NULL UNIQUE,
  branch_id INT NOT NULL,
  batch_id INT NOT NULL,
  trainer_id INT NULL,
  title VARCHAR(160) NOT NULL,
  lesson_date DATE NULL,
  duration_mins INT NOT NULL DEFAULT 90,
  resource_url VARCHAR(255) NULL,
  notes TEXT NULL,
  status ENUM('Planned', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Planned',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_les_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_les_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE CASCADE,
  CONSTRAINT fk_les_trainer FOREIGN KEY (trainer_id) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  doc_code VARCHAR(40) NOT NULL UNIQUE,
  branch_id INT NOT NULL,
  student_id INT NOT NULL,
  document_type VARCHAR(80) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NULL,
  uploaded_on DATE NOT NULL,
  status ENUM('Pending', 'Verified', 'Rejected') NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sdoc_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_sdoc_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_transfers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(40) NOT NULL UNIQUE,
  branch_id INT NOT NULL,
  student_id INT NOT NULL,
  to_branch VARCHAR(120) NOT NULL,
  reason TEXT NULL,
  requested_on DATE NOT NULL,
  status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  reviewed_by INT NULL,
  review_remark VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_strf_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_strf_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_strf_rev FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS trainer_allocations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  trainer_id INT NOT NULL,
  batch_id INT NOT NULL,
  hours_per_week INT NOT NULL DEFAULT 12,
  from_date DATE NULL,
  to_date DATE NULL,
  status ENUM('Active', 'Completed', 'Paused') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ta_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_ta_trainer FOREIGN KEY (trainer_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_ta_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Attendance, Leaves, Assignments, Projects, Challenges & Claims
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  batch_id INT NULL,
  student_id INT NOT NULL,
  class_date DATE NOT NULL,
  status ENUM('Present', 'Absent', 'Late') NOT NULL DEFAULT 'Present',
  marked_by INT NULL,
  remarks VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_att_stu_date (student_id, class_date),
  CONSTRAINT fk_att_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_att_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL,
  CONSTRAINT fk_att_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_att_user FOREIGN KEY (marked_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leave_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  leave_code VARCHAR(40) NOT NULL UNIQUE,
  user_id INT NULL,
  student_id INT NULL,
  branch_id INT NOT NULL,
  role_type VARCHAR(40) NOT NULL DEFAULT 'Student',
  leave_type VARCHAR(60) NOT NULL DEFAULT 'Medical',
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  reason TEXT NOT NULL,
  status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  reviewed_by INT NULL,
  remarks VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_lr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_lr_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_lr_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_lr_rev FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(40) NOT NULL UNIQUE,
  branch_id INT NOT NULL,
  batch_id INT NULL,
  trainer_id INT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT NULL,
  assigned_on DATE NOT NULL,
  due_date DATE NOT NULL,
  max_marks INT NOT NULL DEFAULT 100,
  status ENUM('Active', 'Closed', 'Draft') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_asgn_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_asgn_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL,
  CONSTRAINT fk_asgn_trainer FOREIGN KEY (trainer_id) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assignment_submissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT NOT NULL,
  student_id INT NOT NULL,
  submission_url VARCHAR(500) NULL,
  notes TEXT NULL,
  file_path VARCHAR(500) NULL,
  marks_obtained INT NULL,
  feedback TEXT NULL,
  graded_by INT NULL,
  status ENUM('Pending', 'Submitted', 'Graded', 'Late') NOT NULL DEFAULT 'Submitted',
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_asub_asgn FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
  CONSTRAINT fk_asub_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_asub_user FOREIGN KEY (graded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assessments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(40) NOT NULL UNIQUE,
  branch_id INT NOT NULL,
  batch_id INT NULL,
  title VARCHAR(180) NOT NULL,
  assessment_type ENUM('Online Test', 'Practical', 'Mock Interview', 'Skill Evaluation') NOT NULL DEFAULT 'Online Test',
  assessment_date DATE NOT NULL,
  max_score INT NOT NULL DEFAULT 100,
  status ENUM('Scheduled', 'Completed', 'Evaluated') NOT NULL DEFAULT 'Scheduled',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_assm_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_assm_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assessment_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  assessment_id INT NOT NULL,
  student_id INT NOT NULL,
  score_obtained DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  remarks VARCHAR(255) NULL,
  evaluated_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ares_assm FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE,
  CONSTRAINT fk_ares_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_ares_user FOREIGN KEY (evaluated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS projects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(40) NOT NULL UNIQUE,
  branch_id INT NOT NULL,
  batch_id INT NULL,
  student_id INT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT NULL,
  repo_url VARCHAR(500) NULL,
  due_date DATE NULL,
  mentor_comment TEXT NULL,
  status ENUM('In Progress', 'Submitted', 'Reviewed', 'Completed') NOT NULL DEFAULT 'In Progress',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_proj_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_proj_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL,
  CONSTRAINT fk_proj_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  project_id INT NOT NULL,
  student_id INT NULL,
  title VARCHAR(180) NOT NULL,
  milestone VARCHAR(120) NULL,
  pr_url VARCHAR(500) NULL,
  due_date DATE NULL,
  status ENUM('Todo', 'In Progress', 'Done') NOT NULL DEFAULT 'Todo',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ptask_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_ptask_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_challenges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  challenge_code VARCHAR(40) NOT NULL UNIQUE,
  challenge_type ENUM('coding', 'aptitude', 'interview', 'arena') NOT NULL DEFAULT 'coding',
  title VARCHAR(180) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Full Stack',
  difficulty ENUM('Easy', 'Medium', 'Hard') NOT NULL DEFAULT 'Medium',
  description TEXT NULL,
  max_score INT NOT NULL DEFAULT 100,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_challenge_submissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  challenge_id INT NOT NULL,
  student_id INT NOT NULL,
  language VARCHAR(40) NULL,
  solution_text TEXT NULL,
  score INT NOT NULL DEFAULT 0,
  status ENUM('Started', 'Submitted', 'Evaluated') NOT NULL DEFAULT 'Submitted',
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_csub_ch FOREIGN KEY (challenge_id) REFERENCES student_challenges(id) ON DELETE CASCADE,
  CONSTRAINT fk_csub_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS certificates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  certificate_code VARCHAR(40) NOT NULL UNIQUE,
  student_id INT NOT NULL,
  course_id INT NOT NULL,
  branch_id INT NOT NULL,
  title VARCHAR(180) NOT NULL,
  issued_on DATE NOT NULL,
  file_path VARCHAR(500) NULL,
  status ENUM('Issued', 'Revoked') NOT NULL DEFAULT 'Issued',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cert_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_cert_crs FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  CONSTRAINT fk_cert_br FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS trainer_claims (
  id INT AUTO_INCREMENT PRIMARY KEY,
  claim_code VARCHAR(40) NOT NULL UNIQUE,
  trainer_id INT NULL,
  user_id INT NULL,
  branch_id INT NOT NULL,
  batch_name VARCHAR(120) NULL,
  title VARCHAR(180) NOT NULL,
  claim_date DATE NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  status ENUM('Pending', 'Approved', 'Rejected', 'Paid') NOT NULL DEFAULT 'Pending',
  reviewed_by INT NULL,
  remarks VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tclm_emp FOREIGN KEY (trainer_id) REFERENCES employees(id) ON DELETE SET NULL,
  CONSTRAINT fk_tclm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_tclm_br FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_tclm_rev FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Branch Infrastructure & Operations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS classrooms (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  floor VARCHAR(40) NULL,
  capacity INT NOT NULL DEFAULT 30,
  projector VARCHAR(10) NOT NULL DEFAULT 'Yes',
  status ENUM('Available', 'Occupied', 'Maintenance') NOT NULL DEFAULT 'Available',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cls_branch_code (branch_id, code),
  CONSTRAINT fk_cls_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS labs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  systems_count INT NOT NULL DEFAULT 30,
  faulty_count INT NOT NULL DEFAULT 0,
  software VARCHAR(255) NULL,
  status ENUM('Available', 'Occupied', 'Maintenance') NOT NULL DEFAULT 'Available',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_lab_branch_code (branch_id, code),
  CONSTRAINT fk_lab_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS equipment (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  equipment_type VARCHAR(80) NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  location VARCHAR(120) NULL,
  purchased_on DATE NULL,
  status ENUM('Working', 'In Repair', 'Retired') NOT NULL DEFAULT 'Working',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_eq_branch_code (branch_id, code),
  CONSTRAINT fk_eq_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resource_allocations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  resource_type VARCHAR(60) NOT NULL,
  resource_name VARCHAR(120) NOT NULL,
  batch_id INT NULL,
  allocation_date DATE NOT NULL,
  from_time VARCHAR(20) NOT NULL,
  to_time VARCHAR(20) NOT NULL,
  status ENUM('Allocated', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Allocated',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ra_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_ra_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS timetable_slots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  class_date DATE NOT NULL,
  from_time VARCHAR(20) NOT NULL,
  to_time VARCHAR(20) NOT NULL,
  batch_id INT NULL,
  trainer_id INT NULL,
  room_name VARCHAR(80) NULL,
  subject VARCHAR(150) NOT NULL,
  status ENUM('Scheduled', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Scheduled',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tt_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_tt_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL,
  CONSTRAINT fk_tt_trainer FOREIGN KEY (trainer_id) REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS branch_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  title VARCHAR(160) NOT NULL,
  event_date DATE NOT NULL,
  start_time VARCHAR(20) NULL,
  venue VARCHAR(120) NULL,
  status ENUM('Upcoming', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Upcoming',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_brev_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS branch_audits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  reference VARCHAR(40) NOT NULL UNIQUE,
  audit_type VARCHAR(80) NOT NULL,
  inspector VARCHAR(120) NOT NULL,
  audit_date DATE NOT NULL,
  next_due DATE NULL,
  findings TEXT NULL,
  status ENUM('Cleared', 'Action Required', 'Pending') NOT NULL DEFAULT 'Cleared',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ba_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Industry Partners, Placements, Internships & Corporate Billing
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS companies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  company_code VARCHAR(40) NOT NULL UNIQUE,
  user_id INT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  sector VARCHAR(100) NULL,
  city VARCHAR(80) NULL,
  hr_name VARCHAR(120) NULL,
  hr_email VARCHAR(150) NULL,
  hr_phone VARCHAR(30) NULL,
  website VARCHAR(255) NULL,
  about TEXT NULL,
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_comp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_opportunities (
  id INT AUTO_INCREMENT PRIMARY KEY,
  opp_code VARCHAR(40) NOT NULL UNIQUE,
  company_id INT NOT NULL,
  branch_id INT NULL,
  title VARCHAR(160) NOT NULL,
  kind ENUM('Internship', 'Full-Time') NOT NULL DEFAULT 'Full-Time',
  work_mode ENUM('On-site', 'Hybrid', 'Remote') NOT NULL DEFAULT 'Hybrid',
  location VARCHAR(100) NOT NULL DEFAULT 'Pune',
  compensation VARCHAR(80) NOT NULL,
  required_skills_json JSON NULL,
  openings_count INT NOT NULL DEFAULT 1,
  deadline DATE NULL,
  status ENUM('Open', 'Closed') NOT NULL DEFAULT 'Open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_jopp_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_jopp_br FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  opportunity_id INT NOT NULL,
  student_id INT NOT NULL,
  resume_url VARCHAR(500) NULL,
  cover_note TEXT NULL,
  trainer_endorsed TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('Applied', 'Shortlisted', 'Interview', 'Selected', 'Offered', 'Hired', 'Rejected') NOT NULL DEFAULT 'Applied',
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_opp_stu (opportunity_id, student_id),
  CONSTRAINT fk_japp_opp FOREIGN KEY (opportunity_id) REFERENCES job_opportunities(id) ON DELETE CASCADE,
  CONSTRAINT fk_japp_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS interviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL,
  student_id INT NOT NULL,
  company_id INT NOT NULL,
  round_name VARCHAR(80) NOT NULL DEFAULT 'Technical Round',
  scheduled_date DATE NOT NULL,
  scheduled_time VARCHAR(30) NULL,
  mode ENUM('Online', 'Offline') NOT NULL DEFAULT 'Online',
  meeting_link VARCHAR(500) NULL,
  feedback TEXT NULL,
  status ENUM('Scheduled', 'Cleared', 'Rejected', 'Rescheduled') NOT NULL DEFAULT 'Scheduled',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_int_app FOREIGN KEY (application_id) REFERENCES job_applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_int_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_int_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_offers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  offer_code VARCHAR(40) NOT NULL UNIQUE,
  application_id INT NULL,
  opportunity_id INT NULL,
  company_id INT NOT NULL,
  student_id INT NOT NULL,
  branch_id INT NULL,
  role_title VARCHAR(160) NOT NULL,
  offer_type ENUM('Internship', 'Full-Time') NOT NULL DEFAULT 'Full-Time',
  compensation VARCHAR(80) NOT NULL,
  joining_date DATE NULL,
  location VARCHAR(120) NULL,
  notes TEXT NULL,
  status ENUM('Offered', 'Accepted', 'Declined', 'Joined') NOT NULL DEFAULT 'Offered',
  released_on DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_joff_app FOREIGN KEY (application_id) REFERENCES job_applications(id) ON DELETE SET NULL,
  CONSTRAINT fk_joff_opp FOREIGN KEY (opportunity_id) REFERENCES job_opportunities(id) ON DELETE SET NULL,
  CONSTRAINT fk_joff_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_joff_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_joff_br FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS corporate_invoices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  invoice_code VARCHAR(40) NOT NULL UNIQUE,
  company_id INT NOT NULL,
  branch_id INT NOT NULL,
  program_title VARCHAR(200) NOT NULL,
  invoice_date DATE NOT NULL,
  due_date DATE NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  payment_mode VARCHAR(60) NULL,
  status ENUM('Pending', 'Paid', 'Overdue') NOT NULL DEFAULT 'Pending',
  paid_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cinv_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_cinv_br FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS internship_diaries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  company_id INT NULL,
  branch_id INT NOT NULL,
  organization VARCHAR(160) NOT NULL DEFAULT 'Streamline Tech Labs',
  entry_date DATE NOT NULL,
  title VARCHAR(180) NOT NULL,
  activity TEXT NOT NULL,
  hours DECIMAL(5,2) NOT NULL DEFAULT 6.00,
  learning TEXT NULL,
  evidence_path VARCHAR(500) NULL,
  status ENUM('Pending', 'Verified', 'Needs Revision') NOT NULL DEFAULT 'Pending',
  mentor_comment TEXT NULL,
  verified_by INT NULL,
  verified_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_idiary_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_idiary_comp FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL,
  CONSTRAINT fk_idiary_br FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_idiary_ver FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS diary_college_shares (
  id INT AUTO_INCREMENT PRIMARY KEY,
  share_code VARCHAR(40) NOT NULL UNIQUE,
  student_id INT NOT NULL,
  college_name VARCHAR(180) NOT NULL,
  staff_name VARCHAR(120) NOT NULL,
  staff_email VARCHAR(150) NOT NULL,
  entry_ids_json JSON NOT NULL,
  notes TEXT NULL,
  shared_by VARCHAR(120) NOT NULL,
  shared_on DATE NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Sent',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_dsh_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Unified Communication, Support Queries & Uploaded Files Registry
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS announcements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(40) NOT NULL UNIQUE,
  branch_id INT NULL,
  title VARCHAR(180) NOT NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'General',
  audience VARCHAR(60) NOT NULL DEFAULT 'All',
  message TEXT NOT NULL,
  pinned TINYINT(1) NOT NULL DEFAULT 0,
  posted_by VARCHAR(120) NOT NULL,
  posted_on DATE NOT NULL,
  expires_on DATE NULL,
  status ENUM('Active', 'Scheduled', 'Expired') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ann_br FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS support_queries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(40) NOT NULL UNIQUE,
  user_id INT NULL,
  student_id INT NULL,
  branch_id INT NULL,
  requester_role VARCHAR(40) NOT NULL DEFAULT 'Student',
  category VARCHAR(60) NOT NULL DEFAULT 'Academic',
  priority ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Medium',
  subject VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  channel VARCHAR(40) NOT NULL DEFAULT 'Portal',
  response TEXT NULL,
  responded_by VARCHAR(120) NULL,
  status ENUM('Open', 'In Review', 'Answered', 'Resolved') NOT NULL DEFAULT 'Open',
  raised_on DATE NOT NULL,
  responded_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sq_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_sq_stu FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_sq_br FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS uploaded_files (
  id INT AUTO_INCREMENT PRIMARY KEY,
  file_code VARCHAR(40) NOT NULL UNIQUE,
  uploaded_by INT NULL,
  entity_type VARCHAR(60) NOT NULL DEFAULT 'general',
  entity_id VARCHAR(60) NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL UNIQUE,
  content_type VARCHAR(120) NULL,
  size_bytes INT NOT NULL DEFAULT 0,
  storage_path VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_uf_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
