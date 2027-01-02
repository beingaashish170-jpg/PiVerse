/** "Chrome on Windows", from what a browser says about itself. Good enough to tell one's own phone from a stranger's. */
export function deviceName(ua: string | null) {
  const first = (of: [RegExp, string][]) => of.find(([r]) => r.test(ua ?? ''))?.[1];
  const browser = first([[/Edg/, 'Edge'], [/OPR|Opera/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']]);
  const on = first([[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Mac OS X/, 'Mac'], [/CrOS/, 'Chromebook'], [/Linux/, 'Linux']]);
  return browser && on ? `${browser} on ${on}` : (browser ?? on ?? 'Unknown device');
}
