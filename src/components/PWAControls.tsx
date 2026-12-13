import { Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/usePWA';

export function PWAInstallButton({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={
        className ||
        `inline-flex items-center justify-center gap-1.5 rounded-full border border-[#DCE6DE] bg-[#F8F7F1] font-medium text-[#4C5D53] ${
          compact ? 'px-3 py-1 text-xs' : 'px-3.5 py-1.5 text-xs'
        }`
      }
    >
      <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#214C38]" />
      <span>Mobile App · Coming Soon</span>
    </span>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 bg-amber-900 text-amber-50 px-3 py-2 text-xs flex items-center justify-center gap-2 text-center shadow-sm"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>
        You are offline. Sensitive operations (sign-in, uploads, applications &amp; patient care records) require an active internet connection.
      </span>
    </div>
  );
}
