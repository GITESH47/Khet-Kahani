'use client';

import { useEffect, useState } from 'react';
import type { Locale } from '@/lib/i18n';

export function ArithmeticCaptcha({ locale, revision }: { locale: Locale; revision: number }) {
  const [state, setState] = useState<{ revision: number; prompt: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/captcha?format=text&n=${revision}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => response.ok ? response.json() : null)
      .then((value) => { if (typeof value?.prompt === 'string') setState({ revision, prompt: value.prompt }); })
      .catch(() => {});
    return () => controller.abort();
  }, [revision]);
  const prompt = state?.revision === revision ? state.prompt : null;
  return <div className="grid gap-2">
    <p className="font-bold" data-testid="arithmetic-captcha" aria-live="polite">
      {prompt ? <bdi>{prompt}</bdi> : (locale === 'hi' ? 'सुरक्षा सवाल लोड हो रहा है…' : 'Loading the security question…')}
    </p>
    <label className="grid gap-1">{locale === 'hi' ? 'सुरक्षा सवाल का उत्तर' : 'Answer to the security question'}
      <input className="field" name="captcha" inputMode="numeric" autoComplete="off" maxLength={2} pattern="[0-9]{1,2}" required />
    </label>
  </div>;
}
