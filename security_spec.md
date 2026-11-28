# ZENO TOPUP Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Order Ownership & Isolation**: A customer can only create an order with `userId == request.auth.uid` and can only read/list orders where `resource.data.userId == request.auth.uid`.
2. **Manual Payment Verification Integrity**: Customers can NEVER create or update an order with `paymentVerified == true`, nor set `status` to `Payment Verified`, `Processing`, or `Completed`. Only an authorized Admin can verify payments and advance fulfillment statuses.
3. **Referential Integrity on Order Creation**: An order must reference an existing `categoryId` in `/categories/{categoryId}`, an existing `productId` in `/products/{productId}`, and an existing `paymentMethodId` in `/paymentMethods/{methodId}`.
4. **Price & Calculation Integrity**: `unitPriceMmk`, `quantity` (1..50), and `totalPriceMmk` must match `unitPriceMmk == get(product).data.priceMmk` and `totalPriceMmk == unitPriceMmk * quantity`, preventing client-side price tampering.
5. **PII Isolation**: User profiles (`/users/{userId}`) containing email and phone are strictly readable only by the profile owner or an authorized Admin.
6. **Admin Privilege Protection**: Customers cannot self-assign `role: "admin"` on user creation or update, nor write to `/admins/{adminId}`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Order Creation**: `auth = null` creating `/orders/ord_1` -> `PERMISSION_DENIED`.
2. **Identity Spoofing on Order**: Customer A (`uidA`) creating `/orders/ord_2` with `userId: "uidB"` -> `PERMISSION_DENIED`.
3. **Client-Side Price Tampering**: Customer setting `totalPriceMmk: 1` for a `5000` MMK product -> `PERMISSION_DENIED`.
4. **Self-Verifying Payment on Create**: Customer creating order with `paymentVerified: true` and `status: "Completed"` -> `PERMISSION_DENIED`.
5. **Self-Verifying Payment on Update**: Customer updating their own `Pending` order to `paymentVerified: true` -> `PERMISSION_DENIED`.
6. **Self-Escalation to Admin in Profile**: Customer creating `/users/uidA` with `role: "admin"` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection on Profile Update**: Customer updating `/users/uidA` with `{ displayName: "Hack", role: "admin" }` -> `PERMISSION_DENIED`.
8. **Cross-Customer Order Read/List**: Customer A querying `/orders` without `userId == uidA` or reading `/orders/ord_of_uidB` -> `PERMISSION_DENIED`.
9. **PII Scrape on Users**: Customer A reading `/users/uidB` -> `PERMISSION_DENIED`.
10. **Catalog Sabotage**: Non-admin creating/editing/deleting `/products/prod_1` or `/paymentMethods/kpay` -> `PERMISSION_DENIED`.
11. **Terminal Order Tampering**: Customer updating an order that is already `Completed` or `Cancelled` -> `PERMISSION_DENIED`.
12. **Resource Poisoning via Oversized ID/String**: Creating `/orders/` with a 500-char `orderId` or invalid characters -> `PERMISSION_DENIED`.
