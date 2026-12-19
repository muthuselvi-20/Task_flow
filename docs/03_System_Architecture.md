# System Architecture

## Overview

The React single-page application calls the Express API through the Axios client in `client/src/services/api.js`. The API authenticates requests using a JWT stored in an HTTP-only cookie, applies role and ownership checks, and reads or writes MongoDB through Mongoose.

```text
Browser (React/Vite)
  ├── authService / taskService / reportService
  └── Axios with credentials
          │ /api/*
          ▼
Express API
  ├── server/routes/* (HTTP route and middleware mapping)
  ├── server/index.js (models, validation, auth, and request handlers)
  └── Mongoose
          │
          ▼
       MongoDB
```
## Architecture Diagram
<img width="1000" height="567" alt="Screenshot 2026-12-19 065752" src="https://github.com/user-attachments/assets/b442db32-f5ba-43bf-a0d1-689e93d8692b" />


## Important directories

```text
client/
  src/
    components/     Shared task, employee, and chatbot UI
    pages/          Dashboard, tasks, employees, reports, profile, login
    services/       Axios API client and feature-specific API calls
    styles/         Application styles
server/
  routes/           Express routers grouped by API feature
  index.js          API setup, Mongoose models, validation, and handlers
  data/             Server-side data assets
docs/               Project documentation
screenshots/        Reserved for screenshots
```

The route modules are mounted under `/api`. Handler implementations and current Mongoose schemas remain in `server/index.js`; the route modules define endpoint paths and middleware order.

## Request flow

1. The frontend calls a feature service, which sends an Axios request with credentials enabled.
2. Express applies CORS, JSON parsing, and cookie parsing.
3. `/api/health` reports API/database readiness. Database-backed handlers require MongoDB; database outages do not block database-independent routes such as sign-out.
4. Protected routes verify the session and load the user. Manager-only routes apply an additional role check.
5. Handlers validate input, enforce ownership, use Mongoose, and return JSON.

## Authorization

- `requireAuth` verifies the signed JWT and loads the associated user.
- `requireManager` blocks non-manager users from manager-only operations.
- Employee task queries are scoped to the current user's ID.
- Manager task operations can see all tasks and assign them to employees.
