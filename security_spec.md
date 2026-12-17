# Security Specification — Anh Shiper CuTe Dispatch Center

## 1. Data Invariants
1. **Identity & RBAC Integrity**: Only verified admins (`hungsuashow99@gmail.com` or existing `role == 'admin'` in `/staff/{uid}`) can create, promote, or delete staff accounts in `/staff/{userId}`. Signed-in non-staff users cannot self-assign roles; they may only create a `pending` `/accessRequests/{uid}` doc.
2. **PII Isolation**: Staff phone numbers and emails live in `/staff/{userId}/private/contact` (readable only by the owner, dispatchers, or admins), separated from `/staff/{userId}`.
3. **Order Ownership & State Machine**: Only admins or dispatchers can create orders or modify pricing/COD fields. Drivers may only list/read orders assigned to them or open in `pending_assign`, claim an unassigned order (`pending_assign` -> `assigned`), or advance their own non-terminal order along `assigned -> picked_up -> delivering -> delivered/cancelled`.
4. **Terminal State & COD Settlement Lock**: Once an order reaches `delivered` or `cancelled`, drivers cannot mutate it. Only admins/dispatchers can settle `codSettled: true` and issue immutable `/codSettlements/{settlementId}` receipts referencing an existing `/staff/{driverUid}`.
5. **Temporal & Structural Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`; `createdAt` and `createdByUid` are immutable on update; all strings and document IDs have strict length and regex bounds.

## 2. The "Dirty Dozen" Payloads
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
12. **Audit Log Tampering**: Dispatcher attempts to `update` or `delete` `/codSettlements/s1` -> `PERMISSION_DENIED`.
