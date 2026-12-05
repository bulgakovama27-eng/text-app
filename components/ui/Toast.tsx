"use client";

import { Check } from "lucide-react";
import { useEffect, useRef } from "react";

interface ToastProps {
  message: string;
  onDone: () => void;
}

export function Toast({ message, onDone }: ToastProps) {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  // Таймер зависит только от текста: перерисовка родителя не продлевает показ.
  useEffect(() => {
    const timer = window.setTimeout(() => onDoneRef.current(), 2000);
    return () => window.clearTimeout(timer);
  }, [message]);

  return (
    <div className="toast" role="status" aria-live="polite">
      <Check size={16} strokeWidth={2} aria-hidden="true" />
      {message}
    </div>
  );
}
