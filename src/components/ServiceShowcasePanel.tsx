import React, { useState } from 'react';
import {
  ArrowRight,
  Car,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  MessageSquare,
  Phone,
  QrCode,
  ShoppingBag,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { OrderPriority, PricingConfig, ServiceAreaType, ServiceTypeId } from '../types/shiper';
import { BRAND_CONTACTS, buildZaloLinks, formatVnd, isValidPhoneFormat, sanitizePhoneInput } from '../utils/pricing';

interface QuickBookingPayload {
  pickupAddress: string;
  dropoffAddress: string;
  customerName: string;
  customerPhone: string;
  serviceType: ServiceTypeId;
  serviceArea: ServiceAreaType;
  priority: OrderPriority;
  goodsNote: string;
}

interface ServiceShowcasePanelProps {
  pricingConfig: PricingConfig;
  onQuickBook: (payload: QuickBookingPayload) => Promise<void>;
  onSelectServiceAndGoCreate: (serviceType: ServiceTypeId) => void;
  onNotifyZaloOpen: () => void;
}

export const ServiceShowcasePanel: React.FC<ServiceShowcasePanelProps> = ({
  pricingConfig,
  onQuickBook,
  onSelectServiceAndGoCreate,
  onNotifyZaloOpen,
}) => {
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [fullname, setFullname] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceType, setServiceType] = useState<ServiceTypeId>('topup_store_link');
  const [serviceArea, setServiceArea] = useState<ServiceAreaType>('urban');
  const [priority, setPriority] = useState<OrderPriority>('priority');
  const [note, setNote] = useState('');
  const [qrLoadError, setQrLoadError] = useState(false);
  const [submittedName, setSubmittedName] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const dispatchZaloLinks = buildZaloLinks(pricingConfig.zaloPhone, pricingConfig.zaloGroupUrl);
  const driverZaloLinks = buildZaloLinks(BRAND_CONTACTS.hotlineDriver);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!pickup.trim() || !dropoff.trim() || !fullname.trim() || !phone.trim()) {
      setFormError('Vui lòng nhập đầy đủ Điểm đón/lấy, Điểm đến/giao, Họ tên và Số điện thoại.');
      return;
    }

    if (!isValidPhoneFormat(phone, true)) {
      setFormError('Số điện thoại không đúng định dạng (cần 8–15 chữ số).');
      return;
    }

    await onQuickBook({
      pickupAddress: pickup.trim().slice(0, 180),
      dropoffAddress: dropoff.trim().slice(0, 180),
      customerName: fullname.trim().slice(0, 80),
      customerPhone: phone.trim().slice(0, 20),
      serviceType,
      serviceArea,
      priority,
      goodsNote: note.trim().slice(0, 300),
    });
    setSubmittedName(fullname.trim().slice(0, 80));
  };

  return (
    <div className="space-y-8">
      {/* Hero & Quick Booking Split */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-5 sm:p-7 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9cb496]">
              <span className="font-semibold text-[#8bc53f]">Rạch Giá · Kiên Giang / An Giang</span>
              <span aria-hidden="true">·</span>
              <span>Hoạt động 07:00 – 00:00</span>
              <span aria-hidden="true">·</span>
              <span>Lái xe hộ 24/7</span>
            </div>

            <h2 className="mt-3 text-balance text-2xl font-extrabold tracking-tight text-[#eef5ea] sm:text-4xl">
              Mua hộ, Nạp hộ, Ship nhanh &amp;{' '}
              <span className="text-[#f2c94c]">Lái xe hộ an toàn</span>
            </h2>

            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#b7cab2] sm:text-base">
              Đúng là chạy — Hỗ trợ mua hộ, nạp hộ, liên kết cửa hàng và đồ ăn tại Rạch Giá (07:00 – 00:00),
              đồng thời điều phối tài xế lái xe hộ ô tô, xe máy có mặt sau 10 phút, báo giá minh bạch.
            </p>

            {/* Primary & Secondary Contact Links */}
            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href={`tel:${BRAND_CONTACTS.hotlineOrder}`}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#f2c94c] px-4 py-2.5 text-xs font-extrabold text-[#070b06] transition hover:brightness-105"
              >
                <Phone className="h-4 w-4" />
                Hotline Mua/Ship: {BRAND_CONTACTS.hotlineOrderFormatted}
              </a>
              <a
                href={driverZaloLinks.directChatUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onNotifyZaloOpen}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#8bc53f] px-4 py-2.5 text-xs font-extrabold text-[#070b06] transition hover:brightness-105"
              >
                <MessageSquare className="h-4 w-4" />
                Zalo Lái xe hộ: {BRAND_CONTACTS.hotlineDriverFormatted}
              </a>
              <a
                href={BRAND_CONTACTS.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-[#070b06] px-4 py-2.5 text-xs font-bold text-[#eef5ea] transition hover:border-[#8bc53f]"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#8bc53f]" />
                TikTok: {BRAND_CONTACTS.tiktokHandle}
              </a>
            </div>
          </div>

          {/* Attached QR Code + Direct Dispatch Contacts */}
          <div className="mt-6 flex flex-col items-start gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
            <div className="shrink-0 rounded-xl bg-white p-2.5 shadow-lg">
              {!qrLoadError ? (
                <img
                  src={BRAND_CONTACTS.qrImagePath}
                  alt="Mã QR kết nối nhanh ANHTRAISHIP Rạch Giá"
                  referrerPolicy="no-referrer"
                  onError={() => setQrLoadError(true)}
                  className="h-28 w-28 object-contain"
                />
              ) : (
                <div className="flex h-28 w-28 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-center text-[11px] font-semibold text-slate-600">
                  <QrCode className="mb-1 h-7 w-7 text-slate-500" />
                  QR ANHTRAISHIP
                </div>
              )}
            </div>

            <div className="space-y-1.5 text-xs text-[#9cb496]">
              <div className="text-sm font-bold text-[#eef5ea]">
                Quét mã QR hoặc gọi nhanh tổng đài ANHTRAISHIP
              </div>
              <p>
                • Mua hộ · Nạp hộ · Liên kết cửa hàng/Đồ ăn (07h – 00h):{' '}
                <a href={`tel:${BRAND_CONTACTS.hotlineOrder}`} className="font-bold text-[#f2c94c] underline tabular-nums">
                  {BRAND_CONTACTS.hotlineOrderFormatted}
                </a>
              </p>
              <p>
                • Lái xe hộ Ô tô / Xe máy &amp; Đi tỉnh 24/7:{' '}
                <a href={`tel:${BRAND_CONTACTS.hotlineDriver}`} className="font-bold text-[#8bc53f] underline tabular-nums">
                  {BRAND_CONTACTS.hotlineDriverFormatted}
                </a>
              </p>
              <p>
                • Zalo nhận đơn điều phối:{' '}
                <a
                  href={dispatchZaloLinks.directChatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onNotifyZaloOpen}
                  className="font-bold text-[#eef5ea] underline tabular-nums"
                >
                  {dispatchZaloLinks.formattedDigits}
                </a>
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Quick Booking Form */}
        <div className="rounded-2xl border border-[#8bc53f]/30 bg-[#111a10] p-5 sm:p-6 lg:col-span-5">
          <h3 className="text-lg font-extrabold text-[#eef5ea]">Đặt Tài Xế / Ship Nhanh</h3>
          <p className="mt-0.5 text-xs text-[#9cb496]">
            Tạo phiếu, sao chép nội dung và mở Zalo gửi ngay cho tổng đài
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
            <div>
              <label htmlFor="qs-pickup" className="block text-xs font-semibold text-[#cde0c8]">
                Điểm đón / Điểm lấy hàng *
              </label>
              <input
                id="qs-pickup"
                type="text"
                maxLength={180}
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
                placeholder="VD: Đường 3/2, Rạch Giá hoặc Quán ăn / Shop..."
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="qs-dropoff" className="block text-xs font-semibold text-[#cde0c8]">
                Điểm đến / Điểm giao *
              </label>
              <input
                id="qs-dropoff"
                type="text"
                maxLength={180}
                value={dropoff}
                onChange={(e) => setDropoff(e.target.value)}
                placeholder="VD: KĐT Phú Cường, Rạch Sỏi..."
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="qs-name" className="block text-xs font-semibold text-[#cde0c8]">
                  Họ và tên *
                </label>
                <input
                  id="qs-name"
                  type="text"
                  maxLength={80}
                  value={fullname}
                  onChange={(e) => setFullname(e.target.value)}
                  placeholder="Tên của bạn"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="qs-phone" className="block text-xs font-semibold text-[#cde0c8]">
                  Số điện thoại *
                </label>
                <input
                  id="qs-phone"
                  type="tel"
                  maxLength={20}
                  value={phone}
                  onChange={(e) => setPhone(sanitizePhoneInput(e.target.value, 20))}
                  placeholder="0942... / 076..."
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="qs-service" className="block text-xs font-semibold text-[#cde0c8]">
                  Loại dịch vụ
                </label>
                <select
                  id="qs-service"
                  value={serviceType}
                  onChange={(e) => {
                    const next = e.target.value as ServiceTypeId;
                    setServiceType(next);
                    if (next === 'province_trip' || next === 'interdistrict') {
                      setServiceArea('suburban');
                    }
                  }}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs font-semibold text-[#eef5ea] focus:border-[#8bc53f] focus:outline-none"
                >
                  <option value="topup_store_link">Mua hộ · Nạp hộ · Cửa hàng/Đồ ăn</option>
                  <option value="express_delivery">Ship hàng / Giao đồ nhanh</option>
                  <option value="designated_driver_car">Lái xe hộ Ô tô khi say</option>
                  <option value="designated_driver_bike">Lái xe hộ Xe máy / Theo giờ</option>
                  <option value="province_trip">Đi tỉnh xa (An Giang &amp; Miền Tây)</option>
                  <option value="cod_merchant">Ship COD cho Shop</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#cde0c8]">Khu vực áp dụng cước</label>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setServiceArea('urban')}
                    className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                      serviceArea === 'urban'
                        ? 'border-[#8bc53f] bg-[#8bc53f]/20 text-[#8bc53f]'
                        : 'border-white/10 bg-[#070b06] text-[#9cb496]'
                    }`}
                  >
                    Nội ô (100k–120k)
                  </button>
                  <button
                    type="button"
                    onClick={() => setServiceArea('suburban')}
                    className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                      serviceArea === 'suburban'
                        ? 'border-[#f2c94c] bg-[#f2c94c]/20 text-[#f2c94c]'
                        : 'border-white/10 bg-[#070b06] text-[#9cb496]'
                    }`}
                  >
                    Ngoại ô (150k)
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#cde0c8]">Phân loại xử lý</label>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setPriority('priority')}
                  className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-bold transition ${
                    priority === 'priority'
                      ? 'border-[#f2c94c] bg-[#f2c94c]/20 text-[#f2c94c]'
                      : 'border-white/10 bg-[#070b06] text-[#9cb496]'
                  }`}
                >
                  <Zap className="h-3 w-3" />
                  Ưu tiên (Giao gấp)
                </button>
                <button
                  type="button"
                  onClick={() => setPriority('other')}
                  className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                    priority === 'other'
                      ? 'border-[#8bc53f] bg-[#8bc53f]/20 text-[#8bc53f]'
                      : 'border-white/10 bg-[#070b06] text-[#9cb496]'
                  }`}
                >
                  Khác (Đơn thường)
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="qs-note" className="block text-xs font-semibold text-[#cde0c8]">
                Ghi chú thêm (loại xe, món cần mua, giờ đón...)
              </label>
              <textarea
                id="qs-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Mua 2 phần cơm, nạp hộ thẻ hoặc đón xe 4 chỗ lúc 22h..."
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
              />
            </div>

            {formError && (
              <p className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#f2c94c] px-4 py-2.5 text-xs font-extrabold text-[#070b06] transition hover:brightness-105"
            >
              Tạo phiếu đặt, lưu kho &amp; Chép tin nhắn
              <ArrowRight className="h-4 w-4" />
            </button>

            {submittedName && (
              <div className="space-y-2 rounded-xl border border-[#8bc53f]/40 bg-[#070b06] p-3 text-xs text-[#cde0c8]">
                <div className="flex items-center gap-1.5 font-bold text-[#8bc53f]">
                  <CheckCircle2 className="h-4 w-4" />
                  Đã tạo phiếu cho {submittedName} &amp; sao chép nội dung!
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={dispatchZaloLinks.directChatUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onNotifyZaloOpen}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#8bc53f] px-3 py-1.5 font-bold text-[#070b06] hover:brightness-105"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Mở Zalo Tổng đài ({dispatchZaloLinks.formattedDigits})
                  </a>
                  <a
                    href={driverZaloLinks.directChatUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onNotifyZaloOpen}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#f2c94c]/50 bg-[#f2c94c]/15 px-3 py-1.5 font-bold text-[#f2c94c] hover:bg-[#f2c94c]/25"
                  >
                    Mở Zalo Lái xe hộ ({BRAND_CONTACTS.hotlineDriverFormatted})
                  </a>
                </div>
              </div>
            )}
          </form>
        </div>
      </section>

      {/* Full-width 3-Metric Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#111a10] p-4 tabular-nums">
          <div className="text-xs text-[#9cb496]">Dưới 3 km (Nội ô)</div>
          <div className="mt-1 text-2xl font-extrabold text-[#8bc53f]">
            {formatVnd(pricingConfig.under3KmFee)}
          </div>
          <p className="mt-0.5 text-xs text-[#9cb496]">Mức trọn gói chặng ngắn nội ô Rạch Giá</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#111a10] p-4 tabular-nums">
          <div className="text-xs text-[#9cb496]">Trong 5 km · Nội ô</div>
          <div className="mt-1 text-2xl font-extrabold text-[#f2c94c]">
            {formatVnd(pricingConfig.baseFee)}
          </div>
          <p className="mt-0.5 text-xs text-[#9cb496]">
            Từ km thứ 6 tính thêm +{formatVnd(pricingConfig.perKmFee)}/km
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#111a10] p-4 tabular-nums">
          <div className="text-xs text-[#9cb496]">Ngoại ô · Vùng ven</div>
          <div className="mt-1 text-2xl font-extrabold text-[#eef5ea]">
            {formatVnd(pricingConfig.suburbanFee)}
          </div>
          <p className="mt-0.5 text-xs text-[#9cb496]">
            Từ km thứ 6 tính thêm +{formatVnd(pricingConfig.perKmFee)}/km
          </p>
        </div>
      </section>

      {/* Services Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-[#eef5ea]">Dịch vụ chuyên nghiệp tại Rạch Giá</h2>
            <p className="text-xs text-[#9cb496]">
              Chọn nhanh nhóm dịch vụ để chuyển sang máy tính phí &amp; điều phối ngay
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              index: '01.',
              title: 'Mua hộ, Nạp hộ & Liên kết quán',
              desc: 'Mua đồ ăn, đi chợ, nạp hộ và giao nhận cho đối tác cửa hàng tại Rạch Giá (07:00 – 00:00).',
              serviceId: 'topup_store_link' as ServiceTypeId,
              icon: ShoppingBag,
            },
            {
              index: '02.',
              title: 'Lái xe hộ khi say (Ô tô / Xe máy)',
              desc: 'Bạn uống – chúng tôi lái. Tài xế lái chính chiếc xe của bạn về nhà an toàn 24/7.',
              serviceId: 'designated_driver_car' as ServiceTypeId,
              icon: Car,
            },
            {
              index: '03.',
              title: 'Ship nhanh & Thuê theo giờ',
              desc: 'Giao hàng hỏa tốc, ship COD cho shop hoặc thuê tài xế theo giờ / ngày nhiều điểm.',
              serviceId: 'designated_driver_bike' as ServiceTypeId,
              icon: Clock,
            },
            {
              index: '04.',
              title: 'Bến tàu, Sân bay & Đi tỉnh xa',
              desc: 'Giao nhận Bến tàu Phú Quốc – Nam Du, Sân bay Rạch Giá và lái xe đi tỉnh An Giang, miền Tây.',
              serviceId: 'province_trip' as ServiceTypeId,
              icon: Truck,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.index}
                type="button"
                onClick={() => onSelectServiceAndGoCreate(card.serviceId)}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111a10] p-4 text-left transition hover:border-[#8bc53f]/60"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#f2c94c]">{card.index}</span>
                    <Icon className="h-4 w-4 text-[#8bc53f]" />
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-[#eef5ea]">{card.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#9cb496]">{card.desc}</p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#8bc53f]">
                  Tính phí &amp; tạo đơn
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Transparent Pricing Tables */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-5">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-[#eef5ea]">
                Bảng giá Nội ô — ANH TRAI SHIP
              </h3>
              <p className="text-xs text-[#9cb496]">
                Áp dụng đồng nhất cho giao nhận, mua hộ, nạp hộ &amp; lái xe hộ
              </p>
            </div>
            <MapPin className="h-4 w-4 text-[#8bc53f]" />
          </div>
          <table className="mt-3 w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-white/10 text-[#9cb496]">
                <th className="py-2 font-semibold">Cự ly áp dụng</th>
                <th className="py-2 text-right font-semibold">Mức giá</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              <tr>
                <td className="py-2.5 text-[#eef5ea]">Dưới 3 km</td>
                <td className="py-2.5 text-right font-bold text-[#8bc53f]">
                  {formatVnd(pricingConfig.under3KmFee)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-[#eef5ea]">Trong {pricingConfig.baseKm} km (từ 3 km đến 5 km)</td>
                <td className="py-2.5 text-right font-bold text-[#f2c94c]">
                  {formatVnd(pricingConfig.baseFee)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-[#eef5ea]">Từ km thứ {pricingConfig.baseKm + 1} trở đi</td>
                <td className="py-2.5 text-right font-bold text-[#f2c94c]">
                  +{formatVnd(pricingConfig.perKmFee)} / km
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-[#eef5ea]">Ví dụ chuyến 7 km nội ô</td>
                <td className="py-2.5 text-right font-semibold text-[#cde0c8]">
                  {formatVnd(pricingConfig.baseFee + pricingConfig.perKmFee * 2)} (120k + 2×15k)
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-[#f2c94c]/30 bg-[#111a10] p-5">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-[#eef5ea]">
                Bảng giá Ngoại ô &amp; Đường dài
              </h3>
              <p className="text-xs text-[#9cb496]">Biết trước chi phí trước khi đặt – Không phí ẩn</p>
            </div>
            <Car className="h-4 w-4 text-[#f2c94c]" />
          </div>
          <table className="mt-3 w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-white/10 text-[#9cb496]">
                <th className="py-2 font-semibold">Khu vực &amp; Cự ly</th>
                <th className="py-2 text-right font-semibold">Mức giá</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              <tr>
                <td className="py-2.5 text-[#eef5ea]">Ngoại ô (Trong {pricingConfig.baseKm} km đầu)</td>
                <td className="py-2.5 text-right font-bold text-[#8bc53f]">
                  {formatVnd(pricingConfig.suburbanFee)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-[#eef5ea]">Ngoại ô · Từ km thứ {pricingConfig.baseKm + 1} trở đi</td>
                <td className="py-2.5 text-right font-bold text-[#f2c94c]">
                  {formatVnd(pricingConfig.suburbanFee)} + {formatVnd(pricingConfig.perKmFee)} / km
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-[#eef5ea]">Ví dụ ngoại ô 8 km (5 km + 3 km thêm)</td>
                <td className="py-2.5 text-right font-semibold text-[#eef5ea]">
                  {formatVnd(pricingConfig.suburbanFee + pricingConfig.perKmFee * 3)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-[#eef5ea]">Đi tỉnh An Giang &amp; Miền Tây</td>
                <td className="py-2.5 text-right font-semibold text-[#cde0c8]">
                  Tính theo km hoặc thỏa thuận
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Customer Reviews */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#eef5ea]">Khách hàng tại Rạch Giá – An Giang tin dùng</h2>
          <p className="text-xs text-[#9cb496]">Phản hồi thực tế sau các chuyến ship nhanh &amp; lái xe hộ</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              quote:
                'Dịch vụ tuyệt vời! Tài xế rất lịch sự và chuyên nghiệp, có mặt nhanh tại Rạch Giá.',
              author: 'Nguyễn Minh Hoàng',
              location: 'Khách hàng, Rạch Giá',
            },
            {
              quote:
                'Gọi hotline hay nhắn Zalo là có tài xế hỗ trợ ngay, giá cả rõ ràng và minh bạch.',
              author: 'Trần Thị Lan',
              location: 'Khách hàng, Rạch Giá',
            },
            {
              quote:
                'Thuê tài xế đi công tác An Giang rất tiện, rành đường, đúng giờ và nhiệt tình.',
              author: 'Lê Văn Đức',
              location: 'Khách hàng, An Giang',
            },
          ].map((rev) => (
            <article
              key={rev.author}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111a10] p-4"
            >
              <div>
                <div className="flex items-center gap-0.5 text-[#f2c94c]" aria-label="Đánh giá 5 sao">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <Star className="h-3.5 w-3.5 fill-current" />
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#cde0c8]">&ldquo;{rev.quote}&rdquo;</p>
              </div>
              <div className="mt-3 border-t border-white/10 pt-2.5 text-xs">
                <div className="font-bold text-[#eef5ea]">{rev.author}</div>
                <div className="text-[#9cb496]">{rev.location}</div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="rounded-2xl border border-white/10 bg-[#111a10] p-5 text-xs text-[#9cb496]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-extrabold text-[#eef5ea]">ANHTRAISHIP — Rạch Giá, An Giang / Kiên Giang</div>
            <p className="mt-1">
              Mua hộ · Nạp hộ · Liên kết cửa hàng/Đồ ăn (07:00 – 00:00) · Lái xe hộ Ô tô/Xe máy 24/7.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 tabular-nums">
            <a href={`tel:${BRAND_CONTACTS.hotlineOrder}`} className="font-bold text-[#f2c94c] hover:underline">
              Hotline: {BRAND_CONTACTS.hotlineOrderFormatted}
            </a>
            <span aria-hidden="true">·</span>
            <a
              href={driverZaloLinks.directChatUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#8bc53f] hover:underline"
            >
              Zalo Lái hộ: {BRAND_CONTACTS.hotlineDriverFormatted}
            </a>
            <span aria-hidden="true">·</span>
            <a
              href={BRAND_CONTACTS.tiktokUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#eef5ea] hover:underline"
            >
              TikTok {BRAND_CONTACTS.tiktokHandle}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
