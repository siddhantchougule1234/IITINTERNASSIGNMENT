require('dotenv').config();
const db = require('./db');

async function printSection(title, sql) {
  const [rows] = await db.execute(sql);
  console.log(`\n${title} (${rows.length})`);
  console.table(rows);
}

async function main() {
  await printSection('Courses', 'SELECT course_id, course_name, start_date, end_date, total_planned_hours, status FROM courses ORDER BY course_id');
  await printSection('Modules', 'SELECT m.module_id, c.course_name, m.module_name, m.planned_hours, m.status FROM modules m JOIN courses c ON c.course_id=m.course_id ORDER BY c.course_name, m.module_id');
  await printSection('Accounts (password hashes excluded)', "SELECT user_id, name, email, designation, role, status FROM users ORDER BY role, name");
  await printSection('Scheduled sessions', 'SELECT s.schedule_id, s.schedule_date, s.start_time, s.end_time, c.course_name, m.module_name, u.name AS staff_name, s.topic, s.session_type, s.status FROM schedules s JOIN courses c ON c.course_id=s.course_id LEFT JOIN modules m ON m.module_id=s.module_id JOIN users u ON u.user_id=s.staff_id ORDER BY s.schedule_date, s.start_time');
  await printSection('Teaching logs', 'SELECT tl.log_id, c.course_name, u.name AS staff_name, s.schedule_date, tl.topics_covered, tl.hours_completed, tl.status, reviewer.name AS reviewed_by, tl.rejection_reason FROM teaching_logs tl JOIN schedules s ON s.schedule_id=tl.schedule_id JOIN courses c ON c.course_id=s.course_id JOIN users u ON u.user_id=tl.staff_id LEFT JOIN users reviewer ON reviewer.user_id=tl.reviewed_by ORDER BY tl.submitted_at DESC');
}

main().catch((error) => { console.error(`Could not read demo data: ${error.code || error.message}`); process.exitCode = 1; }).finally(() => db.end());
