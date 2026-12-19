# Staff sign-in refresh fix

This update prevents the dashboard from entering an endless HTTP 401 / refresh-token / WebSocket reconnect cycle. Spring Boot code, database migrations and .env settings are unchanged.

## Apply to an existing installation

Stop the React dev server. Extract this archive and replace your existing web folder's corresponding source files. There is no need to remove node_modules if the dependencies are healthy. With Node 24 selected, run:

```powershell
npm ci
npm test
npm run dev
```

Open http://localhost:3000 and sign in again.

## Changed files

- src/main.jsx — isolates each login's session state, clears cached staff data at sign-out, and renews tokens before expiry.
- src/staffSession.js — one shared refresh in flight, a single retry per unauthorized request, and a 30-second guard against rotations immediately after a refresh.
- src/api.js — STOMP error cleanup and no periodic requests after HTTP 401/403.
- test/staffSession.test.js — regression tests.
- package.json — npm test script.

If a renewed token is still rejected, the client signs out and displays an explanation. This prevents request storms. If you see that message on every login, inspect the Spring console for the original dashboard exception. A client cannot safely override a server's authorization response.

Run the existing backend with its Maven wrapper from the backend directory:

```powershell
.\mvnw.cmd clean spring-boot:run
```

The existing access and refresh token security rules are preserved.

## If the backend still returns 401 immediately after login

An isolated test reproduced the same dashboard 401 / refresh 200 / dashboard 401 sequence by compiling StaffOperationsController without Java parameter-name metadata. Spring logged "Name for argument ... not specified" rather than an invalid JWT. This is one possible cause, not a confirmed diagnosis of your local installation. Running the Maven clean build with parameter-name metadata avoids that particular problem. If the issue persists, inspect the first Spring exception instead of disabling authentication.

## Verification

- Five automated session regression tests passed.
- Production React build passed.
- Chromium completed login, ordering, staff approval, kitchen updates, billing and payment against a local backend with an isolated H2 database.
- An injected persistent dashboard 401 stopped after two dashboard requests and one refresh in the browser regression test; the app returned to sign-in.
