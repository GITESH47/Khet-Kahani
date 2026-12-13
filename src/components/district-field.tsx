import { useId } from 'react';
import type { Locale } from '@/lib/i18n';
import { districts } from '@/lib/locations';

export function DistrictField({ locale, label, value, required }: {
  locale: Locale; label: string; value?: string | null; required?: boolean;
}) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <label htmlFor={id}>{label}</label>
      <select className="field" name="district" id={id} defaultValue={value || ''} required={required}>
        <option value="">{label}</option>
        {value && !districts.some(({ en }) => en === value) && <option value={value}>{value}</option>}
        {districts.map((district) => <option key={district.en} value={district.en}>{district[locale]}</option>)}
      </select>
    </div>
  );
}
