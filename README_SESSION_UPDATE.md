# Restova web — persistent device login and notifications

Full frontend release. This replaces the previous tab-only persistence instructions.

## What's changed
- Staff login survives browser/tab closing and reopening in the same browser profile on the same origin. Browser localStorage holds the server-issued token pair (not the password); restore is validated by the backend. Cross-tab Web Locks serialize refresh rotation; tabs adopt new credentials and sign-out clears the saved session across tabs. The original server refresh-token lifetime (default 30 days) is not extended. Revoked/expired credentials require login. Temporary server/network failures during restore retain the saved session and show Retry connection.
- Persistent notifications: up to 100 unread alerts and up to 4096 dismissed event IDs, scoped to restaurant, role and staff user. Clicking or clearing notifications removes them, and deleted notifications remain deleted on reopen. Notification dismissal is synchronized across open tabs. These actions never delete orders or service requests.
- Existing guest checkout and session privacy policy unchanged. Orders, bills, tables and staff accounts are stored by the backend/database, not browser storage.
- On browsers/origins without Web Locks (e.g. insecure HTTP LAN IP), staff login falls back to sessionStorage to avoid unsafe concurrent refresh rotation; localhost/HTTPS supports the remembered-device behaviour. Clearing site data, private browsing termination, a different profile or origin removes/separates local data. Use HTTPS in production and only remember a trusted staff device; localStorage credentials are readable by scripts, unlike HttpOnly cookies.

## Run
Keep existing Restova V2.1 Java backend and MySQL running. Extract the ZIP; from web run npm ci and npm run dev. Open http://localhost:3000 each time. No backend, database or new dependency changes.

## Tests
Production build and 18/18 Node tests passed. Chromium browser smoke with mock rotating-token backend passed: closing and reopening the persistent browser profile retained login and deleted-alert state, opening a second tab kept both sessions valid, sign-out closed both and a subsequent restart required login. Real backend deployment was not tested in this turn.
