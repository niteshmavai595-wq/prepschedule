import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  syncing?: boolean;
  pendingCount?: number;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  syncing = false,
  pendingCount = 0,
}) => {
  const isOnline = useOnlineStatus();

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-full bg-amber-600/95 backdrop-blur-md border border-amber-300/40 px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg"
      >
        <span className="h-2 w-2 rounded-full bg-white animate-pulse shrink-0" />
        <span>
          📡 Offline Mode — Saved Locally
          {pendingCount > 0 ? ` (${pendingCount} queued)` : ''}
        </span>
      </div>
    );
  }

  if (syncing) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-full theme-surface backdrop-blur-md border border-accent/40 px-3 py-1.5 text-[11px] font-semibold theme-text shadow-md"
      >
        <span className="h-2 w-2 rounded-full bg-indigo-400 animate-ping shrink-0" />
        <span>🔄 Syncing Offline Changes...</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-1.5 rounded-full theme-surface/90 backdrop-blur-md border px-2.5 py-1 text-[11px] font-medium theme-text shadow-sm opacity-85 hover:opacity-100 transition-opacity"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
      <span>☁️ Synced</span>
    </div>
  );
};
