import Link from 'next/link';
import { PasswordForm } from './password-form';
import { authMessages } from '@/lib/auth/messages';
import { passwordLabels } from '@/lib/auth/password-labels';
import { captchaReady, passwordService, recoveryReady } from '@/lib/auth/server-password';
import type { AccountRole, SignupRole } from '@/lib/auth/model';
import { requestLocale } from '@/lib/request-locale';

export async function AccessPage({ role, loginRole, next, changed = false, registered = false, deleted = false }: {
  role?: SignupRole; loginRole?: AccountRole; next?: string; changed?: boolean; registered?: boolean; deleted?: boolean;
}) {
  const locale = await requestLocale();
  const t = authMessages[locale];
  const labels = passwordLabels[locale];
  const ready = Boolean(passwordService()) && (!role || (captchaReady() && recoveryReady()));
  const loginTitle = locale === 'hi' ? 'आपका खेत कहानी खाता' : 'Your Khet Kahani account';
  const intro = locale === 'hi'
    ? 'किसान, दुकानदार और प्रशासक इसी सुरक्षित लॉग इन से अपने खाते में जा सकते हैं।'
    : 'Farmers, shopkeepers, and administrators use this one secure sign-in for their accounts.';

  return (
    <section className="container section auth-section">
      <div className="auth-shell">
        <aside className="auth-aside">
          <p className="eyebrow">{locale === 'hi' ? 'खेत कहानी · भरोसेमंद कृषि बाज़ार' : 'Khet Kahani · A trusted farm market'}</p>
          <h1>{role ? t[role] : loginTitle}</h1>
          <p>{role
            ? (locale === 'hi' ? 'अपनी जानकारी भरें और किसान समुदाय से जुड़ें।' : 'Add your details and join the farming community.')
            : intro}</p>
          <ul className="auth-benefits">
            <li><span>01</span>{locale === 'hi' ? 'बीज और फसल की सूची संभालें' : 'Manage seed and crop listings'}</li>
            <li><span>02</span>{locale === 'hi' ? 'दुकान और कृषि उत्पाद अपडेट करें' : 'Update your shop and farm products'}</li>
            <li><span>03</span>{locale === 'hi' ? 'मंडी भाव और वेबसाइट का प्रबंधन करें' : 'Manage mandi rates and the website'}</li>
          </ul>
        </aside>
        <div className="card auth-card">
          <div className="auth-card-heading">
            <p className="eyebrow">{locale === 'hi' ? 'सुरक्षित लॉग इन' : 'Secure sign in'}</p>
            <h2>{role ? labels.register : labels.login}</h2>
            <p className="muted">{role
              ? (locale === 'hi' ? 'पासवर्ड और सुरक्षा जाँच के साथ नया खाता बनाएँ।' : 'Create your account with a password and security check.')
              : (locale === 'hi' ? 'खाता प्रकार चुनें, फिर मोबाइल नंबर या प्रशासक आईडी से लॉग इन करें।' : 'Choose your account type, then sign in with your mobile number or admin ID.')}</p>
          </div>
          {changed && <p role="status" className="status-note">{labels.changed}</p>}
          {registered && <p role="status" className="status-note">{t.registrationSuccess}</p>}
          {deleted && <p role="status" className="status-note">{t.accountDeleted}</p>}
          {ready ? <PasswordForm key={loginRole ?? role ?? 'default'} locale={locale} role={role} loginRole={loginRole} next={next} /> : <p role="status" className="status-note">{labels.unavailable}</p>}
          <nav className="auth-links">
            {role && <Link className="underline" href="/login">{t.login}</Link>}
            {!role && <Link className="underline" href="/recover-account">{labels.recoverAccount}</Link>}
            {role !== 'farmer' && <Link className="underline" href="/register/farmer">{t.farmer}</Link>}
            {role !== 'shopkeeper' && <Link className="underline" href="/register/shopkeeper">{t.shopkeeper}</Link>}
          </nav>
        </div>
      </div>
    </section>
  );
}
