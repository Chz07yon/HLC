import { useEffect, useState } from 'react';

interface ToastProps {
  message: string;
  duration?: number;
}

export function Toast({ message, duration = 4000 }: ToastProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), duration);
    return () => clearTimeout(timer);
  }, [duration]);

  if (!visible) return null;

  return (
    <div
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-lg bg-red-900/90 border border-red-600/50 text-white text-sm shadow-glow-accent animate-slide-in-bottom"
      role="alert"
    >
      {message}
    </div>
  );
}