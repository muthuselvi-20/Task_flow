# Project Overview

Task Flow is a role-based task management application for small teams. Managers create and assign work, manage employee accounts, and review team reports. Employees update their assigned tasks, record work updates, and review personal reports.

## Main capabilities

- Username/password sign-in with an HTTP-only session cookie.
- Manager and employee workspaces with role-specific permissions.
- Task creation, assignment, status/progress updates, comments, and task history.
- Employee account creation and deletion by managers.
- Dashboard summaries and manager or employee reports.
- Responsive React interface, with browser-local task storage when no API URL is configured. Authentication still requires the API.

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | React, React Router, Vite |
| API | Node.js, Express |
| Database | MongoDB with Mongoose |
| Authentication | JWT session cookie and bcrypt password hashes |

## Project directories

- `client/` contains the browser application.
- `server/` contains the API, Mongoose models, validation, and route modules.
- `docs/` contains project and developer documentation.
- `screenshots/` is reserved for application screenshots.
