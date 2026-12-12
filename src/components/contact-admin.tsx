'use client';
import { useActionState } from 'react';
import { saveContacts } from '@/app/dashboard/admin/actions';
import { contactFields, type Contacts } from '@/lib/contacts/model';
import type { Locale } from '@/lib/i18n';

const names = {
  founder_phone: ['संस्थापक का मोबाइल', 'Founder phone'], cofounder_phone: ['सह-संस्थापक का मोबाइल', 'Co-founder phone'],
  founder_whatsapp: ['संस्थापक का WhatsApp', 'Founder WhatsApp'], cofounder_whatsapp: ['सह-संस्थापक का WhatsApp', 'Co-founder WhatsApp'],
  community_url: ['WhatsApp आमंत्रण URL', 'WhatsApp invitation URL'], instagram_url: ['Instagram प्रोफ़ाइल URL', 'Instagram profile URL'],
  instagram_username: ['Instagram यूज़रनेम', 'Instagram username'], heading_hi: ['हिंदी शीर्षक', 'Hindi heading'], heading_en: ['अंग्रेज़ी शीर्षक', 'English heading'],
  description_hi: ['हिंदी विवरण', 'Hindi description'], description_en: ['अंग्रेज़ी विवरण', 'English description'],
};

export function ContactAdmin({ locale, values }: { locale: Locale; values: Contacts }) {
  const [status, action, pending] = useActionState(saveContacts, '');
  const hi = locale === 'hi';
  return <form action={action} className="card grid gap-3">
    <h2>{hi ? 'संपर्क और समुदाय सेटिंग' : 'Contact and community settings'}</h2>
    <div className="grid gap-3 sm:grid-cols-2">{contactFields.map((field) => <label key={field} className="grid gap-1">
      {names[field][hi ? 0 : 1]}
      {field.startsWith('description') ? <textarea className="field" name={field} defaultValue={values[field]} required maxLength={450} /> :
        <input className="field" name={field} defaultValue={values[field]} required maxLength={180} type={field.endsWith('_url') ? 'url' : field.endsWith('_phone') || field.endsWith('_whatsapp') ? 'tel' : 'text'} />}
    </label>)}</div>
    <label className="flex items-center gap-2"><input name="floating" type="checkbox" defaultChecked={values.floating} />{hi ? 'फ़्लोटिंग WhatsApp बटन दिखाएँ' : 'Show floating WhatsApp button'}</label>
    <button className="button button-accent justify-self-start" disabled={pending}>{hi ? 'सहेजें' : 'Save contacts'}</button>
    {status && <p role="status">{status === 'saved' ? (hi ? 'सहेजा गया।' : 'Contacts saved.') : (hi ? 'नंबर और लिंक जाँचें।' : 'Check the phone numbers and links, then try again.')}</p>}
  </form>;
}
