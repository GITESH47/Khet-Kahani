export const localeCookie = 'khet-kahani-language';
export type Locale = 'hi' | 'en';

export function resolveLocale(value: string | undefined): Locale {
  return value === 'en' ? 'en' : 'hi';
}

export const messages = {
  hi: {
    title: 'खेत कहानी', home: 'होम', about: 'हमारे बारे में', contact: 'संपर्क', skip: 'मुख्य सामग्री पर जाएँ',
    tagline: 'किसान से किसान तक, खेती की हर जरूरत एक साथ।',
    headline: 'खेती की हर जरूरत, अब एक ही जगह।',
    intro: 'मध्य प्रदेश के किसानों और कृषि दुकानदारों के लिए एक साझा मंच।',
    explore: 'खेती की जानकारी', mandi: 'मंडी भाव', seeds: 'बीज बाज़ार', shops: 'कृषि दवाई की दुकानें',
    mandiText: 'मंडियों के दैनिक भाव की तस्वीरें।',
    seedText: 'किसानों से सीधे बीज की जानकारी।',
    shopText: 'अपने क्षेत्र की कृषि दवाई की दुकानों की जानकारी।',
    status: 'ये सेवाएँ अभी तैयार हो रही हैं।',
    mission: 'खेत कहानी का उद्देश्य किसानों को मंडी भाव की जानकारी देना और उन्हें बीज विक्रेताओं व स्थानीय कृषि दुकानदारों से सीधे जोड़ना है।',
    founder: 'संस्थापक', cofounder: 'सह-संस्थापक',
    contactText: 'खेत कहानी से Instagram पर जुड़ें।', instagram: 'Instagram पर खेत कहानी',
    copyright: 'मध्य प्रदेश के किसानों के लिए', navigation: 'मुख्य नेविगेशन',
  },
  en: {
    title: 'Khet Kahani', home: 'Home', about: 'About Us', contact: 'Contact', skip: 'Skip to main content',
    tagline: 'Connecting Farmers, Growing Together.',
    headline: 'Everything Your Farm Needs, In One Place.',
    intro: 'A shared platform for farmers and agricultural shopkeepers in Madhya Pradesh.',
    explore: 'Explore by service', mandi: 'Mandi Bhav', seeds: 'Beej Bazaar', shops: 'Krishi Dawai Shops',
    mandiText: 'Daily photographs of mandi rate boards.',
    seedText: 'Discover seeds listed directly by farmers.',
    shopText: 'Find agricultural medicine shops in your area.',
    status: 'These services are in development.',
    mission: 'Khet Kahani helps farmers find mandi rates and connect directly with seed sellers and local agricultural shopkeepers.',
    founder: 'Founder', cofounder: 'Co-Founder',
    contactText: 'Connect with Khet Kahani on Instagram.', instagram: 'Khet Kahani on Instagram',
    copyright: 'For farmers in Madhya Pradesh', navigation: 'Main navigation',
  },
} satisfies Record<Locale, Record<string, string>>;

