import React, { useState } from 'react';
import {
  BookmarkPlus,
  Calculator,
  Check,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  MessageSquare,
  Navigation,
  Send,
  Settings2,
  Users,
  Zap,
} from 'lucide-react';
import {
  GoodsRiskLevel,
  OrderPriority,
  PricingConfig,
  ServiceAreaType,
  ServiceTypeId,
  ShippingBreakdown,
  StaffMember,
  TimeSlotType,
} from '../types/shiper';
import {
  buildZaloLinks,
  clampDistanceKm,
  DEFAULT_PRICING_CONFIG,
  formatOrderMessage,
  formatVnd,
  GOODS_RISK_CATALOG,
  normalizePhoneDigits,
  ORDER_PRIORITY_CATALOG,
  RACH_GIA_PRESET_ROUTES,
  sanitizePhoneInput,
  SERVICE_AREA_CATALOG,
  SERVICE_TYPE_CATALOG,
} from '../utils/pricing';
import { estimateRachGiaDistanceKm, RACH_GIA_LANDMARKS } from '../utils/rachGiaGeo';

interface ShippingCalculatorProps {
  serviceType: ServiceTypeId;
  onChangeServiceType: (svc: ServiceTypeId) => void;
  serviceArea: ServiceAreaType;
  onChangeServiceArea: (area: ServiceAreaType) => void;
  orderPriority: OrderPriority;
  onChangeOrderPriority: (priority: OrderPriority) => void;
  distanceKm: number;
  onChangeDistanceKm: (km: number) => void;
  timeSlot: TimeSlotType;
  onChangeTimeSlot: (slot: TimeSlotType) => void;
  riskLevel: GoodsRiskLevel;
  onChangeRiskLevel: (risk: GoodsRiskLevel) => void;
  codAmount: number;
  onChangeCodAmount: (amount: number) => void;
  customerName: string;
  onChangeCustomerName: (v: string) => void;
  customerPhone: string;
  onChangeCustomerPhone: (v: string) => void;
  pickupAddress: string;
  onChangePickupAddress: (v: string) => void;
  dropoffAddress: string;
  onChangeDropoffAddress: (v: string) => void;
  goodsNote: string;
  onChangeGoodsNote: (v: string) => void;
  pricingConfig: PricingConfig;
  onUpdatePricingConfig: (cfg: PricingConfig) => void;
  breakdown: ShippingBreakdown;
  onSaveDraft: () => void;
  onCopyMessage: (message: string) => Promise<void>;
  onNotifyZaloOpen: () => void;
  canDispatchCloud: boolean;
  drivers: StaffMember[];
  selectedDriverId: string;
  onSelectDriverId: (uid: string) => void;
  isDispatching: boolean;
  onDispatchToCloud: () => Promise<void>;
}

export const ShippingCalculator: React.FC<ShippingCalculatorProps> = ({
  serviceType,
  onChangeServiceType,
  serviceArea,
  onChangeServiceArea,
  orderPriority,
  onChangeOrderPriority,
  distanceKm,
  onChangeDistanceKm,
  timeSlot,
  onChangeTimeSlot,
  riskLevel,
  onChangeRiskLevel,
  codAmount,
  onChangeCodAmount,
  customerName,
  onChangeCustomerName,
  customerPhone,
  onChangeCustomerPhone,
  pickupAddress,
  onChangePickupAddress,
  dropoffAddress,
  onChangeDropoffAddress,
  goodsNote,
  onChangeGoodsNote,
  pricingConfig,
  onUpdatePricingConfig,
  breakdown,
  onSaveDraft,
  onCopyMessage,
  onNotifyZaloOpen,
  canDispatchCloud,
  drivers,
  selectedDriverId,
  onSelectDriverId,
  isDispatching,
  onDispatchToCloud,
}) => {
  const [showPricingEditor, setShowPricingEditor] = useState(false);
  const [copiedJustNow, setCopiedJustNow] = useState(false);

  const estimatedGeoKm = estimateRachGiaDistanceKm(pickupAddress, dropoffAddress);

  const orderMessage = formatOrderMessage({
    priority: orderPriority,
    customerName,
    customerPhone,
    pickupAddress,
    dropoffAddress,
    goodsNote,
    serviceType,
    serviceArea,
    riskLevel,
    timeSlot,
    breakdown,
  });

  const zaloLinks = buildZaloLinks(pricingConfig.zaloPhone, pricingConfig.zaloGroupUrl);

  const handleCopy = async () => {
    await onCopyMessage(orderMessage);
    setCopiedJustNow(true);
    window.setTimeout(() => setCopiedJustNow(false), 1800);
  };

  const handleApplyEstimatedKm = () => {
    if (estimatedGeoKm !== null) {
      onChangeDistanceKm(clampDistanceKm(estimatedGeoKm));
    }
  };

  return (
    <section className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#8bc53f]/15 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8bc53f]/15 text-[#8bc53f]">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#eef5ea]">
              Tính cước tự động &amp; Tạo đơn ANH TRAI SHIP
            </h2>
            <p className="text-xs text-[#9cb496] tabular-nums">
              Dưới 3 km: {formatVnd(pricingConfig.under3KmFee)} · Trong 5 km: {formatVnd(pricingConfig.baseFee)} · Ngoại ô: {formatVnd(pricingConfig.suburbanFee)} (+{formatVnd(pricingConfig.perKmFee)}/km từ km 6)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowPricingEditor((prev) => !prev)}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#070b06] px-3 py-1.5 text-xs font-semibold text-[#eef5ea] transition hover:border-[#f2c94c]/60 hover:text-[#f2c94c]"
        >
          <Settings2 className="h-3.5 w-3.5" />
          {showPricingEditor ? 'Đóng bảng giá' : 'Chỉnh nhanh bảng giá'}
        </button>
      </div>

      {/* Quick Editable Pricing Table */}
      {showPricingEditor && (
        <div className="mt-3.5 rounded-xl border border-[#f2c94c]/30 bg-[#070b06] p-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-bold text-[#f2c94c]">
              Cấu hình bảng giá ANH TRAI SHIP (Đồng bộ tổng đài khi đăng nhập)
            </span>
            <button
              type="button"
              onClick={() => onUpdatePricingConfig(DEFAULT_PRICING_CONFIG)}
              className="text-xs font-semibold text-[#9cb496] underline hover:text-[#eef5ea]"
            >
              Khôi phục mặc định
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <label className="text-xs text-[#9cb496]">
              Dưới 3 km (Nội ô)
              <input
                type="number"
                min={0}
                step={5000}
                value={pricingConfig.under3KmFee}
                onChange={(e) =>
                  onUpdatePricingConfig({
                    ...pricingConfig,
                    under3KmFee: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] tabular-nums focus:border-[#8bc53f] focus:outline-none"
              />
            </label>
            <label className="text-xs text-[#9cb496]">
              Trong {pricingConfig.baseKm} km (Nội ô)
              <input
                type="number"
                min={0}
                step={5000}
                value={pricingConfig.baseFee}
                onChange={(e) =>
                  onUpdatePricingConfig({
                    ...pricingConfig,
                    baseFee: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] tabular-nums focus:border-[#8bc53f] focus:outline-none"
              />
            </label>
            <label className="text-xs text-[#9cb496]">
              Ngoại ô (Trong {pricingConfig.baseKm} km)
              <input
                type="number"
                min={0}
                step={5000}
                value={pricingConfig.suburbanFee}
                onChange={(e) =>
                  onUpdatePricingConfig({
                    ...pricingConfig,
                    suburbanFee: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] tabular-nums focus:border-[#8bc53f] focus:outline-none"
              />
            </label>
            <label className="text-xs text-[#9cb496]">
              Từ km thứ {pricingConfig.baseKm + 1} (/km)
              <input
                type="number"
                min={0}
                step={1000}
                value={pricingConfig.perKmFee}
                onChange={(e) =>
                  onUpdatePricingConfig({
                    ...pricingConfig,
                    perKmFee: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] tabular-nums focus:border-[#8bc53f] focus:outline-none"
              />
            </label>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="text-xs text-[#9cb496]">
              Phụ phí đêm/sớm (tuỳ chọn)
              <input
                type="number"
                min={0}
                step={1000}
                value={pricingConfig.nightEarlySurcharge}
                onChange={(e) =>
                  onUpdatePricingConfig({
                    ...pricingConfig,
                    nightEarlySurcharge: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] tabular-nums focus:border-[#8bc53f] focus:outline-none"
              />
            </label>
            <label className="text-xs text-[#9cb496]">
              SĐT Zalo nhận đơn
              <input
                type="tel"
                maxLength={15}
                value={pricingConfig.zaloPhone}
                onChange={(e) =>
                  onUpdatePricingConfig({
                    ...pricingConfig,
                    zaloPhone: sanitizePhoneInput(e.target.value, 15),
                  })
                }
                onBlur={() =>
                  onUpdatePricingConfig({
                    ...pricingConfig,
                    zaloPhone: normalizePhoneDigits(pricingConfig.zaloPhone),
                  })
                }
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] tabular-nums focus:border-[#8bc53f] focus:outline-none"
              />
            </label>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(['fragile', 'hot_liquid', 'bulky'] as GoodsRiskLevel[]).map((key) => (
              <label key={key} className="text-xs text-[#9cb496]">
                Phụ phí {GOODS_RISK_CATALOG[key].shortLabel}
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={pricingConfig.surcharges[key]}
                  onChange={(e) =>
                    onUpdatePricingConfig({
                      ...pricingConfig,
                      surcharges: {
                        ...pricingConfig.surcharges,
                        [key]: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] tabular-nums focus:border-[#8bc53f] focus:outline-none"
                />
              </label>
            ))}
          </div>
          <label className="mt-2.5 block text-xs text-[#9cb496]">
            Link nhóm Zalo tài xế (tuỳ chọn, để mở thẳng nhóm giao hàng)
            <input
              type="url"
              value={pricingConfig.zaloGroupUrl ?? ''}
              onChange={(e) =>
                onUpdatePricingConfig({ ...pricingConfig, zaloGroupUrl: e.target.value })
              }
              placeholder="https://zalo.me/g/..."
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
            />
          </label>
        </div>
      )}

      {/* 6 Rach Gia Shipper Services */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-[#9cb496]">Chọn loại hình dịch vụ</span>
          <span className="text-[#8bc53f]">{SERVICE_TYPE_CATALOG[serviceType].description}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {(Object.keys(SERVICE_TYPE_CATALOG) as ServiceTypeId[]).map((svcKey) => {
            const svc = SERVICE_TYPE_CATALOG[svcKey];
            const active = serviceType === svcKey;
            return (
              <button
                key={svcKey}
                type="button"
                onClick={() => {
                  onChangeServiceType(svcKey);
                  onChangeRiskLevel(svc.defaultRisk);
                  if (svcKey === 'interdistrict' || svcKey === 'province_trip') {
                    onChangeServiceArea('suburban');
                  }
                }}
                className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                  active
                    ? 'border-[#8bc53f] bg-[#8bc53f]/15 text-[#eef5ea]'
                    : 'border-white/10 bg-[#070b06]/70 text-[#9cb496] hover:border-[#8bc53f]/40'
                }`}
              >
                {svc.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Service Area Selector: Nội ô vs Ngoại ô */}
        <div className="mt-3 rounded-xl bg-[#070b06]/80 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#eef5ea]">Khu vực áp dụng bảng giá</span>
            <span className="text-[#9cb496] tabular-nums">
              {SERVICE_AREA_CATALOG[serviceArea].summary}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeServiceArea('urban')}
              className={`rounded-xl border px-3 py-2 text-xs font-bold tabular-nums transition ${
                serviceArea === 'urban'
                  ? 'border-[#8bc53f] bg-[#8bc53f]/20 text-[#8bc53f]'
                  : 'border-white/10 bg-[#111a10] text-[#9cb496] hover:border-[#8bc53f]/40'
              }`}
            >
              Nội ô (&lt;3km {formatVnd(pricingConfig.under3KmFee)} · ≤5km {formatVnd(pricingConfig.baseFee)})
            </button>
            <button
              type="button"
              onClick={() => onChangeServiceArea('suburban')}
              className={`rounded-xl border px-3 py-2 text-xs font-bold tabular-nums transition ${
                serviceArea === 'suburban'
                  ? 'border-[#f2c94c] bg-[#f2c94c]/20 text-[#f2c94c]'
                  : 'border-white/10 bg-[#111a10] text-[#9cb496] hover:border-[#f2c94c]/40'
              }`}
            >
              Ngoại ô (≤5km {formatVnd(pricingConfig.suburbanFee)} · từ km 6 +{formatVnd(pricingConfig.perKmFee)}/km)
            </button>
          </div>
        </div>

        {/* Priority Classification: Ưu tiên vs Khác */}
        <div className="mt-3 rounded-xl bg-[#070b06]/80 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#eef5ea]">
              Phân loại gửi nhóm Zalo tài xế
            </span>
            <span className="text-[#9cb496]">
              {ORDER_PRIORITY_CATALOG[orderPriority].description}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeOrderPriority('priority')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                orderPriority === 'priority'
                  ? 'border-[#f2c94c] bg-[#f2c94c]/20 text-[#f2c94c]'
                  : 'border-white/10 bg-[#111a10] text-[#9cb496] hover:border-[#f2c94c]/40'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              Ưu tiên (Giao gấp)
            </button>
            <button
              type="button"
              onClick={() => onChangeOrderPriority('other')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                orderPriority === 'other'
                  ? 'border-[#8bc53f] bg-[#8bc53f]/20 text-[#8bc53f]'
                  : 'border-white/10 bg-[#111a10] text-[#9cb496] hover:border-[#8bc53f]/40'
              }`}
            >
              Khác (Đơn thường)
            </button>
          </div>
        </div>
      </div>

      {/* Distance slider + Route Presets */}
      <div className="mt-4 space-y-3">
        <div className="rounded-xl bg-[#070b06]/80 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="km-slider" className="text-xs font-bold text-[#eef5ea]">
              Quãng đường:{' '}
              <span className="text-base text-[#8bc53f] tabular-nums">{distanceKm} km</span>
            </label>
            <div className="flex items-center gap-2">
              {estimatedGeoKm !== null && estimatedGeoKm !== distanceKm && (
                <button
                  type="button"
                  onClick={handleApplyEstimatedKm}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#f2c94c]/40 bg-[#f2c94c]/10 px-2.5 py-1 text-xs font-semibold text-[#f2c94c] tabular-nums hover:bg-[#f2c94c]/20"
                >
                  <Navigation className="h-3 w-3" />
                  Đề xuất ~{estimatedGeoKm} km
                </button>
              )}
              <input
                type="number"
                min={1}
                max={50}
                step={0.5}
                aria-label="Nhập số km"
                value={distanceKm}
                onChange={(e) => onChangeDistanceKm(clampDistanceKm(Number(e.target.value)))}
                className="w-20 rounded-lg border border-[#8bc53f]/40 bg-[#111a10] px-2.5 py-1 text-center text-sm font-bold text-[#8bc53f] tabular-nums focus:outline-none"
              />
            </div>
          </div>
          <input
            id="km-slider"
            type="range"
            min={1}
            max={50}
            step={0.5}
            value={distanceKm}
            onChange={(e) => onChangeDistanceKm(clampDistanceKm(Number(e.target.value)))}
            className="mt-2.5 h-2 w-full cursor-pointer accent-[#8bc53f]"
          />
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {RACH_GIA_PRESET_ROUTES.map((route) => (
              <button
                key={route.label}
                type="button"
                onClick={() => {
                  onChangeDistanceKm(route.km);
                  onChangeServiceArea(route.area);
                  onChangePickupAddress(route.from);
                  onChangeDropoffAddress(route.to);
                }}
                className="rounded-lg border border-white/10 bg-[#111a10] px-2.5 py-1 text-xs text-[#9cb496] transition hover:border-[#8bc53f]/50 hover:text-[#eef5ea]"
              >
                <MapPin className="mr-1 inline h-3 w-3 text-[#8bc53f]" />
                {route.label}
              </button>
            ))}
          </div>
        </div>

        {/* Time Slot & Risk Type & COD */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[#070b06]/80 p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#eef5ea]">
              <Clock className="h-3.5 w-3.5 text-[#f2c94c]" />
              Khung giờ (07:00 - 00:00)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onChangeTimeSlot('standard')}
                className={`rounded-lg border px-2 py-1.5 text-xs font-semibold tabular-nums transition ${
                  timeSlot === 'standard'
                    ? 'border-[#8bc53f] bg-[#8bc53f]/20 text-[#8bc53f]'
                    : 'border-white/10 bg-[#111a10] text-[#9cb496]'
                }`}
              >
                Thường (0đ)
              </button>
              <button
                type="button"
                onClick={() => onChangeTimeSlot('night_early')}
                className={`rounded-lg border px-2 py-1.5 text-xs font-semibold tabular-nums transition ${
                  timeSlot === 'night_early'
                    ? 'border-[#f2c94c] bg-[#f2c94c]/20 text-[#f2c94c]'
                    : 'border-white/10 bg-[#111a10] text-[#9cb496]'
                }`}
              >
                Đêm (+{formatVnd(pricingConfig.nightEarlySurcharge)})
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#070b06]/80 p-3">
            <label className="block text-xs font-bold text-[#eef5ea]">
              Loại hàng (đồng bộ Vision)
              <select
                value={riskLevel}
                onChange={(e) => onChangeRiskLevel(e.target.value as GoodsRiskLevel)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] focus:border-[#8bc53f] focus:outline-none"
              >
                {(Object.keys(GOODS_RISK_CATALOG) as GoodsRiskLevel[]).map((key) => (
                  <option key={key} value={key}>
                    {GOODS_RISK_CATALOG[key].label} (+{formatVnd(pricingConfig.surcharges[key])})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="rounded-xl bg-[#070b06]/80 p-3">
            <label className="block text-xs font-bold text-[#eef5ea]">
              Tiền COD / Ứng trước (VNĐ)
              <input
                type="number"
                min={0}
                max={100000000}
                step={5000}
                value={codAmount}
                onChange={(e) =>
                  onChangeCodAmount(
                    Math.min(100000000, Math.max(0, Math.round(Number(e.target.value) || 0)))
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-[#f2c94c]/40 bg-[#111a10] px-2.5 py-1.5 text-xs font-bold text-[#f2c94c] tabular-nums focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Customer & Route details with Rach Gia landmarks datalist */}
        <datalist id="rach-gia-landmarks">
          {RACH_GIA_LANDMARKS.map((lm) => (
            <option key={lm.id} value={lm.name} />
          ))}
        </datalist>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            maxLength={80}
            value={customerName}
            onChange={(e) => onChangeCustomerName(e.target.value)}
            placeholder="Tên khách hàng / Tên shop..."
            className="rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
          />
          <input
            type="tel"
            maxLength={20}
            value={customerPhone}
            onChange={(e) => onChangeCustomerPhone(sanitizePhoneInput(e.target.value, 20))}
            placeholder="Số điện thoại liên hệ..."
            className="rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
          />
          <input
            type="text"
            maxLength={180}
            list="rach-gia-landmarks"
            value={pickupAddress}
            onChange={(e) => onChangePickupAddress(e.target.value)}
            placeholder="Điểm lấy hàng tại Rạch Giá..."
            className="rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
          />
          <input
            type="text"
            maxLength={180}
            list="rach-gia-landmarks"
            value={dropoffAddress}
            onChange={(e) => onChangeDropoffAddress(e.target.value)}
            placeholder="Điểm giao hàng..."
            className="rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
          />
        </div>
        <input
          type="text"
          maxLength={300}
          value={goodsNote}
          onChange={(e) => onChangeGoodsNote(e.target.value)}
          placeholder="Ghi chú đơn (VD: Gọi trước khi tới, không đá, giao cổng sau)..."
          className="w-full rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
        />
      </div>

      {/* Pricing Breakdown Box */}
      <div className="mt-4 rounded-xl border border-[#8bc53f]/35 bg-[#070b06] p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2 text-xs">
          <span className="font-semibold text-[#9cb496]">Mức áp dụng:</span>
          <span className="font-bold text-[#f2c94c] tabular-nums">{breakdown.tierLabel}</span>
        </div>
        <div className="grid grid-cols-2 gap-y-1.5 text-xs tabular-nums sm:grid-cols-4">
          <div className="text-[#9cb496]">
            Giá gói (
            {breakdown.serviceArea === 'suburban'
              ? `Ngoại ô ≤${pricingConfig.baseKm}km`
              : distanceKm < 3
              ? 'Dưới 3 km'
              : `Trong ${pricingConfig.baseKm} km`}
            ):
          </div>
          <div className="font-semibold text-[#eef5ea]">{formatVnd(breakdown.baseFee)}</div>
          <div className="text-[#9cb496]">
            Từ km thứ {pricingConfig.baseKm + 1} ({breakdown.extraKmCount} km):
          </div>
          <div className="font-semibold text-[#eef5ea]">{formatVnd(breakdown.extraKmFee)}</div>
          <div className="text-[#9cb496]">Phụ phí khung giờ:</div>
          <div className="font-semibold text-[#eef5ea]">{formatVnd(breakdown.timeSurcharge)}</div>
          <div className="text-[#9cb496]">Phụ phí hàng hóa:</div>
          <div className="font-semibold text-[#eef5ea]">{formatVnd(breakdown.goodsSurcharge)}</div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div>
            <div className="text-xs text-[#9cb496]">Tổng phí dịch vụ</div>
            <div className="text-xl font-extrabold text-[#8bc53f] tabular-nums">
              {formatVnd(breakdown.shippingTotal)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-[#9cb496] tabular-nums">
              Tổng thu khách (Ship + COD {formatVnd(breakdown.codAmount)})
            </div>
            <div className="text-2xl font-extrabold text-[#f2c94c] tabular-nums">
              {formatVnd(breakdown.grandTotal)}
            </div>
          </div>
        </div>

        {/* Cloud Dispatch Driver Assignment Selector (when authenticated as Admin/Dispatcher) */}
        {canDispatchCloud && (
          <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3 sm:flex-row sm:items-center">
            <select
              aria-label="Chọn tài xế nhận đơn"
              value={selectedDriverId}
              onChange={(e) => onSelectDriverId(e.target.value)}
              className="flex-1 rounded-xl border border-white/15 bg-[#111a10] px-3 py-2 text-xs font-semibold text-[#eef5ea] focus:border-[#8bc53f] focus:outline-none"
            >
              <option value="">Đưa vào hàng chờ (Tài xế tự nhận cuốc)</option>
              {drivers.map((drv) => (
                <option key={drv.uid} value={drv.uid}>
                  Gán ngay: {drv.displayName} ({drv.availability === 'online' ? 'Sẵn sàng' : drv.availability === 'busy' ? 'Đang bận' : 'Nghỉ'})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={isDispatching}
              onClick={() => void onDispatchToCloud()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#8bc53f] px-4 py-2 text-xs font-extrabold text-[#070b06] transition hover:brightness-105 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {isDispatching ? 'Đang đẩy đơn...' : 'Đẩy lên Tổng đài'}
            </button>
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onSaveDraft();
              void onCopyMessage(orderMessage);
            }}
            className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#8bc53f]/50 bg-[#8bc53f]/15 px-3.5 py-2.5 text-xs font-bold text-[#8bc53f] transition hover:bg-[#8bc53f]/25"
          >
            <BookmarkPlus className="h-4 w-4" />
            Lưu kho & Chép tin
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-[#111a10] px-3.5 py-2.5 text-xs font-bold text-[#eef5ea] transition hover:border-[#8bc53f]"
          >
            {copiedJustNow ? <Check className="h-4 w-4 text-[#8bc53f]" /> : <Copy className="h-4 w-4" />}
            {copiedJustNow ? 'Đã chép tin nhắn' : 'Sao chép tin nhắn'}
          </button>
          <a
            href={zaloLinks.directChatUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              void onCopyMessage(orderMessage);
              onNotifyZaloOpen();
            }}
            className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#f2c94c] px-4 py-2.5 text-xs font-extrabold text-[#070b06] transition hover:brightness-105"
          >
            <MessageSquare className="h-4 w-4" />
            Chép & mở tin nhắn Zalo
          </a>
          {zaloLinks.groupUrl && (
            <a
              href={zaloLinks.groupUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                void onCopyMessage(orderMessage);
                onNotifyZaloOpen();
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#8bc53f] px-4 py-2.5 text-xs font-extrabold text-[#070b06] transition hover:brightness-105"
            >
              <Users className="h-4 w-4" />
              Mở Nhóm tài xế Zalo
            </a>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8ea589]">
          <span>
            TK Zalo nhận đơn:{' '}
            <strong className="text-[#eef5ea] tabular-nums">{zaloLinks.formattedDigits}</strong>{' '}
            (tự động mở Zalo qua zalo.me/{zaloLinks.digits})
          </span>
          <a
            href={zaloLinks.webChatUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              void onCopyMessage(orderMessage);
              onNotifyZaloOpen();
            }}
            className="inline-flex items-center gap-1 font-semibold text-[#f2c94c] underline hover:brightness-110"
          >
            <ExternalLink className="h-3 w-3" />
            Mở thẳng Zalo Web (chat.zalo.me)
          </a>
        </div>
      </div>
    </section>
  );
};
