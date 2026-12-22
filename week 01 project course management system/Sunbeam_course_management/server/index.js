require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('node:path');
const db = require('./db');

const app = express();
const port = Number(process.env.PORT || 4000);
const secret = process.env.JWT_SECRET || 'development-only-change-this-secret';
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const publicUser = ({ password, ...user }) => user;
const auth = asyncRoute(async (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ message: 'Sign in to continue.' });
  try {
    const claims = jwt.verify(token, secret);
    const [rows] = await db.execute('SELECT user_id, name, email, phone, designation, role, status FROM users WHERE user_id = ? AND status = \'active\'', [claims.userId]);
    if (!rows[0]) return res.status(401).json({ message: 'This account is inactive or no longer exists.' });
    req.user = rows[0];
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') return res.status(401).json({ message: 'Your session expired. Please sign in again.' });
    throw error;
  }
});
const role = (...roles) => (req, res, next) => roles.includes(req.user.role)
  ? next() : res.status(403).json({ message: 'You do not have access to this action.' });

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) return res.status(400).json({ message: 'Enter your email and password.' });
  const [rows] = await db.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
  const user = rows[0];
  if (!user || user.status !== 'active' || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Email or password is incorrect.' });
  }
  const token = jwt.sign({ userId: user.user_id }, secret, { expiresIn: '12h' });
  res.json({ token, user: publicUser(user) });
}));
app.get('/api/auth/me', auth, (req, res) => res.json({ user: req.user }));

app.get('/api/dashboard', auth, asyncRoute(async (req, res) => {
  const scheduleScope = req.user.role === 'staff' ? ' AND staff_id = ?' : '';
  const params = req.user.role === 'staff' ? [req.user.user_id] : [];
  const [[courseRows], [staffRows], [scheduleRows], [pendingRows], [hoursRows], [recentRows]] = await Promise.all([
    db.execute("SELECT COUNT(*) AS total FROM courses WHERE status <> 'archived'"),
    db.execute("SELECT COUNT(*) AS total FROM users WHERE role = 'staff' AND status = 'active'"),
    db.execute(`SELECT COUNT(*) AS total FROM schedules WHERE schedule_date >= CURDATE() AND status = 'scheduled'${scheduleScope}`, params),
    db.execute(`SELECT COUNT(*) AS total FROM teaching_logs WHERE status = 'pending'${req.user.role === 'staff' ? ' AND staff_id = ?' : ''}`, params),
    db.execute(`SELECT COALESCE(SUM(hours_completed), 0) AS total FROM teaching_logs WHERE status = 'approved'${req.user.role === 'staff' ? ' AND staff_id = ?' : ''}`, params),
    db.execute(`SELECT tl.log_id, tl.topics_covered, tl.hours_completed, tl.status, tl.submitted_at, u.name AS staff_name, c.course_name FROM teaching_logs tl JOIN users u ON u.user_id = tl.staff_id JOIN schedules s ON s.schedule_id = tl.schedule_id JOIN courses c ON c.course_id = s.course_id${req.user.role === 'staff' ? ' WHERE tl.staff_id = ?' : ''} ORDER BY tl.submitted_at DESC LIMIT 5`, params),
  ]);
  res.json({ courses: courseRows[0].total, staff: staffRows[0].total, upcoming: scheduleRows[0].total, pending: pendingRows[0].total, approvedHours: hoursRows[0].total, recent: recentRows });
}));

app.get('/api/users', auth, role('admin'), asyncRoute(async (_req, res) => {
  const [rows] = await db.execute("SELECT user_id, name, email, phone, designation, role, status, created_at FROM users ORDER BY role, name");
  res.json(rows);
}));
app.post('/api/users', auth, role('admin'), asyncRoute(async (req, res) => {
  const { name, email, password, phone, designation, role: userRole } = req.body;
  if (!name || !email || !password) return res.status(400).json({ message: 'Name, email, and a temporary password are required.' });
  if (String(password).length < 8) return res.status(400).json({ message: 'Temporary passwords must be at least 8 characters.' });
  if (!['admin', 'staff'].includes(userRole || 'staff')) return res.status(400).json({ message: 'Choose a valid role.' });
  const hash = await bcrypt.hash(password, 12);
  const [result] = await db.execute('INSERT INTO users (name, email, password, phone, designation, role) VALUES (?, ?, ?, ?, ?, ?)', [name.trim(), email.trim().toLowerCase(), hash, phone || null, designation || null, userRole || 'staff']);
  res.status(201).json({ user_id: result.insertId, message: 'Account created.' });
}));
app.put('/api/users/:id', auth, role('admin'), asyncRoute(async (req, res) => {
  const { name, email, phone, designation, role: userRole, status, password } = req.body;
  if (Number(req.params.id) === req.user.user_id && status === 'inactive') return res.status(400).json({ message: 'You cannot deactivate your own account.' });
  if (password) {
    if (String(password).length < 8) return res.status(400).json({ message: 'Passwords must be at least 8 characters.' });
    const hash = await bcrypt.hash(password, 12);
    await db.execute('UPDATE users SET name=?, email=?, phone=?, designation=?, role=?, status=?, password=? WHERE user_id=?', [name, email.toLowerCase(), phone || null, designation || null, userRole, status, hash, req.params.id]);
  } else {
    await db.execute('UPDATE users SET name=?, email=?, phone=?, designation=?, role=?, status=? WHERE user_id=?', [name, email.toLowerCase(), phone || null, designation || null, userRole, status, req.params.id]);
  }
  res.json({ message: 'Account updated.' });
}));

app.get('/api/courses', auth, asyncRoute(async (_req, res) => {
  const [rows] = await db.execute('SELECT c.*, COUNT(DISTINCT m.module_id) AS module_count, COALESCE(SUM(m.planned_hours), 0) AS module_hours FROM courses c LEFT JOIN modules m ON m.course_id = c.course_id GROUP BY c.course_id ORDER BY c.start_date IS NULL, c.start_date DESC, c.course_id DESC');
  res.json(rows);
}));
app.post('/api/courses', auth, role('admin'), asyncRoute(async (req, res) => {
  const { course_name, description, start_date, end_date, total_planned_hours, status } = req.body;
  if (!course_name) return res.status(400).json({ message: 'Course name is required.' });
  const [result] = await db.execute('INSERT INTO courses (course_name, description, start_date, end_date, total_planned_hours, status) VALUES (?, ?, ?, ?, ?, ?)', [course_name, description || null, start_date || null, end_date || null, total_planned_hours || 0, status || 'planned']);
  res.status(201).json({ course_id: result.insertId });
}));
app.put('/api/courses/:id', auth, role('admin'), asyncRoute(async (req, res) => {
  const { course_name, description, start_date, end_date, total_planned_hours, status } = req.body;
  await db.execute('UPDATE courses SET course_name=?, description=?, start_date=?, end_date=?, total_planned_hours=?, status=? WHERE course_id=?', [course_name, description || null, start_date || null, end_date || null, total_planned_hours || 0, status, req.params.id]);
  res.json({ message: 'Course updated.' });
}));

app.get('/api/modules', auth, asyncRoute(async (req, res) => {
  const [rows] = await db.execute('SELECT m.*, c.course_name FROM modules m JOIN courses c ON c.course_id = m.course_id WHERE (? IS NULL OR m.course_id = ?) ORDER BY c.course_name, m.module_name', [req.query.courseId || null, req.query.courseId || null]);
  res.json(rows);
}));
app.post('/api/modules', auth, role('admin'), asyncRoute(async (req, res) => {
  const { course_id, module_name, description, planned_hours, status } = req.body;
  if (!course_id || !module_name) return res.status(400).json({ message: 'Choose a course and enter a module name.' });
  const [result] = await db.execute('INSERT INTO modules (course_id, module_name, description, planned_hours, status) VALUES (?, ?, ?, ?, ?)', [course_id, module_name, description || null, planned_hours || 0, status || 'planned']);
  res.status(201).json({ module_id: result.insertId });
}));
app.put('/api/modules/:id', auth, role('admin'), asyncRoute(async (req, res) => {
  const { course_id, module_name, description, planned_hours, status } = req.body;
  await db.execute('UPDATE modules SET course_id=?, module_name=?, description=?, planned_hours=?, status=? WHERE module_id=?', [course_id, module_name, description || null, planned_hours || 0, status, req.params.id]);
  res.json({ message: 'Module updated.' });
}));

app.get('/api/schedules', auth, asyncRoute(async (req, res) => {
  const conditions = [];
  const values = [];
  if (req.user.role === 'staff') { conditions.push('s.staff_id = ?'); values.push(req.user.user_id); }
  if (req.query.from) { conditions.push('s.schedule_date >= ?'); values.push(req.query.from); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await db.execute(`SELECT s.*, c.course_name, m.module_name, u.name AS staff_name FROM schedules s JOIN courses c ON c.course_id=s.course_id LEFT JOIN modules m ON m.module_id=s.module_id JOIN users u ON u.user_id=s.staff_id ${where} ORDER BY s.schedule_date DESC, s.start_time`, values);
  res.json(rows);
}));
app.post('/api/schedules', auth, role('admin'), asyncRoute(async (req, res) => {
  const { course_id, module_id, staff_id, schedule_date, start_time, end_time, session_type, topic } = req.body;
  if (!course_id || !staff_id || !schedule_date || !start_time || !end_time) return res.status(400).json({ message: 'Course, staff, date, and session times are required.' });
  const [result] = await db.execute('INSERT INTO schedules (course_id, module_id, staff_id, schedule_date, start_time, end_time, session_type, topic, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [course_id, module_id || null, staff_id, schedule_date, start_time, end_time, session_type || 'lecture', topic || null, req.user.user_id]);
  res.status(201).json({ schedule_id: result.insertId });
}));
app.put('/api/schedules/:id', auth, role('admin'), asyncRoute(async (req, res) => {
  const { course_id, module_id, staff_id, schedule_date, start_time, end_time, session_type, topic, status } = req.body;
  await db.execute('UPDATE schedules SET course_id=?, module_id=?, staff_id=?, schedule_date=?, start_time=?, end_time=?, session_type=?, topic=?, status=? WHERE schedule_id=?', [course_id, module_id || null, staff_id, schedule_date, start_time, end_time, session_type, topic || null, status, req.params.id]);
  res.json({ message: 'Schedule updated.' });
}));

app.get('/api/logs', auth, asyncRoute(async (req, res) => {
  const statusFilter = req.query.status && ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : null;
  const staffOnly = req.user.role === 'staff';
  const [rows] = await db.execute(`SELECT tl.*, u.name AS staff_name, c.course_name, m.module_name, s.schedule_date, s.start_time AS scheduled_start, s.end_time AS scheduled_end, reviewer.name AS reviewer_name FROM teaching_logs tl JOIN users u ON u.user_id=tl.staff_id JOIN schedules s ON s.schedule_id=tl.schedule_id JOIN courses c ON c.course_id=s.course_id LEFT JOIN modules m ON m.module_id=s.module_id LEFT JOIN users reviewer ON reviewer.user_id=tl.reviewed_by WHERE (? IS NULL OR tl.status=?) AND (? = 0 OR tl.staff_id=?) ORDER BY tl.submitted_at DESC`, [statusFilter, statusFilter, staffOnly ? 1 : 0, req.user.user_id]);
  res.json(rows);
}));
app.post('/api/logs', auth, role('staff'), asyncRoute(async (req, res) => {
  const { schedule_id, topics_covered, actual_start_time, actual_end_time, hours_completed, remarks } = req.body;
  if (!schedule_id || !topics_covered || !hours_completed) return res.status(400).json({ message: 'Choose a session, enter topics, and add completed hours.' });
  const [scheduled] = await db.execute("SELECT schedule_id FROM schedules WHERE schedule_id=? AND staff_id=? AND status='scheduled' AND (schedule_date < CURDATE() OR (schedule_date = CURDATE() AND end_time <= CURTIME()))", [schedule_id, req.user.user_id]);
  if (!scheduled[0]) return res.status(403).json({ message: 'You can submit a log only after your assigned session has ended.' });
  const [existing] = await db.execute('SELECT log_id FROM teaching_logs WHERE schedule_id=? AND staff_id=?', [schedule_id, req.user.user_id]);
  if (existing[0]) return res.status(409).json({ message: 'A log has already been submitted for this session.' });
  const [result] = await db.execute('INSERT INTO teaching_logs (schedule_id, staff_id, topics_covered, actual_start_time, actual_end_time, hours_completed, remarks) VALUES (?, ?, ?, ?, ?, ?, ?)', [schedule_id, req.user.user_id, topics_covered, actual_start_time || null, actual_end_time || null, hours_completed, remarks || null]);
  await db.execute("UPDATE schedules SET status='completed' WHERE schedule_id=?", [schedule_id]);
  res.status(201).json({ log_id: result.insertId });
}));
app.put('/api/logs/:id', auth, role('staff'), asyncRoute(async (req, res) => {
  const { topics_covered, actual_start_time, actual_end_time, hours_completed, remarks } = req.body;
  if (!topics_covered || !hours_completed) return res.status(400).json({ message: 'Enter topics covered and completed hours.' });
  const [result] = await db.execute("UPDATE teaching_logs SET topics_covered=?, actual_start_time=?, actual_end_time=?, hours_completed=?, remarks=?, status='pending', reviewed_by=NULL, rejection_reason=NULL, reviewed_at=NULL WHERE log_id=? AND staff_id=? AND status='rejected'", [topics_covered, actual_start_time || null, actual_end_time || null, hours_completed, remarks || null, req.params.id, req.user.user_id]);
  if (!result.affectedRows) return res.status(409).json({ message: 'Only a rejected log can be edited and resubmitted.' });
  res.json({ message: 'Log updated and resubmitted for review.' });
}));
app.patch('/api/logs/:id/review', auth, role('admin'), asyncRoute(async (req, res) => {
  const { status, rejection_reason } = req.body;
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'Choose approve or reject.' });
  if (status === 'rejected' && !String(rejection_reason || '').trim()) return res.status(400).json({ message: 'Add a reason so staff can update the log.' });
  const [result] = await db.execute("UPDATE teaching_logs SET status=?, reviewed_by=?, rejection_reason=?, reviewed_at=NOW() WHERE log_id=? AND status='pending'", [status, req.user.user_id, status === 'rejected' ? rejection_reason : null, req.params.id]);
  if (!result.affectedRows) return res.status(409).json({ message: 'This log was already reviewed.' });
  res.json({ message: `Log ${status}.` });
}));

app.get('/api/reports', auth, role('admin'), asyncRoute(async (_req, res) => {
  const [workload] = await db.execute("SELECT u.user_id, u.name, u.designation, COUNT(DISTINCT s.schedule_id) AS assigned_sessions, COALESCE(SUM(CASE WHEN tl.status='approved' THEN tl.hours_completed ELSE 0 END),0) AS approved_hours, SUM(CASE WHEN tl.status='pending' THEN 1 ELSE 0 END) AS pending_logs FROM users u LEFT JOIN schedules s ON s.staff_id=u.user_id LEFT JOIN teaching_logs tl ON tl.schedule_id=s.schedule_id WHERE u.role='staff' AND u.status='active' GROUP BY u.user_id ORDER BY approved_hours DESC, u.name");
  const [courses] = await db.execute("SELECT c.course_id, c.course_name, c.total_planned_hours, COUNT(DISTINCT s.schedule_id) AS scheduled_sessions, COUNT(DISTINCT CASE WHEN tl.status='approved' THEN tl.log_id END) AS approved_logs, COALESCE(SUM(CASE WHEN tl.status='approved' THEN tl.hours_completed ELSE 0 END),0) AS completed_hours FROM courses c LEFT JOIN schedules s ON s.course_id=c.course_id LEFT JOIN teaching_logs tl ON tl.schedule_id=s.schedule_id WHERE c.status <> 'archived' GROUP BY c.course_id ORDER BY c.course_name");
  res.json({ workload, courses });
}));

const clientBuild = path.join(__dirname, '..', 'dist');
app.use(express.static(clientBuild));
app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientBuild, 'index.html')));

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'That email address is already in use.' });
  if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'One of the selected records no longer exists.' });
  res.status(500).json({ message: 'Something went wrong. Check the server and database connection.' });
});

app.listen(port, () => console.log(`Course Management API listening on http://localhost:${port}`));
