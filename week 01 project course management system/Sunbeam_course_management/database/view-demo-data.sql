USE sunbeam_course_management;

-- Courses
SELECT course_id, course_name, start_date, end_date, total_planned_hours, status
FROM courses
ORDER BY course_id;

-- Modules and their courses
SELECT m.module_id, c.course_name, m.module_name, m.planned_hours, m.status
FROM modules AS m
JOIN courses AS c ON c.course_id = m.course_id
ORDER BY c.course_name, m.module_id;

-- Accounts (password hashes are intentionally not selected)
SELECT user_id, name, email, phone, designation, role, status
FROM users
ORDER BY role, name;

-- Scheduled sessions
SELECT s.schedule_id, s.schedule_date, s.start_time, s.end_time,
       c.course_name, m.module_name, u.name AS staff_name,
       s.topic, s.session_type, s.status
FROM schedules AS s
JOIN courses AS c ON c.course_id = s.course_id
LEFT JOIN modules AS m ON m.module_id = s.module_id
JOIN users AS u ON u.user_id = s.staff_id
ORDER BY s.schedule_date, s.start_time;

-- Teaching logs and review decisions
SELECT tl.log_id, c.course_name, u.name AS staff_name, s.schedule_date,
       tl.topics_covered, tl.hours_completed, tl.status,
       reviewer.name AS reviewed_by, tl.rejection_reason
FROM teaching_logs AS tl
JOIN schedules AS s ON s.schedule_id = tl.schedule_id
JOIN courses AS c ON c.course_id = s.course_id
JOIN users AS u ON u.user_id = tl.staff_id
LEFT JOIN users AS reviewer ON reviewer.user_id = tl.reviewed_by
ORDER BY tl.submitted_at DESC;
