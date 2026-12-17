import React, { useMemo, useState } from 'react';
import {
  Copy,
  MessageSquare,
  Search,
  Trash2,
  Truck,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  DispatchOrder,
  OrderPriority,
  OrderStatus,
  StaffMember,
} from '../types/shiper';
import {
  buildZaloLinks,
  formatOrderMessage,
  formatVnd,
  formatZaloGroupBatchMessage,
  GOODS_RISK_CATALOG,
  ORDER_PRIORITY_CATALOG,
  ORDER_STATUS_META,
  SERVICE_AREA_CATALOG,
  SERVICE_TYPE_CATALOG,
} from '../utils/pricing';

interface DispatchBoardPanelProps {
  orders: DispatchOrder[];
  drivers: StaffMember[];
  isAdmin: boolean;
  zaloPhone: string;
  zaloGroupUrl?: string;
  onAssignDriver: (orderId: string, driver: StaffMember | null) => Promise<void>;
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
  onToggleOrderPriority: (orderId: string, nextPriority: OrderPriority) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onCopyMessage: (message: string) => Promise<void>;
  onNotifyZaloOpen: () => void;
}

type FilterTab = 'all' | 'pending_assign' | 'active' | 'delivered' | 'cancelled';
type PriorityFilter = 'all' | OrderPriority;

export const DispatchBoardPanel: React.FC<DispatchBoardPanelProps> = ({
  orders,
  drivers,
  isAdmin,
  zaloPhone,
  zaloGroupUrl,
  onAssignDriver,
  onUpdateStatus,
  onToggleOrderPriority,
  onDeleteOrder,
  onCopyMessage,
  onNotifyZaloOpen,
}) => {
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    orderId: string;
    type: 'cancel' | 'delete';
  } | null>(null);

  const zaloLinks = buildZaloLinks(zaloPhone, zaloGroupUrl);
  const quickTargetUrl = zaloLinks.groupUrl || zaloLinks.directChatUrl;

  const counts = useMemo(() => {
    let pending = 0;
    let active = 0;
    let delivered = 0;
    let cancelled = 0;
    let priorityOpen = 0;
    let otherOpen = 0;
    for (const ord of orders) {
      if (ord.status === 'pending_assign') pending += 1;
      else if (ord.status === 'assigned' || ord.status === 'picked_up' || ord.status === 'delivering') active += 1;
      else if (ord.status === 'delivered') delivered += 1;
      else if (ord.status === 'cancelled') cancelled += 1;

      if (ord.status !== 'delivered' && ord.status !== 'cancelled') {
        if ((ord.priority ?? 'other') === 'priority') priorityOpen += 1;
        else otherOpen += 1;
      }
    }
    return { total: orders.length, pending, active, delivered, cancelled, priorityOpen, otherOpen };
  }, [orders]);

  const openOrders = useMemo(
    () => orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled'),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = orders.filter((ord) => {
      if (filterTab === 'pending_assign' && ord.status !== 'pending_assign') return false;
      if (
        filterTab === 'active' &&
        ord.status !== 'assigned' &&
        ord.status !== 'picked_up' &&
        ord.status !== 'delivering'
      ) {
        return false;
      }
      if (filterTab === 'delivered' && ord.status !== 'delivered') return false;
      if (filterTab === 'cancelled' && ord.status !== 'cancelled') return false;
      if (priorityFilter !== 'all' && (ord.priority ?? 'other') !== priorityFilter) return false;

      if (!q) return true;
      return (
        ord.orderCode.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.customerPhone.toLowerCase().includes(q) ||
        ord.pickupAddress.toLowerCase().includes(q) ||
        ord.dropoffAddress.toLowerCase().includes(q) ||
        ord.assignedDriverName.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const aPrio = (a.priority ?? 'other') === 'priority' ? 0 : 1;
      const bPrio = (b.priority ?? 'other') === 'priority' ? 0 : 1;
      if (aPrio !== bPrio) return aPrio - bPrio;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [orders, filterTab, priorityFilter, searchTerm]);

  const runAction = async (orderId: string, fn: () => Promise<void>) => {
    setBusyOrderId(orderId);
    try {
      await fn();
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleBatchZalo = (mode: 'all' | OrderPriority) => {
    const batchItems = openOrders.map((ord) => ({
      orderCode: ord.orderCode,
      priority: ord.priority ?? 'other',
      serviceType: ord.serviceType,
      serviceArea: ord.serviceArea ?? 'urban',
      customerName: ord.customerName,
      customerPhone: ord.customerPhone,
      pickupAddress: ord.pickupAddress,
      dropoffAddress: ord.dropoffAddress,
      goodsNote: ord.goodsNote,
      riskLevel: ord.riskLevel,
      distanceKm: ord.distanceKm,
      shippingTotal: ord.shippingTotal,
      codAmount: ord.codAmount,
      grandTotal: ord.grandTotal,
    }));
    const text = formatZaloGroupBatchMessage(batchItems, mode);
    void onCopyMessage(text);
    onNotifyZaloOpen();
  };

  return (
    <section className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#8bc53f]/15 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8bc53f]/15 text-[#8bc53f]">
            <Truck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#eef5ea]">Bảng điều phối Tổng đài trực tiếp</h2>
            <p className="text-xs text-[#9cb496] tabular-nums">
              Đồng bộ thời gian thực · {counts.pending} chờ nhận · {counts.active} đang chạy · {counts.delivered} hoàn thành
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#687e64]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm mã đơn, khách, địa chỉ..."
            className="w-full rounded-xl border border-white/15 bg-[#070b06] py-2 pl-8 pr-3 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `Tất cả (${counts.total})` },
              { id: 'pending_assign', label: `Chờ nhận (${counts.pending})` },
              { id: 'active', label: `Đang chạy (${counts.active})` },
              { id: 'delivered', label: `Đã giao (${counts.delivered})` },
              { id: 'cancelled', label: `Đã hủy (${counts.cancelled})` },
            ] as Array<{ id: FilterTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold tabular-nums transition ${
                filterTab === tab.id
                  ? 'bg-[#8bc53f] text-[#070b06]'
                  : 'bg-[#070b06]/80 text-[#9cb496] hover:text-[#eef5ea]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'Mọi loại' },
              { id: 'priority', label: '⚡ Ưu tiên' },
              { id: 'other', label: 'Đơn khác' },
            ] as Array<{ id: PriorityFilter; label: string }>
          ).map((pTab) => (
            <button
              key={pTab.id}
              type="button"
              onClick={() => setPriorityFilter(pTab.id)}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                priorityFilter === pTab.id
                  ? pTab.id === 'priority'
                    ? 'bg-[#f2c94c] text-[#070b06]'
                    : 'bg-[#8bc53f]/25 text-[#8bc53f] border border-[#8bc53f]/50'
                  : 'bg-[#070b06]/80 text-[#9cb496] hover:text-[#eef5ea]'
              }`}
            >
              {pTab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Zalo Group Batch Send */}
      {openOrders.length > 0 && (
        <div className="mt-3 rounded-xl border border-[#f2c94c]/25 bg-[#070b06]/80 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#eef5ea]">
              Tổng hợp đơn đang mở gửi nhóm Zalo cho tài xế đi giao
            </span>
            <span className="text-[11px] text-[#9cb496] tabular-nums">
              {counts.priorityOpen} ưu tiên · {counts.otherOpen} đơn khác
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {counts.priorityOpen > 0 && (
              <a
                href={quickTargetUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleBatchZalo('priority')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#f2c94c] px-3 py-1.5 text-xs font-extrabold text-[#070b06] transition hover:brightness-105"
              >
                <Zap className="h-3.5 w-3.5" />
                Chép {counts.priorityOpen} đơn Ưu tiên & Mở Zalo
              </a>
            )}
            {counts.otherOpen > 0 && (
              <a
                href={quickTargetUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleBatchZalo('other')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#8bc53f]/50 bg-[#8bc53f]/15 px-3 py-1.5 text-xs font-bold text-[#8bc53f] transition hover:bg-[#8bc53f]/25"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chép {counts.otherOpen} đơn Khác & Mở Zalo
              </a>
            )}
            <a
              href={quickTargetUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleBatchZalo('all')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#111a10] px-3 py-1.5 text-xs font-bold text-[#eef5ea] transition hover:border-[#f2c94c]/60"
            >
              <Users className="h-3.5 w-3.5 text-[#f2c94c]" />
              Chép tất cả (chia Ưu tiên / Khác) & Mở Zalo
            </a>
            <a
              href={zaloLinks.webChatUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleBatchZalo('all')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#111a10] px-3 py-1.5 text-xs font-semibold text-[#9cb496] transition hover:text-[#f2c94c]"
            >
              Chép & Mở Zalo Web
            </a>
          </div>
        </div>
      )}

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-[#070b06]/60 p-8 text-center text-xs text-[#7f977a]">
          Không có đơn hàng nào khớp bộ lọc. Tạo đơn mới ở tab &quot;Tạo đơn & AI&quot; để đẩy lên tổng đài.
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {filteredOrders.map((ord) => {
            const priority: OrderPriority = ord.priority ?? 'other';
            const priorityMeta = ORDER_PRIORITY_CATALOG[priority];
            const statusMeta = ORDER_STATUS_META[ord.status];
            const serviceMeta = SERVICE_TYPE_CATALOG[ord.serviceType ?? 'express_delivery'];
            const riskMeta = GOODS_RISK_CATALOG[ord.riskLevel];
            const isBusy = busyOrderId === ord.id;
            const area = ord.serviceArea ?? 'urban';
            const extraKmCount =
              ord.extraKmFee > 0 ? Math.max(1, Math.ceil(Math.max(0, ord.distanceKm - 5))) : 0;
            const message = formatOrderMessage({
              orderCode: ord.orderCode,
              priority,
              customerName: ord.customerName,
              customerPhone: ord.customerPhone,
              pickupAddress: ord.pickupAddress,
              dropoffAddress: ord.dropoffAddress,
              goodsNote: ord.goodsNote,
              serviceType: ord.serviceType,
              serviceArea: area,
              riskLevel: ord.riskLevel,
              timeSlot: ord.timeSlot,
              breakdown: {
                serviceArea: area,
                tierLabel: `${SERVICE_AREA_CATALOG[area].shortLabel} (${ord.distanceKm} km)`,
                distanceKm: ord.distanceKm,
                baseFee: ord.baseFee,
                extraKmCount,
                extraKmFee: ord.extraKmFee,
                timeSurcharge: ord.timeSurcharge,
                goodsSurcharge: ord.goodsSurcharge,
                shippingTotal: ord.shippingTotal,
                codAmount: ord.codAmount,
                grandTotal: ord.grandTotal,
              },
            });

            return (
              <article
                key={ord.id}
                className={`rounded-xl border bg-[#070b06]/85 p-3.5 transition ${
                  priority === 'priority' && ord.status !== 'delivered' && ord.status !== 'cancelled'
                    ? 'border-[#f2c94c]/45 hover:border-[#f2c94c]/75'
                    : 'border-white/10 hover:border-[#8bc53f]/40'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        disabled={isBusy || ord.status === 'delivered' || ord.status === 'cancelled'}
                        title="Bấm để chuyển đổi phân loại Ưu tiên / Khác"
                        onClick={() =>
                          void runAction(ord.id, () =>
                            onToggleOrderPriority(ord.id, priority === 'priority' ? 'other' : 'priority')
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold transition disabled:opacity-60 ${
                          priority === 'priority'
                            ? 'bg-[#f2c94c] text-[#070b06]'
                            : 'border border-white/15 bg-[#111a10] text-[#9cb496] hover:text-[#eef5ea]'
                        }`}
                      >
                        {priority === 'priority' && <Zap className="h-3 w-3" />}
                        {priorityMeta.shortLabel}
                      </button>
                      <span className="font-mono font-bold text-[#f2c94c]">{ord.orderCode}</span>
                      <span aria-hidden="true" className="text-[#5c7257]">
                        ·
                      </span>
                      <span className="font-bold text-[#eef5ea]">{ord.customerName}</span>
                      {ord.customerPhone && (
                        <>
                          <span aria-hidden="true" className="text-[#5c7257]">
                            ·
                          </span>
                          <span className="text-[#9cb496] tabular-nums">{ord.customerPhone}</span>
                        </>
                      )}
                      <span aria-hidden="true" className="text-[#5c7257]">
                        ·
                      </span>
                      <span className={`font-semibold ${statusMeta.colorClass}`}>{statusMeta.label}</span>
                    </div>

                    <p className="text-xs text-[#cde0c8]">
                      {ord.pickupAddress} → {ord.dropoffAddress}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#9cb496]">
                      <span>{serviceMeta.shortLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#eef5ea]">{SERVICE_AREA_CATALOG[area].shortLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span style={{ color: riskMeta.badgeColor }}>{riskMeta.shortLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{ord.distanceKm} km</span>
                      {ord.goodsNote && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Ghi chú: {ord.goodsNote}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-right tabular-nums">
                    <div className="text-xs font-bold text-[#8bc53f]">
                      Ship: {formatVnd(ord.shippingTotal)}
                    </div>
                    <div className="text-sm font-extrabold text-[#f2c94c]">
                      Thu: {formatVnd(ord.grandTotal)}
                    </div>
                    <div className="text-xs text-[#9cb496]">
                      {ord.codAmount > 0 ? `COD: ${formatVnd(ord.codAmount)}` : 'Không COD'}
                      {ord.status === 'delivered' && (ord.codSettled ? ' · Đã chốt sổ' : ' · Chưa nộp')}
                    </div>
                  </div>
                </div>

                {/* Controls Row */}
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2.5">
                  <select
                    disabled={isBusy || ord.status === 'delivered' || ord.status === 'cancelled'}
                    aria-label={`Gán tài xế cho đơn ${ord.orderCode}`}
                    value={ord.assignedDriverId}
                    onChange={(e) => {
                      const drv = drivers.find((d) => d.uid === e.target.value) ?? null;
                      void runAction(ord.id, () => onAssignDriver(ord.id, drv));
                    }}
                    className="rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] focus:border-[#8bc53f] focus:outline-none disabled:opacity-60"
                  >
                    <option value="">-- Chưa gán tài xế --</option>
                    {drivers.map((drv) => (
                      <option key={drv.uid} value={drv.uid}>
                        {drv.displayName} ({drv.vehicleLabel || 'Xe máy'})
                      </option>
                    ))}
                  </select>

                  {ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void runAction(ord.id, () => onUpdateStatus(ord.id, 'delivered'))}
                      className="whitespace-nowrap rounded-lg border border-[#8bc53f]/40 bg-[#8bc53f]/15 px-2.5 py-1.5 text-xs font-semibold text-[#8bc53f] hover:bg-[#8bc53f]/25 disabled:opacity-60"
                    >
                      Đánh dấu Đã giao
                    </button>
                  )}

                  {ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                    confirmAction?.orderId === ord.id && confirmAction.type === 'cancel' ? (
                      <div className="inline-flex items-center gap-1 rounded-lg border border-red-500/50 bg-red-500/15 px-2 py-1 text-xs">
                        <span className="font-semibold text-red-200">Xác nhận hủy đơn?</span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setConfirmAction(null);
                            void runAction(ord.id, () => onUpdateStatus(ord.id, 'cancelled'));
                          }}
                          className="rounded bg-red-500 px-2 py-0.5 font-bold text-white hover:brightness-110"
                        >
                          Hủy ngay
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="rounded bg-white/10 px-2 py-0.5 font-semibold text-[#cde0c8] hover:bg-white/20"
                        >
                          Đóng
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmAction({ orderId: ord.id, type: 'cancel' })}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 disabled:opacity-60"
                      >
                        <XCircle className="h-3 w-3" />
                        Hủy đơn
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => void onCopyMessage(message)}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] hover:border-white/30"
                  >
                    <Copy className="h-3 w-3" />
                    Chép tin
                  </button>

                  <a
                    href={zaloLinks.directChatUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      void onCopyMessage(message);
                      onNotifyZaloOpen();
                    }}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#f2c94c] px-2.5 py-1.5 text-xs font-bold text-[#070b06] hover:brightness-105"
                  >
                    <MessageSquare className="h-3 w-3" />
                    Mở tin nhắn Zalo
                  </a>

                  {isAdmin && (
                    confirmAction?.orderId === ord.id && confirmAction.type === 'delete' ? (
                      <div className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-500/50 bg-red-500/15 px-2 py-1 text-xs">
                        <span className="font-semibold text-red-200">Xóa vĩnh viễn {ord.orderCode}?</span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setConfirmAction(null);
                            void runAction(ord.id, () => onDeleteOrder(ord.id));
                          }}
                          className="rounded bg-red-500 px-2 py-0.5 font-bold text-white hover:brightness-110"
                        >
                          Xác nhận xóa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="rounded bg-white/10 px-2 py-0.5 font-semibold text-[#cde0c8] hover:bg-white/20"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmAction({ orderId: ord.id, type: 'delete' })}
                        className="ml-auto inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 disabled:opacity-60"
                      >
                        <Trash2 className="h-3 w-3" />
                        Xóa
                      </button>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
