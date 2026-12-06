'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import { X } from 'lucide-react';
import {
  SeverityCriticalIcon,
  SeverityWarningIcon,
  SeverityInfoIcon,
  SeverityPassIcon,
} from '@/components/icons/SeverityIcons';

export type ToastType = 'success' | 'warning' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastContextValue {
  toast: (toast: Omit<ToastItem, 'id'>) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (item: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const newToast: ToastItem = { ...item, id };
      setToasts((prev) => [...prev, newToast]);
      setTimeout(() => removeToast(id), 5000);
    },
    [removeToast]
  );

  const success = useCallback((title: string, message?: string) => addToast({ type: 'success', title, message }), [addToast]);
  const error = useCallback((title: string, message?: string) => addToast({ type: 'error', title, message }), [addToast]);
  const warning = useCallback((title: string, message?: string) => addToast({ type: 'warning', title, message }), [addToast]);
  const info = useCallback((title: string, message?: string) => addToast({ type: 'info', title, message }), [addToast]);

  return (
    <ToastContext.Provider value={{ toast: addToast, success, error, warning, info }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none p-4"
      >
        {toasts.map((t) => {
          const config = {
            success: {
              icon: <SeverityPassIcon size={18} className="text-[var(--pass)]" />,
              border: 'border-[var(--pass-border)] bg-[var(--surface-1)]',
            },
            warning: {
              icon: <SeverityWarningIcon size={18} className="text-[var(--warning)]" />,
              border: 'border-[var(--warning-border)] bg-[var(--surface-1)]',
            },
            error: {
              icon: <SeverityCriticalIcon size={18} className="text-[var(--critical)]" />,
              border: 'border-[var(--critical-border)] bg-[var(--surface-1)]',
            },
            info: {
              icon: <SeverityInfoIcon size={18} className="text-[var(--info)]" />,
              border: 'border-[var(--info-border)] bg-[var(--surface-1)]',
            },
          }[t.type];

          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto p-3.5 rounded-[6px] border ${config.border} shadow-[var(--shadow-popover)] flex items-start gap-3`}
            >
              {config.icon}
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-[var(--text-1)]">{t.title}</p>
                {t.message && <p className="text-[12px] text-[var(--text-2)] mt-0.5 leading-relaxed">{t.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                aria-label="Dismiss notification"
                className="min-h-[44px] min-w-[44px] -m-2 inline-flex items-center justify-center text-[var(--text-2)] hover:text-[var(--text-1)] rounded-[4px]"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
