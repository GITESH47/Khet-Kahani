// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Home from '../src/app/page';
import { requestLocale } from '../src/lib/request-locale';

vi.mock('../src/lib/request-locale', () => ({ requestLocale: vi.fn() }));

afterEach(cleanup);

it('shows the Hindi homepage and its public About link', async () => {
  vi.mocked(requestLocale).mockResolvedValue('hi');
  render(await Home());
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('खेती की हर जरूरत, अब एक ही जगह।');
  expect(screen.getByRole('link', { name: 'हमारे बारे में' }).getAttribute('href')).toBe('/about');
});

it('renders all three planned services in English', async () => {
  vi.mocked(requestLocale).mockResolvedValue('en');
  render(await Home());
  expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent))
    .toEqual(['Mandi Bhav', 'Beej Bazaar', 'Krishi Dawai Shops']);
});

