/* ============================================================
 * ios-config.js — génération de la running-config (format IOS)
 * ============================================================ */
'use strict';

const CFG = {};

CFG.pwLine = function (rec) {
  if (!rec) return null;
  return rec.enc ? 'password 7 ' + rec.enc : 'password ' + rec.pw;
};
CFG.setPw = function (dev, plain) {
  return { pw: plain, enc: dev.spe ? U.type7(plain) : null };
};

CFG.aceText = function (acl, e, forShow) {
  if (e.remark) return 'remark ' + e.remark;
  const a = s => {
    if (!s || s.any) return 'any';
    if (s.wc === '0.0.0.0') return (acl.type === 'standard' && !forShow) ? 'host ' + s.ip : (acl.type === 'standard' ? s.ip : 'host ' + s.ip);
    return acl.type === 'standard' && forShow ? s.ip + ', wildcard bits ' + s.wc : s.ip + ' ' + s.wc;
  };
  const p = sp => {
    if (!sp) return '';
    const nm = n => U.PORTNAME[n] && !/^\d+$/.test(U.PORTNAME[n]) ? U.PORTNAME[n] : String(n);
    return ' ' + sp.op + ' ' + sp.ports.map(nm).join(' ');
  };
  let s = e.action + ' ';
  if (acl.type === 'standard') s += a(e.src);
  else {
    s += e.proto + ' ' + a(e.src) + p(e.sport) + ' ' + a(e.dst) + p(e.dport);
    if (e.icmpType) s += ' ' + e.icmpType;
    if (e.established) s += ' established';
  }
  if (e.log) s += ' log';
  return s;
};

CFG.isStdNum = n => /^\d+$/.test(n) && ((+n >= 1 && +n <= 99) || (+n >= 1300 && +n <= 1999));
CFG.isExtNum = n => /^\d+$/.test(n) && ((+n >= 100 && +n <= 199) || (+n >= 2000 && +n <= 2699));

CFG.intfLines = function (net, dev, it) {
  const L = [];
  L.push('interface ' + it.name);
  if (it.desc) L.push(' description ' + it.desc);
  if (it.kind === 'sub' && it.encap) L.push(' encapsulation dot1Q ' + it.encap.vlan + (it.encap.native ? ' native' : ''));
  if (it.kind === 'phys' && M.isSwitch(dev)) {
    if (it.switchport) {
      if (it.accessVlan !== 1) L.push(' switchport access vlan ' + it.accessVlan);
      if (it.nativeVlan !== 1) L.push(' switchport trunk native vlan ' + it.nativeVlan);
      if (it.allowed !== null) L.push(' switchport trunk allowed vlan ' + (it.allowed.length ? U.vlanListStr(it.allowed) : 'none'));
      if (dev.type === 'l3switch' && it.trunkEncap !== 'auto') L.push(' switchport trunk encapsulation ' + it.trunkEncap);
      if (it.swMode !== 'dynamic auto') L.push(' switchport mode ' + it.swMode);
      if (it.nonegotiate) L.push(' switchport nonegotiate');
      if (it.voiceVlan) L.push(' switchport voice vlan ' + it.voiceVlan);
      if (it.ps) {
        if (it.ps.max !== 1) L.push(' switchport port-security maximum ' + it.ps.max);
        if (it.ps.violation !== 'shutdown') L.push(' switchport port-security violation ' + it.ps.violation);
        if (it.ps.sticky) L.push(' switchport port-security mac-address sticky');
        for (const m of it.ps.macs) L.push(' switchport port-security mac-address ' + (m.sticky ? 'sticky ' : '') + m.mac);
        if (it.ps.enabled) L.push(' switchport port-security');
      }
    } else L.push(' no switchport');
  }
  const l3capable = !(it.kind === 'phys' && it.switchport);
  if (l3capable) {
    if (it.ipDhcp) L.push(' ip address dhcp');
    else if (it.ip) L.push(' ip address ' + it.ip.addr + ' ' + it.ip.mask);
    else if (dev.type === 'router' || it.kind !== 'phys' || !it.switchport) L.push(' no ip address');
  }
  for (const h of it.helper) L.push(' ip helper-address ' + h);
  if (it.aclIn) L.push(' ip access-group ' + it.aclIn + ' in');
  if (it.aclOut) L.push(' ip access-group ' + it.aclOut + ' out');
  if (it.nat) L.push(' ip nat ' + it.nat);
  if (it.ospfNet) L.push(' ip ospf network ' + it.ospfNet);
  if (it.hello) L.push(' ip ospf hello-interval ' + it.hello);
  if (it.dead) L.push(' ip ospf dead-interval ' + it.dead);
  if (it.priority !== null && it.priority !== undefined) L.push(' ip ospf priority ' + it.priority);
  if (it.ospfCost) L.push(' ip ospf cost ' + it.ospfCost);
  if (it.ospf) L.push(' ip ospf ' + it.ospf.pid + ' area ' + it.ospf.area);
  if (it.bandwidth) L.push(' bandwidth ' + it.bandwidth);
  if (it.noCdp) L.push(' no cdp enable');
  for (const x of it.extra) L.push(' ' + x);
  if (it.kind === 'phys' && dev.type === 'router') {
    if (!it.extra.some(x => x.startsWith('duplex'))) L.push(' duplex auto');
    if (!it.extra.some(x => x.startsWith('speed'))) L.push(' speed auto');
  }
  if (it.shutdown) L.push(' shutdown');
  L.push('!');
  return L;
};

CFG.running = function (net, dev, opts) {
  opts = opts || {};
  const L = [];
  const isSw = M.isSwitch(dev);
  L.push('!');
  L.push(dev.type === 'router' ? 'version 16.9' : dev.type === 'l3switch' ? 'version 16.3.2' : 'version 15.0');
  if (isSw) L.push('no service pad');
  L.push('no service timestamps log datetime msec', 'no service timestamps debug datetime msec');
  L.push(dev.spe ? 'service password-encryption' : 'no service password-encryption');
  L.push('!', 'hostname ' + dev.hostname, '!', '!');
  if (dev.enableSecret) L.push('enable secret 5 ' + dev.enableSecret.hash);
  if (dev.enablePassword) L.push('enable ' + CFG.pwLine(dev.enablePassword));
  L.push('!');
  for (const [a, b] of dev.dhcp.excluded) L.push('ip dhcp excluded-address ' + a + (b && b !== a ? ' ' + b : ''));
  if (dev.dhcp.excluded.length) L.push('!');
  for (const p of Object.values(dev.dhcp.pools)) {
    L.push('ip dhcp pool ' + p.name);
    if (p.network) L.push(' network ' + p.network + ' ' + p.mask);
    if (p.defaultRouter) L.push(' default-router ' + p.defaultRouter);
    if (p.dns) L.push(' dns-server ' + p.dns + (p.dns2 ? ' ' + p.dns2 : ''));
    if (p.domain) L.push(' domain-name ' + p.domain);
    if (p.leaseStr) L.push(' lease ' + p.leaseStr);
    L.push('!');
  }
  if (dev.type !== 'switch') L.push('ip cef', 'no ipv6 cef', '!');
  for (const [u, rec] of Object.entries(dev.users)) {
    L.push('username ' + u + (rec.priv !== undefined && rec.priv !== 1 ? ' privilege ' + rec.priv : '') +
      (rec.secret ? ' secret 5 ' + rec.secret.hash : ' ' + CFG.pwLine(rec.password)));
  }
  if (Object.keys(dev.users).length) L.push('!');
  if (!dev.domainLookup) L.push('no ip domain-lookup');
  if (dev.domainName) L.push('ip domain-name ' + dev.domainName);
  if (dev.type === 'l3switch' && dev.ipRouting) L.push('ip routing');
  if (dev.type === 'router' && !dev.ipRouting) L.push('no ip routing');
  L.push('!');
  if (isSw) L.push('spanning-tree mode pvst', 'spanning-tree extend system-id', '!');
  for (const r of dev.raw) L.push(r);
  if (dev.raw.length) L.push('!');
  for (const it of M.sortedIntfs(dev)) {
    if (opts.intf && it.name !== opts.intf) continue;
    L.push(...CFG.intfLines(net, dev, it));
  }
  if (opts.intf) return L;
  for (const [pid, p] of Object.entries(dev.ospf || {})) {
    L.push('router ospf ' + pid);
    if (p.rid) L.push(' router-id ' + p.rid);
    L.push(' log-adjacency-changes');
    if (p.refBw && p.refBw !== 100) L.push(' auto-cost reference-bandwidth ' + p.refBw);
    if (p.passiveDefault) { L.push(' passive-interface default'); for (const n of p.noPassive) L.push(' no passive-interface ' + n); }
    else for (const n of p.passive) L.push(' passive-interface ' + n);
    for (const n of p.networks) L.push(' network ' + n.ip + ' ' + n.wc + ' area ' + n.area);
    if (p.defOrig) L.push(' default-information originate' + (p.defOrig === 'always' ? ' always' : ''));
    L.push('!');
  }
  for (const p of Object.values(dev.nat.pools)) L.push('ip nat pool ' + p.name + ' ' + p.start + ' ' + p.end + ' netmask ' + p.mask);
  for (const r of dev.nat.rules) L.push('ip nat inside source list ' + r.acl + (r.intf ? ' interface ' + r.intf + ' overload' : ' pool ' + r.pool + (r.overload ? ' overload' : '')));
  for (const s of dev.nat.statics) L.push('ip nat inside source static ' + s.local + ' ' + s.global);
  if (dev.type !== 'switch') L.push('ip classless');
  for (const r of dev.staticRoutes) L.push('ip route ' + r.net + ' ' + r.mask + (r.intf ? ' ' + r.intf : '') + (r.nh ? ' ' + r.nh : '') + (r.ad !== 1 ? ' ' + r.ad : ''));
  if (dev.defaultGw) L.push('ip default-gateway ' + dev.defaultGw);
  L.push('!');
  if (dev.type !== 'switch') L.push('ip flow-export version 9', '!');
  // ACL
  const numStd = [], named = [];
  for (const acl of Object.values(dev.acls)) {
    if (/^\d+$/.test(acl.name) && !acl.namedSyntax) numStd.push(acl); else named.push(acl);
  }
  for (const acl of named) {
    L.push('ip access-list ' + acl.type + ' ' + acl.name);
    for (const e of acl.entries) L.push(' ' + CFG.aceText(acl, e));
  }
  for (const acl of numStd) for (const e of acl.entries) L.push('access-list ' + acl.name + ' ' + CFG.aceText(acl, e));
  if (Object.keys(dev.acls).length) L.push('!');
  if (dev.banner) L.push('banner motd ^C' + dev.banner + '^C', '!');
  L.push('!', '!');
  const lc = dev.lines.con;
  L.push('line con 0');
  if (lc.execTimeout) L.push(' exec-timeout ' + lc.execTimeout);
  if (lc.pw) L.push(' ' + CFG.pwLine(lc.pw));
  if (lc.logsync) L.push(' logging synchronous');
  if (lc.loginLocal) L.push(' login local'); else if (lc.login) L.push(' login');
  L.push('!');
  if (dev.type === 'router') L.push('line aux 0', '!');
  const lv = dev.lines.vty;
  const vblk = range => {
    L.push('line vty ' + range);
    if (lv.accessClass) L.push(' access-class ' + lv.accessClass + ' in');
    if (lv.execTimeout) L.push(' exec-timeout ' + lv.execTimeout);
    if (lv.pw) L.push(' ' + CFG.pwLine(lv.pw));
    if (lv.loginLocal) L.push(' login local'); else if (lv.login) L.push(' login');
    if (lv.transport) L.push(' transport input ' + lv.transport);
  };
  if (lv.range === '0 15') { vblk('0 4'); vblk('5 15'); } else { vblk('0 4'); if (isSw) { L.push('line vty 5 15', ' login'); } }
  L.push('!', '!', '!', 'end');
  return L;
};

CFG.runningText = function (net, dev) {
  const body = CFG.running(net, dev);
  const bytes = body.join('\n').length;
  return ['Building configuration...', '', 'Current configuration : ' + bytes + ' bytes'].concat(body);
};

if (typeof module !== 'undefined') module.exports = CFG;
