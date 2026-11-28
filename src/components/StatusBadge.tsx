import React from 'react';
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Language, OrderStatus } from '../types';
import { STATUS_LABELS } from '../i18n';

interface StatusBadgeProps {
  status: OrderStatus;
  lang: Language;
  compact?: boolean;
}

const STATUS_STYLES: Record<
  OrderStatus,
  { bg: string; text: string; border: string; Icon: React.FC<{ className?: string }> }
> = {
  Pending: {
    bg: 'bg-amber-500/12',
    text: 'text-amber-300',
    border: 'border-amber-500/30',
    Icon: Clock,
  },
  'Payment Submitted': {
    bg: 'bg-sky-500/12',
    text: 'text-sky-300',
    border: 'border-sky-500/30',
    Icon: FileCheck2,
  },
  'Payment Verified': {
    bg: 'bg-indigo-500/15',
    text: 'text-indigo-300',
    border: 'border-indigo-400/35',
    Icon: ShieldCheck,
  },
  Processing: {
    bg: 'bg-violet-500/15',
    text: 'text-violet-300',
    border: 'border-violet-400/35',
    Icon: Loader2,
  },
  Completed: {
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-300',
    border: 'border-emerald-400/35',
    Icon: CheckCircle2,
  },
  Cancelled: {
    bg: 'bg-rose-500/12',
    text: 'text-rose-300',
    border: 'border-rose-500/30',
    Icon: XCircle,
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, lang, compact }) => {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES.Pending;
  const Icon = cfg.Icon;
  const label = STATUS_LABELS[status]?.[lang] || status;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border font-medium whitespace-nowrap shrink-0 ${cfg.bg} ${cfg.text} ${cfg.border} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <Icon className={`w-3.5 h-3.5 shrink-0 ${status === 'Processing' ? 'animate-spin' : ''}`} />
      <span>{label}</span>
    </span>
  );
};
