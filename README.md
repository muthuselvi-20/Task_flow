# Task Flow

A full-stack task and team management application built with the **MERN stack**. Task Flow helps managers organize work, assign tasks to employees, monitor progress, review activity, and understand team performance through reports. Employees can view their assigned work, update task progress, add comments, and send work updates.

> **Project status:** The repository contains a React/Vite frontend and an Express/MongoDB backend. The backend bootstraps the first manager account from environment variables. Configure both applications as described below before running the full-stack version.

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Roles and permissions](#roles-and-permissions)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Application architecture](#application-architecture)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Running the application](#running-the-application)
- [API overview](#api-overview)
- [Task workflow](#task-workflow)
- [Demo mode](#demo-mode)
- [Security notes](#security-notes)
- [Troubleshooting](#troubleshooting)
- [Possible improvements](#possible-improvements)

## Overview

Task Flow provides a shared workspace for task coordination. It separates manager and employee capabilities so that work can be assigned centrally while employees update the progress of their own tasks.

The application includes:

- A dashboard and task views.
- Task creation, editing, assignment, and deletion for managers.
- Employee task progress and status updates.
- Task comments and an activity history.
- Employee account management.
- Analytics and report filters.
- A built-in task assistant with quick actions and task-related responses.
- Profile and password management.

The frontend communicates with the backend through Axios. The backend exposes REST API endpoints through Express and stores users, tasks, task history, and work updates in MongoDB using Mongoose.

## Features

### 1. Authentication and profiles

- Sign in with a username and password.
- Session authentication using a JWT stored in an HTTP cookie.
- Restore the current signed-in user when the application is opened or refreshed.
- Sign out and clear the session cookie.
- Update profile details such as name, department, and contact number.
- Change a password after validating the current password.
- Passwords are hashed with `bcryptjs` before being stored.

The server configures an eight-hour session duration and limits repeated login attempts.

### 2. Task management

Managers can:

- Create tasks and assign them to employees.
- Edit task details and assignments.
- Delete tasks.
- Set a task title and description.
- Set a start date and due date.
- Choose a project and labels.
- Set task priority and status.
- Review task progress and activity.

Task statuses:

| Status | Meaning |
| --- | --- |
| `Todo` | Work has not yet started. |
| `In Progress` | Work is currently being done. |
| `Review` | Work is awaiting review. |
| `Done` | Work has been completed. |

Task priorities:

| Priority | Meaning |
| --- | --- |
| `Low` | Can be handled with lower urgency. |
| `Medium` | Normal priority. |
| `High` | Needs additional attention. |
| `Urgent` | Requires immediate attention. |

Task titles are required. The API validates task fields, including status, priority, dates, progress, and text lengths.

### 3. Employee workspace

Employees can:

- View their assigned tasks.
- Update task status and progress.
- Add comments to tasks assigned to them.
- Send a work update to their manager.
- View their own reports and profile.

Employees cannot create or delete tasks, change task assignments, or edit the task's general details through the task update endpoint. Their task update permissions are restricted to status and progress.

### 4. Employee management

Managers can:

- View the employee list.
- Create employee accounts with a username, name, department, contact number, and temporary password.
- Delete employee accounts.

When an employee account is deleted, the backend unassigns that employee's tasks instead of deleting those tasks. It also records the unassignment in each affected task's history.

### 5. Task comments and activity history

Tasks maintain a history of events such as:

- Task creation.
- Task detail changes.
- Assignment or reassignment.
- Status changes.
- Progress changes.
- Comments.

Comments are stored as task history events. The backend retains up to the latest 100 history entries per task.

### 6. Work updates

Employees can submit a work update for one of their assigned, unfinished tasks. Submitting an update moves the task to `In Progress` and creates a work-update record.

Managers can view recent work updates. The backend returns up to the latest 50 updates.

When an employee changes a task to `Done`, the backend also creates a work-update record.

### 7. Reports and analytics

The reports area provides task and team analytics using backend aggregation queries. It includes summary metrics, status and performance visualizations, task activity, and deadline groupings. The report service sends filter values to the analytics endpoint.

Available report filters and exact metric definitions are implemented in `server/index.js` and `client/src/pages/Reports.jsx`.

### 8. Task assistant

The interface includes a floating task assistant with quick actions for:

- Assigned tasks.
- Pending tasks.
- Completed tasks.
- Upcoming deadlines.
- Current work.
- Personal progress.

The assistant uses the application's task and authentication services to work with task information. It is a task-focused in-app assistant; the repository does not show a connection to an external generative-AI model or an LLM API.

---

## Roles and permissions

| Capability | Manager | Employee |
| --- | :---: | :---: |
| View all tasks | Yes | No |
| View own assigned tasks | Yes | Yes |
| Create tasks | Yes | No |
| Assign/reassign tasks | Yes | No |
| Edit task details | Yes | No |
| Delete tasks | Yes | No |
| Update task status | Yes | Yes, own tasks |
| Update task progress | Yes | Yes, own tasks |
| Comment on accessible tasks | Yes | Yes, own tasks |
| View employee list | Yes | Own account only |
| Create employee accounts | Yes | No |
| Delete employee accounts | Yes | No |
| View team work updates | Yes | No |
| View reports | Team reports | Own reports |
| Update own profile/password | Yes | Yes |

Authorization is enforced by the backend, not only by hiding frontend controls.

---

## Technology stack

### Frontend

- **React 19** — component-based user interface.
- **Vite 8** — frontend development server and production build.
- **React Router 7** — client-side routing.
- **Axios** — HTTP requests to the backend.
- **Lucide React** — interface icons.
- **CSS** — application styling and responsive layouts.

### Backend

- **Node.js** — JavaScript runtime.
- **Express 5** — REST API server.
- **MongoDB** — persistent application database.
- **Mongoose 9** — MongoDB object modeling.
- **JSON Web Token (`jsonwebtoken`)** — signed session tokens.
- **bcryptjs** — password hashing.
- **cookie-parser** — session cookie parsing.
- **CORS** — frontend/backend cross-origin configuration.
- **express-rate-limit** — login attempt rate limiting.
- **dotenv** — environment variable loading.

---

## Project structure

```text
Task-Flow/
├── server/
│   ├── data/
│   │   └── tasks.json
│   ├── .env.example
│   ├── .gitignore
│   ├── index.js
│   └── package.json
│
├── client/
│   ├── public/
│   │   ├── task-assistant-bot.png
│   │   ├── task-assistant-logo.jpeg
│   │   ├── icons.svg
│   │   └── favicon.svg
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── Chatbot.jsx
│   │   │   ├── EmployeeCard.jsx
│   │   │   ├── TaskForm.jsx
│   │   │   └── TaskList.jsx
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Employees.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Profile.jsx
│   │   │   ├── Reports.jsx
│   │   │   └── Tasks.jsx
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   ├── authService.js
│   │   │   ├── reportService.js
│   │   │   └── taskService.js
│   │   ├── styles/
│   │   │   └── global.css
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── .gitignore
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
└── .vscode/
    ├── launch.json
    └── settings.json
```

### Important files

| File | Responsibility |
| --- | --- |
| `server/index.js` | Express server, MongoDB schemas, authentication, authorization, validation, and API routes. |
| `client/src/App.jsx` | Main application layout, navigation, routes, and shared task state. |
| `client/src/components/TaskForm.jsx` | Task creation and editing interface. |
| `client/src/components/Chatbot.jsx` | Task assistant interface and task-related actions. |
| `client/src/pages/Reports.jsx` | Reports and analytics interface. |
| `client/src/services/api.js` | Shared Axios client and API base URL. |
| `client/src/services/authService.js` | Authentication, profile, and employee API calls. |
| `client/src/services/taskService.js` | Task API calls and demo-mode task storage. |
| `client/src/services/reportService.js` | Analytics API calls. |

---

## Application architecture

```text
                 ┌──────────────────────────┐
                 │       User / Browser      │
                 └────────────┬─────────────┘
                              │
                              ▼
                 ┌──────────────────────────┐
                 │ React + Vite Frontend    │
                 │ Pages, Components, CSS   │
                 └────────────┬─────────────┘
                              │ Axios / HTTP
                              ▼
                 ┌──────────────────────────┐
                 │     Express REST API     │
                 │ Authentication, Roles,   │
                 │ Validation, Task Logic   │
                 └────────────┬─────────────┘
                              │ Mongoose
                              ▼
                 ┌──────────────────────────┐
                 │        MongoDB           │
                 │ Users, Tasks, History,   │
                 │ Work Updates             │
                 └──────────────────────────┘
```

The frontend reads the API base URL from `VITE_API_BASE_URL`. The Axios client sends cookies with requests using `withCredentials: true`. The backend checks the session cookie and the user's role before allowing protected operations.

---

## Getting started

### Prerequisites

Install the following:

- [Node.js](https://nodejs.org/) (use a current supported LTS release).
- npm (included with Node.js).
- [MongoDB Community Server](https://www.mongodb.com/try/download/community) running locally, or a MongoDB Atlas connection string.
- Git (optional, for cloning the repository).

Check the installations:

```bash
node --version
npm --version
```

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd Task-Flow
```

If you already have the project on your computer, open a terminal in the project root.

### 2. Install backend dependencies

```bash
cd server
npm install
```

### 3. Configure backend environment variables

Create a `.env` file inside the `server` folder by copying `.env.example`.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

Open `server/.env` and configure the values:

```env
MONGODB_URI=mongodb://localhost:27017/taskflow
PORT=3001
CLIENT_ORIGIN=http://localhost:5173

JWT_SECRET=replace_with_a_random_secret_at_least_32_characters

BOOTSTRAP_MANAGER_USERNAME=admin
BOOTSTRAP_MANAGER_PASSWORD=replace_with_a_strong_password_at_least_12_characters
BOOTSTRAP_MANAGER_NAME=Task Flow Manager
BOOTSTRAP_MANAGER_DEPARTMENT=Management
BOOTSTRAP_MANAGER_CONTACT=
```

Important:

- `JWT_SECRET` must be at least 32 characters.
- `BOOTSTRAP_MANAGER_PASSWORD` must be at least 12 characters.
- The first manager account is created automatically when the server connects to MongoDB and no manager account exists.
- Keep `.env` private. Do not commit it to Git.

### 4. Install frontend dependencies

Open a second terminal:

```bash
cd client
npm install
```

### 5. Configure frontend environment variables

Create `client/.env` from `client/.env.example`.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

The local configuration is:

```env
VITE_API_BASE_URL=http://localhost:3001
```

The frontend environment variable must point to the backend API origin. Restart the Vite development server after changing it.

---

## Running the application

Run the backend and frontend in **separate terminals**.

### Terminal 1 — Backend

```bash
cd server
npm start
```

The API starts at:

```text
http://localhost:3001
```

Check the health endpoint:

```text
http://localhost:3001/api/health
```

A healthy response reports the API status and MongoDB connection state.

### Terminal 2 — Frontend

```bash
cd client
npm run dev
```

Open the local URL printed by Vite, normally:

```text
http://localhost:5173
```

Sign in using the manager username and password configured in `server/.env`.

### Frontend quality checks

From the `client` folder:

```bash
npm run lint
npm run build
npm run preview
```

- `npm run lint` runs Oxlint.
- `npm run build` creates the production frontend build in `client/dist`.
- `npm run preview` serves the production build locally for preview.

---

## Environment variables

### Backend — `server/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URI` | Yes for database connection | MongoDB connection string. Defaults in code to `mongodb://localhost:27017/taskflow`. |
| `PORT` | No | Backend port. Defaults to `3001`. |
| `CLIENT_ORIGIN` | Recommended | Allowed frontend origin for credentialed CORS. Defaults to `http://localhost:5173`. |
| `JWT_SECRET` | Yes | Secret used to sign session JWTs; must contain at least 32 characters. |
| `BOOTSTRAP_MANAGER_USERNAME` | Required for first manager creation | Username for the initial manager account. |
| `BOOTSTRAP_MANAGER_PASSWORD` | Required for first manager creation | Initial manager password; at least 12 characters. |
| `BOOTSTRAP_MANAGER_NAME` | No | Initial manager's display name. Defaults to `Manager`. |
| `BOOTSTRAP_MANAGER_DEPARTMENT` | No | Initial manager's department. Defaults to `Management`. |
| `BOOTSTRAP_MANAGER_CONTACT` | No | Initial manager's contact number. |

### Frontend — `client/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | For backend mode | Backend API base URL, for example `http://localhost:3001`. |

Do not put database credentials, JWT secrets, or other private server values in frontend environment variables. Variables prefixed with `VITE_` are included in the client-side application bundle.

---

## API overview

All application API routes use the `/api` prefix.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Check API and database status. |
| `POST` | `/api/auth/login` | Public, rate-limited | Sign in and create the session cookie. |
| `POST` | `/api/auth/logout` | Session cookie | Sign out and clear the session cookie. |
| `GET` | `/api/auth/me` | Authenticated | Get the current user. |
| `PATCH` | `/api/profile` | Authenticated | Update profile details. |
| `PUT` | `/api/profile/password` | Authenticated | Change password. |
| `GET` | `/api/reports/employees` | Authenticated | List employees (managers see the team; employees see themselves). |
| `POST` | `/api/reports/employees` | Manager | Create an employee account. |
| `DELETE` | `/api/reports/employees/:id` | Manager | Delete an employee account and unassign their tasks. |
| `GET` | `/api/reports/analytics` | Authenticated | Retrieve analytics with supported filters. |
| `GET` | `/api/work-updates` | Manager | Retrieve recent employee work updates. |
| `POST` | `/api/work-updates` | Employee | Submit a work update for an assigned task. |
| `GET` | `/api/tasks` | Authenticated | List all manager-visible tasks or the employee's assigned tasks. |
| `POST` | `/api/tasks` | Manager | Create and assign a task. |
| `PUT` | `/api/tasks/:id` | Authenticated, role-restricted | Update an accessible task. |
| `POST` | `/api/tasks/:id/comments` | Authenticated, task access required | Add a task comment. |
| `DELETE` | `/api/tasks/:id` | Manager | Delete a task. |

### Authentication behavior

After successful login, the server issues a signed JWT in the `taskflow_session` cookie. The frontend Axios instance uses `withCredentials: true` so the browser can send the cookie with API requests.

The backend uses an eight-hour session duration. Login attempts are rate-limited to 10 attempts per 15-minute window.

---

## Task workflow

A typical manager-to-employee workflow:

1. The manager signs in.
2. The manager creates an employee account, if needed.
3. The manager creates a task and assigns it to an employee.
4. The employee signs in and views assigned tasks.
5. The employee updates progress and status, adds comments, or submits a work update.
6. The manager reviews task history, employee updates, and reports.
7. The employee marks the task as `Done` when the work is complete.

---

## Demo mode

The task service contains a local demo mode. When `VITE_API_BASE_URL` is not configured, task operations use browser `localStorage` under the key `taskflow.tasks` and load a small set of sample tasks when no saved task list exists.

This mode is intended for trying the task interface without connecting the task service to the backend. It is not a replacement for the complete MongoDB-backed application: authentication, employee management, and analytics require the backend API.

For the full application, set `VITE_API_BASE_URL` and run the Express server with MongoDB.

---

## Security notes

- Use a strong, unique `JWT_SECRET` of at least 32 characters.
- Use a strong initial manager password of at least 12 characters.
- Never commit `.env` files or publish credentials.
- Passwords are hashed using `bcryptjs`; plain-text passwords are not stored as the user password field.
- The backend checks authentication and role permissions for protected endpoints.
- Login attempts are rate-limited.
- The backend validates task data and limits request body size.
- Configure `CLIENT_ORIGIN` to the exact deployed frontend origin when hosting the application.
- Use HTTPS in production so session cookies and credentials are protected in transit.
- Review cookie settings in `server/index.js` and configure secure production cookie behavior before deploying behind HTTPS.
- Use a managed or secured MongoDB deployment in production; do not expose an unauthenticated database to the public internet.

---

## Troubleshooting

### Frontend cannot connect to the backend

1. Confirm the backend is running.
2. Open `http://localhost:3001/api/health`.
3. Check `client/.env` and confirm `VITE_API_BASE_URL=http://localhost:3001`.
4. Restart Vite after editing `.env`.
5. Confirm `CLIENT_ORIGIN` matches the frontend origin exactly.

### MongoDB connection error

- Confirm MongoDB is running if using a local database.
- Check the `MONGODB_URI` value.
- For MongoDB Atlas, verify the database user, password, network access rules, and connection string.

### Server refuses to start because of `JWT_SECRET`

Set `JWT_SECRET` in `server/.env` to a random value containing at least 32 characters, then restart the server.

### Server asks for bootstrap manager credentials

When the database has no manager account, set `BOOTSTRAP_MANAGER_USERNAME` and `BOOTSTRAP_MANAGER_PASSWORD`. The password must contain at least 12 characters. Restart the backend after saving `.env`.

### Login fails

- Check the username and password.
- Remember that the initial manager credentials come from the backend environment variables.
- Check that the frontend is using the correct API URL.
- If several unsuccessful attempts were made, wait for the login rate-limit window to pass.

### Browser reports a CORS or cookie issue

- Set `CLIENT_ORIGIN` to the exact frontend origin, including the correct scheme and port.
- Keep `withCredentials: true` enabled in the Axios client.
- For a production deployment, configure the cookie's secure and same-site behavior to match the hosting domains and HTTPS setup.

### Vite reports that another process is using the port

Stop the other Vite process or choose another available port. Do not start multiple development servers for the same project unless you intentionally need them.

---

## Possible improvements

Ideas for future development:

- Add automated frontend and backend tests.
- Add pagination and server-side search for large task lists.
- Add notifications for assignments and approaching deadlines.
- Add file attachments to tasks.
- Add configurable projects, teams, and custom task statuses.
- Add audit-log export and downloadable reports.
- Add stronger deployment configuration and production cookie settings.
- Add CI workflows for linting, tests, and production builds.
- Add a true LLM-powered assistant only if AI functionality is planned; the current task assistant is connected to application task services and does not demonstrate an external LLM integration.

---

## License

No license information was present in the supplied project files. Add a `LICENSE` file and update this section before distributing the project publicly.

## Author

**Muthuselvi A**

GitHub: [@muthuselvi-20](https://github.com/muthuselvi-20)
