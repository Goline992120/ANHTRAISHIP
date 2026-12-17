export type GeminiVoiceId = 'Aoede' | 'Puck' | 'Charon' | 'Kore';

export interface GeminiVoiceOption {
  id: GeminiVoiceId;
  label: string;
  styleTag: string;
  description: string;
  pitch: number;
  rate: number;
}

export type GoodsRiskLevel = 'standard' | 'fragile' | 'hot_liquid' | 'bulky';

export interface GoodsRiskMeta {
  id: GoodsRiskLevel;
  label: string;
  shortLabel: string;
  badgeColor: string;
  defaultSurcharge: number;
  safetyChecklist: string[];
  audioGuideTemplate: string;
}

export type ServiceTypeId =
  | 'express_delivery'
  | 'buy_for_me'
  | 'topup_store_link'
  | 'food_drink'
  | 'cod_merchant'
  | 'port_airport_errand'
  | 'interdistrict'
  | 'designated_driver_car'
  | 'designated_driver_bike'
  | 'province_trip';

export interface ServiceTypeMeta {
  id: ServiceTypeId;
  label: string;
  shortLabel: string;
  description: string;
  defaultRisk: GoodsRiskLevel;
}

export interface VisionAnalysisResult {
  riskLevel: GoodsRiskLevel;
  itemSummary: string;
  detailedDescription: string;
  safetyWarnings: string[];
  source: 'gemini' | 'manual';
  analyzedAt: string;
  imagePreviewUrl?: string;
}

export type TimeSlotType = 'standard' | 'night_early';

export type ServiceAreaType = 'urban' | 'suburban';

export type OrderPriority = 'priority' | 'other';

export interface PricingConfig {
  under3KmFee: number;
  baseFee: number;
  suburbanFee: number;
  baseKm: number;
  perKmFee: number;
  nightEarlySurcharge: number;
  surcharges: Record<GoodsRiskLevel, number>;
  zaloPhone: string;
  zaloGroupUrl?: string;
  companyName?: string;
}

export interface ShippingBreakdown {
  serviceArea: ServiceAreaType;
  tierLabel: string;
  distanceKm: number;
  baseFee: number;
  extraKmCount: number;
  extraKmFee: number;
  timeSurcharge: number;
  goodsSurcharge: number;
  shippingTotal: number;
  codAmount: number;
  grandTotal: number;
}

export interface DraftOrder {
  id: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  pickupAddress: string;
  dropoffAddress: string;
  goodsNote: string;
  serviceType?: ServiceTypeId;
  serviceArea?: ServiceAreaType;
  priority?: OrderPriority;
  distanceKm: number;
  timeSlot: TimeSlotType;
  riskLevel: GoodsRiskLevel;
  codAmount: number;
  breakdown: ShippingBreakdown;
}

export type StaffRole = 'admin' | 'dispatcher' | 'driver';
export type StaffAvailability = 'online' | 'busy' | 'offline';

export interface StaffMember {
  uid: string;
  displayName: string;
  role: StaffRole;
  availability: StaffAvailability;
  vehicleLabel: string;
  zone: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface StaffPrivateContact {
  uid: string;
  phone: string;
  email: string;
}

export interface AccessRequest {
  uid: string;
  displayName: string;
  requestedRole: 'dispatcher' | 'driver';
  vehicleLabel: string;
  phone: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
}

export type OrderStatus =
  | 'pending_assign'
  | 'assigned'
  | 'picked_up'
  | 'delivering'
  | 'delivered'
  | 'cancelled';

export interface DispatchOrder {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  pickupAddress: string;
  dropoffAddress: string;
  goodsNote: string;
  serviceType: ServiceTypeId;
  serviceArea?: ServiceAreaType;
  distanceKm: number;
  timeSlot: TimeSlotType;
  riskLevel: GoodsRiskLevel;
  baseFee: number;
  extraKmFee: number;
  timeSurcharge: number;
  goodsSurcharge: number;
  shippingTotal: number;
  codAmount: number;
  grandTotal: number;
  status: OrderStatus;
  priority: OrderPriority;
  assignedDriverId: string;
  assignedDriverName: string;
  driverNote: string;
  codSettled: boolean;
  createdByUid: string;
  createdByName: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CodSettlement {
  id: string;
  driverUid: string;
  driverName: string;
  orderCount: number;
  totalShippingFee: number;
  totalCodCollected: number;
  netAmountHandedOver: number;
  note: string;
  settledByUid: string;
  settledByName: string;
  createdAtMs: number;
}

export type AuditAction =
  | 'order_delete'
  | 'cod_settlement'
  | 'staff_role_change'
  | 'access_approve'
  | 'access_reject';

export type AuditTargetType = 'order' | 'settlement' | 'staff' | 'accessRequest';

export interface AuditLogEntry {
  id: string;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: string;
  summary: string;
  actorUid: string;
  actorName: string;
  actorRole: 'admin' | 'dispatcher';
  createdAtMs: number;
}

export interface LiveMessage {
  id: string;
  role: 'user' | 'gemini' | 'system';
  text: string;
  timestamp: string;
}

export interface BrowserSpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

export interface BrowserSpeechRecognitionErrorEvent extends Event {
  readonly error: string;
}

export interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: ((this: BrowserSpeechRecognition, ev: Event) => void) | null;
  onspeechstart: ((this: BrowserSpeechRecognition, ev: Event) => void) | null;
  onresult: ((this: BrowserSpeechRecognition, ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((this: BrowserSpeechRecognition, ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: ((this: BrowserSpeechRecognition, ev: Event) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

export interface WindowWithSpeech extends Window {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
}
