import Link from 'next/link';
import { requestLocale } from '@/lib/request-locale';
import { presentation } from '@/lib/presentation';

const content = {
  hi: [
    ['सटीक जानकारी दें', 'अपना नाम, स्थान, कीमत, उपलब्धता और दुकान की जानकारी सही रखें। किसी दूसरे व्यक्ति की पहचान का उपयोग न करें।'],
    ['सम्मानपूर्वक बातचीत करें', 'समीक्षा अपने अनुभव पर आधारित रखें। धमकी, अपमान, भेदभाव या बिना अनुमति निजी जानकारी प्रकाशित करने से बचें।'],
    ['तस्वीरें और सूचियाँ', 'अपनी या अधिकृत तस्वीरें साझा करें। स्पैम, धोखाधड़ी और अनुचित सामग्री को सूचीबद्ध न करें।'],
    ['समस्या की रिपोर्ट करें', 'किसान, दुकान, उत्पाद, बीज या समीक्षा के पास रिपोर्ट का विकल्प चुनें। प्रशासक रिपोर्ट की जाँच कर सकते हैं, सामग्री छिपा सकते हैं और खातों को निलंबित कर सकते हैं।'],
  ],
  en: [
    ['Keep information accurate', 'Keep your name, location, prices, availability, and storefront details current. Use only your own identity.'],
    ['Be respectful', 'Base reviews on your experience. Avoid threats, abuse, discrimination and sharing another person’s private information without permission.'],
    ['Photographs and listings', 'Share images you own or have permission to use. Keep spam, fraud and inappropriate content off the platform.'],
    ['Report a problem', 'Use Report on a profile, listing, product or review. Administrators can investigate reports, hide content and suspend accounts.'],
  ],
};

export default async function CommunityStandards() {
  const locale = await requestLocale();
  return <article className="container section">
    <h1>{presentation[locale].guidelines}</h1>
    <div className="mt-5 grid max-w-3xl gap-4">{content[locale].map(([heading, paragraph]) => <section key={heading} className="card">
      <h2>{heading}</h2><p className="mt-3">{paragraph}</p>
    </section>)}</div>
    <Link className="button button-outline mt-4" href="/terms">{presentation[locale].terms}</Link>
  </article>;
}
