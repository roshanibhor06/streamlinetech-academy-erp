-- Migration 003: Ensure Accountant demo account has all three branches (Pune, Nashik, Bangalore)
-- Safe and idempotent on existing seeded databases.

INSERT IGNORE INTO user_branches (user_id, branch_id)
SELECT u.id, b.id
FROM users u
JOIN branches b ON b.name IN ('Pune', 'Nashik', 'Bangalore')
WHERE u.user_code = 'USR-02';
