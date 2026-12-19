# Restova web – optimized live notifications

Complete React frontend based on the uploaded web(1).zip, including its table-level approval update and all existing pages. No backend changes, new packages, database migration or credentials are required.

## Run
From web: npm ci, then npm run dev. Keep your current V2.1 Java backend running on port 8080. Open http://localhost:3000.

## Features
- Staff dashboard notification bell with unread count, All/Unread filters, Mark all read and task navigation.
- Dismissible top-right snackbars for newly observed orders, approval requests, order status updates, waiter calls, water and payment requests. Kitchen receives order alerts only.
- Existing WebSocket invalidation and polling fallback; no extra socket. The first dashboard page remains observed while viewing other pages.
- Bounded 100-item in-memory notification history, deduplication with up to 4096 remembered inactive/current event keys (active keys retained), hover/focus pauses toast dismissal, and responsive accessible controls. Marking notifications read does not resolve a task.
- Memoized order filtering; clicking a notification resets old tab filters so the target task is not hidden.

Limitations: only tasks observed in the bounded backend snapshots can be notified, no persistent/server-side notification history or OS push. A reconnect or page refresh may miss already-completed intermediate events. Browser verification used mocked API polling, not live production WebSocket traffic.

## Verification
React production build passed, 9/9 Node tests passed, mobile Chromium browser smoke passed for new events, unread counts, mark read, task navigation and 390px width without page overflow.

## Modified files

- web/src/Staff.jsx

## Added files

- web/src/staff/notifications/Notifications.jsx
- web/src/staff/notifications/events.js
- web/src/staff/notifications/notifications.css
- web/test/taskNotifications.test.js
