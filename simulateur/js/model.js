/* ============================================================
 * model.js — modèles d'équipements, interfaces, nommage
 * ============================================================ */
'use strict';

const M = {};

M.IFTYPES = [
  { full: 'GigabitEthernet', short: 'Gi', cdp: 'Gig' },
  { full: 'FastEthernet', short: 'Fa', cdp: 'Fas' },
  { full: 'Loopback', short: 'Lo', cdp: 'Lo' },
  { full: 'Vlan', short: 'Vl', cdp: 'Vl' }
];

/* "g0/0/1.10" | "GigabitEthernet0/0/1" | "lo0" -> {type, num, full} */
M.parseIfName = function (str) {
  if (!str) return null;
  const m = String(str).replace(/\s+/g, '').match(/^([a-zA-Z-]+)(\d+(?:\/\d+)*(?:\.\d+)?)$/);
  if (!m) return null;
  const w = m[1].toLowerCase();
  const t = M.IFTYPES.find(t => t.full.toLowerCase().startsWith(w));
  if (!t) return null;
  if (t.full === 'Vlan' && !/^\d+$/.test(m[2])) return null;
  if (t.full === 'Loopback' && !/^\d+$/.test(m[2])) return null;
  return { type: t.full, num: m[2], full: t.full + m[2] };
};

M.short = function (full) {
  for (const t of M.IFTYPES) if (full.startsWith(t.full)) return t.short + full.slice(t.full.length);
  return full;
};
M.cdpName = function (full) {
  for (const t of M.IFTYPES) if (full.startsWith(t.full)) return t.cdp + ' ' + full.slice(t.full.length);
  return full;
};

M.MODELS = {
  router: {
    model: 'ISR4331', cdp: 'ISR4300', caps: 'R B S I',
    ios: 'Cisco IOS XE Software, Version 16.09.04\nCisco IOS Software [Fuji], ISR Software (X86_64_LINUX_IOSD-UNIVERSALK9-M), Version 16.9.4, RELEASE SOFTWARE (fc2)',
    phys: () => ['GigabitEthernet0/0/0', 'GigabitEthernet0/0/1', 'GigabitEthernet0/0/2'],
    defaultShut: true, switchport: false
  },
  switch: {
    model: 'WS-C2960-24TT-L', cdp: 'WS-C2960-24TT', caps: 'S I',
    ios: 'Cisco IOS Software, C2960 Software (C2960-LANBASEK9-M), Version 15.0(2)SE4, RELEASE SOFTWARE (fc1)',
    phys: () => {
      const a = [];
      for (let i = 1; i <= 24; i++) a.push('FastEthernet0/' + i);
      a.push('GigabitEthernet0/1', 'GigabitEthernet0/2');
      return a;
    },
    defaultShut: false, switchport: true
  },
  l3switch: {
    model: 'WS-C3650-24PS', cdp: 'WS-C3650-24PS', caps: 'R S I',
    ios: 'Cisco IOS Software [Denali], Catalyst L3 Switch Software (CAT3K_CAA-UNIVERSALK9-M), Version 16.3.2, RELEASE SOFTWARE (fc4)',
    phys: () => {
      const a = [];
      for (let i = 1; i <= 24; i++) a.push('GigabitEthernet1/0/' + i);
      for (let i = 1; i <= 4; i++) a.push('GigabitEthernet1/1/' + i);
      return a;
    },
    defaultShut: false, switchport: true
  },
  pc: { model: 'PC-PT', phys: () => ['FastEthernet0'] },
  server: { model: 'Server-PT', phys: () => ['FastEthernet0'] }
};

M.isIos = d => d.type === 'router' || d.type === 'switch' || d.type === 'l3switch';
M.isHost = d => d.type === 'pc' || d.type === 'server';
M.isSwitch = d => d.type === 'switch' || d.type === 'l3switch';
/* l'équipement route-t-il des paquets ? */
M.routes = d => d.type === 'router' || (d.type === 'l3switch' && d.ipRouting);

M.newIntf = function (dev, name) {
  const p = M.parseIfName(name);
  const kind = p.type === 'Loopback' ? 'loop' : p.type === 'Vlan' ? 'svi' : p.num.includes('.') ? 'sub' : 'phys';
  const mdl = M.MODELS[dev.type];
  const it = {
    name: p.full, kind,
    speed: p.type === 'FastEthernet' ? 100 : 1000,
    shutdown: kind === 'phys' ? !!mdl.defaultShut : (kind === 'svi' ? (p.num === '1') : false),
    desc: '', ip: null, ipDhcp: false,
    mac: U.mac(),
    extra: []
  };
  if (kind === 'phys' && mdl.switchport) {
    Object.assign(it, {
      switchport: true, swMode: 'dynamic auto', accessVlan: 1, voiceVlan: null, nativeVlan: 1,
      allowed: null, nonegotiate: false, trunkEncap: dev.type === 'l3switch' ? 'auto' : 'dot1q',
      ps: null
    });
  }
  if (kind === 'svi') it.vlan = +p.num;
  if (kind === 'sub') it.encap = null;
  it.ospf = null; it.ospfCost = null; it.ospfNet = null; it.hello = null; it.dead = null; it.priority = null;
  it.helper = []; it.aclIn = null; it.aclOut = null; it.nat = null; it.bandwidth = null;
  dev.intfs[it.name] = it;
  return it;
};

M.createDevice = function (type, name) {
  const mdl = M.MODELS[type];
  const dev = {
    id: U.uid('d'), type, model: mdl.model, label: name,
    hostname: (type === 'pc' || type === 'server') ? name : M.defaultHostname(type), x: 100, y: 100,
    intfs: {}
  };
  if (M.isIos(dev)) {
    Object.assign(dev, {
      vlans: M.isSwitch(dev) ? { 1: 'default', 1002: 'fddi-default', 1003: 'token-ring-default', 1004: 'fddinet-default', 1005: 'trnet-default' } : null,
      ipRouting: type === 'router',
      staticRoutes: [], ospf: {},
      lines: {
        con: { pw: null, login: false, loginLocal: false, logsync: false, execTimeout: null },
        vty: { range: type === 'router' ? '0 4' : '0 15', pw: null, login: true, loginLocal: false, transport: null, accessClass: null, execTimeout: null }
      },
      enableSecret: null, enablePassword: null, users: {}, banner: null, spe: false,
      domainLookup: true, domainName: null, defaultGw: null,
      dhcp: { excluded: [], pools: {} },
      acls: {},
      nat: { rules: [], pools: {}, statics: [] },
      rsa: false, sshVer: null, cdp: true, lldp: false,
      raw: [], startup: null, startupText: null
    });
  } else {
    dev.host = { dhcp: false, ip: '', mask: '', gw: '', dns: '' };
    if (type === 'server') {
      dev.services = {
        dhcp: { on: false, pools: [] },
        http: { on: true }, ftp: { on: true }, dns: { on: false, records: [] }
      };
    }
  }
  for (const n of mdl.phys()) M.newIntf(dev, n);
  if (M.isSwitch(dev)) M.newIntf(dev, 'Vlan1');
  dev.rt = M.newRuntime();
  dev.bootTime = Date.now();
  return dev;
};

M.newRuntime = () => ({ arp: {}, mac: {}, dhcpBind: [], dhcpStats: { discover: 0, request: 0, offer: 0, ack: 0 },
  natTrans: [], natStats: { hits: 0, misses: 0 }, ospfRid: {}, aclHits: {}, booted: false, setupAsked: false });

/* tri naturel des interfaces pour l'affichage */
M.ifOrder = function (name) {
  const order = { Loopback: 0, FastEthernet: 1, GigabitEthernet: 2, Vlan: 4 };
  const p = M.parseIfName(name);
  const nums = p.num.split(/[\/.]/).map(Number);
  let key = (order[p.type] ?? 3) * 1e12;
  let mul = 1e9;
  for (const n of nums) { key += n * mul; mul /= 1000; }
  if (!p.num.includes('.')) key -= 0.5;
  return key;
};
M.sortedIntfs = function (dev) {
  return Object.values(dev.intfs).sort((a, b) => M.ifOrder(a.name) - M.ifOrder(b.name));
};

/* parties "configuration" d'un équipement (pour startup-config / sauvegarde) */
M.CFG_EXCLUDE = ['rt', 'x', 'y', 'id', 'label', 'startup', 'startupText', 'bootTime'];
M.snapshot = function (dev) {
  const o = {};
  for (const k of Object.keys(dev)) if (!M.CFG_EXCLUDE.includes(k)) o[k] = dev[k];
  return U.clone(o);
};
M.restore = function (dev, snap) {
  const keep = { id: dev.id, label: dev.label, x: dev.x, y: dev.y, startup: dev.startup, startupText: dev.startupText, vlans: dev.vlans };
  for (const k of Object.keys(dev)) delete dev[k];
  Object.assign(dev, U.clone(snap), keep);
  if (!keep.vlans) delete dev.vlans;
  dev.rt = M.newRuntime();
  dev.bootTime = Date.now();
};
/* réinitialise un équipement aux valeurs d'usine (garde nom affiché / position / vlan.dat) */
M.factory = function (dev, keepVlans) {
  const fresh = M.createDevice(dev.type, dev.label);
  const keep = { id: dev.id, label: dev.label, x: dev.x, y: dev.y, startup: dev.startup, startupText: dev.startupText };
  const vl = dev.vlans;
  // conserver les MAC des interfaces physiques
  for (const n of Object.keys(fresh.intfs)) if (dev.intfs[n]) fresh.intfs[n].mac = dev.intfs[n].mac;
  for (const k of Object.keys(dev)) delete dev[k];
  Object.assign(dev, fresh, keep);
  if (keepVlans && vl) dev.vlans = vl;
};
M.defaultHostname = t => ({ router: 'Router', switch: 'Switch', l3switch: 'Switch', pc: 'PC', server: 'Server' }[t]);

if (typeof module !== 'undefined') module.exports = M;
