import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, ArrowDownToLine, BookOpen, CalendarDays, Check, ChevronDown, ClipboardCheck,
  Clock3, GraduationCap, LayoutDashboard, LogOut, Menu, Plus, Search, ShieldCheck,
  Users, X, XCircle,
} from 'lucide-react';
import './styles.css';

const API = '/api';
const readToken = () => localStorage.getItem('course-token');
async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(readToken() ? { Authorization: `Bearer ${readToken()}` } : {}),
      ...options.headers,
    },
  });
  const payload = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('session-expired'));
    throw new Error(payload?.message || 'Could not complete that request.');
  }
  return payload;
}
const post = (body) => ({ method: 'POST', body: JSON.stringify(body) });
const put = (body) => ({ method: 'PUT', body: JSON.stringify(body) });
const dateText = (value) => value ? new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const timeText = (value) => value ? String(value).slice(0, 5) : '—';
const titleCase = (value = '') => value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

const navigation = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'courses', label: 'Courses & modules', icon: BookOpen, admin: true },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays },
  { id: 'staff', label: 'Staff', icon: Users, admin: true },
  { id: 'logs', label: 'Daily logs', icon: ClipboardCheck },
  { id: 'reports', label: 'Reports', icon: Activity, admin: true },
];

function SignIn({ onSignedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const result = await request('/auth/login', post({ email, password }));
      localStorage.setItem('course-token', result.token);
      onSignedIn(result.user);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <main className="signin-page">
    <section className="signin-card">
      <div className="brand-mark"><span className="sun">☀</span><div><strong>Sunbeam</strong><small>COURSE MANAGEMENT</small></div></div>
      <div className="signin-copy"><span className="eyebrow">STAFF PORTAL</span><h1>Welcome back</h1><p>Sign in to manage courses, schedules, and teaching logs.</p></div>
      <form onSubmit={submit} className="signin-form">
        <label>Email address<input autoFocus type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@sunbeam.edu" /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /></label>
        {error && <div className="form-error">{error}</div>}
        <button className="button primary signin-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}<span>→</span></button>
      </form>
      <div className="signin-foot"><ShieldCheck size={15} /> Accounts are managed by your course administrator.</div>
    </section>
    <div className="signin-decoration"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="deco-content"><GraduationCap size={58}/><span>Manage · Track · Verify · Report</span></div></div>
  </main>;
}

function FormDialog({ config, close }) {
  const [values, setValues] = useState(config.initial || {});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (name, value) => setValues((current) => ({ ...current, [name]: value }));
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try { await config.save(values); close(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && close()}>
    <form className="dialog" onSubmit={submit}>
      <div className="dialog-head"><div><span className="eyebrow">WORKSPACE</span><h2>{config.title}</h2></div><button type="button" className="icon-button" onClick={close} aria-label="Close"><X size={19}/></button></div>
      <div className="dialog-fields">
        {config.fields.map((field) => <label className={field.wide ? 'wide' : ''} key={field.name}>{field.label}
          {field.kind === 'select' ? <select required={field.required !== false} value={values[field.name] ?? ''} onChange={(event) => set(field.name, event.target.value)}>
            {field.placeholder && <option value="">{field.placeholder}</option>}{field.options?.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
          </select> : field.kind === 'textarea' ? <textarea required={field.required} rows="3" value={values[field.name] ?? ''} onChange={(event) => set(field.name, event.target.value)} placeholder={field.placeholder || ''}/> : <input required={field.required} type={field.kind || 'text'} min={field.min} step={field.step} value={values[field.name] ?? ''} onChange={(event) => set(field.name, event.target.value)} placeholder={field.placeholder || ''}/>}
        </label>)}
      </div>
      {error && <div className="form-error dialog-error">{error}</div>}
      <div className="dialog-actions"><button type="button" className="button secondary" onClick={close}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Saving…' : config.submitLabel || 'Save changes'}</button></div>
    </form>
  </div>;
}

function DataTable({ columns, rows, empty = 'Nothing here yet.', actions }) {
  return <div className="table-wrap"><table><thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}{actions && <th className="action-head">Actions</th>}</tr></thead>
    <tbody>{rows.length ? rows.map((row, index) => <tr key={row.user_id || row.course_id || row.schedule_id || row.log_id || row.module_id || index}>{columns.map((column) => <td key={column.key}>{column.render ? column.render(row) : row[column.key] ?? '—'}</td>)}{actions && <td className="row-actions">{actions(row)}</td>}</tr>) : <tr><td className="empty-cell" colSpan={columns.length + (actions ? 1 : 0)}>{empty}</td></tr>}</tbody></table></div>;
}
function Status({ value }) { return <span className={`status status-${String(value || '').toLowerCase()}`}>{titleCase(value || 'Unknown')}</span>; }
function StatCard({ icon: Icon, label, value, note, tone }) { return <article className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={19}/></div><div className="stat-copy"><span>{label}</span><strong>{value ?? '—'}</strong><small>{note}</small></div></article>; }
function SectionHeading({ eyebrow, title, subtitle, action }) { return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</div>; }

function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(readToken()));
  const [page, setPage] = useState('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const isAdmin = user?.role === 'admin';
  const reload = () => setRefresh((value) => value + 1);
  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 3000); };
  const signOut = useCallback(() => { localStorage.removeItem('course-token'); setUser(null); setData({}); }, []);

  useEffect(() => {
    const expire = () => signOut(); window.addEventListener('session-expired', expire);
    return () => window.removeEventListener('session-expired', expire);
  }, [signOut]);
  useEffect(() => {
    if (!readToken()) { setChecking(false); return; }
    request('/auth/me').then((result) => setUser(result.user)).catch(signOut).finally(() => setChecking(false));
  }, [signOut]);
  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const loads = {
      dashboard: () => request('/dashboard'),
      courses: () => Promise.all([request('/courses'), request('/modules')]).then(([courses, modules]) => ({ courses, modules })),
      schedule: () => Promise.all([request('/schedules'), request('/courses'), request('/modules'), ...(isAdmin ? [request('/users')] : [])]).then(([schedules, courses, modules, users]) => ({ schedules, courses, modules, users: users || [] })),
      staff: () => request('/users'),
      logs: () => Promise.all([request('/logs'), request('/schedules')]).then(([logs, schedules]) => ({ logs, schedules })),
      reports: () => request('/reports'),
    };
    (loads[page] || loads.dashboard)().then((result) => setData(result)).catch((err) => notify(err.message)).finally(() => setLoading(false));
  }, [page, refresh, user, isAdmin]);

  if (checking) return <div className="boot-screen"><div className="loader"/>Loading your workspace…</div>;
  if (!user) return <SignIn onSignedIn={(signedIn) => { setUser(signedIn); setPage('dashboard'); }} />;
  const visibleNav = navigation.filter((item) => !item.admin || isAdmin);
  const current = visibleNav.find((item) => item.id === page) || visibleNav[0];
  const openDialog = (config) => setDialog(config);
  const saveAndRefresh = async (url, method, values, message) => { await request(url, method(values)); notify(message); reload(); };
  const navPage = (id) => { setPage(id); setQuery(''); setMenuOpen(false); };
  const searchable = (rows, keys) => rows?.filter((row) => keys.some((key) => String(row[key] || '').toLowerCase().includes(query.toLowerCase()))) || [];
  const button = (label, onClick, Icon = Plus) => <button className="button primary" onClick={onClick}><Icon size={16}/>{label}</button>;

  function addUser() {
    openDialog({ title: 'Add staff account', fields: [
      { name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email', kind: 'email', required: true },
      { name: 'password', label: 'Temporary password', kind: 'password', required: true }, { name: 'phone', label: 'Phone' },
      { name: 'designation', label: 'Designation' }, { name: 'role', label: 'Role', kind: 'select', options: [{ value: 'staff', label: 'Staff' }, { value: 'admin', label: 'Admin' }] },
    ], initial: { role: 'staff' }, save: (values) => saveAndRefresh('/users', post(values), values, 'Account created.') });
  }
  function editUser(row) {
    openDialog({ title: `Edit ${row.name}`, fields: [
      { name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email', kind: 'email', required: true },
      { name: 'phone', label: 'Phone', required: false }, { name: 'designation', label: 'Designation', required: false },
      { name: 'role', label: 'Role', kind: 'select', options: [{ value: 'staff', label: 'Staff' }, { value: 'admin', label: 'Admin' }] },
      { name: 'status', label: 'Account status', kind: 'select', options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] },
      { name: 'password', label: 'Replace password (optional)', kind: 'password', required: false },
    ], initial: { ...row, password: '' }, save: (values) => saveAndRefresh(`/users/${row.user_id}`, put(values), values, 'Account updated.') });
  }
  function addCourse(row) {
    openDialog({ title: row ? 'Edit course' : 'Create course', fields: [
      { name: 'course_name', label: 'Course name', required: true, wide: true }, { name: 'description', label: 'Description', kind: 'textarea', required: false, wide: true },
      { name: 'start_date', label: 'Start date', kind: 'date', required: false }, { name: 'end_date', label: 'End date', kind: 'date', required: false },
      { name: 'total_planned_hours', label: 'Planned hours', kind: 'number', min: 0, step: '0.25', required: true },
      { name: 'status', label: 'Status', kind: 'select', options: ['planned', 'active', 'completed', 'archived'].map((value) => ({ value, label: titleCase(value) })) },
    ], initial: row || { status: 'planned', total_planned_hours: 0 }, save: (values) => saveAndRefresh(row ? `/courses/${row.course_id}` : '/courses', row ? put(values) : post(values), values, row ? 'Course updated.' : 'Course created.') });
  }
  function addModule(courseId) {
    const courses = data.courses || [];
    openDialog({ title: 'Add course module', fields: [
      { name: 'course_id', label: 'Course', kind: 'select', options: courses.map((course) => ({ value: course.course_id, label: course.course_name })) },
      { name: 'module_name', label: 'Module name', required: true }, { name: 'planned_hours', label: 'Planned hours', kind: 'number', min: 0, step: '0.25', required: true },
      { name: 'description', label: 'Description', kind: 'textarea', required: false, wide: true },
      { name: 'status', label: 'Status', kind: 'select', options: ['planned', 'active', 'completed'].map((value) => ({ value, label: titleCase(value) })) },
    ], initial: { course_id: courseId || courses[0]?.course_id, planned_hours: 0, status: 'planned' }, save: (values) => saveAndRefresh('/modules', post(values), values, 'Module added.') });
  }
  function editModule(row) {
    openDialog({ title: 'Edit course module', fields: [
      { name: 'course_id', label: 'Course', kind: 'select', options: (data.courses || []).map((course) => ({ value: course.course_id, label: course.course_name })) },
      { name: 'module_name', label: 'Module name', required: true }, { name: 'planned_hours', label: 'Planned hours', kind: 'number', min: 0, step: '0.25', required: true },
      { name: 'description', label: 'Description', kind: 'textarea', required: false, wide: true },
      { name: 'status', label: 'Status', kind: 'select', options: ['planned', 'active', 'completed'].map((value) => ({ value, label: titleCase(value) })) },
    ], initial: row, save: (values) => saveAndRefresh(`/modules/${row.module_id}`, put(values), values, 'Module updated.') });
  }
  function addSchedule(row) {
    const staff = (data.users || []).filter((person) => person.role === 'staff' && person.status === 'active');
    const courses = data.courses || [];
    openDialog({ title: row ? 'Edit scheduled session' : 'Schedule a session', fields: [
      { name: 'course_id', label: 'Course', kind: 'select', options: courses.map((item) => ({ value: item.course_id, label: item.course_name })) },
      { name: 'module_id', label: 'Module', kind: 'select', required: false, options: (data.modules || []).map((item) => ({ value: item.module_id, label: `${item.module_name} · ${item.course_name}` })) },
      { name: 'staff_id', label: 'Assigned staff', kind: 'select', options: staff.map((item) => ({ value: item.user_id, label: item.name })) },
      { name: 'schedule_date', label: 'Date', kind: 'date', required: true }, { name: 'start_time', label: 'Start time', kind: 'time', required: true },
      { name: 'end_time', label: 'End time', kind: 'time', required: true }, { name: 'session_type', label: 'Session type', kind: 'select', options: ['lecture', 'practical', 'workshop', 'other'].map((value) => ({ value, label: titleCase(value) })) },
      { name: 'topic', label: 'Topic', required: false, wide: true },
    ], initial: row || { session_type: 'lecture', schedule_date: new Date().toISOString().slice(0, 10) }, save: (values) => saveAndRefresh(row ? `/schedules/${row.schedule_id}` : '/schedules', row ? put({ ...values, status: row.status }) : post(values), values, row ? 'Schedule updated.' : 'Session scheduled.') });
  }
  function submitLog() {
    const options = (data.schedules || []).filter((item) => {
      const sessionEnd = new Date(`${String(item.schedule_date).slice(0, 10)}T${String(item.end_time).slice(0, 8)}`);
      return item.status === 'scheduled' && sessionEnd <= new Date() && !data.logs?.some((log) => log.schedule_id === item.schedule_id);
    }).map((item) => ({ value: item.schedule_id, label: `${dateText(item.schedule_date)} · ${item.course_name} · ${timeText(item.start_time)}` }));
    if (!options.length) { notify('There are no unlogged assigned sessions yet.'); return; }
    openDialog({ title: 'Submit daily teaching log', fields: [
      { name: 'schedule_id', label: 'Assigned session', kind: 'select', options },
      { name: 'hours_completed', label: 'Hours completed', kind: 'number', min: 0.25, step: '0.25', required: true },
      { name: 'actual_start_time', label: 'Actual start', kind: 'time', required: false }, { name: 'actual_end_time', label: 'Actual end', kind: 'time', required: false },
      { name: 'topics_covered', label: 'Topics covered', kind: 'textarea', required: true, wide: true }, { name: 'remarks', label: 'Remarks', kind: 'textarea', required: false, wide: true },
    ], initial: { hours_completed: 1 }, save: (values) => saveAndRefresh('/logs', post(values), values, 'Log submitted for review.') });
  }
  function editRejectedLog(row) {
    openDialog({ title: 'Update rejected teaching log', fields: [
      { name: 'hours_completed', label: 'Hours completed', kind: 'number', min: 0.25, step: '0.25', required: true },
      { name: 'actual_start_time', label: 'Actual start', kind: 'time', required: false }, { name: 'actual_end_time', label: 'Actual end', kind: 'time', required: false },
      { name: 'topics_covered', label: 'Topics covered', kind: 'textarea', required: true, wide: true }, { name: 'remarks', label: 'Remarks', kind: 'textarea', required: false, wide: true },
    ], initial: row, save: (values) => saveAndRefresh(`/logs/${row.log_id}`, put(values), values, 'Log updated and resubmitted.') });
  }

  function renderDashboard() {
    const cards = [
      { icon: BookOpen, label: 'Active courses', value: data.courses, note: 'Courses in the catalogue', tone: 'blue' },
      ...(isAdmin ? [{ icon: Users, label: 'Active staff', value: data.staff, note: 'Teaching team members', tone: 'violet' }] : []),
      { icon: CalendarDays, label: 'Upcoming sessions', value: data.upcoming, note: 'Scheduled from today', tone: 'green' },
      { icon: Clock3, label: isAdmin ? 'Pending review' : 'Logs to review', value: data.pending, note: isAdmin ? 'Waiting for approval' : 'Your submitted logs', tone: 'amber' },
    ];
    return <><SectionHeading eyebrow="WORKSPACE OVERVIEW" title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, ${user.name.split(' ')[0]}`} subtitle={isAdmin ? 'Here is what is happening across your course programme.' : 'Here is your teaching schedule and recent activity.'} />
      <div className="stats-grid">{cards.map((card) => <StatCard key={card.label} {...card}/>)}</div>
      <div className="dashboard-grid"><section className="panel"><div className="panel-heading"><div><span className="eyebrow">LATEST ACTIVITY</span><h2>Recent teaching logs</h2></div><button className="text-button" onClick={() => navPage('logs')}>View all <span>→</span></button></div>
        <DataTable columns={[{ key: 'course_name', label: 'Course' }, ...(isAdmin ? [{ key: 'staff_name', label: 'Staff' }] : []), { key: 'topics_covered', label: 'Topics', render: (row) => <span className="truncate" title={row.topics_covered}>{row.topics_covered}</span> }, { key: 'hours_completed', label: 'Hours', render: (row) => `${Number(row.hours_completed).toFixed(1)} h` }, { key: 'status', label: 'Status', render: (row) => <Status value={row.status}/> }]} rows={data.recent || []} empty="No teaching logs have been submitted." />
      </section><aside className="panel quick-panel"><span className="eyebrow">QUICK ACTIONS</span><h2>Keep things moving</h2><p>{isAdmin ? 'Update the programme and follow up on staff activity.' : 'Record completed sessions so your work can be verified.'}</p>
        {isAdmin ? <><button className="quick-action" onClick={() => navPage('courses')}><span className="quick-icon blue"><BookOpen size={17}/></span><span><b>Manage courses</b><small>Courses and modules</small></span><span className="arrow">→</span></button><button className="quick-action" onClick={() => navPage('schedule')}><span className="quick-icon green"><CalendarDays size={17}/></span><span><b>Create a schedule</b><small>Assign teaching sessions</small></span><span className="arrow">→</span></button><button className="quick-action" onClick={() => navPage('logs')}><span className="quick-icon amber"><ClipboardCheck size={17}/></span><span><b>Review daily logs</b><small>Verify submitted work</small></span><span className="arrow">→</span></button></> : <><button className="quick-action" onClick={() => navPage('schedule')}><span className="quick-icon green"><CalendarDays size={17}/></span><span><b>View my schedule</b><small>Check assigned sessions</small></span><span className="arrow">→</span></button><button className="quick-action" onClick={() => navPage('logs')}><span className="quick-icon amber"><ClipboardCheck size={17}/></span><span><b>Submit a teaching log</b><small>Record topics and hours</small></span><span className="arrow">→</span></button></>}</aside></div>
    </>;
  }
  function renderCourses() {
    const rows = searchable(data.courses || [], ['course_name', 'description', 'status']);
    return <><SectionHeading eyebrow="PROGRAMME SETUP" title="Courses & modules" subtitle="Organize course details, milestones, and planned teaching hours." action={button('New course', () => addCourse())}/>
      <div className="toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search courses…"/></div><span className="result-count">{rows.length} courses</span></div>
      <section className="panel"><DataTable columns={[
        { key: 'course_name', label: 'Course', render: (row) => <div className="primary-cell"><b>{row.course_name}</b><small>{row.description || 'No description added'}</small></div> },
        { key: 'dates', label: 'Course dates', render: (row) => <span>{dateText(row.start_date)} – {dateText(row.end_date)}</span> },
        { key: 'module_count', label: 'Modules', render: (row) => <span className="count-pill">{row.module_count} modules</span> },
        { key: 'total_planned_hours', label: 'Planned', render: (row) => `${Number(row.total_planned_hours || 0).toFixed(1)} h` },
        { key: 'status', label: 'Status', render: (row) => <Status value={row.status}/> },
      ]} rows={rows} empty="Create your first course to get started." actions={(row) => <><button className="table-action" onClick={() => addModule(row.course_id)}>+ Module</button><button className="table-action muted" onClick={() => addCourse(row)}>Edit</button></>}/></section>
      <div className="subsection-head"><div><h2>Module catalogue</h2><p>Modules linked to each course.</p></div></div><section className="panel"><DataTable columns={[{ key: 'module_name', label: 'Module', render: (row) => <b>{row.module_name}</b> }, { key: 'course_name', label: 'Course' }, { key: 'planned_hours', label: 'Planned hours', render: (row) => `${Number(row.planned_hours || 0).toFixed(1)} h` }, { key: 'status', label: 'Status', render: (row) => <Status value={row.status}/> }]} rows={data.modules || []} empty="Modules will appear here when added to a course." actions={(row) => <button className="table-action" onClick={() => editModule(row)}>Edit</button>}/></section>
    </>;
  }
  function renderStaff() {
    const rows = searchable(data || [], ['name', 'email', 'designation', 'role', 'status']);
    return <><SectionHeading eyebrow="PEOPLE & ACCESS" title="Staff directory" subtitle="Manage the team and their sign-in accounts." action={button('Add staff', addUser)}/>
      <div className="toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search staff…"/></div><span className="result-count">{rows.length} accounts</span></div>
      <section className="panel"><DataTable columns={[{ key: 'name', label: 'Name', render: (row) => <div className="person-cell"><span className="avatar small-avatar">{row.name?.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><b>{row.name}</b></div> }, { key: 'email', label: 'Email' }, { key: 'designation', label: 'Designation' }, { key: 'phone', label: 'Phone' }, { key: 'role', label: 'Role', render: (row) => <span className="role-chip">{titleCase(row.role)}</span> }, { key: 'status', label: 'Status', render: (row) => <Status value={row.status}/> }]} rows={rows} empty="No accounts found." actions={(row) => <button className="table-action" onClick={() => editUser(row)}>Edit</button>}/></section>
    </>;
  }
  function renderSchedule() {
    const rows = searchable(data.schedules || [], ['course_name', 'module_name', 'staff_name', 'topic', 'status']);
    return <><SectionHeading eyebrow="TEACHING PLAN" title="Schedule" subtitle={isAdmin ? 'Create and assign sessions to your teaching team.' : 'Your assigned sessions and teaching plan.'} action={isAdmin && button('Schedule session', () => addSchedule())}/>
      <div className="toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search schedule…"/></div><span className="result-count">{rows.length} sessions</span></div>
      <section className="panel"><DataTable columns={[{ key: 'schedule_date', label: 'Date', render: (row) => <b>{dateText(row.schedule_date)}</b> }, { key: 'time', label: 'Time', render: (row) => <span className="time-cell">{timeText(row.start_time)} <i>to</i> {timeText(row.end_time)}</span> }, { key: 'course_name', label: 'Course', render: (row) => <div className="primary-cell"><b>{row.course_name}</b><small>{row.module_name || titleCase(row.session_type)}</small></div> }, ...(isAdmin ? [{ key: 'staff_name', label: 'Assigned to' }] : []), { key: 'topic', label: 'Topic' }, { key: 'status', label: 'Status', render: (row) => <Status value={row.status}/> }]} rows={rows} empty={isAdmin ? 'Create a schedule to assign the first session.' : 'No sessions have been assigned to you.'} actions={isAdmin ? (row) => <button className="table-action" onClick={() => addSchedule(row)}>Edit</button> : null}/></section>
    </>;
  }
  function reviewLog(row, status) {
    const reason = status === 'rejected' ? window.prompt('Why is this log being returned?') : null;
    if (status === 'rejected' && !reason?.trim()) return;
    request(`/logs/${row.log_id}/review`, { method: 'PATCH', body: JSON.stringify({ status, rejection_reason: reason }) }).then(() => { notify(status === 'approved' ? 'Log approved.' : 'Log returned to staff.'); reload(); }).catch((err) => notify(err.message));
  }
  function renderLogs() {
    const rows = searchable(data.logs || [], ['staff_name', 'course_name', 'module_name', 'topics_covered', 'status']);
    return <><SectionHeading eyebrow="SESSION RECORDS" title="Daily teaching logs" subtitle={isAdmin ? 'Review the work submitted by staff and record a decision.' : 'Submit and track your daily teaching records.'} action={!isAdmin && button('Submit a log', submitLog)}/>
      <div className="toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search teaching logs…"/></div><span className="result-count">{rows.length} logs</span></div>
      <section className="panel"><DataTable columns={[...(isAdmin ? [{ key: 'staff_name', label: 'Staff' }] : []), { key: 'course_name', label: 'Course', render: (row) => <div className="primary-cell"><b>{row.course_name}</b><small>{dateText(row.schedule_date)} · {timeText(row.scheduled_start)}</small></div> }, { key: 'topics_covered', label: 'Topics covered', render: (row) => <span className="truncate" title={row.topics_covered}>{row.topics_covered}</span> }, { key: 'hours_completed', label: 'Hours', render: (row) => `${Number(row.hours_completed).toFixed(1)} h` }, { key: 'status', label: 'Status', render: (row) => <Status value={row.status}/> }, { key: 'review', label: 'Review', render: (row) => row.status === 'rejected' ? <span className="reason-text" title={row.rejection_reason}>{row.rejection_reason}</span> : row.reviewer_name || '—' }]} rows={rows} empty={isAdmin ? 'No staff logs have been submitted yet.' : 'You have not submitted any logs yet.'} actions={isAdmin ? (row) => row.status === 'pending' ? <><button className="icon-action approve" title="Approve log" onClick={() => reviewLog(row, 'approved')}><Check size={16}/></button><button className="icon-action reject" title="Reject log" onClick={() => reviewLog(row, 'rejected')}><XCircle size={16}/></button></> : <span className="action-done">Reviewed</span> : (row) => row.status === 'rejected' ? <button className="table-action" onClick={() => editRejectedLog(row)}>Edit & resubmit</button> : <span className="action-done">{row.status === 'pending' ? 'In review' : 'Approved'}</span>}/></section>
    </>;
  }
  function downloadReport() {
    const lines = [['Staff', 'Designation', 'Assigned sessions', 'Approved hours', 'Pending logs'], ...(data.workload || []).map((row) => [row.name, row.designation || '', row.assigned_sessions, row.approved_hours, row.pending_logs])];
    const csv = lines.map((line) => line.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'staff-workload-report.csv'; link.click(); URL.revokeObjectURL(url);
  }
  function renderReports() {
    const maxHours = Math.max(1, ...(data.workload || []).map((row) => Number(row.approved_hours || 0)));
    return <><SectionHeading eyebrow="REPORTS & ANALYTICS" title="Programme reports" subtitle="Track staff workload, approved teaching hours, and course completion." action={<button className="button secondary" onClick={downloadReport}><ArrowDownToLine size={16}/>Export staff CSV</button>}/>
      <div className="report-summary"><div><span className="eyebrow">APPROVED TEACHING HOURS</span><strong>{(data.workload || []).reduce((sum, row) => sum + Number(row.approved_hours || 0), 0).toFixed(1)}<small> hrs</small></strong><p>Across active staff accounts</p></div><div><span className="eyebrow">COURSE PROGRESS</span><strong>{(data.courses || []).reduce((sum, row) => sum + Number(row.approved_logs || 0), 0)}<small> logs</small></strong><p>Approved course session records</p></div><div><span className="eyebrow">AWAITING REVIEW</span><strong>{(data.workload || []).reduce((sum, row) => sum + Number(row.pending_logs || 0), 0)}<small> logs</small></strong><p>Submitted by staff</p></div></div>
      <section className="panel report-panel"><div className="panel-heading"><div><span className="eyebrow">TEAM ACTIVITY</span><h2>Staff workload</h2></div></div><div className="workload-list">{(data.workload || []).length ? data.workload.map((row) => <div className="workload-row" key={row.user_id}><div className="workload-name"><span className="avatar small-avatar">{row.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><span><b>{row.name}</b><small>{row.designation || 'Staff member'}</small></span></div><div className="workload-bar-wrap"><div className="workload-bar"><span style={{ width: `${Math.max(2, Number(row.approved_hours || 0) / maxHours * 100)}%` }}/></div><small>{Number(row.approved_hours || 0).toFixed(1)} approved hrs</small></div><span className="workload-assigned">{row.assigned_sessions} sessions</span><span className="workload-pending">{row.pending_logs} pending</span></div>) : <div className="empty-state">Add staff and schedule sessions to see workload.</div>}</div></section>
      <section className="panel report-panel"><div className="panel-heading"><div><span className="eyebrow">COURSE TRACKING</span><h2>Completion by course</h2></div></div><DataTable columns={[{ key: 'course_name', label: 'Course', render: (row) => <b>{row.course_name}</b> }, { key: 'total_planned_hours', label: 'Planned hours', render: (row) => `${Number(row.total_planned_hours || 0).toFixed(1)} h` }, { key: 'scheduled_sessions', label: 'Scheduled sessions' }, { key: 'approved_logs', label: 'Approved logs' }, { key: 'completed_hours', label: 'Hours completed', render: (row) => `${Number(row.completed_hours || 0).toFixed(1)} h` }]} rows={data.courses || []} empty="Create a course to start tracking progress."/></section>
    </>;
  }
  const pageView = { dashboard: renderDashboard, courses: renderCourses, schedule: renderSchedule, staff: renderStaff, logs: renderLogs, reports: renderReports }[page] || renderDashboard;

  return <div className="app-shell">
    {menuOpen && <button className="mobile-scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation"/>}
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <div className="side-brand"><div className="brand-emblem">☀</div><div><strong>Sunbeam</strong><small>COURSE MANAGEMENT</small></div></div>
      <div className="profile-block"><div className="avatar profile-avatar">{user.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div><div className="profile-info"><b>{user.name}</b><span><i/> {titleCase(user.role)}</span></div><ChevronDown size={16}/></div>
      <div className="side-caption">MENU</div><nav>{visibleNav.map((item) => <button key={item.id} className={`nav-item ${page === item.id ? 'nav-active' : ''}`} onClick={() => navPage(item.id)}><item.icon size={18}/><span>{item.label}</span>{item.id === 'logs' && data.pending > 0 && isAdmin && <i className="nav-badge">{data.pending}</i>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><span className="help-dot"/><div><b>Course workspace</b><small>Secure staff access</small></div></div><button className="logout-button" onClick={signOut}><LogOut size={17}/> Sign out</button></div>
    </aside>
    <div className="main-shell"><header className="topbar"><button className="icon-button menu-button" onClick={() => setMenuOpen((open) => !open)} aria-label="Toggle menu"><Menu size={20}/></button><div className="crumb"><span>Sunbeam</span><b>/</b><strong>{current.label}</strong></div><div className="top-user"><span className="top-avatar">{user.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><span>{user.name}</span><i/></div></header>
      <main className="main-content"><div className="content-inner">{loading && <div className="loading-line"><span/> Updating workspace…</div>}{pageView()}</div><footer className="footer"><span>© {new Date().getFullYear()} Sunbeam Course Management</span><span>Manage <b>·</b> Track <b>·</b> Verify <b>·</b> Report</span></footer></main>
    </div>
    {dialog && <FormDialog key={dialog.title} config={dialog} close={() => setDialog(null)}/>}{toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
