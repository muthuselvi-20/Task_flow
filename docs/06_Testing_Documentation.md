# Testing Documentation

## Available automated checks

Run commands from the indicated directory:

```powershell
# Frontend production build
cd client
npm run build

# Frontend lint
npm run lint

# Backend syntax check (from repository root)
node --check server\index.js
```

The project currently has no dedicated automated unit or API integration test script. Lint may report warnings in existing frontend files; review them separately from failures.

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
