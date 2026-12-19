-- ============================================================================
-- Migration 002: Remove Budget & Planning, Remove Student Reminder Consent,
--                Add CA Details Approval & Branch Owner Cross-Branch Access
-- ============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Remove Budget & Planning tables
DROP TABLE IF EXISTS budget_revision_requests;
DROP TABLE IF EXISTS branch_budget_categories;
DROP TABLE IF EXISTS branch_budgets;

-- 2. Remove Student Reminder Consent Preferences table
DROP TABLE IF EXISTS student_reminder_preferences;

-- 3. Update approval_requests ENUM to remove 'Budget Revision' and include new types
ALTER TABLE approval_requests
  MODIFY COLUMN request_type ENUM(
    'Branch Expense',
    'Salary Run',
    'Refund',
    'Trainer Claim',
    'Leave',
    'New CA Details',
    'Branch Access Request'
  ) NOT NULL;

-- 4. Create ca_details table (if upgrading an existing DB)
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
  INDEX idx_ca_branch (branch_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Create branch_access_requests & branch_access_grants tables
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
  INDEX idx_bar_status (status)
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
  UNIQUE KEY uq_owner_branch_grant (branch_owner_id, branch_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
