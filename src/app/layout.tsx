import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import '@fontsource-variable/inter';
import '@fontsource-variable/noto-sans-devanagari';
import { LanguageSwitcher } from '@/components/language-switcher';
import { messages } from '@/lib/i18n';
import { requestLocale } from '@/lib/request-locale';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = messages[await requestLocale()];
  return { title: t.title, description: t.intro };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await requestLocale();
  const t = messages[locale];
  return (
    <html lang={locale}>
      <body>
        <a className="skip-link" href="#main">{t.skip}</a>
        <header className="site-header">
          <div className="container header-inner">
            <Link className="brand" href="/">
              <Image src="/branding/logo.png" alt="" width={48} height={48} unoptimized />
              <span>{t.title}</span>
            </Link>
            <nav aria-label={t.navigation}>
              <Link href="/">{t.home}</Link>
              <Link href="/about">{t.about}</Link>
              <Link href="/contact">{t.contact}</Link>
            </nav>
            <LanguageSwitcher locale={locale} />
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="site-footer">
          <div className="container footer-inner">
            <strong>{t.title}</strong>
            <span>{t.copyright}</span>
            <Link href="/contact">{t.contact}</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}

