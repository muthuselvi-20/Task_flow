This document lists the technologies and versions used by the Task Flow application.

## Technology Stack

| Area | Technology | Version |
|---|---|---|
| Frontend | React | `^19.3.1` |
| Frontend | React DOM | `^19.3.1` |
| Routing | React Router DOM | `^7.18.8` |
| Build Tool | Vite | `^8.3.5` |
| Icons | Lucide React | `^1.93.0` |
| Backend Runtime | Node.js | `20.19+` recommended |
| Backend Framework | Express.js | `^5.1.0` |
| Database | MongoDB | Local installation or MongoDB Atlas |
| ODM | Mongoose | `^9.13.6` |
| Authentication | JSON Web Token (`jsonwebtoken`) | `^9.0.3` |
| Password Hashing | bcryptjs | `^3.0.3` |
| HTTP Client | Axios | `^1.22.0` |
| Middleware | CORS | `^2.8.5` |
| Middleware | Cookie Parser | `^1.4.7` |
| Environment Configuration | dotenv | `^16.5.0` |
| Rate Limiting | express-rate-limit | `^8.7.6` |
| Code Quality | Oxlint | `^1.89.0` |

## Development Dependencies

| Technology | Version |
|---|---|
| `@vitejs/plugin-react` | `^6.1.2` |
| `@types/react` | `^19.3.0` |
| `@types/react-dom` | `^19.3.0` |

## System Requirements

| Requirement | Recommended |
|---|---|
| Node.js | `20.19` or later |
| npm | Version compatible with the installed Node.js |
| MongoDB | Local MongoDB server or MongoDB Atlas |
| Operating System | Windows, Linux, or macOS |
| Browser | Latest Chrome, Edge, or Firefox |

## Installation

### 1. Install Node.js

Install a supported Node.js version from [nodejs.org](https://nodejs.org/). npm is included with Node.js.

Verify the installation:

```bash
node --version
npm --version
```

### 2. Install backend dependencies

From the project root:

```bash
cd server
npm install
```

### 3. Install frontend dependencies

Open another terminal from the project root:

```bash
cd client
npm install
```

### 4. Set up MongoDB

Use either:

- **MongoDB Community Server** running locally, or
- **MongoDB Atlas** as a cloud-hosted database.

Configure the MongoDB connection string in `server/.env` using the `MONGODB_URI` variable.

## Verify Installed Package Versions

Run these commands inside the relevant project folder:

```bash
npm list --depth=0
```

To check the Node.js and npm versions:

```bash
node --version
npm --version
```

