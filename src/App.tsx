import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { HomeView } from './components/HomeView';
import { GamesView } from './components/GamesView';
import { VpnServicesView } from './components/VpnServicesView';
import { WalletView } from './components/WalletView';
import { OrdersView } from './components/OrdersView';
import { MessagesView } from './components/MessagesView';
import { ProfileView } from './components/ProfileView';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthCard } from './components/AuthCard';
import { t } from './i18n';

const MainShell: React.FC = () => {
  const {
    lang,
    activeTab,
    toasts,
    dismissToast,
    confirmDialog,
    closeConfirm,
    authModalOpen,
    setAuthModalOpen,
  } = useApp();

  return (
    <div className="min-h-screen cyber-bg-grid text-slate-100 flex flex-col relative overflow-x-hidden">
      {/* Subtle atmospheric electric-blue & cyan cyber glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-40 -left-32 w-96 h-96 rounded-full bg-blue-600/20 blur-[120px]" />
        <div className="absolute top-1/3 -right-32 w-96 h-96 rounded-full bg-cyan-500/12 blur-[120px]" />
      </div>

      <Header />

      <main className="relative flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-24 lg:pb-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'home' && <HomeView />}
            {activeTab === 'game' && <GamesView />}
            {activeTab === 'vpn' && <VpnServicesView />}
            {activeTab === 'topup' && <WalletView />}
            {activeTab === 'orders' && <OrdersView />}
            {activeTab === 'messages' && <MessagesView />}
            {activeTab === 'profile' && <ProfileView />}
            {activeTab === 'admin' && <AdminDashboard />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="relative z-10 hidden lg:block border-t border-sky-400/15 py-6 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <span>ZENO TOPUP · {t(lang, 'brandSubtitle')}</span>
          <span>KPay · WavePay · AYA Pay</span>
        </div>
      </footer>

      <BottomNav />

      {/* Toast Stack */}
      <div className="fixed top-16 right-4 z-[90] space-y-2 max-w-sm w-full pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto glass-card-elevated rounded-2xl px-4 py-3 flex items-start gap-3 border shadow-xl ${
                toast.type === 'success'
                  ? 'border-emerald-500/40'
                  : toast.type === 'error'
                  ? 'border-rose-500/40'
                  : 'border-blue-500/40'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              )}
              <p className="text-xs sm:text-sm text-slate-100 flex-1">{toast.text}</p>
              <button
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Auth Modal (Email/Phone + Password Login, Sign Up, Admin) */}
      {authModalOpen && (
        <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card-elevated rounded-3xl max-w-md w-full p-6 relative max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setAuthModalOpen(false)}
              aria-label="Close login modal"
              className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <AuthCard compact onSuccess={() => setAuthModalOpen(false)} />
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card-elevated rounded-3xl max-w-sm w-full p-6 space-y-5">
            <div className="space-y-2">
              <h3 className="font-display text-lg font-bold text-white">
                {confirmDialog.title}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">{confirmDialog.message}</p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                onClick={closeConfirm}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                {confirmDialog.cancelLabel || t(lang, 'cancelAction')}
              </button>
              <button
                onClick={async () => {
                  await confirmDialog.onConfirm();
                  closeConfirm();
                }}
                className="neon-glow-btn px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              >
                {confirmDialog.confirmLabel || t(lang, 'confirmAction')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
