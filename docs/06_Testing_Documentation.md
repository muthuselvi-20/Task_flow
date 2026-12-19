# Testing Documentation

## Automated checks

Run the test suites, lint, and production build from the repository root:

```powershell
npm --prefix client test -- --run
npm --prefix client run lint
npm --prefix client run build
npm --prefix server test
```

The client suite uses Node's built-in test runner and Vite's SSR module loader. It checks task utilities, API service requests, task service ID normalization and CRUD endpoints, and server-rendered output for the major pages and components. These are unit and render checks, not browser interaction or end-to-end tests.

The backend suite starts the actual Express app on a temporary local port without connecting to MongoDB. It checks the disconnected health response, unauthenticated access to protected route paths, invalid cookies, unknown endpoints, task and employee validation, report date validation and employee scoping, manager authorization, and the task-history retention limit.

**Coverage limitation:** Authenticated successful API workflows that read or write MongoDB (including task CRUD, employee CRUD, comments, work updates, and populated analytics) are not exercised by this suite. Run the manual checks below against a dedicated, non-production MongoDB database before release. Tests do not require or connect to a developer's configured database.

## Manual test checklist

### Authentication

- Sign in with valid manager and employee accounts.
- Confirm incorrect credentials return an error and do not create a session.
- Sign out, then verify protected routes require signing in again.
- Verify `/api/health` reports `503` and a disconnected database when MongoDB is unavailable; sign-out remains available.

### Permissions and tasks

- Confirm a manager can create a task assigned to an existing employee.
- Confirm an employee sees only their own tasks.
- Confirm an employee can change task status/progress and add comments only to their tasks.
- Confirm an employee cannot change task assignment or task details.
- Confirm a manager can edit and delete tasks.
- Confirm task history reflects updates and completion timestamps are maintained.

### Employees and reports

- Confirm only a manager can create or delete employee accounts.
- Delete an employee with assigned tasks and verify the tasks remain but have no owner.
- Verify manager reports aggregate team data and employee reports contain only that employee's data.
- Verify invalid report dates, statuses, priorities, and employee filters return validation errors.

## Before release

- Test against a reachable MongoDB instance using non-production test accounts.
- Verify the deployed `CLIENT_ORIGIN`, `VITE_API_BASE_URL`, and HTTPS cookie behavior.
- Do not use real credentials in test fixtures, screenshots, logs, or documentation.
