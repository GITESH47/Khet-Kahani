import { describe, expect, it } from 'vitest';
import { messages, resolveLocale } from '../src/lib/i18n';
import { readSupabaseConfig } from '../src/lib/supabase/config';

describe('locale selection', () => {
  it.each([undefined, 'hi', '', 'fr', 'EN'])('defaults to Hindi for %s', (value) => {
    expect(resolveLocale(value)).toBe('hi');
  });

  it('recognizes English', () => {
    expect(resolveLocale('en')).toBe('en');
  });

  it('has corresponding nonempty messages', () => {
    expect(Object.keys(messages.en).sort()).toEqual(Object.keys(messages.hi).sort());
    expect(Object.values(messages.en).every(Boolean)).toBe(true);
    expect(Object.values(messages.hi).every(Boolean)).toBe(true);
  });
});

describe('Supabase configuration', () => {
  it('requires both values', () => {
    expect(readSupabaseConfig('http://localhost:54321')).toBeNull();
  });

  it('accepts a publishable key', () => {
    expect(readSupabaseConfig('https://example.supabase.co/', 'sb_publishable_example'))
      .toEqual({ url: 'https://example.supabase.co', key: 'sb_publishable_example' });
  });

  it('rejects secret keys and invalid URLs', () => {
    expect(readSupabaseConfig('https://example.com', 'sb_secret_example')).toBeNull();
    expect(readSupabaseConfig('ftp://example.com', 'sb_publishable_example')).toBeNull();
    expect(readSupabaseConfig('not a URL', 'sb_publishable_example')).toBeNull();
  });
});

