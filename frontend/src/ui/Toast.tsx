"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

export type ToastTone = "info" | "success" | "warning" | "danger";

export interface ToastProps {
  message: string;
  tone?: ToastTone;
  onDismiss?: () => void;
}

export interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void;
}

export interface ToastProviderProps {
  children: ReactNode;
}

interface ToastEntry {
  id: number;
  message: string;
  tone: ToastTone;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function Toast({ message, tone = "info", onDismiss }: ToastProps) {
  return (
    <div className={["ui-toast", `ui-toast--${tone}`].join(" ")}>
      <p className="ui-toast__message">{message}</p>
      {onDismiss ? (
        <button
          type="button"
          className="ui-toast__dismiss"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          Dismiss
        </button>
      ) : null}
    </div>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return context;
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [entries, setEntries] = useState<ToastEntry[]>([]);
  const nextId = useRef(0);

  const notify = useCallback((message: string, tone: ToastTone = "info") => {
    nextId.current += 1;
    const id = nextId.current;
    setEntries((current) => [...current.slice(-3), { id, message, tone }]);
  }, []);

  const dismiss = useCallback((id: number) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const value = useMemo<ToastContextValue>(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="ui-toast-region" role="status" aria-live="polite" aria-atomic="false">
        {entries.map((entry) => (
          <Toast
            key={entry.id}
            message={entry.message}
            tone={entry.tone}
            onDismiss={() => dismiss(entry.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export default ToastProvider;
