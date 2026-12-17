import {
  GoodsRiskLevel,
  GoodsRiskMeta,
  OrderPriority,
  OrderStatus,
  PricingConfig,
  ServiceAreaType,
  ServiceTypeId,
  ServiceTypeMeta,
  ShippingBreakdown,
  TimeSlotType,
} from '../types/shiper';

export const PRICING_STORAGE_KEY = 'anhtraiship_pricing_config_v3';
const LEGACY_PRICING_STORAGE_KEY = 'anhshipcute_pricing_config_v2';
export const DRAFTS_STORAGE_KEY = 'anhshipcute_draft_orders_v2';

export const SERVICE_AREA_CATALOG: Record<
  ServiceAreaType,
  { id: ServiceAreaType; label: string; shortLabel: string; summary: string }
> = {
  urban: {
    id: 'urban',
    label: 'Nội ô Rạch Giá',
    shortLabel: 'Nội ô',
    summary: 'Dưới 3 km: 100.000đ · Trong 5 km: 120.000đ · Từ km 6: +15.000đ/km',
  },
  suburban: {
    id: 'suburban',
    label: 'Ngoại ô / Vùng ven',
    shortLabel: 'Ngoại ô',
    summary: 'Trong 5 km: 150.000đ · Từ km thứ 6: +15.000đ/km',
  },
};

const envBrandName = (import.meta.env.VITE_BRAND_NAME || '').trim();

export function normalizePhoneDigits(raw: unknown, fallback = '0942624637'): string {
  const str = typeof raw === 'string' ? raw.trim() : '';
  if (!str) return fallback;

  let digits = str.replace(/\D/g, '');
  if (!digits) return fallback;

  // Deduplicate concatenated copies such as "09426246370942624637"
  if (digits.length >= 18) {
    const halfLen = Math.floor(digits.length / 2);
    if (digits.length % 2 === 0 && digits.slice(0, halfLen) === digits.slice(halfLen)) {
      digits = digits.slice(0, halfLen);
    } else {
      const firstTen = digits.slice(0, 10);
      if (firstTen.startsWith('0') && digits.startsWith(firstTen + firstTen)) {
        digits = firstTen;
      }
    }
  }

  // Convert +84 / 84 international prefix into domestic 0-leading format
  if (digits.startsWith('84') && (digits.length === 11 || digits.length === 12)) {
    digits = `0${digits.slice(2)}`;
  }

  // Reject legacy placeholder/previous numbers
  if (digits === '0912345678' || digits === '0839190963') {
    return fallback;
  }

  // Extract a single valid 9-11 digit phone number if trailing digits leaked in
  if (digits.length > 11) {
    const vnMatch = digits.match(/0[1-9]\d{8,9}/);
    digits = vnMatch ? vnMatch[0].slice(0, 10) : digits.slice(0, 10);
  }

  if (digits.length < 9 || digits.length > 11) {
    return fallback;
  }

  return digits;
}

export function formatPhoneSpacing(raw: string): string {
  const digits = normalizePhoneDigits(raw, raw.replace(/\D/g, '') || '0942624637');
  if (digits.length === 10) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 11) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return digits;
}

const RESOLVED_ORDER_HOTLINE = normalizePhoneDigits(import.meta.env.VITE_HOTLINE_ORDER, '0942624637');
const RESOLVED_DRIVER_HOTLINE = normalizePhoneDigits(import.meta.env.VITE_HOTLINE_DRIVER, '0763277400');
const RESOLVED_ZALO_DISPATCH = normalizePhoneDigits(
  import.meta.env.VITE_DISPATCH_ZALO,
  RESOLVED_ORDER_HOTLINE
);
const RESOLVED_BRAND_NAME = envBrandName || 'ANHTRAISHIP';

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  under3KmFee: 100000,
  baseFee: 120000,
  suburbanFee: 150000,
  baseKm: 5,
  perKmFee: 15000,
  nightEarlySurcharge: 0,
  surcharges: {
    standard: 0,
    fragile: 0,
    hot_liquid: 0,
    bulky: 0,
  },
  zaloPhone: RESOLVED_ZALO_DISPATCH,
  zaloGroupUrl: '',
  companyName: `${RESOLVED_BRAND_NAME} — Rạch Giá`,
};

export const BRAND_CONTACTS = {
  brandName: RESOLVED_BRAND_NAME,
  operatingHours: '07:00 – 00:00 (Lái xe hộ 24/7)',
  hotlineOrder: RESOLVED_ORDER_HOTLINE,
  hotlineOrderFormatted: formatPhoneSpacing(RESOLVED_ORDER_HOTLINE),
  hotlineDriver: RESOLVED_DRIVER_HOTLINE,
  hotlineDriverFormatted: formatPhoneSpacing(RESOLVED_DRIVER_HOTLINE),
  dispatchZalo: RESOLVED_ZALO_DISPATCH,
  dispatchZaloFormatted: formatPhoneSpacing(RESOLVED_ZALO_DISPATCH),
  tiktokHandle: '@anhtraishiprachgia',
  tiktokUrl: 'https://www.tiktok.com/@anhtraishiprachgia',
  qrImagePath: '/assets/aistudio/image_b19bc2e8.png',
};

export function sanitizePhoneInput(raw: string, maxLen = 20): string {
  return raw.replace(/[^0-9+\-\s().]/g, '').slice(0, maxLen);
}

export function isValidPhoneFormat(raw: string, required = false): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return !required;
  const digits = trimmed.replace(/\D/g, '');
  return /^[0-9+\-\s().]{8,24}$/.test(trimmed) && digits.length >= 8 && digits.length <= 15;
}

export const ORDER_PRIORITY_CATALOG: Record<
  OrderPriority,
  {
    id: OrderPriority;
    label: string;
    shortLabel: string;
    messageTag: string;
    description: string;
  }
> = {
  priority: {
    id: 'priority',
    label: 'Ưu tiên (Giao gấp)',
    shortLabel: 'Ưu tiên',
    messageTag: '⚡ [ĐƠN ƯU TIÊN]',
    description: 'Đẩy lên đầu nhóm Zalo để tài xế nhận giao ngay.',
  },
  other: {
    id: 'other',
    label: 'Khác (Đơn thường)',
    shortLabel: 'Khác',
    messageTag: '📦 [ĐƠN KHÁC]',
    description: 'Đơn ghép chuyến hoặc khung giờ linh hoạt.',
  },
};

export const SERVICE_TYPE_CATALOG: Record<ServiceTypeId, ServiceTypeMeta> = {
  express_delivery: {
    id: 'express_delivery',
    label: 'Giao hỏa tốc nội ô',
    shortLabel: 'Hỏa tốc',
    description: 'Giao giấy tờ, bưu kiện nội ô Rạch Giá trong 20–30 phút.',
    defaultRisk: 'standard',
  },
  buy_for_me: {
    id: 'buy_for_me',
    label: 'Mua hộ & Đi chợ hộ',
    shortLabel: 'Mua hộ',
    description: 'Mua đồ siêu thị Co.opmart/Vincom, chợ Rạch Giá, thuốc tây theo yêu cầu.',
    defaultRisk: 'standard',
  },
  topup_store_link: {
    id: 'topup_store_link',
    label: 'Nạp hộ & Liên kết cửa hàng / Đồ ăn',
    shortLabel: 'Nạp hộ / Cửa hàng',
    description: 'Nạp hộ ví/thẻ, đặt món và giao đối tác cửa hàng, quán ăn tại Rạch Giá (07h–00h).',
    defaultRisk: 'standard',
  },
  food_drink: {
    id: 'food_drink',
    label: 'Giao đồ ăn & Trà sữa',
    shortLabel: 'Đồ ăn / Nước',
    description: 'Giữ hộp thẳng đứng, túi giữ nhiệt giao ngay khi còn nóng/lạnh.',
    defaultRisk: 'hot_liquid',
  },
  cod_merchant: {
    id: 'cod_merchant',
    label: 'Ship COD cho Shop',
    shortLabel: 'Ship COD Shop',
    description: 'Ứng tiền hoặc thu hộ COD cho shop online, chốt sổ minh bạch cuối ngày.',
    defaultRisk: 'standard',
  },
  port_airport_errand: {
    id: 'port_airport_errand',
    label: 'Bến tàu & Sân bay',
    shortLabel: 'Tàu / Sân bay',
    description: 'Giao/nhận hàng ký gửi Bến tàu Phú Quốc - Nam Du, Bến xe & Sân bay Rạch Giá.',
    defaultRisk: 'fragile',
  },
  interdistrict: {
    id: 'interdistrict',
    label: 'Giao liên huyện Kiên Giang / An Giang',
    shortLabel: 'Liên huyện',
    description: 'Phục vụ tuyến Châu Thành, Minh Lương, Tắc Cậu, Hòn Đất, Tân Hiệp.',
    defaultRisk: 'bulky',
  },
  designated_driver_car: {
    id: 'designated_driver_car',
    label: 'Lái xe hộ Ô tô (Khi say / 24/7)',
    shortLabel: 'Lái hộ Ô tô',
    description: 'Bạn uống – chúng tôi lái! Áp dụng cước ANH TRAI SHIP: dưới 3km 100k, trong 5km 120k, ngoại ô 150k (+15k/km từ km 6).',
    defaultRisk: 'standard',
  },
  designated_driver_bike: {
    id: 'designated_driver_bike',
    label: 'Lái xe hộ Xe máy / Thuê theo giờ',
    shortLabel: 'Lái hộ Xe máy',
    description: 'Lái hộ xe máy khi say hoặc thuê tài xế theo giờ / ngày tại Rạch Giá.',
    defaultRisk: 'standard',
  },
  province_trip: {
    id: 'province_trip',
    label: 'Lái xe đi tỉnh xa (An Giang & Miền Tây)',
    shortLabel: 'Đi tỉnh xa',
    description: 'Hỗ trợ lái xe công tác, về quê hoặc đi tour khắp An Giang và miền Tây.',
    defaultRisk: 'standard',
  },
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; colorClass: string; dotColor: string }
> = {
  pending_assign: {
    label: 'Chờ nhận / Chưa gán',
    colorClass: 'text-[#f2c94c]',
    dotColor: '#f2c94c',
  },
  assigned: {
    label: 'Đã gán tài xế',
    colorClass: 'text-sky-300',
    dotColor: '#7dd3fc',
  },
  picked_up: {
    label: 'Đã lấy hàng',
    colorClass: 'text-orange-300',
    dotColor: '#fdba74',
  },
  delivering: {
    label: 'Đang đi giao',
    colorClass: 'text-[#a6dc57]',
    dotColor: '#a6dc57',
  },
  delivered: {
    label: 'Đã giao xong',
    colorClass: 'text-[#8bc53f]',
    dotColor: '#8bc53f',
  },
  cancelled: {
    label: 'Đã hủy',
    colorClass: 'text-red-300',
    dotColor: '#fca5a5',
  },
};

export const GOODS_RISK_CATALOG: Record<GoodsRiskLevel, GoodsRiskMeta> = {
  standard: {
    id: 'standard',
    label: 'Hàng tiêu chuẩn',
    shortLabel: 'Tiêu chuẩn',
    badgeColor: '#8bc53f',
    defaultSurcharge: 0,
    safetyChecklist: [
      'Kiểm tra niêm phong túi/hộp trước khi nhận.',
      'Sắp xếp gọn trong thùng hoặc baga chống bụi mưa Rạch Giá.',
    ],
    audioGuideTemplate:
      'Kiện hàng thuộc nhóm tiêu chuẩn, đóng gói an toàn. Tài xế kiểm tra đủ số lượng kiện trước khi khởi hành.',
  },
  fragile: {
    id: 'fragile',
    label: 'Hàng dễ vỡ',
    shortLabel: 'Dễ vỡ',
    badgeColor: '#f2c94c',
    defaultSurcharge: 5000,
    safetyChecklist: [
      'Chèn xốp chống sốc, đặt cố định không để va đập khi qua gờ giảm tốc.',
      'Không xếp hàng nặng đè lên trên, giao tận tay khách kiểm tra.',
    ],
    audioGuideTemplate:
      'Cảnh báo hàng dễ vỡ! Vui lòng chèn chống sốc kỹ, đặt ở vị trí bằng phẳng và giảm tốc khi đi qua cầu hoặc đường gồ ghề tại Rạch Giá.',
  },
  hot_liquid: {
    id: 'hot_liquid',
    label: 'Đồ ăn nóng / Chất lỏng',
    shortLabel: 'Nóng / Lỏng',
    badgeColor: '#fb923c',
    defaultSurcharge: 5000,
    safetyChecklist: [
      'Đặt thẳng đứng trong khay giữ cố định hoặc túi giữ nhiệt.',
      'Kiểm tra nắp đậy kín, ưu tiên chạy tuyến đường thoáng giao ngay.',
    ],
    audioGuideTemplate:
      'Lưu ý đồ ăn nóng hoặc chất lỏng! Giữ hộp thẳng đứng, khóa chặt nắp ly và đặt vào túi giữ nhiệt để tránh tràn đổ khi di chuyển.',
  },
  bulky: {
    id: 'bulky',
    label: 'Hàng cồng kềnh',
    shortLabel: 'Cồng kềnh',
    badgeColor: '#f87171',
    defaultSurcharge: 15000,
    safetyChecklist: [
      'Ràng dây cao su đôi chắc chắn trên baga sau, không che đèn xi-nhan.',
      'Kiểm tra độ cân bằng xe trước khi tăng tốc trên tuyến đường đông.',
    ],
    audioGuideTemplate:
      'Cảnh báo hàng cồng kềnh! Cần chằng dây đôi chắc chắn trên giá đỡ sau, đảm bảo không che khuất tầm nhìn và gương chiếu hậu.',
  },
};

export const RACH_GIA_PRESET_ROUTES: Array<{
  label: string;
  km: number;
  area: ServiceAreaType;
  from: string;
  to: string;
}> = [
  { label: 'Dưới 3 km Nội ô (2 km)', km: 2, area: 'urban', from: 'Chợ Rạch Giá (Nguyễn Bỉnh Khiêm)', to: 'Vincom Plaza Kiên Giang' },
  { label: 'Nội ô Trong 5 km (5 km)', km: 5, area: 'urban', from: 'Cổng Tam Quan (Nguyễn Trung Trực)', to: 'KĐT Phú Cường, An Hòa' },
  { label: 'Nội ô trên 5 km · Rạch Sỏi (7 km)', km: 7, area: 'urban', from: 'Bến tàu Rạch Giá (Phú Quốc / Nam Du)', to: 'Chợ Rạch Sỏi / Bến xe Rạch Sỏi' },
  { label: 'Ngoại ô · Sân bay (5 km)', km: 5, area: 'suburban', from: 'KĐT Lấn Biển Rạch Giá (Tây Bắc)', to: 'Cảng hàng không Rạch Giá' },
  { label: 'Ngoại ô · Châu Thành (12 km)', km: 12, area: 'suburban', from: 'Chợ Rạch Giá (Nguyễn Bỉnh Khiêm)', to: 'Khu vực Minh Lương - Châu Thành' },
];

export function clampDistanceKm(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.min(50, Math.max(1, value));
  return Math.round(clamped * 10) / 10;
}

export function formatVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `${safe.toLocaleString('vi-VN')}đ`;
}

export function generateOrderCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `RG-${num}`;
}

export function detectRachGiaTimeSlot(date: Date = new Date()): {
  slot: TimeSlotType;
  isOperatingHours: boolean;
  timeLabel: string;
} {
  const hour = date.getHours();
  const minutes = date.getMinutes();
  const hh = String(hour).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const isOperatingHours = hour >= 7 && hour <= 23;
  const slot: TimeSlotType = hour >= 21 || hour < 8 ? 'night_early' : 'standard';
  return { slot, isOperatingHours, timeLabel: `${hh}:${mm}` };
}

export function isDesignatedDriverService(serviceType?: ServiceTypeId): boolean {
  return (
    serviceType === 'designated_driver_car' ||
    serviceType === 'designated_driver_bike' ||
    serviceType === 'province_trip'
  );
}

export function calculateShippingBreakdown(
  distanceKmInput: number,
  timeSlot: TimeSlotType,
  riskLevel: GoodsRiskLevel,
  codAmountInput: number,
  config: PricingConfig,
  serviceType: ServiceTypeId = 'express_delivery',
  serviceAreaInput?: ServiceAreaType
): ShippingBreakdown {
  const distanceKm = clampDistanceKm(distanceKmInput);
  const codAmount = Math.max(0, Math.round(Number.isFinite(codAmountInput) ? codAmountInput : 0));
  const serviceArea: ServiceAreaType =
    serviceAreaInput ??
    (serviceType === 'interdistrict' || serviceType === 'province_trip' ? 'suburban' : 'urban');

  const baseKm = Math.max(3, Math.round(config.baseKm || 5));
  const perKmFee = Math.max(0, Math.round(config.perKmFee));

  let baseFee = Math.max(0, Math.round(config.baseFee));
  let extraKmCount = 0;
  let tierLabel = '';

  if (serviceArea === 'suburban') {
    baseFee = Math.max(0, Math.round(config.suburbanFee));
    extraKmCount = distanceKm > baseKm ? Math.ceil(distanceKm - baseKm) : 0;
    tierLabel =
      extraKmCount > 0
        ? `Ngoại ô (${formatVnd(baseFee)}/${baseKm}km đầu + ${formatVnd(perKmFee)}/km từ km ${baseKm + 1})`
        : `Ngoại ô trong ${baseKm} km (${formatVnd(baseFee)})`;
  } else if (distanceKm < 3) {
    baseFee = Math.max(0, Math.round(config.under3KmFee));
    extraKmCount = 0;
    tierLabel = `Nội ô dưới 3 km (${formatVnd(baseFee)})`;
  } else if (distanceKm <= baseKm) {
    baseFee = Math.max(0, Math.round(config.baseFee));
    extraKmCount = 0;
    tierLabel = `Nội ô trong ${baseKm} km (${formatVnd(baseFee)})`;
  } else {
    baseFee = Math.max(0, Math.round(config.baseFee));
    extraKmCount = Math.ceil(distanceKm - baseKm);
    tierLabel = `Nội ô trên ${baseKm} km (${formatVnd(baseFee)}/${baseKm}km đầu + ${formatVnd(perKmFee)}/km từ km ${baseKm + 1})`;
  }

  const extraKmFee = Math.round(extraKmCount * perKmFee);
  const timeSurcharge =
    timeSlot === 'night_early' ? Math.max(0, Math.round(config.nightEarlySurcharge)) : 0;
  const goodsSurcharge = Math.max(0, Math.round(config.surcharges[riskLevel] ?? 0));
  const shippingTotal = baseFee + extraKmFee + timeSurcharge + goodsSurcharge;
  const grandTotal = shippingTotal + codAmount;

  return {
    serviceArea,
    tierLabel,
    distanceKm,
    baseFee,
    extraKmCount,
    extraKmFee,
    timeSurcharge,
    goodsSurcharge,
    shippingTotal,
    codAmount,
    grandTotal,
  };
}

export function loadPricingConfig(): PricingConfig {
  try {
    const raw = window.localStorage.getItem(PRICING_STORAGE_KEY);
    if (!raw) {
      const legacyRaw = window.localStorage.getItem(LEGACY_PRICING_STORAGE_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as Partial<PricingConfig>;
        const migratedZalo = normalizePhoneDigits(
          legacy.zaloPhone,
          DEFAULT_PRICING_CONFIG.zaloPhone
        );
        return {
          ...DEFAULT_PRICING_CONFIG,
          zaloPhone: migratedZalo,
          zaloGroupUrl: typeof legacy.zaloGroupUrl === 'string' ? legacy.zaloGroupUrl.trim() : '',
        };
      }
      return DEFAULT_PRICING_CONFIG;
    }

    const parsed = JSON.parse(raw) as Partial<PricingConfig>;
    return {
      under3KmFee:
        typeof parsed.under3KmFee === 'number'
          ? parsed.under3KmFee
          : DEFAULT_PRICING_CONFIG.under3KmFee,
      baseFee: typeof parsed.baseFee === 'number' ? parsed.baseFee : DEFAULT_PRICING_CONFIG.baseFee,
      suburbanFee:
        typeof parsed.suburbanFee === 'number'
          ? parsed.suburbanFee
          : DEFAULT_PRICING_CONFIG.suburbanFee,
      baseKm: typeof parsed.baseKm === 'number' ? parsed.baseKm : DEFAULT_PRICING_CONFIG.baseKm,
      perKmFee: typeof parsed.perKmFee === 'number' ? parsed.perKmFee : DEFAULT_PRICING_CONFIG.perKmFee,
      nightEarlySurcharge:
        typeof parsed.nightEarlySurcharge === 'number'
          ? parsed.nightEarlySurcharge
          : DEFAULT_PRICING_CONFIG.nightEarlySurcharge,
      surcharges: {
        standard: parsed.surcharges?.standard ?? DEFAULT_PRICING_CONFIG.surcharges.standard,
        fragile: parsed.surcharges?.fragile ?? DEFAULT_PRICING_CONFIG.surcharges.fragile,
        hot_liquid: parsed.surcharges?.hot_liquid ?? DEFAULT_PRICING_CONFIG.surcharges.hot_liquid,
        bulky: parsed.surcharges?.bulky ?? DEFAULT_PRICING_CONFIG.surcharges.bulky,
      },
      zaloPhone: normalizePhoneDigits(parsed.zaloPhone, DEFAULT_PRICING_CONFIG.zaloPhone),
      zaloGroupUrl:
        typeof parsed.zaloGroupUrl === 'string' ? parsed.zaloGroupUrl.trim() : '',
      companyName:
        typeof parsed.companyName === 'string' && parsed.companyName.trim()
          ? parsed.companyName
          : DEFAULT_PRICING_CONFIG.companyName,
    };
  } catch {
    return DEFAULT_PRICING_CONFIG;
  }
}

export function sanitizeZaloUrl(rawUrl?: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\/(zalo\.me|chat\.zalo\.me)\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^(zalo\.me|chat\.zalo\.me)\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return null;
}

export function buildZaloLinks(
  zaloPhone: string,
  zaloGroupUrl?: string
): {
  digits: string;
  formattedDigits: string;
  directChatUrl: string;
  webChatUrl: string;
  profileUrl: string;
  groupUrl: string | null;
} {
  const digits = normalizePhoneDigits(zaloPhone, BRAND_CONTACTS.dispatchZalo);
  const formattedDigits = formatPhoneSpacing(digits);
  const profileUrl = `https://zalo.me/${digits}`;
  const webChatUrl = 'https://chat.zalo.me/';
  const directChatUrl = profileUrl;
  const groupUrl = sanitizeZaloUrl(zaloGroupUrl);

  return {
    digits,
    formattedDigits,
    directChatUrl,
    webChatUrl,
    profileUrl,
    groupUrl,
  };
}

export function formatOrderMessage(params: {
  orderCode?: string;
  priority?: OrderPriority;
  customerName: string;
  customerPhone: string;
  pickupAddress: string;
  dropoffAddress: string;
  goodsNote: string;
  serviceType?: ServiceTypeId;
  serviceArea?: ServiceAreaType;
  riskLevel: GoodsRiskLevel;
  timeSlot: TimeSlotType;
  breakdown: ShippingBreakdown;
}): string {
  const priority = params.priority ?? 'other';
  const priorityMeta = ORDER_PRIORITY_CATALOG[priority];
  const riskMeta = GOODS_RISK_CATALOG[params.riskLevel];
  const serviceMeta = SERVICE_TYPE_CATALOG[params.serviceType ?? 'express_delivery'];
  const area = params.serviceArea ?? params.breakdown.serviceArea ?? 'urban';
  const areaLabel = SERVICE_AREA_CATALOG[area].label;
  const tierSummary =
    params.breakdown.tierLabel ||
    (area === 'suburban'
      ? `Ngoại ô (${formatVnd(params.breakdown.baseFee)}/5km đầu + 15.000đ/km từ km 6)`
      : params.breakdown.distanceKm < 3
      ? `Dưới 3 km (${formatVnd(params.breakdown.baseFee)})`
      : `Trong 5 km (${formatVnd(params.breakdown.baseFee)} + 15.000đ/km từ km 6)`);
  const extraKmPart =
    params.breakdown.extraKmCount > 0
      ? ` + ${params.breakdown.extraKmCount} km từ km thứ 6 (${formatVnd(params.breakdown.extraKmFee)})`
      : '';
  const surchargeTotal = params.breakdown.timeSurcharge + params.breakdown.goodsSurcharge;
  const surchargePart = surchargeTotal > 0 ? ` + phụ phí ${formatVnd(surchargeTotal)}` : '';

  const contactLine =
    BRAND_CONTACTS.dispatchZalo === BRAND_CONTACTS.hotlineOrder
      ? `Hotline / Zalo: ${BRAND_CONTACTS.hotlineOrderFormatted} · Lái xe hộ 24/7: ${BRAND_CONTACTS.hotlineDriverFormatted}.`
      : `Hotline: ${BRAND_CONTACTS.hotlineOrderFormatted} · Zalo: ${BRAND_CONTACTS.dispatchZaloFormatted} · Lái xe hộ 24/7: ${BRAND_CONTACTS.hotlineDriverFormatted}.`;

  const lines = [
    `${priorityMeta.messageTag} ĐƠN DỊCH VỤ${params.orderCode ? ` #${params.orderCode}` : ''} — ANH TRAI SHIP (RẠCH GIÁ)`,
    `• Phân loại: ${priorityMeta.label}`,
    `• Dịch vụ: ${serviceMeta.label}`,
    `• Khu vực & Mức cước: ${areaLabel} · ${tierSummary}`,
    `• Khách / Shop: ${params.customerName.trim() || 'Khách lẻ Rạch Giá'}`,
    `• SĐT liên hệ: ${params.customerPhone.trim() || 'Đang cập nhật'}`,
    `• Điểm lấy / đón: ${params.pickupAddress.trim() || 'Nội ô Rạch Giá'}`,
    `• Điểm giao / đến: ${params.dropoffAddress.trim() || 'Nội ô Rạch Giá'}`,
    `• Chi tiết / Loại hàng: ${riskMeta.label}${params.goodsNote.trim() ? ` (${params.goodsNote.trim()})` : ''}`,
    `• Quãng đường: ${params.breakdown.distanceKm} km`,
    `• Phí dịch vụ: ${formatVnd(params.breakdown.shippingTotal)} (Giá gói ${formatVnd(params.breakdown.baseFee)}${extraKmPart}${surchargePart})`,
    `• Tiền COD / Ứng trước: ${formatVnd(params.breakdown.codAmount)}`,
    `TỔNG THU KHÁCH: ${formatVnd(params.breakdown.grandTotal)}`,
    `Bảng giá ANH TRAI SHIP: Dưới 3 km 100.000đ | Trong 5 km 120.000đ | Ngoại ô 150.000đ (+15.000đ/km từ km thứ 6).`,
    contactLine,
  ];
  return lines.join('\n');
}

export interface ZaloBatchOrderItem {
  orderCode?: string;
  priority: OrderPriority;
  serviceType?: ServiceTypeId;
  serviceArea?: ServiceAreaType;
  customerName: string;
  customerPhone: string;
  pickupAddress: string;
  dropoffAddress: string;
  goodsNote: string;
  riskLevel: GoodsRiskLevel;
  distanceKm: number;
  shippingTotal: number;
  codAmount: number;
  grandTotal: number;
}

export function formatZaloGroupBatchMessage(
  items: ZaloBatchOrderItem[],
  mode: 'all' | OrderPriority = 'all'
): string {
  const filtered =
    mode === 'all' ? items : items.filter((item) => item.priority === mode);

  const priorityItems = filtered.filter((i) => i.priority === 'priority');
  const otherItems = filtered.filter((i) => i.priority === 'other');

  const formatLine = (item: ZaloBatchOrderItem, index: number): string => {
    const svc = SERVICE_TYPE_CATALOG[item.serviceType ?? 'express_delivery'].shortLabel;
    const areaShort = SERVICE_AREA_CATALOG[item.serviceArea ?? 'urban'].shortLabel;
    const codePart = item.orderCode ? `#${item.orderCode} ` : '';
    const phonePart = item.customerPhone.trim() ? ` (${item.customerPhone.trim()})` : '';
    const notePart = item.goodsNote.trim() ? ` | Ghi chú: ${item.goodsNote.trim()}` : '';
    return [
      `${index + 1}. ${codePart}[${svc} · ${areaShort}] ${item.customerName.trim() || 'Khách lẻ'}${phonePart}`,
      `   Lấy/Đón: ${item.pickupAddress.trim() || 'Nội ô Rạch Giá'} -> Giao/Đến: ${item.dropoffAddress.trim() || 'Nội ô Rạch Giá'} (${item.distanceKm} km)`,
      `   Phí: ${formatVnd(item.shippingTotal)} | COD: ${formatVnd(item.codAmount)} | THU KHÁCH: ${formatVnd(item.grandTotal)}${notePart}`,
    ].join('\n');
  };

  const sections: string[] = [
    `ANH TRAI SHIP (RẠCH GIÁ) — BẢNG ĐƠN GỬI NHÓM TÀI XẾ (${filtered.length} ĐƠN)`,
    `Mức cước chuẩn: Dưới 3km 100k | Trong 5km 120k | Ngoại ô 150k (+15k/km từ km thứ 6)`,
  ];

  if (priorityItems.length > 0) {
    sections.push(
      `\n⚡ PHẦN 1: ĐƠN ƯU TIÊN — NHẬN GIAO NGAY (${priorityItems.length} ĐƠN)\n${priorityItems
        .map((it, idx) => formatLine(it, idx))
        .join('\n')}`
    );
  }

  if (otherItems.length > 0) {
    sections.push(
      `\n📦 PHẦN ${priorityItems.length > 0 ? '2' : '1'}: ĐƠN KHÁC / THƯỜNG (${otherItems.length} ĐƠN)\n${otherItems
        .map((it, idx) => formatLine(it, idx))
        .join('\n')}`
    );
  }

  sections.push('\n👉 Tài xế nhận đơn nào vui lòng nhắn mã đơn hoặc số thứ tự lên nhóm!');
  return sections.join('\n');
}
