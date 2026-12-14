export function isIosDevice(userAgent: string, platform: string, maxTouchPoints: number) {
  return /iPhone|iPad|iPod/i.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
}

export function isIosSafari(userAgent: string) {
  return /Safari/i.test(userAgent)
    && !/(CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA|YaBrowser|Brave)/i.test(userAgent);
}

export function isStandalone(displayModeStandalone: boolean, iosStandalone: boolean | undefined) {
  return displayModeStandalone || iosStandalone === true;
}
