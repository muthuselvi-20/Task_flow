# API Documentation

All endpoints are under `/api`. JSON endpoints accept and return JSON unless noted. Protected endpoints require the `taskflow_session` HTTP-only cookie created by sign-in.

## Health

| Method | Path | Access | Behavior |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Returns API/database status; responds `503` when MongoDB is disconnected |

## Authentication and profile

| Method | Path | Access | Request | Success |
| --- | --- | --- | --- | --- |
| `POST` | `/auth/login` | Public | `{ "username": "...", "password": "..." }` | `200`, user object and session cookie |
| `POST` | `/auth/logout` | Public | None | `204`, clears the session cookie |
| `GET` | `/auth/me` | Signed-in user | None | `200`, `{ "user": ... }` |
| `PATCH` | `/profile` | Signed-in user | `{ "name": "...", "department": "...", "contactNumber": "..." }` | `200`, updated user |
| `PUT` | `/profile/password` | Signed-in user | `{ "currentPassword": "...", "newPassword": "..." }` | `200`, confirmation |

Sign-in is limited to 10 attempts per 15-minute window per API process.

## Employees

| Method | Path | Access | Request / behavior |
| --- | --- | --- | --- |
| `GET` | `/reports/employees` | Signed-in user | Managers receive the employee directory; employees receive their own account |
| `POST` | `/reports/employees` | Manager | Creates an employee; expects username, name, department, optional contact number, and temporary password; returns `201` |
| `DELETE` | `/reports/employees/:id` | Manager | Deletes the employee and unassigns (but preserves) their tasks |

## Reports and work updates

| Method | Path | Access | Request / behavior |
| --- | --- | --- | --- |
| `GET` | `/reports/analytics` | Signed-in user | Analytics; optional `from`, `to`, `employee`, `status`, `priority` query filters |
| `GET` | `/work-updates` | Manager | Returns up to 50 recent employee work updates |
| `POST` | `/work-updates` | Employee | `{ "taskId": "..." }`; marks the owned task In Progress and records a work update; returns `201` |

Employee analytics are automatically scoped to the signed-in employee. Managers may filter analytics by employee. Date filters use `YYYY-MM-DD`.

## Tasks

| Method | Path | Access | Request / behavior |
| --- | --- | --- | --- |
| `GET` | `/tasks` | Signed-in user | Managers receive all tasks; employees receive only assigned tasks |
| `POST` | `/tasks` | Manager | Creates and assigns a task; returns `201` |
| `PUT` | `/tasks/:id` | Signed-in user | Managers can edit task details; employees can update only status and progress for their tasks |
| `POST` | `/tasks/:id/comments` | Signed-in user | `{ "comment": "..." }`; user must be a manager or own the task; returns `201` |
| `DELETE` | `/tasks/:id` | Manager | Deletes a task; returns `204` |

Task creation accepts `title`, `description`, `status`, `priority`, `startDate`, `dueDate`, `progress`, `project`, `labels`, and `assigneeUsername`. A new task must name an existing employee by username.

## Common responses

- `400`: invalid input or filters.
- `401`: missing, expired, or invalid session.
- `403`: role or ownership restriction.
- `404`: requested employee or task does not exist.
- `409`: duplicate username or conflicting task operation.
- `429`: too many sign-in attempts in the current rate-limit window.
- `503`: `/health` reports that MongoDB is unavailable.
- `500`: unexpected API error.

Error responses have an `error` string. Password hashes and raw passwords are never returned.
