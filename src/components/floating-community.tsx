'use client';
import { usePathname } from 'next/navigation';
import { contactLabels, WhatsAppIcon } from './social-contact';
import type { Locale } from '@/lib/i18n';

export function FloatingCommunity({ url, locale, visible }: { url: string; locale: Locale; visible: boolean }) {
  const path = usePathname();
  if (!visible || /^\/(?:dashboard|admin|login|register)(?:\/|$)/.test(path)) return null;
  const label = contactLabels[locale].tooltip;
  return <div className="community-rail"><a className="floating-community social-green" href={url} target="_blank" rel="noopener noreferrer" title={label} aria-label={label}><WhatsAppIcon /></a></div>;
}
