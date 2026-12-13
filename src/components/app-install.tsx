'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { presentation } from '@/lib/presentation';
import type { Locale } from '@/lib/i18n';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

export function AppInstall({ locale }: { locale: Locale }) {
  const [installer, setInstaller] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      void navigator.serviceWorker.register('/service-worker.js').catch(() => {});
    }
    const offer = (event: Event) => {
      event.preventDefault();
      setInstaller(event as InstallPrompt);
    };
    const installed = () => setInstaller(null);
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('beforeinstallprompt', offer);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);

  if (!installer) return null;
  return (
    <button className="button button-outline" type="button" onClick={async () => {
      try { await installer.prompt(); await installer.userChoice; }
      finally { setInstaller(null); }
    }}>
      <Download size={18} aria-hidden="true" /> {presentation[locale].install}
    </button>
  );
}
