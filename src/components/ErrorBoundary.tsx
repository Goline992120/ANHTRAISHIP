import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Đã xảy ra lỗi hệ thống ngoài ý muốn.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info);
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      let friendlyMsg = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as { error?: string; path?: string };
        if (parsed.error) {
          friendlyMsg = `Lỗi dữ liệu (${parsed.path || 'Firestore'}): ${parsed.error}`;
        }
      } catch {
        // keep raw message
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#070b06] p-6 text-[#eef5ea]">
          <div className="w-full max-w-lg rounded-2xl border border-red-500/40 bg-[#111a10] p-6">
            <h1 className="text-lg font-extrabold text-red-300">
              Tổng đài tạm gặp sự cố kết nối
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#cde0c8]">{friendlyMsg}</p>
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
