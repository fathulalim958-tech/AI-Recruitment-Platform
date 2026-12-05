import React, { StrictMode, Component } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import App from './App.jsx';

class RootErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    console.error('Root UI Error:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-page)] text-[var(--text-primary)]">
          <div className="max-w-lg w-full p-6 rounded-2xl border border-[var(--color-danger-border)] bg-[var(--bg-surface)] space-y-3">
            <h2 className="text-lg font-bold text-[var(--color-danger)] m-0">Terjadi Kesalahan Aplikasi</h2>
            <p className="text-sm text-[var(--text-secondary)] m-0">
              {this.state.error?.message || 'Terjadi kesalahan yang tidak terduga saat memuat tampilan.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-primary"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </StrictMode>
);
