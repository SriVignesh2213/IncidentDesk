# IncidentDesk

IncidentDesk is a small MERN application for recording service incidents, tracking the response, and preserving the context behind a resolution. It is designed for a small team that needs a clear handover history when an issue recurs.

## Features

- Create incidents with a title, description, affected service, and severity.
- View, edit, and filter incidents by status, severity, and exact service name.
- Add investigation notes to a timestamped timeline.
- Move an incident through **Open → Investigating → Resolved** and provide a resolution summary.
- Reopen a resolved incident with a reason. Previous resolutions and status changes remain in the timeline.
- Refresh incident details and prevent an outdated edit from silently overwriting a newer change.
- Use the incident list on desktop or a narrow mobile viewport.

## Technology and architecture

The React client uses Vite for local development. Its requests go to a Node.js and Express API, which validates input and uses Mongoose to persist incidents in MongoDB. Timeline entries are embedded in the incident document. MongoDB Atlas was used during development; a local MongoDB deployment can also be used.

```text
React client → Express / Node.js API → Mongoose → MongoDB
```

```text
client/                 React UI and Vite configuration
server/src/app.js       Express app and error handling
server/src/server.js    MongoDB connection and server startup
server/src/models/      Incident and timeline schemas
server/src/routes/      Incident API routes
server/tests/           Backend regression tests
```

## Prerequisites

- Node.js 20.19 or newer and npm (development was tested with Node.js 24).
- MongoDB locally or an Atlas cluster with a database user and a network access rule allowing your connection.

## Run locally

1. Clone the repository and install backend dependencies:

   ```sh
   git clone https://github.com/SriVignesh2213/IncidentDesk.git
   cd IncidentDesk/server
   npm install
   ```

2. Copy `.env.example` to `.env` in `server`. On Windows PowerShell, run:

   ```powershell
   Copy-Item .env.example .env
   ```

   On macOS or Linux, run `cp .env.example .env`. Set `MONGODB_URI` in `server/.env` to your own connection string. Keep the real `.env` private. The example uses a local database; Atlas users should use their Atlas URI and an `incidentdesk` database name.

3. Start the API from `server`:

   ```sh
   npm start
   ```

   The server connects to MongoDB before listening. Check `http://localhost:3000/api/health` for `{"status":"ok"}`.

4. In a second terminal, starting from the directory that contains the cloned `IncidentDesk` folder, start the frontend:

   ```sh
   cd IncidentDesk/client
   npm install
   npm run dev
   ```

   Open the local URL printed by Vite. The development proxy forwards `/api` requests to `http://localhost:3000`. If changing the backend port, update the proxy target in `client/vite.config.js` as well.

## Using the application

Create an incident, select it from the log, and add notes as you investigate. Select **Start investigation**, then provide a resolution summary to close it. If the issue returns, enter a reason and select **Reopen incident**. The timeline keeps the earlier resolution and the reopening reason. The status and severity controls above the log filter the list; service filtering is exact and case-sensitive.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check that the API is responding |
| POST | `/api/incidents` | Create an incident |
| GET | `/api/incidents` | List incidents; optional `status`, `severity`, and `service` filters |
| GET | `/api/incidents/:id` | Get incident details and timeline |
| PATCH | `/api/incidents/:id` | Edit details with the last `expectedUpdatedAt` value |
| POST | `/api/incidents/:id/notes` | Add a timeline note |
| PATCH | `/api/incidents/:id/status` | Investigate, resolve, or reopen an incident |

The server validates input and transitions. It returns `400` for invalid input, `404` for missing records, and `409` if an edit is based on an outdated incident version. Status changes and their timeline entries are written together.

## Testing

Run the backend regression suite from the `server` directory:

```sh
npm test
```

The automated tests cover status cycles, validation of reopening, edit conflicts, and malformed or oversized requests. They **mock database calls** and are not a replacement for a database integration suite.

The development workflow was also checked manually against MongoDB Atlas and in the browser: creating and editing an incident, adding a note, investigating, resolving, reopening, resolving again, filtering by service, and checking the saved record after a page reload. The responsive layout was inspected at desktop and mobile browser widths. The frontend production build was checked with `npm run build` from `client`.

## Demonstration

[Watch the demonstration and view additional screenshots on Google Drive](https://drive.google.com/drive/folders/1tmmpHesDY1K3CyvLUly0DwQEeHgvxGAs?usp=sharing).

### Incident dashboard

![Incident dashboard showing a service filter](screenshots/Screenshot%202026-12-13%20004628.png)

### Creating an incident

![Create incident form](screenshots/Screenshot%202026-12-13%20004717.png)

### Timeline and resolution

![Incident timeline and resolution form](screenshots/Screenshot%202026-12-13%20004807.png)

### More screenshots

The incident names and investigation notes shown below are sample data.

**Incident details and timeline**

![Incident details and an empty timeline](screenshots/Screenshot%202026-12-13%20004734.png)

**Filtering open incidents**

![Incident log filtered to open incidents](screenshots/Screenshot%202026-12-13%20005142.png)

**Reopening a resolved incident**

![Timeline and reason for reopening a resolved incident](screenshots/Screenshot%202026-12-13%20004907.png)

For the complete collection, browse the [screenshots folder](screenshots/).

## AI development experience

This project used the **CodeZero (Code0) VS Code extension** during planning and review. ChatGPT/Codex also assisted with implementation, debugging, testing, and documentation. Suggestions were reviewed and tested rather than accepted without checking. The following records describe actual CodeZero activities:

1. **Application planning:** CodeZero proposed the project structure, incident model, API, validation rules, and implementation order. The plan was reviewed and refined to include severity, affected service, and combined filters. The result was a smaller agreed scope and a clear incident lifecycle.
2. **Status and timeline review:** CodeZero traced reopening and identified a concurrent transition edge case and drafts carrying between incidents. The route and component were inspected, the issues were fixed with assistance, and regression tests were run. The tests use simulated database calls, so they do not prove every concurrent MongoDB scenario.
3. **Dashboard review:** CodeZero identified risks involving stale filter results, save handling, error messages, and keyboard access. The implementation was reviewed and improved, and keyboard open/close behavior and the main browser workflow were checked.
4. **Final review:** CodeZero highlighted stale concurrent edits, typing during saves, oversized request handling, and a filter refresh race. The implementation was changed to detect outdated edits, disable controls during saves, return `413` for oversized JSON, and use current filters. Backend tests and the frontend build passed afterward.


## Known limitations

- No authentication, authorization, notifications, automated alerts, or real-time updates; use it only in a trusted development environment.
- The incident list is not paginated, and service filtering is exact and case-sensitive.
- Automated backend tests mock MongoDB; there is no automated browser or database integration suite yet.
- Existing incident details do not update automatically when another session changes them; use **Refresh details**.
- Atlas access depends on the configured IP access list. A changed network or expired temporary entry may require an update.
- The Vite proxy is configured for local development; a public deployment would need appropriate API hosting and configuration.
