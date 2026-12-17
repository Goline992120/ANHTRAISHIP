import React, { useMemo, useState } from 'react';
import { CheckCircle2, Navigation, PackageCheck, Truck, Zap } from 'lucide-react';
import {
  DispatchOrder,
  OrderStatus,
  StaffAvailability,
  StaffMember,
} from '../types/shiper';
import {
  formatVnd,
  ORDER_STATUS_META,
  SERVICE_TYPE_CATALOG,
} from '../utils/pricing';

interface DriverCockpitPanelProps {
  currentStaff: StaffMember;
  myOrders: DispatchOrder[];
  openPoolOrders: DispatchOrder[];
  onChangeAvailability: (availability: StaffAvailability) => Promise<void>;
  onClaimOrder: (orderId: string) => Promise<void>;
  onAdvanceOrderStatus: (orderId: string, nextStatus: OrderStatus, driverNote: string) => Promise<void>;
}

export const DriverCockpitPanel: React.FC<DriverCockpitPanelProps> = ({
  currentStaff,
  myOrders,
  openPoolOrders,
  onChangeAvailability,
  onClaimOrder,
  onAdvanceOrderStatus,
}) => {
  const [noteByOrder, setNoteByOrder] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const stats = useMemo(() => {
    let activeCount = 0;
    let deliveredUnsettledCod = 0;
    let deliveredUnsettledShip = 0;
    for (const ord of myOrders) {
      if (ord.status === 'assigned' || ord.status === 'picked_up' || ord.status === 'delivering') {
        activeCount += 1;
      }
      if (ord.status === 'delivered' && !ord.codSettled) {
        deliveredUnsettledCod += ord.codAmount;
        deliveredUnsettledShip += ord.shippingTotal;
      }
    }
    return { activeCount, deliveredUnsettledCod, deliveredUnsettledShip };
  }, [myOrders]);

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Driver Shift & COD Summary */}
      <section className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#9cb496]">
              Tài xế: <strong className="text-[#eef5ea]">{currentStaff.displayName}</strong> ·{' '}
              {currentStaff.vehicleLabel || 'Xe máy giao hàng'}
            </div>
            <h2 className="mt-0.5 text-lg font-extrabold text-[#eef5ea]">
              Khoang nhận cuốc & Theo dõi giao hàng
            </h2>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-[#070b06] p-1">
            {(
              [
                { id: 'online', label: 'Đang rảnh' },
                { id: 'busy', label: 'Đang chạy' },
                { id: 'offline', label: 'Nghỉ ca' },
              ] as Array<{ id: StaffAvailability; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => void onChangeAvailability(opt.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  currentStaff.availability === opt.id
                    ? opt.id === 'online'
                      ? 'bg-[#8bc53f] text-[#070b06]'
                      : opt.id === 'busy'
                      ? 'bg-[#f2c94c] text-[#070b06]'
                      : 'bg-white/20 text-[#eef5ea]'
                    : 'text-[#9cb496] hover:text-[#eef5ea]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-4 tabular-nums sm:grid-cols-3">
          <div className="rounded-xl bg-[#070b06]/80 p-3">
            <div className="text-xs text-[#9cb496]">Cuốc đang thực hiện</div>
            <div className="mt-1 text-xl font-extrabold text-[#8bc53f]">{stats.activeCount} đơn</div>
          </div>
          <div className="rounded-xl bg-[#070b06]/80 p-3">
            <div className="text-xs text-[#9cb496]">Tiền COD chưa nộp tổng đài</div>
            <div className="mt-1 text-xl font-extrabold text-[#f2c94c]">
              {formatVnd(stats.deliveredUnsettledCod)}
            </div>
          </div>
          <div className="rounded-xl bg-[#070b06]/80 p-3">
            <div className="text-xs text-[#9cb496]">Tổng cước ship (chưa chốt)</div>
            <div className="mt-1 text-xl font-extrabold text-[#eef5ea]">
              {formatVnd(stats.deliveredUnsettledShip)}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Open Pool Orders */}
        <section className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-4 sm:p-5 lg:col-span-5">
          <div className="border-b border-[#8bc53f]/15 pb-3">
            <h3 className="text-base font-bold text-[#eef5ea] tabular-nums">
              Đơn chờ tài xế nhận ({openPoolOrders.length})
            </h3>
            <p className="text-xs text-[#9cb496]">Bấm &quot;Nhận cuốc ngay&quot; để khóa đơn về máy bạn</p>
          </div>

          {openPoolOrders.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-[#070b06]/60 p-6 text-center text-xs text-[#7f977a]">
              Hiện chưa có đơn tự do nào đang chờ nhận.
            </div>
          ) : (
            <div className="mt-3.5 space-y-2.5">
              {[...openPoolOrders]
                .sort((a, b) => {
                  const aPrio = (a.priority ?? 'other') === 'priority' ? 0 : 1;
                  const bPrio = (b.priority ?? 'other') === 'priority' ? 0 : 1;
                  if (aPrio !== bPrio) return aPrio - bPrio;
                  return b.createdAtMs - a.createdAtMs;
                })
                .map((ord) => (
                <article
                  key={ord.id}
                  className={`rounded-xl border bg-[#070b06]/85 p-3.5 ${
                    (ord.priority ?? 'other') === 'priority'
                      ? 'border-[#f2c94c]/60'
                      : 'border-white/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#f2c94c]">
                        {(ord.priority ?? 'other') === 'priority' ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#f2c94c] px-1.5 py-0.5 text-[10px] font-extrabold text-[#070b06]">
                            <Zap className="h-2.5 w-2.5" />
                            ƯU TIÊN
                          </span>
                        ) : (
                          <span className="rounded border border-white/15 bg-[#111a10] px-1.5 py-0.5 text-[10px] font-semibold text-[#9cb496]">
                            Khác
                          </span>
                        )}
                        <span>{ord.orderCode}</span>
                        <span>·</span>
                        <span>{SERVICE_TYPE_CATALOG[ord.serviceType ?? 'express_delivery'].shortLabel}</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-[#eef5ea]">
                        {ord.pickupAddress} → {ord.dropoffAddress}
                      </p>
                      <p className="mt-0.5 text-xs text-[#9cb496] tabular-nums">
                        {ord.distanceKm} km · Ship {formatVnd(ord.shippingTotal)} · COD{' '}
                        {formatVnd(ord.codAmount)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === ord.id}
                    onClick={() => void runAction(ord.id, () => onClaimOrder(ord.id))}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#f2c94c] px-4 py-2 text-xs font-extrabold text-[#070b06] transition hover:brightness-105 disabled:opacity-60"
                  >
                    <Truck className="h-4 w-4" />
                    {busyId === ord.id ? 'Đang nhận cuốc...' : 'Nhận cuốc ngay'}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* My Assigned Orders */}
        <section className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-4 sm:p-5 lg:col-span-7">
          <div className="border-b border-[#8bc53f]/15 pb-3">
            <h3 className="text-base font-bold text-[#eef5ea] tabular-nums">
              Đơn hàng của tôi ({myOrders.length})
            </h3>
            <p className="text-xs text-[#9cb496]">
              Cập nhật tiến độ giao hàng theo từng bước để tổng đài theo dõi
            </p>
          </div>

          {myOrders.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-[#070b06]/60 p-6 text-center text-xs text-[#7f977a]">
              Bạn chưa được gán đơn nào. Hãy nhận cuốc từ danh sách bên trái hoặc chờ tổng đài điều phối.
            </div>
          ) : (
            <div className="mt-3.5 space-y-3">
              {myOrders.map((ord) => {
                const statusMeta = ORDER_STATUS_META[ord.status];
                const noteVal = noteByOrder[ord.id] ?? ord.driverNote ?? '';
                const isBusy = busyId === ord.id;
                return (
                  <article
                    key={ord.id}
                    className="rounded-xl border border-white/10 bg-[#070b06]/85 p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {(ord.priority ?? 'other') === 'priority' && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-[#f2c94c] px-1.5 py-0.5 text-[10px] font-extrabold text-[#070b06]">
                              <Zap className="h-2.5 w-2.5" />
                              ƯU TIÊN
                            </span>
                          )}
                          <span className="font-mono font-bold text-[#f2c94c]">{ord.orderCode}</span>
                          <span aria-hidden="true" className="text-[#5c7257]">
                            ·
                          </span>
                          <span className={`font-bold ${statusMeta.colorClass}`}>{statusMeta.label}</span>
                        </div>
                        <div className="mt-1 text-xs font-bold text-[#eef5ea]">
                          {ord.customerName} {ord.customerPhone ? `· ${ord.customerPhone}` : ''}
                        </div>
                        <p className="mt-0.5 text-xs text-[#cde0c8]">
                          Lấy: {ord.pickupAddress}
                          <br />
                          Giao: {ord.dropoffAddress}
                        </p>
                        {ord.goodsNote && (
                          <p className="mt-1 text-xs text-[#9cb496]">Ghi chú: {ord.goodsNote}</p>
                        )}
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="text-xs text-[#8bc53f]">Ship: {formatVnd(ord.shippingTotal)}</div>
                        <div className="text-base font-extrabold text-[#f2c94c]">
                          Thu: {formatVnd(ord.grandTotal)}
                        </div>
                      </div>
                    </div>

                    {ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                      <div className="mt-3 space-y-2 border-t border-white/10 pt-2.5">
                        <input
                          type="text"
                          value={noteVal}
                          onChange={(e) =>
                            setNoteByOrder((prev) => ({ ...prev, [ord.id]: e.target.value }))
                          }
                          placeholder="Ghi chú tài xế (VD: Đã gặp khách, hẹn 5p)..."
                          className="w-full rounded-lg border border-white/15 bg-[#111a10] px-3 py-1.5 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-2">
                          {ord.status === 'assigned' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void runAction(ord.id, () =>
                                  onAdvanceOrderStatus(ord.id, 'picked_up', noteVal)
                                )
                              }
                              className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-orange-400 px-3 py-2 text-xs font-extrabold text-[#070b06] transition hover:brightness-105 disabled:opacity-60"
                            >
                              <PackageCheck className="h-4 w-4" />
                              Đã lấy hàng
                            </button>
                          )}
                          {ord.status === 'picked_up' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void runAction(ord.id, () =>
                                  onAdvanceOrderStatus(ord.id, 'delivering', noteVal)
                                )
                              }
                              className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#f2c94c] px-3 py-2 text-xs font-extrabold text-[#070b06] transition hover:brightness-105 disabled:opacity-60"
                            >
                              <Navigation className="h-4 w-4" />
                              Đang đi giao
                            </button>
                          )}
                          {(ord.status === 'picked_up' || ord.status === 'delivering') && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void runAction(ord.id, () =>
                                  onAdvanceOrderStatus(ord.id, 'delivered', noteVal)
                                )
                              }
                              className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#8bc53f] px-3 py-2 text-xs font-extrabold text-[#070b06] transition hover:brightness-105 disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Hoàn thành giao
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
