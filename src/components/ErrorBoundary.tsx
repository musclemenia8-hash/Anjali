import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected boutique error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ANJALI JEWELS ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F3E9D9] text-[#34291F] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#F8F1E5] border border-[#B89A62]/50 rounded-2xl p-8 text-center space-y-4">
            <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#34291F]">
              ANJALI JEWELS
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#34291F]">
              Something Went Unexpectedly Wrong
            </h1>
            <p className="text-sm text-[#75685A] leading-relaxed">
              We apologize for the brief interruption. Please refresh the boutique to continue browsing.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-[#34291F] text-[#F8F1E5] text-xs font-semibold tracking-[0.2em] uppercase rounded-md hover:bg-[#241C14] cursor-pointer"
            >
              Reload Boutique
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
