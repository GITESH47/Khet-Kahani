// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppInstall } from '@/components/app-install';
import { isIosDevice, isIosSafari, isStandalone } from '@/lib/pwa/install-platform';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setDevice(userAgent: string, platform: string, touchPoints = 0, standalone = false) {
  Object.defineProperties(window.navigator, {
    userAgent: { configurable: true, value: userAgent },
    platform: { configurable: true, value: platform },
    maxTouchPoints: { configurable: true, value: touchPoints },
  });
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: standalone }));
}

describe('PWA installation platform detection', () => {
  it('recognizes iPhone, iPad, and iPadOS desktop mode', () => {
    expect(isIosDevice('Mozilla/5.0 (iPhone)', 'iPhone', 5)).toBe(true);
    expect(isIosDevice('Mozilla/5.0 (iPad)', 'iPad', 5)).toBe(true);
    expect(isIosDevice('Mozilla/5.0 (Macintosh)', 'MacIntel', 5)).toBe(true);
    expect(isIosDevice('Mozilla/5.0 (Windows)', 'Win32', 0)).toBe(false);
  });

  it('distinguishes Safari from common iOS browsers and recognizes standalone mode', () => {
    expect(isIosSafari('Mozilla/5.0 (iPhone) AppleWebKit/605.1 Safari/605.1')).toBe(true);
    expect(isIosSafari('Mozilla/5.0 (iPhone) AppleWebKit/605.1 CriOS/120 Safari/605.1')).toBe(false);
    expect(isStandalone(false, true)).toBe(true);
    expect(isStandalone(true, false)).toBe(true);
    expect(isStandalone(false, false)).toBe(false);
  });
});

describe('AppInstall', () => {
  it('keeps the one-click Android beforeinstallprompt flow and hides after install', async () => {
    setDevice('Mozilla/5.0 (Linux; Android 15) Chrome/130 Mobile', 'Linux armv8l', 5);
    render(<AppInstall locale="en" />);
    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
      prompt: typeof prompt;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
    };
    event.prompt = prompt;
    event.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(event);

    fireEvent.click(await screen.findByRole('button', { name: 'Install app' }));
    await waitFor(() => expect(prompt).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull());

    window.dispatchEvent(new Event('appinstalled'));
    expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();
  });

  it('hides the Android install offer when the browser reports appinstalled', async () => {
    setDevice('Mozilla/5.0 (Linux; Android 15) Chrome/130 Mobile', 'Linux armv8l', 5);
    render(<AppInstall locale="en" />);
    const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'dismissed' }>;
    };
    event.prompt = vi.fn().mockResolvedValue(undefined);
    event.userChoice = Promise.resolve({ outcome: 'dismissed' });
    window.dispatchEvent(event);
    expect(await screen.findByRole('button', { name: 'Install app' })).toBeTruthy();

    window.dispatchEvent(new Event('appinstalled'));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull());
  });

  it('shows Safari home-screen steps on iPhone and explains unsupported browsers', async () => {
    setDevice('Mozilla/5.0 (iPhone) AppleWebKit/605.1 Safari/605.1', 'iPhone', 5);
    const { unmount } = render(<AppInstall locale="en" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Install app' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Tap the Share button')).toBeTruthy();
    expect(screen.getByText('Choose “Add to Home Screen”')).toBeTruthy();
    expect(screen.getByText(/“Open as Web App” on when available/)).toBeTruthy();
    unmount();

    setDevice('Mozilla/5.0 (iPhone) AppleWebKit/605.1 CriOS/130 Safari/605.1', 'iPhone', 5);
    render(<AppInstall locale="en" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Install app' }));
    expect(screen.getByRole('note').textContent).toContain('Open this page in Safari');
  });

  it('hides installation controls when running as an installed app', async () => {
    setDevice('Mozilla/5.0 (iPhone) AppleWebKit/605.1 Safari/605.1', 'iPhone', 5, true);
    render(<AppInstall locale="en" />);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull());
  });

  it('hides the Android install button when launched in standalone mode', async () => {
    setDevice('Mozilla/5.0 (Linux; Android 15) Chrome/130 Mobile', 'Linux armv8l', 5, true);
    render(<AppInstall locale="en" />);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull());
  });
});
