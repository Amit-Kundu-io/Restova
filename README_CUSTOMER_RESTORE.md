# Restova — customer visit recovery
Complete frontend with all previous staff login/notification fixes and persistent customer state.

## Customer changes
- Cart, current visit credential and initial-order retry metadata are saved in browser localStorage, scoped by the exact QR token. Reopening the same QR link in the same browser profile restores the current visit and opens Orders/Payment. The backend remains the source of truth for order details, status, bill and payment.
- A pending order is checked again after browser reopening; if staff approved while the browser was closed, the live session is restored automatically. If a first-order submit was interrupted before its response was saved, its saved token is used to check the existing first order rather than submit again.
- Cart survives closing/reopening. Unsubmitted free-text kitchen notes and unsaved checkout forms are not persisted. End visit clears the cart, visit token and retry metadata. Invalid/expired visits can be cleared manually. Other tables are isolated by QR; existing server session expiry and table-reissue rules are unchanged.
- Only the same browser profile and URL origin can recover a token. Previously lost tokens cannot be reconstructed from the QR URL; for an already approved/occupied table ask staff to reissue the guest activation code, then use Payment → Already dining? Join a staff-opened table. Pending orders whose token was lost can be handled by restaurant staff. Never remove another customer's active order.
- Guest localStorage credentials are accessible to same-origin scripts, so use trusted personal devices and HTTPS in production; a shared public browser should use End visit or clear site data when finished.

## Installation
Extract and replace web project. Keep the existing Java backend running. Run npm ci and npm run dev. No backend, database, or .env modification.

## Verification
React production build, 21/21 Node tests passed. Chromium persistent-browser-profile mock API test using /menu/UFsGRleYn7UzEspyQOIGu__QF7cLUi5cfmlk3K5fbv8 passed cart, pending/approved order, paid receipt, end visit, interrupted first checkout and QR separation. The user's live database was not accessed.
