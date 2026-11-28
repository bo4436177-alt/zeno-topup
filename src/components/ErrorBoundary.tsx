import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      let readableMessage = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && typeof parsed.error === 'string') {
          readableMessage = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'database'})`;
        }
      } catch {
        // Keep raw message if not JSON
      }

      return (
        <div className="min-h-screen bg-[#06080F] text-slate-100 flex items-center justify-center p-6">
          <div className="glass-card-elevated rounded-3xl p-8 max-w-md w-full text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-xl font-bold text-white">Something went wrong</h1>
              <p className="text-sm text-slate-300 leading-relaxed break-words">{readableMessage}</p>
            </div>
            <button
              onClick={this.handleReset}
              className="neon-glow-btn w-full py-3 px-5 rounded-xl font-medium text-sm text-white inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <RotateCcw className="w-4 h-4" />
              Reload ZENO TOPUP
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
