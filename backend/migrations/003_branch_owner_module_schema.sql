-- Branch Owner module tables for the existing academy_erp database.
-- All operational tables are scoped by branch_id.

SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS bo_students (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  student_code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  dob DATE NULL,
  gender VARCHAR(30) NULL,
  phone VARCHAR(30) NULL,
  email VARCHAR(150) NULL,
  guardian VARCHAR(150) NULL,
  address TEXT NULL,
  course_id BIGINT UNSIGNED NULL,
  batch_id BIGINT UNSIGNED NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Active',
  status_reason TEXT NULL,
  status_since DATE NULL,
  profile_json JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bo_student_branch_code (branch_id, student_code),
  INDEX idx_bo_students_branch (branch_id),
  CONSTRAINT fk_bo_students_branch FOREIGN KEY (branch_id) REFERENCES branches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_student_documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  document_type VARCHAR(80) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NULL,
  uploaded_on DATE NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_bo_documents_student (student_id),
  CONSTRAINT fk_bo_documents_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_documents_student FOREIGN KEY (student_id) REFERENCES bo_students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_student_transfers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  reference VARCHAR(40) NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  to_branch VARCHAR(120) NOT NULL,
  requested_on DATE NULL,
  reason TEXT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bo_transfer_ref (branch_id, reference),
  CONSTRAINT fk_bo_transfers_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_transfers_student FOREIGN KEY (student_id) REFERENCES bo_students(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_courses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  course_code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(80) NULL,
  duration VARCHAR(60) NULL,
  description TEXT NULL,
  fee DECIMAL(12,2) NOT NULL DEFAULT 0,
  status VARCHAR(40) NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bo_course_branch_code (branch_id, course_code),
  CONSTRAINT fk_bo_courses_branch FOREIGN KEY (branch_id) REFERENCES branches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_batches (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  batch_code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  course_id BIGINT UNSIGNED NOT NULL,
  capacity INT UNSIGNED NOT NULL DEFAULT 0,
  start_date DATE NULL,
  end_date DATE NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Upcoming',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bo_batch_branch_code (branch_id, batch_code),
  CONSTRAINT fk_bo_batches_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_batches_course FOREIGN KEY (course_id) REFERENCES bo_courses(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE bo_students
  ADD CONSTRAINT fk_bo_students_course FOREIGN KEY (course_id) REFERENCES bo_courses(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_bo_students_batch FOREIGN KEY (batch_id) REFERENCES bo_batches(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS bo_syllabus_modules (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  course_id BIGINT UNSIGNED NOT NULL,
  module_title VARCHAR(150) NOT NULL,
  topics TEXT NULL,
  hours DECIMAL(8,2) NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_syllabus_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_syllabus_course FOREIGN KEY (course_id) REFERENCES bo_courses(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_trainers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  trainer_code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NULL,
  email VARCHAR(150) NULL,
  expertise VARCHAR(255) NULL,
  qualification VARCHAR(255) NULL,
  experience_years DECIMAL(5,2) NULL,
  joining_date DATE NULL,
  employment_type VARCHAR(40) NULL,
  monthly_pay DECIMAL(12,2) NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bo_trainer_branch_code (branch_id, trainer_code),
  CONSTRAINT fk_bo_trainers_branch FOREIGN KEY (branch_id) REFERENCES branches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_trainer_allocations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  trainer_id BIGINT UNSIGNED NOT NULL,
  batch_id BIGINT UNSIGNED NOT NULL,
  hours_per_week DECIMAL(5,2) NULL,
  from_date DATE NULL,
  to_date DATE NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_alloc_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_alloc_trainer FOREIGN KEY (trainer_id) REFERENCES bo_trainers(id),
  CONSTRAINT fk_bo_alloc_batch FOREIGN KEY (batch_id) REFERENCES bo_batches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_attendance (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  batch_id BIGINT UNSIGNED NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  class_date DATE NOT NULL,
  status VARCHAR(40) NOT NULL,
  remarks VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bo_attendance (branch_id, batch_id, student_id, class_date),
  CONSTRAINT fk_bo_attendance_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_attendance_batch FOREIGN KEY (batch_id) REFERENCES bo_batches(id),
  CONSTRAINT fk_bo_attendance_student FOREIGN KEY (student_id) REFERENCES bo_students(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_assignments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  reference VARCHAR(40) NULL,
  title VARCHAR(200) NOT NULL,
  batch_id BIGINT UNSIGNED NULL,
  assigned_on DATE NULL,
  due_date DATE NULL,
  submitted_count INT UNSIGNED NOT NULL DEFAULT 0,
  total_count INT UNSIGNED NOT NULL DEFAULT 0,
  status VARCHAR(40) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_assignments_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_assignments_batch FOREIGN KEY (batch_id) REFERENCES bo_batches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_assessments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  reference VARCHAR(40) NULL,
  title VARCHAR(200) NOT NULL,
  batch_id BIGINT UNSIGNED NULL,
  assessment_date DATE NULL,
  max_score DECIMAL(8,2) NULL,
  status VARCHAR(40) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_assessments_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_assessments_batch FOREIGN KEY (batch_id) REFERENCES bo_batches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_projects (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  reference VARCHAR(40) NULL,
  title VARCHAR(200) NOT NULL,
  batch_id BIGINT UNSIGNED NULL,
  student_id BIGINT UNSIGNED NULL,
  due_date DATE NULL,
  status VARCHAR(40) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_projects_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_projects_batch FOREIGN KEY (batch_id) REFERENCES bo_batches(id),
  CONSTRAINT fk_bo_projects_student FOREIGN KEY (student_id) REFERENCES bo_students(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_performance (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  batch_id BIGINT UNSIGNED NULL,
  period VARCHAR(60) NULL,
  average_score DECIMAL(5,2) NULL,
  status VARCHAR(40) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_performance_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_performance_student FOREIGN KEY (student_id) REFERENCES bo_students(id),
  CONSTRAINT fk_bo_performance_batch FOREIGN KEY (batch_id) REFERENCES bo_batches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_classrooms (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  capacity INT UNSIGNED NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Available',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bo_classroom_branch_code (branch_id, code),
  CONSTRAINT fk_bo_classrooms_branch FOREIGN KEY (branch_id) REFERENCES branches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_labs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  systems_count INT UNSIGNED NULL,
  faulty_count INT UNSIGNED NULL,
  software TEXT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Available',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bo_lab_branch_code (branch_id, code),
  CONSTRAINT fk_bo_labs_branch FOREIGN KEY (branch_id) REFERENCES branches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_equipment (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  type VARCHAR(80) NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 1,
  location VARCHAR(150) NULL,
  purchased_on DATE NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Working',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bo_equipment_branch_code (branch_id, code),
  CONSTRAINT fk_bo_equipment_branch FOREIGN KEY (branch_id) REFERENCES branches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_resource_allocations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  resource_type VARCHAR(40) NOT NULL,
  resource_id BIGINT UNSIGNED NOT NULL,
  batch_id BIGINT UNSIGNED NOT NULL,
  allocation_date DATE NULL,
  from_time TIME NULL,
  to_time TIME NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Allocated',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_resource_alloc_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_resource_alloc_batch FOREIGN KEY (batch_id) REFERENCES bo_batches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_timetable_slots (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  class_date DATE NOT NULL,
  from_time TIME NULL,
  to_time TIME NULL,
  batch_id BIGINT UNSIGNED NULL,
  trainer_id BIGINT UNSIGNED NULL,
  classroom_id BIGINT UNSIGNED NULL,
  lab_id BIGINT UNSIGNED NULL,
  subject VARCHAR(150) NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Scheduled',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_timetable_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_timetable_batch FOREIGN KEY (batch_id) REFERENCES bo_batches(id),
  CONSTRAINT fk_bo_timetable_trainer FOREIGN KEY (trainer_id) REFERENCES bo_trainers(id),
  CONSTRAINT fk_bo_timetable_classroom FOREIGN KEY (classroom_id) REFERENCES bo_classrooms(id),
  CONSTRAINT fk_bo_timetable_lab FOREIGN KEY (lab_id) REFERENCES bo_labs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_trainer_schedules (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  trainer_id BIGINT UNSIGNED NOT NULL,
  batch_id BIGINT UNSIGNED NULL,
  schedule_date DATE NULL,
  from_time TIME NULL,
  to_time TIME NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_trainer_schedule_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_trainer_schedule_trainer FOREIGN KEY (trainer_id) REFERENCES bo_trainers(id),
  CONSTRAINT fk_bo_trainer_schedule_batch FOREIGN KEY (batch_id) REFERENCES bo_batches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_branch_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  event_date DATE NULL,
  start_time TIME NULL,
  venue VARCHAR(150) NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Upcoming',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_events_branch FOREIGN KEY (branch_id) REFERENCES branches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_audits (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  reference VARCHAR(40) NOT NULL,
  audit_type VARCHAR(80) NOT NULL,
  inspector VARCHAR(150) NULL,
  audit_date DATE NULL,
  next_due DATE NULL,
  findings TEXT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Scheduled',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bo_audit_branch_ref (branch_id, reference),
  CONSTRAINT fk_bo_audits_branch FOREIGN KEY (branch_id) REFERENCES branches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_fee_records (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  reference VARCHAR(40) NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  course_id BIGINT UNSIGNED NULL,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  due_date DATE NULL,
  payment_date DATE NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_fees_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_fees_student FOREIGN KEY (student_id) REFERENCES bo_students(id),
  CONSTRAINT fk_bo_fees_course FOREIGN KEY (course_id) REFERENCES bo_courses(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_student_notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  reference VARCHAR(40) NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  audience VARCHAR(80) NULL,
  posted_on DATE NULL,
  expires_on DATE NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_notifications_branch FOREIGN KEY (branch_id) REFERENCES branches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_announcements (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  reference VARCHAR(40) NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  audience VARCHAR(80) NULL,
  posted_on DATE NULL,
  expires_on DATE NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_announcements_branch FOREIGN KEY (branch_id) REFERENCES branches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_grievances (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  reference VARCHAR(40) NULL,
  student_id BIGINT UNSIGNED NULL,
  subject VARCHAR(200) NOT NULL,
  description TEXT NULL,
  priority VARCHAR(40) NULL,
  raised_on DATE NULL,
  response TEXT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_grievances_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_bo_grievances_student FOREIGN KEY (student_id) REFERENCES bo_students(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bo_support_queries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT NOT NULL,
  reference VARCHAR(40) NULL,
  requested_by VARCHAR(150) NULL,
  subject VARCHAR(200) NOT NULL,
  query TEXT NULL,
  channel VARCHAR(40) NULL,
  raised_on DATE NULL,
  response TEXT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bo_support_branch FOREIGN KEY (branch_id) REFERENCES branches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
