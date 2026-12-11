import { Languages } from 'lucide-react';
import { changeLanguage } from '@/app/actions';
import type { Locale } from '@/lib/i18n';

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const next = locale === 'hi' ? 'en' : 'hi';
  return (
    <form action={changeLanguage}>
      <button className="button button-outline" name="locale" value={next}>
        <Languages size={18} aria-hidden="true" />
        <span lang={next}>{next === 'en' ? 'English' : 'हिन्दी'}</span>
      </button>
    </form>
  );
}

