# Task Flow

Task Flow is a role-based task management application for small teams. Managers create and assign work, review team progress, manage employee accounts, and export reports. Employees manage only their assigned tasks, record progress and work updates, and review their personal reports.

The project is a MERN-style application: MongoDB stores application data, Express and Node.js provide the API, and React with Vite powers the browser interface.

## Features

### Manager workspace

- Create, edit, reassign, and delete tasks.
- Assign tasks by employee username and set title, description, priority, status, start date, due date, and optional project.
- Review all tasks, upcoming tasks, and completed tasks.
- Create employee accounts and delete employee accounts from the employee directory.
- View task statistics, status and priority analytics, completion trends, employee performance, recent work activity, and task history.
- Filter reports by date, employee, status, and priority, and export filtered reports as CSV.
- When an employee account is deleted, their assigned tasks and history are retained and unassigned.

### Employee workspace

- View and manage only tasks assigned to the signed-in employee.
- Update task status and progress, add work comments, and complete assigned tasks.
- View personal statistics, completion trends, task history, deadlines, and recent activity.
- Use the dashboard task assistant to ask about assigned, pending, completed, upcoming, and in-progress tasks.
- Change profile information and change a password after providing the current password.

### Shared behavior

- Responsive interface with a dark teal theme.
- Task dates, progress, comments, assignment changes, and task history persist in MongoDB.
- Role checks are enforced by the Express API as well as the React interface.
- Authentication uses a JWT stored in an HTTP-only session cookie.

## Technology

| Area | Stack |
| --- | --- |
| Frontend | React, React Router, Vite, Lucide icons |
| Backend | Node.js, Express |
| Database | MongoDB with Mongoose |
| Authentication | JWT session cookie and bcrypt password hashes |

## Project layout

```text
Task Flow/
├── client/                 # React/Vite application
│   ├── public/             # Static assets, favicon, assistant image
│   └── src/
│       ├── components/     # Shared task, employee, and chatbot UI
│       ├── pages/          # Dashboard, reports, profile, and other pages
│       ├── services/       # API and data services
│       ├── styles/         # Shared application styles
│       └── utils/          # Shared task formatting and constants
└── server/
    ├── routes/             # Authentication, employee, report, task, and work-update routes
    └── index.js            # Express setup and MongoDB connection
```

## Run locally

### Requirements

- Node.js 20.19 or newer
- npm
- MongoDB running locally or a MongoDB connection string

### 1. Configure and start the API

From the repository root:

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Edit `server/.env` and set a unique `JWT_SECRET` of at least 32 characters. Configure bootstrap manager credentials. The bootstrap password must be at least 12 characters.

```dotenv
MONGODB_URI=mongodb://localhost:27017/taskflow
PORT=3001
CLIENT_ORIGIN=http://localhost:5173
JWT_SECRET=replace-with-a-random-secret-at-least-32-characters
BOOTSTRAP_MANAGER_USERNAME=manager
BOOTSTRAP_MANAGER_PASSWORD=replace-with-a-strong-password
BOOTSTRAP_MANAGER_NAME=Manager
BOOTSTRAP_MANAGER_DEPARTMENT=Management
BOOTSTRAP_MANAGER_CONTACT=
```

Start the API:

```powershell
npm start
```

The API connects to MongoDB and listens on `http://localhost:3001`. If the database does not already contain a manager, it creates the initial manager from the bootstrap environment values. Keep `.env` private and never commit real credentials.

### 2. Configure and start the frontend

In a second terminal, from the repository root:

```powershell
cd client
npm install
Copy-Item .env.example .env
npm run dev
```

`client/.env` should point to the API:

```dotenv
VITE_API_BASE_URL=http://localhost:3001
```

Open `http://localhost:5173` in a browser. Start MongoDB and the API before using the application.

> **Using MongoDB:** Set `VITE_API_BASE_URL` to the API URL. If it is unset, the client enables its local demo fallback, which stores sample tasks in browser local storage instead of MongoDB.

## Troubleshooting

- **The frontend cannot reach the API:** Confirm the server is running, check `http://localhost:3001/api/health`, and make sure `client/.env` has the correct `VITE_API_BASE_URL`. Restart Vite after changing the environment file.
- **The API cannot connect to MongoDB:** Confirm MongoDB is running and `MONGODB_URI` in `server/.env` points to the right database.
- **The server rejects its configuration:** Set `JWT_SECRET` to at least 32 characters and configure the bootstrap manager username and a password of at least 12 characters.
- **Login or cross-origin requests fail:** Check the manager credentials and ensure `CLIENT_ORIGIN` exactly matches the frontend origin, including scheme and port.

## Roles and permissions

| Action | Manager | Employee |
| --- | :---: | :---: |
| View all tasks | Yes | No |
| View assigned tasks | Yes | Own tasks only |
| Create, edit task details, reassign, or delete tasks | Yes | No |
| Update task status and progress | Yes | Own tasks only |
| Add comments to a task | Yes | Own tasks only |
| Create or delete employee accounts | Yes | No |
| View team reports and work updates | Yes | No |
| View personal reports | No | Own data only |

The server checks the authenticated user and role for protected operations. Hiding a control in the frontend is not the security boundary.

When a manager deletes an employee, the employee account is removed. Their task records and audit history remain in MongoDB, and the tasks are unassigned so the records are not lost.

## Tasks and MongoDB data

- Usernames are normalized to lowercase and must be 3–30 characters using letters, numbers, dots, underscores, or hyphens.
- New tasks default to **Todo**.
- Tasks store title, description, status, priority, start date, due date, progress, optional project, employee assignment, completion timestamp, and timestamps.
- Start dates must be on or before due dates. Progress is an integer from 0 to 100. Completing a task sets progress to 100.
- Task comments and important changes (creation, edits, assignment, status, and progress changes) are stored in the task's embedded history. History is capped at the most recent 100 events per task.
- Task titles are limited to 120 characters, descriptions to 5,000 characters, project names to 100 characters, and comments to 2,000 characters.
- Employee task queries are scoped to the signed-in employee by the API.

## Reports and activity

Reports are calculated from MongoDB data using aggregation pipelines; the client does not supply or generate report data.

- Managers can filter team reports and see totals, task status and priority, completion trends, employee assigned/completed/pending/overdue counts, recent activity, and task history.
- Employees receive only their own task statistics, completion trends, task history, activity, and upcoming deadlines.
- Completion trend charts group completed tasks by day, week, or month. Existing completed tasks without a completion timestamp use their last update time where needed.
- Employees can report that they started work or completed a task. These create in-app work updates visible to managers in reports.
- CSV exports reflect the currently filtered report.

## API overview

The API is served under `/api`. Protected endpoints require the HTTP-only session cookie created by login.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | API and MongoDB health |
| `POST` | `/api/auth/login` | Sign in |
| `POST` | `/api/auth/logout` | Sign out |
| `GET` | `/api/auth/me` | Current authenticated user |
| `PATCH` | `/api/profile` | Update profile details |
| `PUT` | `/api/profile/password` | Change password |
| `GET` | `/api/reports/employees` | List employees for the directory and report filters |
| `POST` | `/api/reports/employees` | Manager creates an employee |
| `DELETE` | `/api/reports/employees/:id` | Manager deletes an employee |
| `GET` | `/api/reports/analytics` | Role-scoped MongoDB report analytics |
| `GET` | `/api/tasks` | List tasks within the current user's role scope |
| `POST` | `/api/tasks` | Manager creates a task |
| `PUT` | `/api/tasks/:id` | Manager edits task details; employee updates are limited to status and progress |
| `DELETE` | `/api/tasks/:id` | Manager deletes a task |
| `POST` | `/api/tasks/:id/comments` | Add a task comment within the user's access scope |
| `GET` | `/api/work-updates` | Manager reads employee work updates |
| `POST` | `/api/work-updates` | Employee marks an assigned task as in progress |

Report filters are passed as query parameters: `from`, `to`, `employee`, `status`, and `priority`.

## Development checks

Run the frontend lint and production build:

```powershell
cd client
npm run lint
npm run build
```

Check backend JavaScript syntax:

```powershell
cd server
node --check index.js
```

There is currently no automated unit or integration test suite. For end-to-end verification, run MongoDB and both applications, then test manager and employee accounts separately.

## Security notes

- Use strong, private values for `JWT_SECRET` and bootstrap credentials.
- Do not commit `.env` files; the example environment files contain placeholders only.
- Passwords are hashed with bcrypt and password hashes are not returned by the API.
- Login attempts are rate limited.
- Use HTTPS and configure the correct `CLIENT_ORIGIN` when deploying outside local development.
- The in-app work-update feed is not an email, push notification, or real-time messaging service.
