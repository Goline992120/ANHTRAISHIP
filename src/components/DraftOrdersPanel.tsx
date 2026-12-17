import React, { useMemo, useState } from 'react';
import {
  Archive,
  Copy,
  MessageSquare,
  RotateCcw,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import { DraftOrder, OrderPriority } from '../types/shiper';
import {
  buildZaloLinks,
  formatOrderMessage,
  formatVnd,
  formatZaloGroupBatchMessage,
  GOODS_RISK_CATALOG,
  ORDER_PRIORITY_CATALOG,
} from '../utils/pricing';

interface DraftOrdersPanelProps {
  drafts: DraftOrder[];
  zaloPhone: string;
  zaloGroupUrl?: string;
  onLoadDraft: (draft: DraftOrder) => void;
  onToggleDraftPriority: (id: string) => void;
  onDeleteDraft: (id: string) => void;
  onCopyMessage: (message: string) => Promise<void>;
  onNotifyZaloOpen: () => void;
}

type DraftPriorityFilter = 'all' | OrderPriority;

export const DraftOrdersPanel: React.FC<DraftOrdersPanelProps> = ({
  drafts,
  zaloPhone,
  zaloGroupUrl,
  onLoadDraft,
  onToggleDraftPriority,
  onDeleteDraft,
  onCopyMessage,
  onNotifyZaloOpen,
}) => {
  const [priorityFilter, setPriorityFilter] = useState<DraftPriorityFilter>('all');

  const zaloLinks = buildZaloLinks(zaloPhone, zaloGroupUrl);
  const quickTargetUrl = zaloLinks.groupUrl || zaloLinks.directChatUrl;

  const { priorityCount, otherCount, filteredDrafts } = useMemo(() => {
    let pCount = 0;
    let oCount = 0;
    for (const d of drafts) {
      if ((d.priority ?? 'other') === 'priority') pCount += 1;
      else oCount += 1;
    }
    const filtered = drafts.filter((d) => {
      if (priorityFilter === 'all') return true;
      return (d.priority ?? 'other') === priorityFilter;
    });
    return { priorityCount: pCount, otherCount: oCount, filteredDrafts: filtered };
  }, [drafts, priorityFilter]);

  const toBatchItems = (list: DraftOrder[]) =>
    list.map((d) => ({
      priority: d.priority ?? 'other',
      serviceType: d.serviceType,
      serviceArea: d.serviceArea ?? d.breakdown?.serviceArea ?? 'urban',
      customerName: d.customerName,
      customerPhone: d.customerPhone,
      pickupAddress: d.pickupAddress,
      dropoffAddress: d.dropoffAddress,
      goodsNote: d.goodsNote,
      riskLevel: d.riskLevel,
      distanceKm: d.distanceKm,
      shippingTotal: d.breakdown.shippingTotal,
      codAmount: d.codAmount,
      grandTotal: d.breakdown.grandTotal,
    }));

  const handleBatchZalo = (mode: 'all' | OrderPriority) => {
    const batchText = formatZaloGroupBatchMessage(toBatchItems(drafts), mode);
    void onCopyMessage(batchText);
    onNotifyZaloOpen();
  };

  return (
    <section className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#8bc53f]/15 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8bc53f]/15 text-[#8bc53f]">
            <Archive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#eef5ea] tabular-nums">
              Kho đơn lên sẵn ({drafts.length})
            </h2>
            <p className="text-xs text-[#9cb496] tabular-nums">
              {priorityCount} ưu tiên · {otherCount} đơn khác · Chép & mở thẳng mục tin nhắn Zalo
            </p>
          </div>
        </div>

        {drafts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Tất cả (${drafts.length})` },
                { id: 'priority', label: `Ưu tiên (${priorityCount})` },
                { id: 'other', label: `Khác (${otherCount})` },
              ] as Array<{ id: DraftPriorityFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPriorityFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums transition ${
                  priorityFilter === tab.id
                    ? tab.id === 'priority'
                      ? 'bg-[#f2c94c] text-[#070b06]'
                      : 'bg-[#8bc53f] text-[#070b06]'
                    : 'bg-[#070b06]/80 text-[#9cb496] hover:text-[#eef5ea]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Batch Copy & Open Zalo Group Bar */}
      {drafts.length > 0 && (
        <div className="mt-3 rounded-xl border border-[#f2c94c]/25 bg-[#070b06]/80 p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#eef5ea]">
              Gửi nhanh lên nhóm Zalo cho tài xế đi giao
            </span>
            <span className="text-[11px] text-[#9cb496] tabular-nums">
              {zaloLinks.groupUrl ? 'Đích: Nhóm Zalo đã cấu hình' : `Đích: Tin nhắn TK ${zaloLinks.formattedDigits}`}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {priorityCount > 0 && (
              <a
                href={quickTargetUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleBatchZalo('priority')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#f2c94c] px-3 py-1.5 text-xs font-extrabold text-[#070b06] transition hover:brightness-105"
              >
                <Zap className="h-3.5 w-3.5" />
                Chép {priorityCount} đơn Ưu tiên & Mở Zalo
              </a>
            )}
            {otherCount > 0 && (
              <a
                href={quickTargetUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleBatchZalo('other')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#8bc53f]/50 bg-[#8bc53f]/15 px-3 py-1.5 text-xs font-bold text-[#8bc53f] transition hover:bg-[#8bc53f]/25"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chép {otherCount} đơn Khác & Mở Zalo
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

      {drafts.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-[#070b06]/60 p-6 text-center text-xs text-[#7f977a]">
          Chưa có đơn lưu sẵn nào. Chọn phân loại Ưu tiên / Khác và nhấn &quot;Lưu kho & Chép tin&quot; để chuẩn bị gửi cho tài xế.
        </div>
      ) : filteredDrafts.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-[#070b06]/60 p-5 text-center text-xs text-[#7f977a]">
          Không có đơn nào trong nhóm phân loại này.
        </div>
      ) : (
        <div className="mt-3.5 space-y-2.5">
          {filteredDrafts.map((draft) => {
            const priority: OrderPriority = draft.priority ?? 'other';
            const priorityMeta = ORDER_PRIORITY_CATALOG[priority];
            const riskMeta = GOODS_RISK_CATALOG[draft.riskLevel];
            const message = formatOrderMessage({
              priority,
              customerName: draft.customerName,
              customerPhone: draft.customerPhone,
              pickupAddress: draft.pickupAddress,
              dropoffAddress: draft.dropoffAddress,
              goodsNote: draft.goodsNote,
              serviceType: draft.serviceType,
              serviceArea: draft.serviceArea ?? draft.breakdown?.serviceArea ?? 'urban',
              riskLevel: draft.riskLevel,
              timeSlot: draft.timeSlot,
              breakdown: draft.breakdown,
            });

            return (
              <article
                key={draft.id}
                className={`rounded-xl border bg-[#070b06]/85 p-3 transition ${
                  priority === 'priority'
                    ? 'border-[#f2c94c]/40 hover:border-[#f2c94c]/70'
                    : 'border-white/10 hover:border-[#8bc53f]/40'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onToggleDraftPriority(draft.id)}
                        title="Bấm để chuyển đổi Ưu tiên / Khác"
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold transition ${
                          priority === 'priority'
                            ? 'bg-[#f2c94c] text-[#070b06]'
                            : 'border border-white/15 bg-[#111a10] text-[#9cb496] hover:text-[#eef5ea]'
                        }`}
                      >
                        {priority === 'priority' && <Zap className="h-3 w-3" />}
                        {priorityMeta.shortLabel}
                      </button>
                      <span className="text-sm font-bold text-[#eef5ea]">
                        {draft.customerName.trim() || 'Khách lẻ Rạch Giá'}
                      </span>
                      <span aria-hidden="true" className="text-[#5c7257]">
                        ·
                      </span>
                      <span className="font-semibold" style={{ color: riskMeta.badgeColor }}>
                        {riskMeta.shortLabel}
                      </span>
                      <span aria-hidden="true" className="text-[#5c7257]">
                        ·
                      </span>
                      <span className="text-[#9cb496] tabular-nums">{draft.distanceKm} km</span>
                    </div>
                    <p className="mt-1 text-xs text-[#9cb496]">
                      {draft.pickupAddress || 'Nội ô Rạch Giá'} → {draft.dropoffAddress || 'Nội ô Rạch Giá'}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6d8569] tabular-nums">
                      Lưu lúc {draft.createdAt} {draft.customerPhone ? `· SĐT: ${draft.customerPhone}` : ''}
                    </p>
                  </div>

                  <div className="text-right tabular-nums">
                    <div className="text-xs font-bold text-[#8bc53f]">
                      Ship: {formatVnd(draft.breakdown.shippingTotal)}
                    </div>
                    <div className="text-sm font-extrabold text-[#f2c94c]">
                      Thu: {formatVnd(draft.breakdown.grandTotal)}
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2.5">
                  <button
                    type="button"
                    onClick={() => onLoadDraft(draft)}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#8bc53f]/40 bg-[#8bc53f]/10 px-2.5 py-1 text-xs font-semibold text-[#8bc53f] hover:bg-[#8bc53f]/20"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Nạp lại
                  </button>
                  <button
                    type="button"
                    onClick={() => void onCopyMessage(message)}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1 text-xs font-semibold text-[#eef5ea] hover:border-white/30"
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
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#f2c94c] px-2.5 py-1 text-xs font-bold text-[#070b06] hover:brightness-105"
                  >
                    <MessageSquare className="h-3 w-3" />
                    Mở tin nhắn Zalo
                  </a>
                  <button
                    type="button"
                    onClick={() => onDeleteDraft(draft.id)}
                    className="ml-auto inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3 w-3" />
                    Xóa
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
