import React, { useState } from 'react';
import { Download, Share2, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '@/hooks/usePWA';

export function PWAInstallButton({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  const { canPromptInstall, isIOS, isInstalled, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canPromptInstall) {
      await promptInstall();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          className ||
          `inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#8EAA91]/60 bg-[#E4F1E7] font-semibold text-[#214C38] hover:bg-[#d5ead9] transition-colors cursor-pointer ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
          }`
        }
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? 'Install App' : 'Install MD Nurse App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#29332D]/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install Maruti Dreamkits Nurse App"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#F8F7F1] border border-[#8EAA91]/40 shadow-2xl p-5 sm:p-6 text-[#29332D]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#E4F1E7] text-[#214C38] flex items-center justify-center shrink-0">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#214C38]">Install MD Nurse App</h3>
                  <p className="text-xs text-[#29332D]/70">Quick home-screen access on your phone</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-8 w-8 rounded-lg hover:bg-[#E4F1E7] flex items-center justify-center text-[#29332D]/70 cursor-pointer"
                aria-label="Close install guide"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-xl bg-white border border-[#8EAA91]/30 p-4 text-xs text-[#29332D]/85">
              {isIOS ? (
                <>
                  <p className="font-semibold text-[#214C38]">On iPhone / iPad (Safari):</p>
                  <ol className="list-decimal pl-4 space-y-1.5">
                    <li>
                      Tap the <Share2 className="inline h-3.5 w-3.5 mx-0.5 text-[#214C38]" /> <strong>Share</strong> icon in Safari’s bottom toolbar.
                    </li>
                    <li>
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </li>
                    <li>
                      Tap <strong>Add</strong> to launch MD Nurse like a mobile app.
                    </li>
                  </ol>
                </>
              ) : (
                <>
                  <p className="font-semibold text-[#214C38]">On Android / Chrome or Desktop Browser:</p>
                  <ol className="list-decimal pl-4 space-y-1.5">
                    <li>Open the browser menu (three dots) in the top corner.</li>
                    <li>
                      Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                    </li>
                    <li>Confirm to place the MD Nurse shortcut on your device.</li>
                  </ol>
                </>
              )}
              <p className="pt-2 border-t border-[#E4F1E7] text-[11px] text-[#29332D]/65">
                Privacy notice: For nurse and patient safety, private documents, care records, and login sessions are never stored for offline viewing.
              </p>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 rounded-xl bg-[#214C38] text-white text-xs font-semibold hover:bg-[#1a3d2d] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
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
        You are offline. Sensitive operations (sign-in, uploads, applications & patient care records) require an active internet connection.
      </span>
    </div>
  );
}
