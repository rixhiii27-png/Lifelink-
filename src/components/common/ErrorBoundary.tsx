import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected application error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('LifeLink ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && parsed.operationType) {
          friendly = `Database access error during ${parsed.operationType} on "${parsed.path ?? 'resource'}": ${parsed.error}`;
        }
      } catch {
        // plain string message
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0B090A] px-4 text-white">
          <div className="w-full max-w-lg rounded-xl border border-[#E5383B]/40 bg-[#161A1D] p-6">
            <div className="flex items-center gap-2.5 text-[#E5383B]">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="font-display text-lg font-semibold text-white">Something went wrong</h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#D3D3D3]">{friendly}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#BA181B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#E5383B]"
            >
              <RotateCcw className="h-4 w-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
