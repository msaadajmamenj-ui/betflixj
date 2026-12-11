'use strict';

/**
 * Node port of server/main/settings.php helpers.
 */

const IP_HEADERS = [
  'x-client-ip',
  'x-forwarded-for',
  'x-real-ip',
  'cf-connecting-ip',
  'true-client-ip',
  'x-cluster-client-ip'
];

function normalizeIp(ip) {
  if (!ip) return '';
  let out = String(ip).trim();
  if (out.includes(',')) out = out.split(',')[0].trim();
  if (out.startsWith('::ffff:')) out = out.slice(7);
  if (out === '::1') out = '127.0.0.1';
  // strip an optional port: 1.2.3.4:5678
  const v4 = out.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/);
  if (v4) out = v4[1];
  return out;
}

/** PHP: getIPAddress() — CLIENT_IP, then X-Forwarded-For, then REMOTE_ADDR. */
function getIPAddress(req) {
  const headers = (req && req.headers) || {};
  for (const name of IP_HEADERS) {
    const raw = headers[name];
    if (raw) {
      const ip = normalizeIp(raw);
      if (ip) return ip;
    }
  }
  return normalizeIp(req && (req.ip || (req.socket && req.socket.remoteAddress))) || '0.0.0.0';
}

/** PHP: getIp() — first globally routable address found in the header chain. */
function getIp(req) {
  const headers = (req && req.headers) || {};
  for (const name of IP_HEADERS) {
    const raw = headers[name];
    if (!raw) continue;
    for (const candidate of String(raw).split(',')) {
      const ip = normalizeIp(candidate);
      if (ip && !isPrivate(ip)) return ip;
    }
  }
  return getIPAddress(req);
}

function isPrivate(ip) {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '0.0.0.0') return true;
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) {
    // IPv6 loopback / link-local / unique-local
    return /^f[cd]/i.test(ip) || /^fe80:/i.test(ip) || ip === '::';
  }
  const [a, b] = [Number(m[1]), Number(m[2])];
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

const BROWSERS = [
  [/msie/i, 'Internet Explorer'],
  [/firefox/i, 'Firefox'],
  [/safari/i, 'Safari'],
  [/chrome/i, 'Chrome'],
  [/edge/i, 'Edge'],
  [/opera/i, 'Opera'],
  [/netscape/i, 'Netscape'],
  [/maxthon/i, 'Maxthon'],
  [/konqueror/i, 'Konqueror'],
  [/mobile/i, 'Handheld Browser']
];

const OPERATING_SYSTEMS = [
  [/windows nt 10/i, 'Windows 10'],
  [/windows nt 6\.3/i, 'Windows 8.1'],
  [/windows nt 6\.2/i, 'Windows 8'],
  [/windows nt 6\.1/i, 'Windows 7'],
  [/windows nt 6\.0/i, 'Windows Vista'],
  [/windows nt 5\.2/i, 'Windows Server 2003/XP x64'],
  [/windows nt 5\.1/i, 'Windows XP'],
  [/windows xp/i, 'Windows XP'],
  [/windows nt 5\.0/i, 'Windows 2000'],
  [/windows me/i, 'Windows ME'],
  [/win98/i, 'Windows 98'],
  [/win95/i, 'Windows 95'],
  [/win16/i, 'Windows 3.11'],
  [/macintosh|mac os x/i, 'Mac OS X'],
  [/mac_powerpc/i, 'Mac OS 9'],
  [/windows phone/i, 'Windows Phone'],
  [/linux/i, 'Linux'],
  [/ubuntu/i, 'Ubuntu'],
  [/iphone/i, 'iPhone'],
  [/ipod/i, 'iPod'],
  [/ipad/i, 'iPad'],
  [/android/i, 'Android'],
  [/blackberry/i, 'BlackBerry'],
  [/webos/i, 'Mobile']
];

/** PHP: getBrowser() — last matching rule wins, same as the PHP loop. */
function getBrowser(userAgent) {
  const ua = String(userAgent || '');
  let browser = 'Unknown Browser';
  for (const [re, name] of BROWSERS) if (re.test(ua)) browser = name;
  return browser;
}

/** PHP: getOS() — last matching rule wins. */
function getOs(userAgent) {
  const ua = String(userAgent || '');
  let os = 'Unknown OS';
  for (const [re, name] of OPERATING_SYSTEMS) if (re.test(ua)) os = name;
  return os;
}

/** PHP: getLanguage() — Accept-Language short code, default `en`. */
function getLanguage(req) {
  const raw = (req && req.headers && req.headers['accept-language']) || '';
  const lang = String(raw).slice(0, 2).toLowerCase();
  return /^[a-z]{2}$/.test(lang) ? lang : 'en';
}

function getUserAgent(req) {
  return String((req && req.headers && req.headers['user-agent']) || '');
}

function getReferer(req) {
  return String((req && req.headers && (req.headers.referer || req.headers.referrer)) || '');
}

module.exports = {
  getIPAddress,
  getIp,
  getBrowser,
  getOs,
  getLanguage,
  getUserAgent,
  getReferer,
  isPrivate,
  normalizeIp
};
