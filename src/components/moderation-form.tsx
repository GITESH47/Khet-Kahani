'use client';

import { useActionState } from 'react';
import { moderate } from '@/app/dashboard/admin/actions';
import { adminMessages } from '@/lib/administration/messages';
import type { Locale } from '@/lib/i18n';
import type { TargetKind } from '@/lib/engagement/model';

type Operation = 'suspend' | 'restore' | 'dismiss' | 'resolve' | 'hide' | 'unhide';

export function ModerationForm({ locale, kind, target, operations }: {
  locale: Locale; kind?: TargetKind | 'account' | 'report'; target?: string; operations: Operation[];
}) {
  const t = adminMessages[locale];
  const [status, action, pending] = useActionState(moderate, '');
  return (
    <form action={action} className="grid gap-2">
      {kind ? <input type="hidden" name="kind" value={kind} /> : (
        <label>{t.actions}<select className="field" name="kind">
          {(['farmer', 'seed', 'shop', 'product', 'review'] as const).map((item) => <option key={item} value={item}>{t[item]}</option>)}
        </select></label>
      )}
      {target ? <input type="hidden" name="target" value={target} /> : (
        <label>{t.target}<input className="field" name="target" required minLength={36} maxLength={36} /></label>
      )}
      <div className="flex flex-wrap gap-2">{operations.map((item) =>
        <button className="button button-outline" key={item} name="operation" value={item} disabled={pending}>{t[item]}</button>
      )}</div>
      {status && <p role="status">{t[status]}</p>}
    </form>
  );
}
