import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, ClipboardList, Shield, UserCheck, XCircle } from 'lucide-react';
import {
  AccessRequest,
  AuditLogEntry,
  CodSettlement,
  DispatchOrder,
  StaffMember,
  StaffRole,
} from '../types/shiper';
import { formatVnd } from '../utils/pricing';

interface CodAndStaffPanelProps {
  isAdmin: boolean;
  isDriverOnly: boolean;
  canSettleCod: boolean;
  currentUid: string;
  orders: DispatchOrder[];
  settlements: CodSettlement[];
  staffList: StaffMember[];
  accessRequests: AccessRequest[];
  auditLogs: AuditLogEntry[];
  onSettleDriverCod: (
    driverUid: string,
    driverName: string,
    ordersToSettle: DispatchOrder[],
    note: string
  ) => Promise<void>;
  onApproveRequest: (req: AccessRequest, role: 'driver' | 'dispatcher') => Promise<void>;
  onRejectRequest: (req: AccessRequest) => Promise<void>;
  onChangeStaffRole: (member: StaffMember, nextRole: StaffRole) => Promise<void>;
}

const AUDIT_ACTION_LABELS: Record<AuditLogEntry['action'], string> = {
  order_delete: 'Xóa đơn hàng',
  cod_settlement: 'Chốt sổ COD',
  staff_role_change: 'Đổi vai trò nhân sự',
  access_approve: 'Duyệt nhân sự',
  access_reject: 'Từ chối đăng ký',
};

export const CodAndStaffPanel: React.FC<CodAndStaffPanelProps> = ({
  isAdmin,
  isDriverOnly,
  canSettleCod,
  currentUid,
  orders,
  settlements,
  staffList,
  accessRequests,
  auditLogs,
  onSettleDriverCod,
  onApproveRequest,
  onRejectRequest,
  onChangeStaffRole,
}) => {
  const [settleNotes, setSettleNotes] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmSettleUid, setConfirmSettleUid] = useState<string | null>(null);
  const [confirmRejectUid, setConfirmRejectUid] = useState<string | null>(null);
  const [pendingRoleByUid, setPendingRoleByUid] = useState<Record<string, StaffRole>>({});

  const unsettledGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        driverUid: string;
        driverName: string;
        orders: DispatchOrder[];
        totalShip: number;
        totalCod: number;
      }
    >();

    for (const ord of orders) {
      if (ord.status !== 'delivered' || ord.codSettled) continue;
      if (isDriverOnly && ord.assignedDriverId !== currentUid) continue;
      const uid = ord.assignedDriverId || 'unassigned';
      const name = ord.assignedDriverName || 'Tài xế tổng đài';
      const existing = map.get(uid) ?? {
        driverUid: uid,
        driverName: name,
        orders: [],
        totalShip: 0,
        totalCod: 0,
      };
      existing.orders.push(ord);
      existing.totalShip += ord.shippingTotal;
      existing.totalCod += ord.codAmount;
      map.set(uid, existing);
    }

    return Array.from(map.values());
  }, [orders, isDriverOnly, currentUid]);

  const pendingRequests = useMemo(
    () => (isAdmin ? accessRequests.filter((r) => r.status === 'pending') : []),
    [accessRequests, isAdmin]
  );

  const runBusy = async (key: string, fn: () => Promise<void>) => {
    setBusyKey(key);
    try {
      await fn();
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* COD Reconciliation Section */}
      <section className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#8bc53f]/15 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f2c94c]/15 text-[#f2c94c]">
              <Banknote className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#eef5ea]">
                {isDriverOnly ? 'Đối soát COD cá nhân của bạn' : 'Đối soát COD & Chốt sổ cuối ngày'}
              </h2>
              <p className="text-xs text-[#9cb496]">
                {isDriverOnly
                  ? 'Chỉ hiển thị khoản COD bạn đang giữ và lịch sử biên lai đã nộp tổng đài.'
                  : 'Tổng hợp đơn đã giao chưa thu hồi COD theo từng tài xế và xuất phiếu chốt sổ có ghi nhật ký'}
              </p>
            </div>
          </div>
        </div>

        {unsettledGroups.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-[#070b06]/60 p-6 text-center text-xs text-[#7f977a]">
            {isDriverOnly
              ? 'Bạn không có khoản COD nào chưa nộp tổng đài.'
              : 'Tất cả đơn đã giao đều đã được đối soát chốt sổ COD sạch sẽ.'}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {unsettledGroups.map((grp) => {
              const totalHandover = grp.totalCod + grp.totalShip;
              const isBusy = busyKey === `settle-${grp.driverUid}`;
              const isConfirming = confirmSettleUid === grp.driverUid;
              return (
                <article
                  key={grp.driverUid}
                  className="rounded-xl border border-[#f2c94c]/30 bg-[#070b06]/85 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-[#eef5ea]">{grp.driverName}</div>
                      <div className="mt-0.5 text-xs text-[#9cb496] tabular-nums">
                        {grp.orders.length} đơn đã giao chờ chốt sổ
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-xs text-[#9cb496]">Tổng tiền cần nộp</div>
                      <div className="text-lg font-extrabold text-[#f2c94c]">
                        {formatVnd(totalHandover)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-2.5 text-xs tabular-nums">
                    <div className="text-[#9cb496]">Tiền COD thu hộ:</div>
                    <div className="text-right font-bold text-[#eef5ea]">
                      {formatVnd(grp.totalCod)}
                    </div>
                    <div className="text-[#9cb496]">Tổng phí ship:</div>
                    <div className="text-right font-bold text-[#8bc53f]">
                      {formatVnd(grp.totalShip)}
                    </div>
                  </div>

                  {canSettleCod && grp.driverUid !== 'unassigned' && (
                    <div className="mt-3 space-y-2">
                      <input
                        type="text"
                        maxLength={200}
                        value={settleNotes[grp.driverUid] ?? ''}
                        onChange={(e) =>
                          setSettleNotes((prev) => ({
                            ...prev,
                            [grp.driverUid]: e.target.value,
                          }))
                        }
                        placeholder="Ghi chú phiếu thu (VD: Chuyển khoản VCB)..."
                        className="w-full rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
                      />
                      {isConfirming ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#f2c94c]/50 bg-[#f2c94c]/10 px-3 py-2 text-xs">
                          <span className="font-bold text-[#f2c94c]">
                            Xác nhận chốt {formatVnd(totalHandover)} ({grp.orders.length} đơn)?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setConfirmSettleUid(null);
                                void runBusy(`settle-${grp.driverUid}`, () =>
                                  onSettleDriverCod(
                                    grp.driverUid,
                                    grp.driverName,
                                    grp.orders,
                                    settleNotes[grp.driverUid] ?? ''
                                  )
                                );
                              }}
                              className="rounded-lg bg-[#8bc53f] px-3 py-1 font-extrabold text-[#070b06] hover:brightness-105 disabled:opacity-60"
                            >
                              Xác nhận thu
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmSettleUid(null)}
                              className="rounded-lg bg-white/10 px-2.5 py-1 font-semibold text-[#cde0c8] hover:bg-white/20"
                            >
                              Hủy
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmSettleUid(grp.driverUid)}
                          className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#8bc53f] px-3.5 py-1.5 text-xs font-extrabold text-[#070b06] hover:brightness-105 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {isBusy ? 'Đang chốt...' : 'Chốt sổ & Thu COD'}
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Recent Settlement Receipts */}
        {settlements.length > 0 && (
          <div className="mt-5 border-t border-white/10 pt-4">
            <h3 className="mb-2.5 text-xs font-bold text-[#9cb496]">
              Lịch sử phiếu chốt sổ COD gần đây
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 text-[#9cb496]">
                    <th className="py-2 pr-3 font-semibold">Tài xế</th>
                    <th className="py-2 pr-3 font-semibold">Số đơn</th>
                    <th className="py-2 pr-3 font-semibold">COD thu hộ</th>
                    <th className="py-2 pr-3 font-semibold">Phí ship</th>
                    <th className="py-2 pr-3 font-semibold">Tổng thu</th>
                    <th className="py-2 font-semibold">Người chốt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {settlements.map((st) => (
                    <tr key={st.id} className="hover:bg-white/5">
                      <td className="py-2 pr-3 font-bold text-[#eef5ea]">{st.driverName}</td>
                      <td className="py-2 pr-3 text-[#cde0c8]">{st.orderCount}</td>
                      <td className="py-2 pr-3 text-[#eef5ea]">{formatVnd(st.totalCodCollected)}</td>
                      <td className="py-2 pr-3 text-[#8bc53f]">{formatVnd(st.totalShippingFee)}</td>
                      <td className="py-2 pr-3 font-bold text-[#f2c94c]">
                        {formatVnd(st.netAmountHandedOver)}
                      </td>
                      <td className="py-2 text-[#9cb496]">
                        {st.settledByName}
                        {st.note ? ` · ${st.note}` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Staff & RBAC Management (Dispatcher/Admin only) */}
      {!isDriverOnly && (
        <section className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-4 sm:p-5">
          <div className="flex items-center gap-2.5 border-b border-[#8bc53f]/15 pb-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8bc53f]/15 text-[#8bc53f]">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#eef5ea]">Nhân sự Tổng đài & Phân quyền</h2>
              <p className="text-xs text-[#9cb496]">
                {isAdmin
                  ? 'Duyệt tài xế / tổng đài viên mới và kiểm soát vai trò hệ thống'
                  : 'Danh sách đội xe & điều phối viên đang hoạt động (chỉ Admin được thay đổi quyền)'}
              </p>
            </div>
          </div>

          {/* Pending Access Requests (Admin only) */}
          {isAdmin && pendingRequests.length > 0 && (
            <div className="mt-4 space-y-2.5">
              <h3 className="text-xs font-bold text-[#f2c94c] tabular-nums">
                Yêu cầu gia nhập đang chờ duyệt ({pendingRequests.length})
              </h3>
              {pendingRequests.map((req) => (
                <div
                  key={req.uid}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f2c94c]/35 bg-[#070b06]/85 p-3"
                >
                  <div>
                    <div className="text-sm font-bold text-[#eef5ea]">
                      {req.displayName} ·{' '}
                      <span className="text-[#f2c94c]">
                        Xin làm {req.requestedRole === 'driver' ? 'Tài xế' : 'Tổng đài viên'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#9cb496]">
                      {req.phone ? `SĐT: ${req.phone} · ` : ''}
                      {req.vehicleLabel ? `Xe: ${req.vehicleLabel} · ` : ''}
                      {req.note || 'Không có ghi chú'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyKey === `app-${req.uid}`}
                      onClick={() =>
                        void runBusy(`app-${req.uid}`, () => onApproveRequest(req, 'driver'))
                      }
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#8bc53f] px-3 py-1.5 text-xs font-bold text-[#070b06] hover:brightness-105"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Duyệt Tài xế
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `app-${req.uid}`}
                      onClick={() =>
                        void runBusy(`app-${req.uid}`, () => onApproveRequest(req, 'dispatcher'))
                      }
                      className="whitespace-nowrap rounded-lg border border-[#f2c94c]/40 bg-[#f2c94c]/15 px-3 py-1.5 text-xs font-bold text-[#f2c94c] hover:bg-[#f2c94c]/25"
                    >
                      Duyệt Tổng đài
                    </button>
                    {confirmRejectUid === req.uid ? (
                      <div className="inline-flex items-center gap-1 rounded-lg border border-red-500/50 bg-red-500/15 px-2 py-1 text-xs">
                        <span className="text-red-200">Từ chối?</span>
                        <button
                          type="button"
                          disabled={busyKey === `rej-${req.uid}`}
                          onClick={() => {
                            setConfirmRejectUid(null);
                            void runBusy(`rej-${req.uid}`, () => onRejectRequest(req));
                          }}
                          className="rounded bg-red-500 px-2 py-0.5 font-bold text-white"
                        >
                          Xác nhận
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRejectUid(null)}
                          className="rounded bg-white/10 px-2 py-0.5 text-[#cde0c8]"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busyKey === `rej-${req.uid}`}
                        onClick={() => setConfirmRejectUid(req.uid)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Từ chối
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Staff Directory */}
          <div className="mt-4 space-y-2">
            {staffList.map((member) => {
              const stagedRole = pendingRoleByUid[member.uid] ?? member.role;
              const hasRoleChange = stagedRole !== member.role;
              return (
                <div
                  key={member.uid}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#070b06]/80 px-3.5 py-2.5"
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[#eef5ea]">
                      <span>{member.displayName}</span>
                      <span className="text-xs font-normal text-[#9cb496]">
                        ·{' '}
                        {member.availability === 'online'
                          ? 'Sẵn sàng'
                          : member.availability === 'busy'
                          ? 'Đang chạy'
                          : 'Nghỉ ca'}
                      </span>
                    </div>
                    <div className="text-xs text-[#7f977a]">
                      {member.vehicleLabel || 'Chưa cập nhật xe'} · Khu vực: {member.zone || 'Rạch Giá'}
                    </div>
                  </div>

                  {isAdmin && member.uid !== currentUid ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Đổi vai trò của ${member.displayName}`}
                        value={stagedRole}
                        onChange={(e) =>
                          setPendingRoleByUid((prev) => ({
                            ...prev,
                            [member.uid]: e.target.value as StaffRole,
                          }))
                        }
                        className="rounded-lg border border-white/15 bg-[#111a10] px-2.5 py-1.5 text-xs font-semibold text-[#eef5ea] focus:border-[#8bc53f] focus:outline-none"
                      >
                        <option value="driver">Tài xế</option>
                        <option value="dispatcher">Tổng đài viên</option>
                        <option value="admin">Quản trị viên (Admin)</option>
                      </select>
                      {hasRoleChange && (
                        <>
                          <button
                            type="button"
                            disabled={busyKey === `role-${member.uid}`}
                            onClick={() =>
                              void runBusy(`role-${member.uid}`, async () => {
                                await onChangeStaffRole(member, stagedRole);
                                setPendingRoleByUid((prev) => {
                                  const next = { ...prev };
                                  delete next[member.uid];
                                  return next;
                                });
                              })
                            }
                            className="rounded-lg bg-[#f2c94c] px-2.5 py-1.5 text-xs font-extrabold text-[#070b06] hover:brightness-105"
                          >
                            Lưu quyền
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingRoleByUid((prev) => {
                                const next = { ...prev };
                                delete next[member.uid];
                                return next;
                              })
                            }
                            className="rounded-lg bg-white/10 px-2 py-1.5 text-xs font-semibold text-[#cde0c8]"
                          >
                            Hủy
                          </button>
                        </>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs font-bold text-[#8bc53f]">
                      {member.role === 'admin'
                        ? 'Quản trị viên'
                        : member.role === 'dispatcher'
                        ? 'Tổng đài viên'
                        : 'Tài xế'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Immutable Security & Operations Audit Log (Admin only) */}
      {isAdmin && (
        <section className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-4 sm:p-5">
          <div className="flex items-center gap-2.5 border-b border-[#8bc53f]/15 pb-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8bc53f]/15 text-[#8bc53f]">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#eef5ea]">
                Nhật ký thao tác hệ thống (Audit Trail)
              </h2>
              <p className="text-xs text-[#9cb496]">
                Bản ghi không thể chỉnh sửa cho mọi lần xóa đơn, chốt sổ COD, duyệt hoặc đổi quyền
              </p>
            </div>
          </div>

          {auditLogs.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-[#070b06]/60 p-5 text-center text-xs text-[#7f977a]">
              Chưa có nhật ký thao tác nhạy cảm nào được ghi nhận.
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 text-[#9cb496]">
                    <th className="py-2 pr-3 font-semibold">Thời gian</th>
                    <th className="py-2 pr-3 font-semibold">Hành động</th>
                    <th className="py-2 pr-3 font-semibold">Chi tiết</th>
                    <th className="py-2 font-semibold">Người thực hiện</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-white/5">
                      <td className="py-2 pr-3 text-[#9cb496]">
                        {new Date(log.createdAtMs).toLocaleString('vi-VN', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2 pr-3 font-bold text-[#f2c94c]">
                        {AUDIT_ACTION_LABELS[log.action] ?? log.action}
                      </td>
                      <td className="py-2 pr-3 text-[#eef5ea]">{log.summary}</td>
                      <td className="py-2 text-[#8bc53f]">
                        {log.actorName} ({log.actorRole === 'admin' ? 'Admin' : 'Tổng đài'})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
