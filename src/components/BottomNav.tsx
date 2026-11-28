import React from 'react';
import { Home, MessageSquare, ReceiptText, User, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n';

export const BottomNav: React.FC = () => {
  const { lang, activeTab, setActiveTab, unreadCount } = useApp();

  const isTopup = activeTab === 'topup';

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#07122D]/95 backdrop-blur-xl border-t border-sky-400/25 pb-safe shadow-[0_-8px_28px_rgba(3,8,24,0.75)]"
    >
      <div className="grid grid-cols-5 h-16 items-center max-w-lg mx-auto px-1">
        {/* 1. Home */}
        <button
          onClick={() => setActiveTab('home')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
            activeTab === 'home' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <div
            className={`px-3 py-1 rounded-xl transition-colors ${
              activeTab === 'home' ? 'bg-blue-600/35 text-sky-300 border border-sky-400/30' : ''
            }`}
          >
            <Home className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap truncate max-w-[64px]">
            {t(lang, 'navHome')}
          </span>
        </button>

        {/* 2. Orders */}
        <button
          onClick={() => setActiveTab('orders')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
            activeTab === 'orders' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <div
            className={`px-3 py-1 rounded-xl transition-colors ${
              activeTab === 'orders' ? 'bg-blue-600/35 text-sky-300 border border-sky-400/30' : ''
            }`}
          >
            <ReceiptText className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap truncate max-w-[64px]">
            {t(lang, 'navOrders')}
          </span>
        </button>

        {/* 3. Center Raised Hexagon: Top Up (ငွေဖြည့်မည်) */}
        <button
          onClick={() => setActiveTab('topup')}
          aria-label={t(lang, 'navTopup')}
          className="flex flex-col items-center justify-end relative -mt-6 cursor-pointer group"
        >
          <div
            className={`hex-btn w-14 h-14 flex items-center justify-center transition-transform group-active:scale-95 ${
              isTopup
                ? 'bg-gradient-to-b from-sky-300 via-blue-500 to-blue-700 shadow-[0_0_24px_rgba(56,189,248,0.85)]'
                : 'bg-gradient-to-b from-sky-400 via-blue-600 to-indigo-700 shadow-[0_0_18px_rgba(37,99,235,0.65)]'
            }`}
          >
            <div className="hex-btn w-[50px] h-[50px] bg-gradient-to-b from-[#1D4ED8] to-[#0F2A6B] flex flex-col items-center justify-center border border-sky-300/40">
              <Wallet className="w-5 h-5 text-white" />
            </div>
          </div>
          <span
            className={`text-[10px] font-semibold tracking-tight whitespace-nowrap mt-0.5 ${
              isTopup ? 'text-sky-300' : 'text-slate-200'
            }`}
          >
            {t(lang, 'navTopup')}
          </span>
        </button>

        {/* 4. Messages */}
        <button
          onClick={() => setActiveTab('messages')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors relative cursor-pointer ${
            activeTab === 'messages' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <div
            className={`relative px-3 py-1 rounded-xl transition-colors ${
              activeTab === 'messages' ? 'bg-blue-600/35 text-sky-300 border border-sky-400/30' : ''
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-emerald-500 text-[9px] font-bold text-white flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap truncate max-w-[64px]">
            {t(lang, 'navMessages')}
          </span>
        </button>

        {/* 5. Account / Profile */}
        <button
          onClick={() => setActiveTab('profile')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
            activeTab === 'profile' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <div
            className={`px-3 py-1 rounded-xl transition-colors ${
              activeTab === 'profile' ? 'bg-blue-600/35 text-sky-300 border border-sky-400/30' : ''
            }`}
          >
            <User className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap truncate max-w-[64px]">
            {t(lang, 'navProfile')}
          </span>
        </button>
      </div>
    </nav>
  );
};
