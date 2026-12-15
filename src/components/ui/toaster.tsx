'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AlertCircle, Bell, CheckCircle2, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToastVariant = 'success' | 'info' | 'error';

export type ToastItem = {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
};

type ToastInput = {
  title: string;
  description?: string;
  durationMs?: number;
};

type ToastContextValue = {
  toast: {
    success: (titleOrOpts: string | ToastInput, description?: string) => void;
    info: (titleOrOpts: string | ToastInput, description?: string) => void;
    error: (titleOrOpts: string | ToastInput, description?: string) => void;
  };
};

const ToastContext = createContext<ToastContextValue | null>(null);

const MAX_TOASTS = 3;
const DEFAULT_DURATION_MS = 4000;

function normalizeInput(
  titleOrOpts: string | ToastInput,
  description?: string
): Required<Pick<ToastInput, 'title'>> & Omit<ToastInput, 'title'> {
  if (typeof titleOrOpts === 'string') {
    return { title: titleOrOpts, description };
  }
  return titleOrOpts;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (variant: ToastVariant, titleOrOpts: string | ToastInput, description?: string) => {
      const { title, description: desc, durationMs } = normalizeInput(titleOrOpts, description);
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setToasts((prev) => [...prev.slice(-(MAX_TOASTS - 1)), { id, title, description: desc, variant }]);

      const timeout = setTimeout(() => {
        dismiss(id);
      }, durationMs ?? DEFAULT_DURATION_MS);
      timersRef.current.set(id, timeout);
    },
    [dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      toast: {
        success: (t, d) => push('success', t, d),
        info: (t, d) => push('info', t, d),
        error: (t, d) => push('error', t, d),
      },
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toaster toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

function Toaster({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 md:bottom-4"
    >
      {toasts.map((item) => {
        const Icon =
          item.variant === 'error'
            ? AlertCircle
            : item.variant === 'success'
              ? CheckCircle2
              : Bell;

        return (
          <div
            key={item.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-card/95 p-3 text-card-foreground shadow-lg backdrop-blur transition-all',
              item.variant === 'error' && 'border-destructive/40 bg-destructive/10 text-destructive',
              item.variant === 'success' && 'border-emerald-500/30',
              item.variant === 'info' && 'border-primary/30'
            )}
          >
            <Icon
              className={cn(
                'mt-0.5 size-4 shrink-0',
                item.variant === 'success' && 'text-emerald-600 dark:text-emerald-400',
                item.variant === 'info' && 'text-primary',
                item.variant === 'error' && 'text-destructive'
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold leading-tight">{item.title}</p>
              {item.description && (
                <p className="mt-0.5 text-[11px] text-muted-foreground leading-snug">
                  {item.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              aria-label="Dismiss notification"
              className="rounded-md p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
