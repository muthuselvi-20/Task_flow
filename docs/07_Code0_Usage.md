# Code0 / VS Code Usage

The repository does not currently include Code0-specific configuration. The application can be developed with VS Code or another JavaScript editor.

## Local development

1. Install Node.js 20.19 or newer and npm.
2. Configure `server/.env` using `server/.env.example`. Set a MongoDB URI, a private JWT secret of at least 32 characters, and bootstrap manager credentials.
3. In a terminal, install and start the API:

   ```powershell
   cd server
   npm install
   npm start
   ```

4. Configure `client/.env` with `VITE_API_BASE_URL=http://localhost:3001`.
5. In a second terminal, install and start the frontend:

   ```powershell
   cd client
   npm install
   npm run dev
   ```

6. Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

## Route development

- Add or change HTTP path and middleware mappings in the appropriate module under `server/routes/`.
- Route handlers, Mongoose schemas, and validation are currently kept in `server/index.js`.
- Keep API documentation in `05_API_Documentation.md` synchronized with endpoint changes.
- Run the frontend build/linter and backend syntax check before submitting changes.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `PORT` | API listening port; defaults to `3001` |
| `CLIENT_ORIGIN` | Allowed frontend origin; defaults to `http://localhost:5173` |
| `JWT_SECRET` | Private signing secret, at least 32 characters |
| `BOOTSTRAP_MANAGER_USERNAME` | Initial manager username when no manager exists |
| `BOOTSTRAP_MANAGER_PASSWORD` | Initial manager password, at least 12 characters |
| `BOOTSTRAP_MANAGER_NAME` | Optional initial manager display name |
| `BOOTSTRAP_MANAGER_DEPARTMENT` | Optional initial manager department |
| `BOOTSTRAP_MANAGER_CONTACT` | Optional initial manager contact number |
| `VITE_API_BASE_URL` | Frontend API base URL; unset enables local demo task storage |

Never commit actual secrets. Vite variables are included in browser code when built, so only public configuration such as the API URL belongs in `client/.env`.
