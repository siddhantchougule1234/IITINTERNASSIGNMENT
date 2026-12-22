# Sunbeam Course Management

A role-based course workflow with a React dashboard, Express API, and MySQL storage. It follows the supplied course management flow and ER diagram. There is no public registration page.

## Run locally

1. Install Node.js. The project can use the preinstalled MySQL 8.4 server or Docker Desktop.
2. Copy `.env.example` to `.env`. The local setup uses `DB_USER`, `DB_PASSWORD`, `MYSQL_ROOT_PASSWORD`, and `JWT_SECRET` from that file. Choose long random values. To use an existing MySQL server instead, set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` to its connection details.
3. For an isolated local MySQL instance using the installed MySQL 8.4 binaries, run:

   ```powershell
   npm run db:init
   ```

   This initializes a separate data directory at `.local-mysql` and starts MySQL; it does not modify an existing MySQL data directory. Then run `npm run seed-admin` and `npm run demo:seed`. Run `npm run db:start` after a machine restart. Docker Desktop users can instead run `docker compose up -d mysql` and apply the schema.
4. Install dependencies and start the app:

   ```powershell
   npm install
   npm run dev
   ```

5. Open `http://localhost:5173`.

The API runs on `http://localhost:4000`. Set `CLIENT_ORIGIN` if the frontend runs at a different address.
For a single production server, run `npm run build` and then `npm start`; Express serves the generated frontend files and the API from the same origin.

## Accounts

For the project-local setup, `npm run seed-admin` creates the initial admin from `.env` values only when no admin account exists. To create another account interactively, run:

```powershell
npm run provision-user
```

The command asks for a name, email, role, and password, then stores a bcrypt password hash in MySQL. An administrator can add and deactivate staff accounts from the Staff page. The app does not expose a registration endpoint.

`npm run demo:seed` creates sample courses, modules, schedules, and teaching logs. The sample staff sign-in is configured by `DEMO_STAFF_EMAIL` and `DEMO_STAFF_PASSWORD` in `.env`.

Run `npm run db:view` to print all demo tables in the terminal, or open `database/view-demo-data.sql` in a SQL client. The local MySQL connection is `127.0.0.1:3307`, database `sunbeam_course_management`, user `course_app`; the app password is in `.env` as `DB_PASSWORD`.

## Workflow

- Admins manage staff, courses, modules, schedules, log approvals, and reports.
- Staff can view assigned sessions, submit teaching logs, and edit a rejected log before resubmitting it.
- Reports include staff workload and course progress. Staff workload can be exported as CSV.

## Database notes

The schema includes `users`, `courses`, `modules`, `schedules`, and `teaching_logs`, with foreign keys and status enums. The enum values used by the app are declared in `database/schema.sql`.
