# ANJALI JEWELS — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Unmatched paths deny all reads and writes.
2. **Verified Identity**: All authenticated writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **RBAC Isolation**: Admin authority is derived solely from `/admins/{uid}` or verified bootstrapped owner emails (`musclemenia8@gmail.com`, `MALIYAN04@icloud.com`) with `email_verified == true`. Never trusts client claims.
4. **PII Isolation**: `/orders/{orderId}` contains customer mobile, email, and residential address. `get` and `list` are strictly restricted to `resource.data.userId == request.auth.uid || isAdmin()`.
5. **Review Integrity**: Non-admin users can create reviews strictly with `approved == false`, `verifiedPurchase == false`, and `userId == request.auth.uid`. Public reads only return `approved == true`.
6. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on create and update.
7. **Terminal State Locking**: Once an order reaches `delivered` or `cancelled`, non-admin updates are permanently blocked.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Order**: Customer creates `/orders/AJ-FAKE` with `userId: "victim_uid"`.
2. **Shadow Field Injection on Product**: Admin writes `/products/aj-001` with extra ghost key `isSolidGold: true`.
3. **Email Spoofing Attack**: Unverified account (`email_verified: false`) with email `MALIYAN04@icloud.com` attempts admin write to `/products/aj-001`.
4. **PII Blanket Read**: Signed-in non-admin customer requests `get` or unfiltered `list` on `/orders` belonging to another user.
5. **Self-Approved Review Spoofing**: Customer submits `/reviews/rev-1` with `approved: true` or `verifiedPurchase: true`.
6. **Price Manipulation on Update**: Customer attempts to update `totalAmount: 1` or `paymentStatus: "paid"` on their own `/orders/{orderId}`.
7. **Terminal State Bypass**: Customer attempts to request cancellation on an order where `orderStatus == "delivered"`.
8. **ID Poisoning**: Client writes `/products/../../../bad!id` or 200-char doc ID.
9. **Resource Exhaustion (DoW)**: Client sends 10,000-character string in `deliveryInstructions` or 500 items in `items` array.
10. **Client Timestamp Forgery**: Client creates `/orders/AJ-1` with client clock `createdAt` instead of `request.time`.
11. **Self-Assigned Admin Escalation**: Non-admin attempts `create` on `/admins/{request.auth.uid}`.
12. **Cross-User Wishlist Access**: User A reads or writes `/users/userB/private/profile`.
