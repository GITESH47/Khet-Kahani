'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Download, MoreHorizontal, Share, Smartphone, X } from 'lucide-react';
import { presentation } from '@/lib/presentation';
import type { Locale } from '@/lib/i18n';
import { isIosDevice, isIosSafari, isStandalone } from '@/lib/pwa/install-platform';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
type InstallEnvironment = 'browser' | 'ios-safari' | 'ios-other' | 'installed';

function getInstallEnvironment(): InstallEnvironment {
  const ios = isIosDevice(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
  if (isStandalone(
    window.matchMedia('(display-mode: standalone)').matches,
    (navigator as Navigator & { standalone?: boolean }).standalone,
  )) return 'installed';
  if (!ios) return 'browser';
  return isIosSafari(navigator.userAgent) ? 'ios-safari' : 'ios-other';
}

function subscribeInstallEnvironment(onChange: () => void) {
  const displayMode = window.matchMedia('(display-mode: standalone)');
  displayMode.addEventListener?.('change', onChange);
  window.addEventListener('pageshow', onChange);
  window.addEventListener('visibilitychange', onChange);
  return () => {
    displayMode.removeEventListener?.('change', onChange);
    window.removeEventListener('pageshow', onChange);
    window.removeEventListener('visibilitychange', onChange);
  };
}

export function AppInstall({ locale }: { locale: Locale }) {
  const [installer, setInstaller] = useState<InstallPrompt | null>(null);
  const [installedEvent, setInstalledEvent] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const environment = useSyncExternalStore(subscribeInstallEnvironment, getInstallEnvironment, () => 'browser');
  const isIos = environment === 'ios-safari' || environment === 'ios-other';
  const isSafari = environment === 'ios-safari';
  const installed = environment === 'installed' || installedEvent;

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      void navigator.serviceWorker.register('/service-worker.js').catch(() => {});
    }
    const offer = (event: Event) => {
      event.preventDefault();
      setInstaller(event as InstallPrompt);
    };
    const appInstalled = () => {
      setInstalledEvent(true);
      setGuideOpen(false);
      setInstaller(null);
    };
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', appInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', offer);
      window.removeEventListener('appinstalled', appInstalled);
    };
  }, []);

  useEffect(() => {
    if (!guideOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setGuideOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [guideOpen]);

  async function install() {
    if (isIos) {
      setGuideOpen(true);
      return;
    }
    if (!installer) return;
    try {
      await installer.prompt();
      const choice = await installer.userChoice;
      if (choice.outcome === 'accepted') setInstalledEvent(true);
    } finally {
      setInstaller(null);
    }
  }

  if (installed || (!isIos && !installer)) return null;

  return (
    <>
      <button className="button button-outline" type="button" onClick={install}>
        <Download size={18} aria-hidden="true" /> {presentation[locale].install}
      </button>
      {guideOpen && <div className="install-guide-backdrop" onClick={(event) => {
        if (event.target === event.currentTarget) setGuideOpen(false);
      }}>
        <section className="install-guide" role="dialog" aria-modal="true" aria-labelledby="install-guide-title">
          <header className="install-guide-header">
            <div className="install-guide-app-icon" aria-hidden="true"><Smartphone size={24} /></div>
            <div>
              <p className="eyebrow">Khet Kahani</p>
              <h2 id="install-guide-title">{locale === 'hi' ? 'होम स्क्रीन पर ऐप जोड़ें' : 'Add the app to your Home Screen'}</h2>
            </div>
            <button className="install-guide-close" type="button" autoFocus aria-label={locale === 'hi' ? 'बंद करें' : 'Close'} onClick={() => setGuideOpen(false)}>
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          {!isSafari && <p className="install-guide-note" role="note">
            {locale === 'hi'
              ? 'इस iOS ब्राउज़र में ऐप इंस्टॉल करने का विकल्प नहीं दिख रहा है। पेज का लिंक Safari में खोलें, फिर नीचे दिए तरीके का उपयोग करें।'
              : 'This iOS browser may not offer the install option. Open this page in Safari, then follow the steps below.'}
          </p>}
          <ol className="install-guide-steps">
            <li><span className="install-guide-step-icon"><Share size={20} aria-hidden="true" /></span><div>
              <strong>{locale === 'hi' ? 'Safari में वेबसाइट खोलें' : 'Open the website in Safari'}</strong>
              <p>{locale === 'hi' ? 'यदि आप दूसरे ब्राउज़र में हैं, तो वेबसाइट का लिंक Safari में खोलें।' : 'If you are in another browser, open this website’s link in Safari.'}</p>
            </div></li>
            <li><span className="install-guide-step-icon"><Share size={20} aria-hidden="true" /></span><div>
              <strong>{locale === 'hi' ? 'Share बटन दबाएँ' : 'Tap the Share button'}</strong>
              <p>{locale === 'hi' ? 'Safari में नीचे (या ऊपर) दिख रहे शेयर आइकन पर टैप करें।' : 'Tap the Share icon at the bottom (or top) of Safari.'}</p>
            </div></li>
            <li><span className="install-guide-step-icon"><MoreHorizontal size={20} aria-hidden="true" /></span><div>
              <strong>{locale === 'hi' ? 'Add to Home Screen चुनें' : 'Choose “Add to Home Screen”'}</strong>
              <p>{locale === 'hi' ? 'शेयर मेन्यू में विकल्प न दिखे तो सूची में नीचे स्क्रॉल करें।' : 'Scroll down in the Share menu if you do not see this option.'}</p>
            </div></li>
            <li><span className="install-guide-step-icon"><Download size={20} aria-hidden="true" /></span><div>
              <strong>{locale === 'hi' ? 'Add दबाएँ' : 'Tap “Add”'}</strong>
              <p>{locale === 'hi' ? '“Open as Web App” दिखे तो उसे चालू रखें। फिर Add दबाएँ।' : 'Leave “Open as Web App” on when available, then tap Add.'}</p>
            </div></li>
          </ol>
          <p className="install-guide-footer">{locale === 'hi'
            ? 'Khet Kahani अब आपकी Home Screen पर मिलेगा।'
            : 'Khet Kahani will now be available on your Home Screen.'}</p>
        </section>
      </div>}
    </>
  );
}
