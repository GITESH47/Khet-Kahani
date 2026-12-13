# Local setup

Use Node.js 24.7 or newer for native Argon2id. From the working project directory, run:

```powershell
npm.cmd ci
npm.cmd run dev -- --port 3000
```

Open http://127.0.0.1:3000. The launcher starts the local API on port 54321 and the website on port 3000. Both bind to 127.0.0.1. No external service, SMS setup, Docker or database credentials are required.

The project stores the database and its local keys in `.local-backend/`. Keep it private and retain it when restarting the app. The first run applies all SQL migrations and provisions both administrators. The temporary passwords are stored outside the repository in `%LOCALAPPDATA%/KhetKahani/local-admin-credentials.json`. The launcher prints the location without displaying passwords. Follow [Authentication](AUTHENTICATION.md) for rotation and recovery.

Run `npm run test:e2e:local-auth` for isolated browser tests. The test runner uses a separate database directory, restarts the app between phases and removes the test database when finished.

