require('dotenv').config();
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const db = require('./db');

const daysFromToday = (offset) => {
  const value = new Date();
  value.setHours(12, 0, 0, 0);
  value.setDate(value.getDate() + offset);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const daysAgoTimestamp = (offset) => new Date(Date.now() - offset * 24 * 60 * 60 * 1000);

const courseSpecs = [
  {
    key: 'fullstack', name: 'Full Stack Web Development', description: 'Build responsive web applications with modern JavaScript, React, and Node.js.', hours: 120, status: 'active', start: -14, end: 70,
    modules: [
      { key: 'react', name: 'React Fundamentals', hours: 28, status: 'active' },
      { key: 'node', name: 'Node.js and REST APIs', hours: 32, status: 'active' },
      { key: 'mysql', name: 'MySQL Data Modeling', hours: 20, status: 'planned' },
    ],
  },
  {
    key: 'analytics', name: 'Data Analytics with Python', description: 'Explore data cleaning, analysis, and visualization with Python tools.', hours: 96, status: 'active', start: -7, end: 60,
    modules: [
      { key: 'python-data', name: 'Python for Data Analysis', hours: 30, status: 'active' },
      { key: 'visuals', name: 'Data Visualization', hours: 24, status: 'planned' },
    ],
  },
  {
    key: 'cloud', name: 'Cloud Foundations', description: 'Learn core cloud concepts, deployment patterns, and service operations.', hours: 72, status: 'planned', start: 4, end: 75,
    modules: [
      { key: 'cloud-core', name: 'Cloud Concepts and Services', hours: 24, status: 'planned' },
      { key: 'deployment', name: 'Application Deployment', hours: 20, status: 'planned' },
    ],
  },
];

async function getOrCreateUser(connection, spec, password) {
  const [rows] = await connection.execute('SELECT user_id FROM users WHERE email=? LIMIT 1', [spec.email]);
  if (rows[0]) {
    await connection.execute('UPDATE users SET name=?, phone=?, designation=?, role=?, status=\'active\' WHERE user_id=?', [spec.name, spec.phone, spec.designation, spec.role, rows[0].user_id]);
    if (password) {
      await connection.execute('UPDATE users SET password=? WHERE user_id=?', [await bcrypt.hash(password, 12), rows[0].user_id]);
    }
    return rows[0].user_id;
  }
  const hash = await bcrypt.hash(password || crypto.randomBytes(24).toString('base64url'), 12);
  const [result] = await connection.execute('INSERT INTO users (name, email, password, phone, designation, role) VALUES (?, ?, ?, ?, ?, ?)', [spec.name, spec.email, hash, spec.phone, spec.designation, spec.role]);
  return result.insertId;
}

async function getOrCreateCourse(connection, spec) {
  const start = daysFromToday(spec.start);
  const end = daysFromToday(spec.end);
  const [rows] = await connection.execute('SELECT course_id FROM courses WHERE course_name=? LIMIT 1', [spec.name]);
  if (rows[0]) {
    await connection.execute('UPDATE courses SET description=?, start_date=?, end_date=?, total_planned_hours=?, status=? WHERE course_id=?', [spec.description, start, end, spec.hours, spec.status, rows[0].course_id]);
    return rows[0].course_id;
  }
  const [result] = await connection.execute('INSERT INTO courses (course_name, description, start_date, end_date, total_planned_hours, status) VALUES (?, ?, ?, ?, ?, ?)', [spec.name, spec.description, start, end, spec.hours, spec.status]);
  return result.insertId;
}

async function getOrCreateModule(connection, courseId, spec) {
  const [rows] = await connection.execute('SELECT module_id FROM modules WHERE course_id=? AND module_name=? LIMIT 1', [courseId, spec.name]);
  if (rows[0]) {
    await connection.execute('UPDATE modules SET description=?, planned_hours=?, status=? WHERE module_id=?', [spec.description || null, spec.hours, spec.status, rows[0].module_id]);
    return rows[0].module_id;
  }
  const [result] = await connection.execute('INSERT INTO modules (course_id, module_name, description, planned_hours, status) VALUES (?, ?, ?, ?, ?)', [courseId, spec.name, spec.description || null, spec.hours, spec.status]);
  return result.insertId;
}

const sessions = [
  { staff: 'demo', course: 'fullstack', module: 'react', offset: -5, start: '09:00:00', end: '12:00:00', type: 'lecture', topic: 'React components and props', log: { status: 'approved', topics: 'Component composition, props, and reusable UI patterns.', hours: 3, remarks: 'Completed the hands-on component exercise.', ago: 4 } },
  { staff: 'demo', course: 'fullstack', module: 'react', offset: -6, start: '15:30:00', end: '17:30:00', type: 'practical', topic: 'React hooks guided lab' },
  { staff: 'demo', course: 'fullstack', module: 'node', offset: -3, start: '13:30:00', end: '16:30:00', type: 'practical', topic: 'Express routing and middleware', log: { status: 'rejected', topics: 'Express routes and middleware introduction.', hours: 2.5, remarks: 'Need to include the practical exercises completed.', rejection: 'Please add the exercises completed and confirm the actual session end time.', ago: 2 } },
  { staff: 'demo', course: 'analytics', module: 'python-data', offset: -1, start: '10:00:00', end: '13:00:00', type: 'lecture', topic: 'DataFrames and data cleaning', log: { status: 'pending', topics: 'DataFrame indexing, null checks, and basic cleaning operations.', hours: 3, remarks: 'Students completed the in-class dataset exercise.', ago: 0.8 } },
  { staff: 'demo', course: 'fullstack', module: 'react', offset: 1, start: '09:30:00', end: '12:30:00', type: 'practical', topic: 'React state and event handling' },
  { staff: 'demo', course: 'analytics', module: 'visuals', offset: 3, start: '14:00:00', end: '17:00:00', type: 'workshop', topic: 'Chart design and data storytelling' },
  { staff: 'casey', course: 'analytics', module: 'python-data', offset: -4, start: '09:00:00', end: '12:00:00', type: 'lecture', topic: 'Python collections and functions', log: { status: 'approved', topics: 'Lists, dictionaries, functions, and data transformation.', hours: 3, remarks: 'Good participation during the pair exercise.', ago: 3 } },
  { staff: 'casey', course: 'cloud', module: 'cloud-core', offset: 2, start: '10:00:00', end: '13:00:00', type: 'lecture', topic: 'Cloud service models' },
  { staff: 'casey', course: 'fullstack', module: 'node', offset: -2, start: '13:00:00', end: '16:00:00', type: 'practical', topic: 'REST API request and response flow', log: { status: 'approved', topics: 'HTTP verbs, request validation, and JSON response handling.', hours: 3, remarks: 'API exercise completed by all groups.', ago: 1.5 } },
  { staff: 'riley', course: 'cloud', module: 'cloud-core', offset: 4, start: '09:30:00', end: '12:30:00', type: 'lecture', topic: 'Regions, availability, and shared responsibility' },
  { staff: 'riley', course: 'analytics', module: 'visuals', offset: -1, start: '14:00:00', end: '17:00:00', type: 'workshop', topic: 'Exploratory charts in Python', log: { status: 'pending', topics: 'Distribution plots, labels, legends, and chart interpretation.', hours: 2.75, remarks: 'Follow-up notebook shared with the group.', ago: 0.4 } },
  { staff: 'riley', course: 'cloud', module: 'deployment', offset: 7, start: '10:00:00', end: '13:00:00', type: 'practical', topic: 'Deploying a first cloud application' },
];

async function main() {
  const demoEmail = String(process.env.DEMO_STAFF_EMAIL || '').trim().toLowerCase();
  const demoPassword = String(process.env.DEMO_STAFF_PASSWORD || '');
  const adminEmail = String(process.env.INITIAL_ADMIN_EMAIL || 'admin@sunbeam.local').trim().toLowerCase();
  if (!demoEmail || demoPassword.length < 12) throw new Error('Set DEMO_STAFF_EMAIL and a 12-character DEMO_STAFF_PASSWORD in .env.');
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [admins] = await connection.execute('SELECT user_id FROM users WHERE email=? AND role=\'admin\' AND status=\'active\' LIMIT 1', [adminEmail]);
    if (!admins[0]) throw new Error(`Active admin account ${adminEmail} must exist before demo seeding.`);
    const adminId = admins[0].user_id;
    const staffIds = {};
    staffIds.demo = await getOrCreateUser(connection, { name: 'Taylor Morgan', email: demoEmail, phone: '555-0101', designation: 'Senior Instructor', role: 'staff' }, demoPassword);
    staffIds.casey = await getOrCreateUser(connection, { name: 'Casey Reed', email: 'casey.reed@sunbeam.local', phone: '555-0102', designation: 'Instructor', role: 'staff' });
    staffIds.riley = await getOrCreateUser(connection, { name: 'Riley Chen', email: 'riley.chen@sunbeam.local', phone: '555-0103', designation: 'Course Mentor', role: 'staff' });

    const courseIds = {};
    const moduleIds = {};
    for (const course of courseSpecs) {
      courseIds[course.key] = await getOrCreateCourse(connection, course);
      for (const module of course.modules) moduleIds[module.key] = await getOrCreateModule(connection, courseIds[course.key], module);
    }

    for (const session of sessions) {
      const scheduleDate = daysFromToday(session.offset);
      const staffId = staffIds[session.staff];
      const scheduleStatus = session.log ? 'completed' : 'scheduled';
      const [existingSchedules] = await connection.execute('SELECT schedule_id FROM schedules WHERE course_id=? AND module_id=? AND staff_id=? AND schedule_date=? AND start_time=? AND topic=? LIMIT 1', [courseIds[session.course], moduleIds[session.module], staffId, scheduleDate, session.start, session.topic]);
      let scheduleId = existingSchedules[0]?.schedule_id;
      if (scheduleId) {
        await connection.execute('UPDATE schedules SET end_time=?, session_type=?, status=?, created_by=? WHERE schedule_id=?', [session.end, session.type, scheduleStatus, adminId, scheduleId]);
      } else {
        const [result] = await connection.execute('INSERT INTO schedules (course_id, module_id, staff_id, schedule_date, start_time, end_time, session_type, topic, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [courseIds[session.course], moduleIds[session.module], staffId, scheduleDate, session.start, session.end, session.type, session.topic, scheduleStatus, adminId]);
        scheduleId = result.insertId;
      }
      if (session.log) {
        const log = session.log;
        const reviewedBy = log.status === 'pending' ? null : adminId;
        const reviewedAt = reviewedBy ? daysAgoTimestamp(Math.max(0.1, log.ago - 0.25)) : null;
        const submittedAt = daysAgoTimestamp(log.ago);
        const [existingLogs] = await connection.execute('SELECT log_id FROM teaching_logs WHERE schedule_id=? AND staff_id=? LIMIT 1', [scheduleId, staffId]);
        if (existingLogs[0]) {
          await connection.execute('UPDATE teaching_logs SET topics_covered=?, actual_start_time=?, actual_end_time=?, hours_completed=?, remarks=?, status=?, reviewed_by=?, rejection_reason=?, reviewed_at=?, submitted_at=? WHERE log_id=?', [log.topics, session.start, log.status === 'rejected' ? null : session.end, log.hours, log.remarks, log.status, reviewedBy, log.rejection || null, reviewedAt, submittedAt, existingLogs[0].log_id]);
        } else {
          await connection.execute('INSERT INTO teaching_logs (schedule_id, staff_id, topics_covered, actual_start_time, actual_end_time, hours_completed, remarks, status, reviewed_by, rejection_reason, reviewed_at, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [scheduleId, staffId, log.topics, session.start, log.status === 'rejected' ? null : session.end, log.hours, log.remarks, log.status, reviewedBy, log.rejection || null, reviewedAt, submittedAt]);
        }
      }
    }
    await connection.commit();
    console.log(`Demo seed complete: ${courseSpecs.length} courses, ${courseSpecs.reduce((count, course) => count + course.modules.length, 0)} modules, ${sessions.length} sessions, and ${sessions.filter((session) => session.log).length} teaching logs.`);
    console.log(`Demo staff sign-in: ${demoEmail} (password is configured in .env).`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => db.end());
