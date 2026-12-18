/* ============================================================
 * util.js — fonctions utilitaires (IPv4, masques, chiffrement type 7…)
 * ============================================================ */
'use strict';

const U = {};

U.isIp = function (s) {
  if (typeof s !== 'string') return false;
  const p = s.split('.');
  if (p.length !== 4) return false;
  return p.every(x => /^\d{1,3}$/.test(x) && +x <= 255);
};

U.ip2n = function (s) {
  const p = s.split('.').map(Number);
  return (((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3]) >>> 0;
};

U.n2ip = function (n) {
  n = n >>> 0;
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
};

U.len2mask = function (len) {
  if (len <= 0) return 0;
  return (0xFFFFFFFF << (32 - len)) >>> 0;
};

U.maskLen = function (m) {
  if (typeof m === 'string') m = U.ip2n(m);
  let len = 0;
  for (let i = 31; i >= 0; i--) { if ((m >>> i) & 1) len++; else break; }
  return len;
};

U.isMask = function (s) {
  if (!U.isIp(s)) return false;
  const m = U.ip2n(s);
  const len = U.maskLen(m);
  return U.len2mask(len) === m;
};

U.net = function (ip, mask) {
  return (U.ip2n(ip) & U.ip2n(mask)) >>> 0;
};

U.netStr = function (ip, mask) { return U.n2ip(U.net(ip, mask)); };

U.bcast = function (ip, mask) {
  return (U.net(ip, mask) | (~U.ip2n(mask) >>> 0)) >>> 0;
};

U.inSubnet = function (ip, netIp, mask) {
  return ((U.ip2n(ip) & U.ip2n(mask)) >>> 0) === ((U.ip2n(netIp) & U.ip2n(mask)) >>> 0);
};

/* correspondance wildcard (ACL / OSPF network) */
U.wcMatch = function (ip, base, wc) {
  const w = U.ip2n(wc);
  return ((U.ip2n(ip) & ~w) >>> 0) === ((U.ip2n(base) & ~w) >>> 0);
};

U.wcFromMask = function (mask) { return U.n2ip((~U.ip2n(mask)) >>> 0); };

U.maskHex = function (mask) {
  return '0x' + U.ip2n(mask).toString(16).toUpperCase().padStart(8, '0');
};

U.pad = function (s, n) { s = String(s); return s.length >= n ? s + ' ' : s + ' '.repeat(n - s.length); };
U.padL = function (s, n) { s = String(s); return s.length >= n ? s : ' '.repeat(n - s.length) + s; };

U.rand = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };

U.uid = (function () { let i = 0; return p => (p || 'id') + (++i) + '_' + Math.random().toString(36).slice(2, 7); })();

U.mac = function () {
  const h = () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0');
  return '00' + h().slice(0, 1) + '0.' + h() + h() + '.' + h() + h();
};
/* format MAC Windows (PC) 0001.4321.ABCD -> 00-01-43-21-AB-CD */
U.macWin = function (m) {
  const s = m.replace(/\./g, '');
  return s.match(/.{2}/g).join('-').toUpperCase();
};

/* --- Cisco type 7 (réversible, comme le vrai IOS) --- */
U.T7KEY = 'dsfd;kfoA,.iyewrkldJKDHSUBsgvca69834ncxv9873254k;fg87';
U.type7 = function (pw) {
  const seed = U.rand(0, 15);
  let out = String(seed).padStart(2, '0');
  for (let i = 0; i < pw.length; i++) {
    const c = pw.charCodeAt(i) ^ U.T7KEY.charCodeAt((seed + i) % U.T7KEY.length);
    out += c.toString(16).toUpperCase().padStart(2, '0');
  }
  return out;
};
U.untype7 = function (enc) {
  const seed = parseInt(enc.slice(0, 2), 10);
  let out = '';
  for (let i = 2, j = 0; i < enc.length; i += 2, j++) {
    const c = parseInt(enc.substr(i, 2), 16) ^ U.T7KEY.charCodeAt((seed + j) % U.T7KEY.length);
    out += String.fromCharCode(c);
  }
  return out;
};

/* --- "hash" MD5-crypt simulé pour enable secret (type 5) --- */
U.secret5 = function (pw) {
  const chars = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  let h1 = 0x811c9dc5, h2 = 0x1234567;
  for (let i = 0; i < pw.length; i++) {
    h1 = Math.imul(h1 ^ pw.charCodeAt(i), 16777619) >>> 0;
    h2 = Math.imul(h2 + pw.charCodeAt(i) * 31, 2654435761) >>> 0;
  }
  let salt = '', body = '';
  let x = h1;
  for (let i = 0; i < 4; i++) { salt += chars[x % 64]; x = Math.floor(x / 64) + h2; }
  let y = h2 ^ h1;
  for (let i = 0; i < 22; i++) { y = Math.imul(y ^ (y >>> 13), 2246822507) >>> 0; body += chars[y % 64]; }
  return '$1$' + salt + '$' + body;
};

/* liste de VLAN "10,20,30-35" -> [10,20,30,...] */
U.parseVlanList = function (s) {
  const out = [];
  for (const part of s.split(',')) {
    if (!part) continue;
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return null;
    const a = +m[1], b = m[2] ? +m[2] : a;
    if (a < 1 || b > 4094 || b < a) return null;
    for (let v = a; v <= b; v++) out.push(v);
  }
  return out;
};
U.vlanListStr = function (arr) {
  const a = [...new Set(arr)].sort((x, y) => x - y);
  const out = [];
  for (let i = 0; i < a.length; i++) {
    let j = i;
    while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++;
    out.push(j > i ? a[i] + '-' + a[j] : String(a[i]));
    i = j;
  }
  return out.join(',');
};

U.uptime = function (t0) {
  const s = Math.floor((Date.now() - t0) / 1000);
  const m = Math.floor(s / 60), h = Math.floor(m / 60);
  const parts = [];
  if (h) parts.push(h + (h > 1 ? ' hours' : ' hour'));
  parts.push((m % 60) + ((m % 60) === 1 ? ' minute' : ' minutes'));
  return parts.join(', ');
};
U.hms = function (t0) {
  const s = Math.floor((Date.now() - t0) / 1000);
  const p = n => String(n).padStart(2, '0');
  return p(Math.floor(s / 3600)) + ':' + p(Math.floor(s / 60) % 60) + ':' + p(s % 60);
};

U.esc = function (s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
};

U.clone = o => JSON.parse(JSON.stringify(o));

/* ports bien connus */
U.PORTS = { ftp: 21, telnet: 23, ssh: 22, smtp: 25, domain: 53, www: 80, http: 80, pop3: 110, ntp: 123,
  snmp: 161, bootps: 67, bootpc: 68, tftp: 69, https: 443, 443: 443, syslog: 514, isakmp: 500 };
U.PORTNAME = { 21: 'ftp', 22: '22', 23: 'telnet', 25: 'smtp', 53: 'domain', 80: 'www', 67: 'bootps', 68: 'bootpc',
  69: 'tftp', 110: 'pop3', 123: 'ntp', 161: 'snmp', 443: '443', 514: 'syslog' };

if (typeof module !== 'undefined') module.exports = U;
