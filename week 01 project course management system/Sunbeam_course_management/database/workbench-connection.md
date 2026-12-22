# MySQL Workbench connection

Create a **Standard TCP/IP** connection with these settings:

| Setting | Value |
| --- | --- |
| Connection name | Sunbeam Course Demo |
| Hostname | `127.0.0.1` |
| Port | `3307` |
| Username | `course_app` |
| Password | Use `DB_PASSWORD` from the project `.env` file |
| Default schema | `sunbeam_course_management` |

Use **Test Connection**, then open `database/view-demo-data.sql` in the SQL editor and execute it to browse the courses, modules, accounts, schedules, and teaching logs. Password hashes are excluded from the view queries.

The local MySQL instance is project-local. If it is stopped, start it from the project folder with `npm run db:start`.
