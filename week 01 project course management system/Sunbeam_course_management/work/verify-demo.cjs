require('dotenv').config();

async function json(url, options = {}) {
  const response = await fetch(url, options);
  const payload = await response.json();
  return { response, payload };
}

(async () => {
  const base = 'http://127.0.0.1:4000/api';
  const adminLogin = await json(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: process.env.INITIAL_ADMIN_EMAIL, password: process.env.INITIAL_ADMIN_PASSWORD }) });
  const staffLogin = await json(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: process.env.DEMO_STAFF_EMAIL, password: process.env.DEMO_STAFF_PASSWORD }) });
  if (!adminLogin.response.ok || !staffLogin.response.ok) throw new Error(`Sign-in failed (admin ${adminLogin.response.status}, staff ${staffLogin.response.status}).`);
  const adminHeaders = { Authorization: `Bearer ${adminLogin.payload.token}` };
  const staffHeaders = { Authorization: `Bearer ${staffLogin.payload.token}` };
  const [health, adminDashboard, staffDashboard, adminSchedules, staffSchedules, adminLogs, staffLogs, reports, forbidden] = await Promise.all([
    json(`${base}/health`), json(`${base}/dashboard`, { headers: adminHeaders }), json(`${base}/dashboard`, { headers: staffHeaders }),
    json(`${base}/schedules`, { headers: adminHeaders }), json(`${base}/schedules`, { headers: staffHeaders }),
    json(`${base}/logs`, { headers: adminHeaders }), json(`${base}/logs`, { headers: staffHeaders }),
    json(`${base}/reports`, { headers: adminHeaders }), json(`${base}/users`, { headers: staffHeaders }),
  ]);
  if (!health.response.ok || !adminDashboard.response.ok || !staffDashboard.response.ok || !adminSchedules.response.ok || !staffSchedules.response.ok || !adminLogs.response.ok || !staffLogs.response.ok || !reports.response.ok || forbidden.response.status !== 403) {
    throw new Error('One or more role or dashboard requests failed.');
  }
  const statusCounts = adminLogs.payload.reduce((counts, log) => ({ ...counts, [log.status]: (counts[log.status] || 0) + 1 }), {});
  console.log(`API healthy. Admin and staff sign-ins pass; staff-only account access is enforced. Demo: ${adminDashboard.payload.courses} courses, ${adminDashboard.payload.staff} staff, ${adminSchedules.payload.length} sessions, ${adminLogs.payload.length} logs (${JSON.stringify(statusCounts)}). Staff sees ${staffSchedules.payload.length} assigned sessions and ${staffLogs.payload.length} own logs; reports return ${reports.payload.workload.length} staff rows.`);
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
