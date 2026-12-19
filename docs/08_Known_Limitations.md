# Known Limitations

- The backend currently keeps models, validation, authentication middleware, and request handlers together in `server/index.js`; route paths are grouped in `server/routes/`.
- There is no automated backend unit or integration test suite yet.
- Task list requests do not expose pagination. Reports cap activity and history results to avoid unbounded response sizes.
- Temporary employee credentials are created and delivered manually by a manager. There is no email invitation or enforced first-login password change.
- Password recovery and multi-factor authentication are not implemented.
- Rate limiting uses the default in-memory store and is not shared across multiple API processes.
- The application requires a working MongoDB connection for authentication and persistent data. Database-independent routes such as sign-out remain available during an outage.
- When `VITE_API_BASE_URL` is unset, task data is stored in browser local storage using demo data; this is not shared with the MongoDB-backed API. Authentication still requires the API.
