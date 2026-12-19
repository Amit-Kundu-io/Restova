import test from "node:test";
import assert from "node:assert/strict";
import {
  readGuestData,
  writeGuestData,
  readGuestVisit,
  readGuestCart,
  clearGuestVisit,
  isFirstOrderRetry,
} from "../src/guest/persistence.js";
const QR = "UFsGRleYn7UzEspyQOIGu__QF7cLUi5cfmlk3K5fbv8";
const token = "g_" + "A".repeat(43);
function storage() {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k),
  };
}
test("guest visit and cart survive browser restart and stay QR scoped", () => {
  const disk = storage();
  const visit = { token, state: "PENDING", requestId: "r" };
  writeGuestData("visit", QR, visit, disk, storage());
  writeGuestData("cart", QR, { item: 2, bad: 100 }, disk, storage());
  assert.deepEqual(readGuestVisit(QR, disk, storage()), visit);
  assert.deepEqual(readGuestCart(QR, disk, storage()), { item: 2 });
  assert.equal(readGuestVisit("another-table", disk, storage()), null);
  assert.deepEqual(readGuestCart("another-table", disk, storage()), {});
});
test("old tab storage is migrated and ending visit clears persisted credentials and retry", () => {
  const disk = storage(),
    tab = storage();
  tab.setItem("visit:" + QR, JSON.stringify({ token, sessionId: "s" }));
  assert.equal(readGuestVisit(QR, disk, tab).sessionId, "s");
  assert.equal(tab.getItem("visit:" + QR), null);
  writeGuestData(
    "order-retry",
    QR,
    { token, idempotencyKey: "abc", signature: JSON.stringify([null, {}]) },
    disk,
    tab,
  );
  clearGuestVisit(QR, disk, tab);
  assert.equal(readGuestVisit(QR, disk, storage()), null);
  assert.equal(readGuestData("order-retry", QR, disk, storage()), null);
  assert.deepEqual(readGuestCart(QR, disk, storage()), {});
});
test("recognize interrupted first-order submission without confusing active-session retry", () => {
  assert.equal(
    isFirstOrderRetry({
      token,
      idempotencyKey: "abc",
      signature: JSON.stringify([null, {}]),
    }),
    true,
  );
  assert.equal(
    isFirstOrderRetry({
      token,
      idempotencyKey: "abc",
      signature: JSON.stringify(["session", {}]),
    }),
    false,
  );
  assert.equal(
    isFirstOrderRetry({ token, idempotencyKey: "abc", signature: "bad" }),
    false,
  );
});
