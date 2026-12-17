/**
 * Security Rules Test Specification (Dirty Dozen Verification)
 * Reference specification for @firebase/rules-unit-testing against firestore.rules.
 */

export interface DirtyDozenCase {
  id: string;
  description: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Non-admin attempts self-assignment to admin in /staff/{uid}',
    collectionPath: '/staff/driver123',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'driver123', role: 'admin', displayName: 'Attacker' },
  },
  {
    id: 'DD-02',
    description: 'Unverified email user attempts pricing update',
    collectionPath: '/settings/pricing',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { baseFee: 0 },
  },
  {
    id: 'DD-03',
    description: 'Driver attempts reading another driver private contact PII',
    collectionPath: '/staff/otherDriver/private/contact',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Order create includes shadow ghost field isFree',
    collectionPath: '/orders/ord_shadow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { orderCode: 'RG-999', isFree: true },
  },
  {
    id: 'DD-05',
    description: 'Driver attempts modifying codAmount and codSettled on assigned order',
    collectionPath: '/orders/ord_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { codAmount: 0, codSettled: true },
  },
  {
    id: 'DD-06',
    description: 'Driver attempts mutating terminal delivered order',
    collectionPath: '/orders/ord_delivered',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'assigned' },
  },
  {
    id: 'DD-07',
    description: 'Driver skips status from assigned directly to delivered',
    collectionPath: '/orders/ord_assigned',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'delivered' },
  },
  {
    id: 'DD-08',
    description: 'Driver executes unscoped list query on /orders',
    collectionPath: '/orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'Invalid document ID with illegal characters',
    collectionPath: '/orders/bad$id!',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Order created with client-forged createdAt timestamp',
    collectionPath: '/orders/ord_time',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-11',
    description: 'COD settlement created for non-existent driverUid',
    collectionPath: '/codSettlements/set_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { driverUid: 'nonExistentDriver' },
  },
  {
    id: 'DD-12',
    description: 'Dispatcher attempts updating immutable COD settlement receipt',
    collectionPath: '/codSettlements/set_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { totalCodCollected: 0 },
  },
];
