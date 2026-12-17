import React, { useState } from 'react';
import { LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { AccessRequest } from '../types/shiper';
import { BRAND_CONTACTS, isValidPhoneFormat, sanitizePhoneInput } from '../utils/pricing';

interface AccessGatePanelProps {
  isSignedIn: boolean;
  userEmail: string;
  userName: string;
  existingRequest: AccessRequest | null;
  onSignInGoogle: () => Promise<void>;
  onSubmitAccessRequest: (payload: {
    displayName: string;
    requestedRole: 'driver' | 'dispatcher';
    vehicleLabel: string;
    phone: string;
    note: string;
  }) => Promise<void>;
}

export const AccessGatePanel: React.FC<AccessGatePanelProps> = ({
  isSignedIn,
  userEmail,
  userName,
  existingRequest,
  onSignInGoogle,
  onSubmitAccessRequest,
}) => {
  const [displayName, setDisplayName] = useState(userName || '');
  const [requestedRole, setRequestedRole] = useState<'driver' | 'dispatcher'>('driver');
  const [vehicleLabel, setVehicleLabel] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isSignedIn) {
    return (
      <section className="rounded-2xl border border-[#8bc53f]/30 bg-[#111a10] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8bc53f]/15 text-[#8bc53f]">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-extrabold text-[#eef5ea]">
          Đăng nhập Tổng đài {BRAND_CONTACTS.brandName}
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#9cb496]">
          Đăng nhập bằng tài khoản Google đã xác thực để đồng bộ đơn hàng theo thời gian thực, gán cuốc cho tài xế, cập nhật trạng thái giao và chốt sổ COD cuối ngày.
        </p>
        <button
          type="button"
          onClick={() => void onSignInGoogle()}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#8bc53f] px-5 py-2.5 text-xs font-extrabold text-[#070b06] transition hover:brightness-105"
        >
          <LogIn className="h-4 w-4" />
          Đăng nhập bằng Google
        </button>
      </section>
    );
  }

  if (existingRequest) {
    return (
      <section className="rounded-2xl border border-[#f2c94c]/35 bg-[#111a10] p-6">
        <h2 className="text-base font-extrabold text-[#f2c94c]">
          {existingRequest.status === 'pending'
            ? 'Yêu cầu gia nhập Tổng đài đang chờ duyệt'
            : existingRequest.status === 'rejected'
            ? 'Yêu cầu gia nhập chưa được chấp thuận'
            : 'Tài khoản đã được duyệt'}
        </h2>
        <p className="mt-1.5 text-xs text-[#cde0c8]">
          Tài khoản <strong>{userEmail}</strong> đã gửi đăng ký vai trò{' '}
          <strong>{existingRequest.requestedRole === 'driver' ? 'Tài xế' : 'Tổng đài viên'}</strong>.
          Vui lòng báo Quản trị viên duyệt quyền trong mục Đối soát COD &amp; Nhân sự.
        </p>
      </section>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanName = displayName.trim();
    const cleanPhone = phone.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setFormError('Vui lòng nhập họ tên hiển thị từ 2 đến 80 ký tự.');
      return;
    }
    if (!isValidPhoneFormat(cleanPhone, true)) {
      setFormError('Vui lòng nhập số điện thoại liên hệ hợp lệ (8–15 chữ số).');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitAccessRequest({
        displayName: cleanName.slice(0, 80),
        requestedRole,
        vehicleLabel: vehicleLabel.trim().slice(0, 60),
        phone: cleanPhone.slice(0, 24),
        note: note.trim().slice(0, 200),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#8bc53f]/30 bg-[#111a10] p-5">
      <div className="flex items-center gap-2.5 border-b border-[#8bc53f]/15 pb-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8bc53f]/15 text-[#8bc53f]">
          <UserPlus className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#eef5ea]">
            Đăng ký gia nhập đội ngũ Tổng đài
          </h2>
          <p className="text-xs text-[#9cb496]">
            Tài khoản {userEmail} chưa được cấp quyền nhân sự. Gửi yêu cầu để Quản trị viên kích hoạt.
          </p>
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          type="text"
          required
          maxLength={80}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Họ tên hiển thị (VD: Anh Minh Shipper)..."
          className="rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
        />
        <select
          aria-label="Vai trò đăng ký"
          value={requestedRole}
          onChange={(e) => setRequestedRole(e.target.value as 'driver' | 'dispatcher')}
          className="rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs font-semibold text-[#eef5ea] focus:border-[#8bc53f] focus:outline-none"
        >
          <option value="driver">Đăng ký làm Tài xế giao hàng</option>
          <option value="dispatcher">Đăng ký làm Tổng đài viên điều phối</option>
        </select>
        <input
          type="tel"
          required
          maxLength={24}
          value={phone}
          onChange={(e) => setPhone(sanitizePhoneInput(e.target.value, 24))}
          placeholder="Số điện thoại liên hệ *"
          className="rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
        />
        <input
          type="text"
          maxLength={60}
          value={vehicleLabel}
          onChange={(e) => setVehicleLabel(e.target.value)}
          placeholder="Biển số xe / Loại xe (VD: 68-B1 123.45 Wave)..."
          className="rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
        />
        <input
          type="text"
          maxLength={200}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ghi chú thêm (khu vực Rạch Giá thường chạy)..."
          className="rounded-xl border border-white/15 bg-[#070b06] px-3 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none sm:col-span-2"
        />
        {formError && (
          <p className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200 sm:col-span-2">
            {formError}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-[#8bc53f] px-4 py-2.5 text-xs font-extrabold text-[#070b06] transition hover:brightness-105 disabled:opacity-60 sm:col-span-2"
        >
          {submitting ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu kích hoạt quyền'}
        </button>
      </form>
    </section>
  );
};
