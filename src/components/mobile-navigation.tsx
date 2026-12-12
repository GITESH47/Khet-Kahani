'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ClipboardList, Home, Sprout, Store, UserRound } from 'lucide-react';
import { messages, type Locale } from '@/lib/i18n';
import { presentation } from '@/lib/presentation';

export function MobileNavigation({ locale, signedIn }: { locale: Locale; signedIn: boolean }) {
  const t = presentation[locale];
  const path = usePathname();
  const links = [
    { href: '/', text: messages[locale].home, Icon: Home },
    { href: '/mandi', text: t.mandiShort, Icon: ClipboardList },
    { href: '/seeds', text: t.seedShort, Icon: Sprout },
    { href: '/shops', text: t.shopShort, Icon: Store },
    { href: signedIn ? '/dashboard' : '/login', text: t.account, Icon: UserRound },
  ];
  return (
    <nav aria-label={t.homeNav} className="mobile-nav">
      {links.map(({ href, text, Icon }) => {
        const active = path === href || (href !== '/' && path.startsWith(`${href}/`));
        return <Link href={href} key={href} aria-current={active ? 'page' : undefined}>
          <Icon size={19} aria-hidden="true" /><span>{text}</span>
        </Link>;
      })}
    </nav>
  );
}
