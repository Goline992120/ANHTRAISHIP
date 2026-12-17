# Security Specification — ANHTRAISHIP Dispatch Center

## 1. Data Invariants
1. **Identity & RBAC Integrity**: Only verified admins (configured bootstrap admin or existing `role == 'admin'` in `/staff/{uid}`) can create, promote, or delete staff accounts in `/staff/{userId}`. Signed-in non-staff users cannot self-assign roles; they may only create a `pending` `/accessRequests/{uid}` doc.
2. **PII Isolation**: Staff phone numbers and emails live in `/staff/{userId}/private/contact` (readable only by the owner, dispatchers, or admins), separated from `/staff/{userId}`. Phone numbers are validated with strict character regex (`^[0-9+\-\s().]*$`).
3. **Order Ownership, Math & State Machine**:
   - Only admins or dispatchers can create orders or modify active pricing/COD fields.
   - `shippingTotal == baseFee + extraKmFee + timeSurcharge + goodsSurcharge` and `grandTotal == shippingTotal + codAmount` are mathematically enforced server-side in `firestore.rules`.
   - Drivers may only list/read orders assigned to them or open in `pending_assign`, claim an unassigned order (`pending_assign -> assigned`), or advance their own non-terminal order along `assigned -> picked_up -> delivering -> delivered/cancelled`.
4. **Terminal State & COD Settlement Lock**: Once an order reaches `delivered` or `cancelled`, drivers cannot mutate it. Dispatchers cannot mutate `cancelled` orders or edit pricing/customer fields on `delivered` orders (only transition `codSettled: false -> true`). `/codSettlements/{settlementId}` receipts enforce `netAmountHandedOver == totalShippingFee + totalCodCollected` and reference an existing `/staff/{driverUid}`.
5. **Immutable Audit Trail**: `/auditLogs/{logId}` is append-only (`update, delete: false`), readable only by admins, and records `order_delete`, `cod_settlement`, `staff_role_change`, `access_approve`, and `access_reject` with `actorUid == request.auth.uid` and `createdAt == request.time`.
6. **Temporal & Structural Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`; `createdAt` and `createdByUid` are immutable on update; all strings and document IDs have strict length and regex bounds.

## 2. Adversarial Security Verification Cases
1. **Self-Admin Escalation**: Non-admin user attempts `setDoc('/staff/attackerUid', { role: 'admin', ... })` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: Request with `email_verified: false` even matching admin email attempts write to `/settings/pricing` -> `PERMISSION_DENIED`.
3. **PII Blanket Read**: Driver attempts `getDoc('/staff/otherDriverUid/private/contact')` -> `PERMISSION_DENIED`.
4. **Ghost Field Shadow Update**: Dispatcher creates `/orders/ord1` with extra field `isFree: true` -> `PERMISSION_DENIED` (`hasOnly` check).
5. **Driver COD Tampering**: Assigned driver updates `/orders/ord1` changing `codAmount: 0` or `codSettled: true` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(...)`).
6. **Terminal Order Reopen**: Driver updates `/orders/ord1` where existing `status == 'delivered'` back to `'assigned'` -> `PERMISSION_DENIED`.
7. **State Skipping**: Driver updates `/orders/ord1` from `assigned` directly to `delivered` skipping `picked_up` -> `PERMISSION_DENIED`.
8. **Unauthorized Order Scraping**: Driver runs `list` on `/orders` without scoping to `assignedDriverId == uid` or `status == 'pending_assign'` -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Attacker writes `/orders/invalid$id..` or 300-char ID -> `PERMISSION_DENIED` (`isValidId`).
10. **Client Timestamp Forgery**: Dispatcher creates `/orders/ord2` with backdated `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
11. **Orphan COD Settlement**: Dispatcher creates `/codSettlements/s1` with non-existent `driverUid: 'ghostDriver'` -> `PERMISSION_DENIED` (`exists(/staff/...)`).
12. **Settlement Immutability**: Dispatcher attempts to `update` or `delete` `/codSettlements/s1` -> `PERMISSION_DENIED`.
13. **Order Math Manipulation**: Dispatcher attempts to create `/orders/ord_math` where `grandTotal < shippingTotal + codAmount` -> `PERMISSION_DENIED`.
14. **Dispatcher Terminal Price Mutation**: Dispatcher attempts to modify `codAmount` or `shippingTotal` on an already `delivered` order -> `PERMISSION_DENIED`.
15. **Dispatcher Audit Forgery**: Dispatcher attempts to create an `/auditLogs` entry with `action: 'staff_role_change'` or `actorRole: 'admin'` -> `PERMISSION_DENIED`.
16. **Audit Trail Tampering & Non-Admin Read**: Driver or Dispatcher attempts `list` on `/auditLogs`, or any user attempts `update`/`delete` -> `PERMISSION_DENIED`.
