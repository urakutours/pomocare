import { useState } from 'react';
import { X } from 'lucide-react';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { useI18n } from '@/contexts/I18nContext';
import { isAndroidPlatform, isNative } from '@/utils/platform';
import { analytics } from '@/services/analytics/AnalyticsService';
import { STORAGE_KEYS } from '@/config/constants';
import { CONSENT_KEY } from '@/components/layout/CookieBanner';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.pomocare.app';

export function InstallBanner() {
  const { isInstallable, promptInstall } = useInstallPrompt();
  const { t } = useI18n();
  const [dismissed, setDismissed] = useState(false);
  const [playDismissed, setPlayDismissed] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.playBannerDismissed) === '1';
    } catch {
      return false;
    }
  });

  // Android のブラウザでは PWA ではなく Play のネイティブアプリへ誘導する。
  // 画面オフ・kill 中に定刻でアラームが鳴るのは Android ネイティブだけ（CLAUDE.md § 8 の振る舞い表）。
  const promotePlayApp = !isNative() && isAndroidPlatform();

  // Cookie 同意バナーと同じ位置に出るため、そちらが片付くまでは出さない。
  // localStorage が使えない環境では Cookie バナー自体が出ないので、衝突しない = 表示してよい。
  const [cookieConsentPending] = useState(() => {
    try {
      return !localStorage.getItem(CONSENT_KEY);
    } catch {
      return false;
    }
  });

  const dismissPlay = () => {
    setPlayDismissed(true);
    try {
      localStorage.setItem(STORAGE_KEYS.playBannerDismissed, '1');
    } catch {
      // localStorage が使えない環境ではセッション中のみの非表示に留める
    }
  };

  if (promotePlayApp) {
    if (playDismissed || cookieConsentPending) return null;

    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[calc(100%-2rem)] flex items-center gap-3 bg-tiffany text-white pl-5 pr-3 py-2.5 rounded-lg shadow-lg">
        <a
          href={PLAY_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => analytics.track({ name: 'play_store_cta_clicked' })}
          className="min-w-0 flex-1 hover:underline"
        >
          <span className="block text-sm font-medium leading-tight">{t.getAndroidApp}</span>
          <span className="block text-xs text-white/80 leading-tight mt-0.5">
            {t.getAndroidAppReason}
          </span>
        </a>
        <button
          onClick={dismissPlay}
          className="flex-shrink-0 text-white/70 hover:text-white transition-colors"
          aria-label="Close"
        >
          <X size={15} />
        </button>
      </div>
    );
  }

  if (!isInstallable || dismissed) return null;

  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-tiffany text-white pl-5 pr-3 py-2.5 rounded-lg shadow-md z-50">
      <button
        onClick={promptInstall}
        className="text-sm font-medium hover:underline whitespace-nowrap"
      >
        {t.installApp}
      </button>
      <button
        onClick={() => setDismissed(true)}
        className="flex-shrink-0 text-white/70 hover:text-white transition-colors"
        aria-label="Close"
      >
        <X size={15} />
      </button>
    </div>
  );
}
