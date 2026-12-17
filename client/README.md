# Task Flow

Task Flow helps small teams organize tasks and manage employee profiles. Managers can review the employee directory, while employees see only their own profile, report, and tasks.

## Features and workflows

- Sign in with a username and password.
- Managers create employee accounts from **Reports**; new accounts are assigned the employee role.
- Only managers can create tasks. The manager selects an employee by username; employee task edits remain limited to tasks assigned to them.
- Managers can view all employee names, usernames, departments, roles, and contact numbers. Employees see only their own report.
- Users can update their name, department, and contact number from **Profile**. Role is read-only.
- Employees reveal the password-change form from **Profile** only when they select **Change password**. Password changes require the current password; existing passwords are never displayed.
- Create, edit, filter, search, complete, and delete tasks. Employees access their own tasks; managers can access all tasks.
- The employee task assistant opens from the logo launcher at the lower-right of the dashboard and summarizes assigned, pending, completed, due-today, future-due, and **In Progress** tasks.
- Employees can ask the assistant to report a task they are starting. The task is marked **In Progress**, and the manager sees the employee's message in **Reports**; updates refresh every 15 seconds.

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
- Name and department are required. The server assigns new accounts the employee role and ignores role changes from profile updates.
- Password changes require the current password and a new password of at least 10 characters.
- Unauthenticated requests receive `401`; non-manager attempts to create accounts receive `403`; missing tasks receive `404`; duplicate usernames receive `409`.
- Password hashes are excluded from API responses.
- Employees can only report work for their own tasks, and managers can only read the work-update feed.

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
- The task assistant uses simple keyword matching rather than a generative AI model. “Today” means open tasks with today's due date; “completed” means tasks currently marked `Done` because completion timestamps are not stored.
- Work updates are in-app only, not email or push notifications, and the manager report polls every 15 seconds.
- The initial manager is provisioned through environment variables. There is no public registration, manager promotion, or password-reset flow.
- Sign-in rate limiting uses in-memory state, so production deployments with multiple API instances should use a shared rate-limit store.
- For production, use HTTPS, a strong private `JWT_SECRET`, and the correct `CLIENT_ORIGIN`.
