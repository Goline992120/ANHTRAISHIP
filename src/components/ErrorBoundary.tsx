import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error): void {
    console.error('Application boundary caught:', error.name || 'Error');
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#070b06] p-6 text-[#eef5ea]">
          <div className="w-full max-w-lg rounded-2xl border border-red-500/40 bg-[#111a10] p-6">
            <h1 className="text-lg font-extrabold text-red-300">
              Tổng đài tạm gặp sự cố kết nối
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#cde0c8]">
              Không thể tải hoặc đồng bộ dữ liệu lúc này. Vui lòng kiểm tra kết nối mạng, đăng nhập lại đúng tài khoản được cấp quyền hoặc tải lại ứng dụng.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-[#8bc53f] px-4 py-2 text-xs font-extrabold text-[#070b06] hover:brightness-105"
            >
              Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
