# Task Flow

Task Flow helps small teams organize tasks and manage employee profiles. Managers can review the employee directory, while employees see only their own profile, report, and tasks.

## Features and workflows

- Sign in with a username and password.
- Managers create employee accounts and review the directory from the manager-only **Employees** menu; new accounts are assigned the employee role.
- The **Upcoming** menu shows future-due open tasks. Managers see tasks across the team; employees see only their assigned tasks.
- **Manager reports** aggregate MongoDB task data into task statistics, a task-status pie chart, priority breakdown, completion trends, a ranked employee performance bar chart, recent activity, and filtered CSV exports. **My reports** gives employees the same statistics and trends for only their own tasks, plus task history and upcoming deadlines.
- Managers can create, edit, reassign, and delete tasks, set title, description, status, priority, start/due dates, and optional project, and select assignees by username. Task records, progress, comments, and change history are persisted in MongoDB.
- Employees can view only their assigned task details, update status and progress, add work comments, and mark their own tasks complete. The Express API rejects employee task creation/deletion and edits to manager-controlled fields.
- Managers can view all employee names, usernames, departments, roles, and contact numbers. Employees see only their own report.
- Managers can delete employee accounts from the directory. Assigned tasks and their history are retained and unassigned; task history records the manager's removal action.
- Users can update their name, department, and contact number from **Profile**. Role is read-only.
- Employees reveal the password-change form from **Profile** only when they select **Change password**. Password changes require the current password; existing passwords are never displayed.
- Filter and search task cards without horizontal scrolling. Task details include assignment information, comments, and an audit history of task changes.
- The employee task assistant opens from the illustrated launcher at the lower-right of the dashboard and shows assigned, pending, completed, upcoming, current work, and progress quick actions. It uses authenticated employee task data, displays task cards with status, priority, and deadline, and supports natural-language questions.
- Employees confirm task starts and completions in the assistant. Starting work marks the task **In Progress**; completing it marks it **Done**. Both actions create in-app updates visible to managers in **Reports**.

## Architecture

- `client/`: React 19 and Vite application. Page-level views and reusable task components are in `client/src/`.
- `server/`: Express API, authentication, validation, and role-based authorization in `server/index.js`.
- MongoDB: Mongoose stores employee accounts and tasks in the `taskflow` database by default.
- Authentication uses bcrypt password hashes and an HTTP-only session cookie. The API also rate-limits sign-in attempts.

## Run locally

Requirements: Node.js 20.19 or newer and a running MongoDB server.

1. Start the API from the project root:

   ```powershell
   cd server
   npm install
   copy .env.example .env
   ```

   Edit `server/.env`: set a random `JWT_SECRET` of at least 32 characters, plus the first manager's username and password (at least 12 characters). Do not commit `.env`.

   ```powershell
   npm start
   ```

2. In another terminal, start the React app:

   ```powershell
   cd client
   npm install
   copy .env.example .env
   npm run dev
   ```

Open `http://localhost:5173`. The API listens at `http://localhost:3001`. Start MongoDB before starting the API.

The first manager account is created from the bootstrap environment values only when the database has no manager. Manager-created employee passwords must be at least 10 characters.

## Validation and error handling

- Usernames must be 3–30 characters and use letters, numbers, dots, underscores, or hyphens.
- Task titles are limited to 120 characters, descriptions to 5000 characters, and progress to whole-number percentages from 0 to 100. Start dates must be on or before due dates. Work comments are limited to 2000 characters.
- Name and department are required. The server assigns new accounts the employee role and ignores role changes from profile updates.
- Password changes require the current password and a new password of at least 10 characters.
- Unauthenticated requests receive `401`; non-manager attempts to create accounts receive `403`; missing tasks receive `404`; duplicate usernames receive `409`.
- Password hashes are excluded from API responses.
- Employees can only report work for their own tasks, and managers can only read the work-update feed.
- Report analytics use the authenticated session and MongoDB aggregation; employee report queries are scoped to the signed-in user on the server.

## Testing

Run the client checks:

```powershell
cd client
npm run lint
npm run build
```

Run the server checks:

```powershell
cd server
node --check index.js
npm audit
```

Manually verify the main workflows with a manager and an employee account: sign in/out, create an employee, check manager and employee report visibility, confirm an employee cannot change their role, update profile details, change a password, and create/update/delete tasks.

## Known limitations

- There is no automated unit or integration test suite yet; the workflows above require a running MongoDB instance.
- The task assistant uses simple keyword matching rather than a generative AI model. “Today” means open tasks with today's due date.
- Completion timestamps are stored for new task completions. For older completed tasks without a timestamp, report history and trends use the task's last update time as the best available date.
- Work updates are in-app only, not email or push notifications, and the manager report polls every 15 seconds.
- The initial manager is provisioned through environment variables. There is no public registration, manager promotion, or password-reset flow.
- Sign-in rate limiting uses in-memory state, so production deployments with multiple API instances should use a shared rate-limit store.
- For production, use HTTPS, a strong private `JWT_SECRET`, and the correct `CLIENT_ORIGIN`.
