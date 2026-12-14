import { Instagram } from 'lucide-react';
import { FloatingCommunity } from '@/components/floating-community';
import { WhatsAppIcon, contactLabels } from '@/components/social-contact';
import { readContacts } from '@/lib/contacts/server';
import { displayPhone } from '@/lib/contacts/model';
import { AppInstall } from '@/components/app-install';
import { MobileNavigation } from '@/components/mobile-navigation';
import { presentation } from '@/lib/presentation';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import '@fontsource-variable/inter';
import '@fontsource-variable/noto-sans-devanagari';
import { LanguageSwitcher } from '@/components/language-switcher';
import { messages } from '@/lib/i18n';
import { requestLocale } from '@/lib/request-locale';
import { authMessages } from '@/lib/auth/messages';
import { readAccount } from '@/lib/auth/session';
import { mandiMessages } from '@/lib/mandi/messages';
import { seedMessages } from '@/lib/seeds/messages';
import { shopMessages } from '@/lib/shops/messages';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = messages[await requestLocale()];
  return {
    title: t.title,
    description: t.intro,
    appleWebApp: { capable: true, title: 'Khet Kahani', statusBarStyle: 'default' },
    icons: { apple: '/images/app-192.png' },
    other: { 'apple-mobile-web-app-capable': 'yes' },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [locale, account, contacts] = await Promise.all([requestLocale(), readAccount(), readContacts()]);
  const t = messages[locale];
  const auth = authMessages[locale];
  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main">{t.skip}</a>
        <header className="site-header">
          <div className="container header-inner">
            <Link className="brand" href="/">
              <Image src="/optimized/logo.86bef3ea75e0.webp" alt="" width={48} height={48} unoptimized />
              <span>{t.title}</span>
            </Link>
            <nav aria-label={t.navigation}>
              <Link href="/">{t.home}</Link>
              <Link href="/mandi">{mandiMessages[locale].title}</Link>
              <Link href="/seeds">{seedMessages[locale].title}</Link>
              <Link href="/shops">{shopMessages[locale].title}</Link>
              <Link href="/about">{t.about}</Link>
              <Link href="/contact">{t.contact}</Link>
              <Link href={account ? "/dashboard" : "/login"}>{account ? auth.dashboard : auth.login}</Link>
            </nav>
            <div className="flex flex-wrap gap-2"><LanguageSwitcher locale={locale} /><AppInstall locale={locale} /></div>
          </div>
        </header>
        <main id="main">{children}</main>
        <FloatingCommunity locale={locale} url={contacts.community_url} visible={contacts.floating} />
        <footer className="site-footer">
          <div className="container grid gap-3 pt-5 sm:grid-cols-2">
            <div className="flex flex-wrap gap-3">
              <a className="button button-outline" href={`tel:${contacts.founder_phone}`}>{t.founder} · <bdi>{displayPhone(contacts.founder_phone)}</bdi></a>
              <a className="button button-outline" href={`tel:${contacts.cofounder_phone}`}>{t.cofounder} · <bdi>{displayPhone(contacts.cofounder_phone)}</bdi></a>
            </div>
            <div className="flex flex-wrap gap-3 sm:justify-end">
              <a className="button button-outline" href={contacts.community_url} aria-label={contactLabels[locale].join} target="_blank" rel="noopener noreferrer"><WhatsAppIcon /></a>
              <a className="button button-outline" href={contacts.instagram_url} target="_blank" rel="noopener noreferrer"><Instagram size={18} aria-hidden="true" />@{contacts.instagram_username}</a>
            </div>
          </div>
          <div className="container footer-inner">
            <strong>{t.title}</strong>
            <span>{t.copyright}</span>
            <Link href="/contact">{t.contact}</Link>
            <Link href="/privacy">{presentation[locale].privacy}</Link>
            <Link href="/terms">{presentation[locale].terms}</Link>
            <Link href="/standards">{presentation[locale].guidelines}</Link>
            <Link href="/disclaimer">{presentation[locale].disclaimer}</Link>
          </div>
        </footer>
        <MobileNavigation locale={locale} signedIn={Boolean(account)} />
      </body>
    </html>
  );
}

