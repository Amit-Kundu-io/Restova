# Restova restaurant edition — v2
Updated React + Java Spring Boot source projects, based on the supplied archives.

## Upgrade safely (Windows)
1. Back up your database and your existing backend `.env`. Do not delete or recreate the existing database. Stop both applications.
2. Extract both archives into separate directories. Copy your existing backend `.env` into the new `restova-backend` directory; retain your database URL, DB user/password, JWT secret and original QR configuration. No private credentials are distributed in these archives.
3. Start the backend from its extracted directory in PowerShell:
   ```powershell
   .\mvnw.cmd clean spring-boot:run
   ```
   Use the Java version specified in pom.xml. Flyway applies V7 to the existing schema. Do not edit already-applied migrations.
4. Open a second terminal in the extracted `web` directory. Use a Node version supported by the existing Vite version:
   ```powershell
   npm ci
   npm run dev
   ```
5. Visit http://localhost:3000/ for restaurant staff login. Use your existing staff credentials. Scan an existing table QR or use the exact QR URL from the Table settings.
6. Use both updated applications together; the new frontend calls new endpoints and expects extended response fields.

### Phone access / deployment
Vite proxies API and WebSocket requests to local Java on 8080. For LAN testing, start the frontend using `npm run dev -- --host 0.0.0.0` and open its LAN address from the phone. A URL with localhost on a phone points to the phone, not your development computer. The existing permanent QR URLs are not rewritten; for a production deployment use a stable HTTPS origin reachable by guests, serve the web SPA including /menu/{qr}, proxy /api and /ws to Java, and configure RESTOVA_WEB_MENU_BASE_URL and RESTOVA_QR_BASE_URL for the deployed origins. Keep existing printed links reachable; do not change the original migration placeholder after it was applied.

## Customer workflow
- QR opens the restaurant-branded menu, not staff authentication. No login is required to browse or call a waiter.
- Home: menu, categories, cart additions, prominent Call waiter.
- Cart: send first order for staff approval; return for further orders after approval.
- Payment: view separate orders and the current total, optionally join loyalty using name/mobile, request payment, and view receipt when issued.
- Confirmation code is OFF by default; staff still approves first orders. Turning the setting ON requires the existing 8-character confirmation code during the approval flow. Existing staff-opened table activation/recovery credentials are separate and still protected.
- Active guests can request water or waiter service. Guest status visibility follows restaurant configuration.

## Staff workflow
- Restaurant admin: Home (current orders), Tables (available/occupied/reserved and waiting-for-payment), Requests, Bills, Settings.
- Prioritized payment requests remain visible until a bill is issued. Generate the bill from the table and open/print its receipt; record payment in Bills. The original lifecycle is retained: issuing a final bill freezes orders and releases the table, while settlement can follow in Bills.
- Reservation is a manual table flag, not a calendar or external booking system. Clear it before admitting a walk-in QR checkout, or open the table as staff.
- Waiter: table overview, first order approvals, waiter/water/bill requests. Bill creation and payment remain admin permissions.
- Kitchen: existing preparation queue.
- Settings: restaurant name, customer style (Modern/Classic/Warm café), color, confirmation-code requirement, food status display, loyalty settings, menu categories/items, tables/QRs and password.
- Only the public customer page changes style by restaurant. Staff screens share a consistent theme.

## Loyalty and billing
Enable loyalty in Settings. Guests may skip enrollment entirely. Accounts are keyed by restaurant and normalized mobile number; the same customer can have a distinct balance at each restaurant. Restaurant admin manually confirms the mobile number for redemption; this version does not implement SMS OTP.
- Earned points = floor(actual fully settled monetary amount / configured spend per point).
- Discount = minimum of available points, configured maximum points per bill, floor(pre-discount total × maximum discount percent / 100).
- One point is worth one major currency unit (e.g. ₹1 for INR). Example: spend threshold ₹100, settle ₹1,250 → 12 points. Later on ₹500, with 12 points available, cap 100 points and 20%, redeem ₹12; actual settlement ₹488 earns 4 points.
- Points are applied by the backend during billing and awarded only when fully settled. Transaction locks and existing payment idempotency protect against repeat awards.
- Payment is staff-recorded; there is no online payment gateway.

## Separation and architecture
React separates customer screens (src/guest), staff screens (src/staff), API/session management and styling. Java maintains domain controllers/DTOs/services/repositories/entities and adds settings, loyalty, and table calls. The restaurant web app has no Super Admin page. Shared legacy platform Java provisioning code remains in the repository for compatibility but is disabled by default (restova.platform.enabled=false); separate provisioning can be deployed with explicit configuration. Existing provisioned staff accounts continue working. No native Android source was supplied; the mobile deliverable is responsive web.

## Verification performed
- React production build and all 5 existing authentication tests passed.
- Java main and test sources compiled using the JDK; 22 JUnit tests passed, including checkout, reservation, table calls and loyalty.
- Flyway V1–V7 applied on H2 in MySQL compatibility mode; validate on a backup copy of your actual MySQL database before production upgrade.
- Chromium browser smoke test with mocked APIs: QR menu without unauthorized guest calls, call waiter, cart, code-free approval, loyalty checkout, prioritized tables and settings; no horizontal overflow at 390px. This was not a live end-to-end browser/database deployment.
- Source only: generated binaries, dependency caches and private environment files excluded.

See CHANGED_FILES.md in each archive for the precise file-by-file delta. The previous README, Postman collection and older test notes are retained for reference; this guide describes the new workflow and limitations.
