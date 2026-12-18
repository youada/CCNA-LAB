/* ============================================================
 * labs.js — labs guidés (topologie + tâches vérifiées automatiquement)
 * Chaque lab reprend un lab du dépôt ccna-lab (README + solution/).
 * ============================================================ */
'use strict';

const LAB = {};

/* ---------- exécution d'un script IOS (solutions, configs de base) ---------- */
LAB.script = async function (net, label, text) {
  const dev = net.dev(label);
  if (!dev) throw new Error('Équipement inconnu : ' + label);
  dev._preconf = true; dev.rt.setupAsked = true; dev.rt.booted = true;
  const s = new Session(net, dev, { via: 'con', write: () => {} });
  s.state = 'ready'; s.mode = 'priv';
  const lines = text.replace(/\r/g, '').split('\n').map(l => l.replace(/\s+!.*$/, '').replace(/\s+$/, ''));
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*(enable|exit)?\s*$/.test(l) && /enable/.test(l)) continue;
    if (/^\s*(show|ping|traceroute|telnet|ssh|reload|debug)/i.test(l)) continue;
    if (/^\s*(yes|no|y|n)\s*$/i.test(l)) continue;
    await s.input(l);
    let guard = 0;
    while (s.pending && guard++ < 5) {
      const nx = (lines[i + 1] || '').trim();
      if (/^(yes|no|y|n)$/i.test(nx)) { i++; await s.input(nx); } else await s.input('');
    }
  }
  if (s.mode !== 'priv' && s.mode !== 'user') await s.input('end');
};
LAB.sol = path => (typeof SOLUTIONS !== 'undefined' && SOLUTIONS[path]) || '';
LAB.pc = function (net, label, ip, mask, gw, dns) {
  const d = net.dev(label);
  Object.assign(d.host, { dhcp: false, ip, mask, gw: gw || '', dns: dns || '', apipa: false });
};
LAB.pcDhcp = function (net, label) {
  const d = net.dev(label);
  d.host.dhcp = true;
  HOST.dhcp(net, d);
};
LAB.devs = function (net, list) {
  for (const [type, label, x, y] of list) net.addDevice(type, label, x, y);
};
LAB.links = function (net, list) {
  for (const [a, ia, b, ib] of list) net.connect(a, ia, b, ib);
};
LAB.saveAll = function (net) {
  for (const d of net.devices) if (M.isIos(d)) { d.startup = M.snapshot(d); d.startupText = CFG.running(net, d); }
};

/* ---------- fonctions de vérification ---------- */
const C = {
  d: (n, l) => n.dev(l),
  it: (n, l, i) => { const d = n.dev(l); return d ? n.intf(d, i) : null; },
  ip: (n, l, i, ip, mask) => { const it = C.it(n, l, i); return !!(it && it.ip && it.ip.addr === ip && (!mask || it.ip.mask === mask)); },
  up: (n, l, i) => { const it = C.it(n, l, i); return !!(it && n.isUp(n.dev(l), it)); },
  pc: (n, l, ip, mask, gw) => { const h = n.dev(l)?.host; return !!(h && h.ip === ip && (!mask || h.mask === mask) && (gw === undefined || h.gw === gw)); },
  ping: (n, a, ip) => { const d = n.dev(a); return !!(d && n.ping(d, ip, { dry: true }).ok); },
  noping: (n, a, ip) => { const d = n.dev(a); return !!(d && !n.ping(d, ip, { dry: true }).ok); },
  cfg: (n, l, re) => { const d = n.dev(l); return !!(d && re.test(CFG.running(n, d).join('\n'))); },
  link: (n, a, ia, b, ib) => {
    const A = n.dev(a), B = n.dev(b);
    if (!A || !B) return false;
    const p = n.peer(A, n.intf(A, ia)?.name);
    return !!(p && p.dev === B && p.it.name === n.intf(B, ib)?.name);
  },
  vlan: (n, l, v, name) => { const d = n.dev(l); return !!(d && d.vlans && d.vlans[v] && (!name || d.vlans[v].toUpperCase() === name.toUpperCase())); },
  access: (n, l, i, v) => { const it = C.it(n, l, i); return !!(it && it.switchport && it.swMode === 'access' && it.accessVlan === v); },
  trunk: (n, l, i) => { const d = n.dev(l), it = C.it(n, l, i); return !!(it && it.switchport && n.opMode(d, it) === 'trunk' && n.physUp(d, it)); },
  route: (n, l, pfx, code) => {
    const d = n.dev(l); if (!d) return false;
    const [ip, len] = pfx.split('/');
    const r = n.routeTable(d).find(x => x.net === U.ip2n(ip) && x.len === +len);
    return !!(r && (!code || r.code === code));
  },
  nbr: (n, l, rid, re) => { const d = n.dev(l); return !!(d && (n.ospf().nbrs[d.id] || []).find(x => x.rid === rid && (!re || re.test(x.state + '/' + x.role)))); },
  nbrCount: (n, l) => { const d = n.dev(l); return d ? (n.ospf().nbrs[d.id] || []).filter(x => x.state === 'FULL').length : 0; },
  saved: (n, l, re) => { const d = n.dev(l); return !!(d && d.startupText && (!re || re.test(d.startupText.join('\n')))); },
  tcp: (n, a, ip, port) => { const d = n.dev(a); return !!(d && n.tcp(d, ip, port, { dry: true }).ok); },
  notcp: (n, a, ip, port) => { const d = n.dev(a); return !!(d && !n.tcp(d, ip, port, { dry: true }).ok); },
  path: (n, a, ip, viaIp) => { const d = n.dev(a); const r = d && n.ping(d, ip, { dry: true }); return !!(r && r.ok && r.fwd.hops.some(h => h.egress && h.nh === viaIp)); }
};

/* ---------- topologies réutilisées ---------- */
const TOPO = {};
TOPO.triangle = function (net) {
  LAB.devs(net, [
    ['router', 'ISP', 470, 60], ['router', 'R1', 470, 210], ['router', 'R2', 250, 380], ['router', 'R3', 690, 380],
    ['switch', 'SW2', 250, 520], ['switch', 'SW3', 690, 520], ['pc', 'PC2', 110, 600], ['pc', 'PC3', 830, 600]
  ]);
  LAB.links(net, [
    ['ISP', 'g0/0/0', 'R1', 'g0/0/2'], ['R1', 'g0/0/0', 'R2', 'g0/0/0'], ['R1', 'g0/0/1', 'R3', 'g0/0/0'], ['R2', 'g0/0/1', 'R3', 'g0/0/1'],
    ['R2', 'g0/0/2', 'SW2', 'fa0/24'], ['R3', 'g0/0/2', 'SW3', 'fa0/24'], ['PC2', 'fa0', 'SW2', 'fa0/1'], ['PC3', 'fa0', 'SW3', 'fa0/1']
  ]);
};
TOPO.triangleBase = async function (net) {
  TOPO.triangle(net);
  const I = (h, lines) => `configure terminal\nhostname ${h}\nno ip domain-lookup\n${lines}\nend`;
  await LAB.script(net, 'ISP', I('ISP', 'interface g0/0/0\n ip address 203.0.113.1 255.255.255.252\n no shutdown\ninterface loopback0\n description INTERNET\n ip address 8.8.8.8 255.255.255.255\nip route 10.0.0.0 255.0.0.0 203.0.113.2'));
  await LAB.script(net, 'R1', I('R1', 'interface g0/0/0\n description TO-R2\n ip address 10.255.255.1 255.255.255.252\n no shutdown\ninterface g0/0/1\n description TO-R3\n ip address 10.255.255.5 255.255.255.252\n no shutdown\ninterface g0/0/2\n description TO-ISP\n ip address 203.0.113.2 255.255.255.252\n no shutdown\ninterface loopback1\n description LAN-R1\n ip address 10.1.0.1 255.255.255.0\nip route 0.0.0.0 0.0.0.0 203.0.113.1'));
  await LAB.script(net, 'R2', I('R2', 'interface g0/0/0\n description TO-R1\n ip address 10.255.255.2 255.255.255.252\n no shutdown\ninterface g0/0/1\n description TO-R3\n ip address 10.255.255.9 255.255.255.252\n no shutdown\ninterface g0/0/2\n description LAN-R2\n ip address 10.2.0.1 255.255.255.0\n no shutdown'));
  await LAB.script(net, 'R3', I('R3', 'interface g0/0/0\n description TO-R1\n ip address 10.255.255.6 255.255.255.252\n no shutdown\ninterface g0/0/1\n description TO-R2\n ip address 10.255.255.10 255.255.255.252\n no shutdown\ninterface g0/0/2\n description LAN-R3\n ip address 10.3.0.1 255.255.255.0\n no shutdown'));
  await LAB.script(net, 'SW2', 'configure terminal\nhostname SW2\nend');
  await LAB.script(net, 'SW3', 'configure terminal\nhostname SW3\nend');
  LAB.pc(net, 'PC2', '10.2.0.10', '255.255.255.0', '10.2.0.1');
  LAB.pc(net, 'PC3', '10.3.0.10', '255.255.255.0', '10.3.0.1');
};
TOPO.ospfSolution = async function (net) {
  await LAB.script(net, 'R1', LAB.sol('phase-3-connectivite-ip/lab-3.3-ospf-point-a-point/solution/R1.txt'));
  await LAB.script(net, 'R2', LAB.sol('phase-3-connectivite-ip/lab-3.3-ospf-point-a-point/solution/R2.txt'));
  await LAB.script(net, 'R3', LAB.sol('phase-3-connectivite-ip/lab-3.3-ospf-point-a-point/solution/R3.txt'));
};

TOPO.services = async function (net, opts) {
  opts = opts || {};
  LAB.devs(net, [
    ['server', 'SRV-EXT', 120, 70], ['router', 'ISP', 330, 70], ['router', 'R1-EDGE', 330, 230], ['switch', 'SW-DMZ', 110, 230], ['server', 'SRV-DMZ', 110, 380],
    ['l3switch', 'DSW1', 330, 390], ['switch', 'ASW1', 200, 540],
    ['pc', 'PC1', 60, 680], ['pc', 'PC2', 170, 690], ['pc', 'PC3', 280, 690], ['pc', 'PC-ADMIN', 390, 680],
    ['server', 'SRV-DNS', 560, 300], ['server', 'SRV-LOG', 650, 390], ['server', 'SRV-NMS', 650, 500], ['server', 'SRV-FTP', 560, 590]
  ]);
  LAB.links(net, [
    ['SRV-EXT', 'fa0', 'ISP', 'g0/0/1'], ['ISP', 'g0/0/0', 'R1-EDGE', 'g0/0/1'], ['R1-EDGE', 'g0/0/2', 'SW-DMZ', 'fa0/24'], ['SRV-DMZ', 'fa0', 'SW-DMZ', 'fa0/1'],
    ['R1-EDGE', 'g0/0/0', 'DSW1', 'g1/0/24'], ['DSW1', 'g1/0/1', 'ASW1', 'g0/1'],
    ['DSW1', 'g1/0/2', 'SRV-DNS', 'fa0'], ['DSW1', 'g1/0/3', 'SRV-LOG', 'fa0'], ['DSW1', 'g1/0/4', 'SRV-NMS', 'fa0'], ['DSW1', 'g1/0/5', 'SRV-FTP', 'fa0'],
    ['PC1', 'fa0', 'ASW1', 'fa0/1'], ['PC2', 'fa0', 'ASW1', 'fa0/2'], ['PC3', 'fa0', 'ASW1', 'fa0/11'], ['PC-ADMIN', 'fa0', 'ASW1', 'fa0/24']
  ]);
  const B = 'phase-4-services-ip/base/solution/';
  await LAB.script(net, 'ISP', LAB.sol(B + 'ISP.txt'));
  await LAB.script(net, 'R1-EDGE', LAB.sol(B + 'R1-EDGE.txt'));
  await LAB.script(net, 'DSW1', LAB.sol(B + 'DSW1.txt'));
  await LAB.script(net, 'ASW1', LAB.sol(B + 'ASW1.txt'));
  await LAB.script(net, 'SW-DMZ', 'configure terminal\nhostname SW-DMZ\nno ip domain-lookup\nend');
  LAB.pc(net, 'SRV-EXT', '8.8.8.8', '255.255.255.0', '8.8.8.1');
  LAB.pc(net, 'SRV-DMZ', '172.16.0.10', '255.255.255.0', '172.16.0.1');
  LAB.pc(net, 'SRV-DNS', '10.10.30.10', '255.255.255.0', '10.10.30.1');
  LAB.pc(net, 'SRV-LOG', '10.10.30.20', '255.255.255.0', '10.10.30.1');
  LAB.pc(net, 'SRV-NMS', '10.10.30.30', '255.255.255.0', '10.10.30.1');
  LAB.pc(net, 'SRV-FTP', '10.10.30.40', '255.255.255.0', '10.10.30.1');
  LAB.pc(net, 'PC-ADMIN', '10.10.99.10', '255.255.255.0', '10.10.99.1', '10.10.30.10');
  for (const p of ['PC1', 'PC2', 'PC3']) net.dev(p).host.dhcp = true;
  const ext = net.dev('SRV-EXT').services; ext.dns.on = true; ext.dns.records = [{ name: 'www.internet.com', ip: '8.8.8.8' }];
  const dns = net.dev('SRV-DNS').services; dns.dns.on = true;
  dns.dns.records = [{ name: 'www.internet.com', ip: '8.8.8.8' }, { name: 'log.netcorp.local', ip: '10.10.30.20' }, { name: 'ftp.netcorp.local', ip: '10.10.30.40' }, { name: 'www.netcorp.com', ip: '198.51.100.10' }];
  for (const s of ['SRV-DNS', 'SRV-LOG', 'SRV-NMS', 'SRV-EXT', 'SRV-DMZ']) net.dev(s).services.ftp.on = s === 'SRV-FTP';
  net.dev('SRV-FTP').services.ftp.on = true;
  if (opts.dhcp) {
    await LAB.script(net, 'R1-EDGE', LAB.sol('phase-4-services-ip/lab-4.1-dhcp-relais/solution/R1-EDGE.txt'));
    await LAB.script(net, 'DSW1', LAB.sol('phase-4-services-ip/lab-4.1-dhcp-relais/solution/DSW1.txt'));
    net.dev('SRV-DNS').services.dhcp = { on: true, pools: [{ name: 'STAFF', gw: '10.10.20.1', dns: '10.10.30.10', start: '10.10.20.50', mask: '255.255.255.0', max: 100 }] };
    net.changed();
    for (const p of ['PC1', 'PC2', 'PC3']) LAB.pcDhcp(net, p);
  }
};
TOPO.dhcpSrv = net => { net.dev('SRV-DNS').services.dhcp = { on: true, pools: [{ name: 'STAFF', gw: '10.10.20.1', dns: '10.10.30.10', start: '10.10.20.50', mask: '255.255.255.0', max: 100 }] }; };

/* =================================================================
 *                           LES LABS
 * ================================================================= */
const LABS = [];

LABS.push({
  id: '1.1', phase: 1, title: 'Premier réseau & câblage', level: '🟢', duration: '1 h', blueprint: '1.1 – 1.4',
  readme: 'phase-1-fondamentaux/lab-1.1-premier-reseau',
  intro: `Les équipements sont posés mais <b>rien n'est câblé</b>. Utilisez l'outil <b>🔌 Câble</b> de la barre d'outils, puis cliquez sur les deux équipements à relier et choisissez les ports.
  <br>La console de R1 s'ouvre par un <b>double-clic</b> sur R1 (équivalent du câble console + Terminal de PC-ADMIN).`,
  build: async net => {
    LAB.devs(net, [['router', 'R1', 450, 140], ['switch', 'SW1', 230, 300], ['switch', 'SW2', 670, 300],
      ['pc', 'PC1', 120, 470], ['pc', 'PC2', 320, 480], ['pc', 'PC3', 580, 480], ['pc', 'PC4', 780, 470], ['pc', 'PC-ADMIN', 450, 30]]);
  },
  tasks: [
    { t: 'Câbler PC1 Fa0 ↔ SW1 Fa0/1 et PC2 Fa0 ↔ SW1 Fa0/2', c: n => C.link(n, 'PC1', 'fa0', 'SW1', 'fa0/1') && C.link(n, 'PC2', 'fa0', 'SW1', 'fa0/2') },
    { t: 'Câbler SW1 Fa0/24 ↔ R1 G0/0/0', c: n => C.link(n, 'SW1', 'fa0/24', 'R1', 'g0/0/0') },
    { t: 'Câbler PC3/PC4 sur SW2 Fa0/1-2 et SW2 Fa0/24 ↔ R1 G0/0/1', c: n => C.link(n, 'PC3', 'fa0', 'SW2', 'fa0/1') && C.link(n, 'PC4', 'fa0', 'SW2', 'fa0/2') && C.link(n, 'SW2', 'fa0/24', 'R1', 'g0/0/1') },
    { t: 'Constater que les liens vers R1 restent rouges (interfaces shutdown par défaut), puis configurer R1 G0/0/0 = 192.168.1.1/24', c: n => C.ip(n, 'R1', 'g0/0/0', '192.168.1.1', '255.255.255.0'), hint: 'enable → configure terminal → interface g0/0/0 → ip address 192.168.1.1 255.255.255.0' },
    { t: 'R1 G0/0/1 = 192.168.2.1/24', c: n => C.ip(n, 'R1', 'g0/0/1', '192.168.2.1', '255.255.255.0') },
    { t: 'Activer les deux interfaces (no shutdown) : up/up', c: n => C.up(n, 'R1', 'g0/0/0') && C.up(n, 'R1', 'g0/0/1'), hint: 'show ip interface brief pour vérifier' },
    { t: 'Configurer l\'IP des 4 PC (PC1 .10, PC2 .11 dans 192.168.1.0/24 ; PC3 .10, PC4 .11 dans 192.168.2.0/24, passerelles .1)', c: n => C.pc(n, 'PC1', '192.168.1.10', '255.255.255.0', '192.168.1.1') && C.pc(n, 'PC2', '192.168.1.11', '255.255.255.0', '192.168.1.1') && C.pc(n, 'PC3', '192.168.2.10', '255.255.255.0', '192.168.2.1') && C.pc(n, 'PC4', '192.168.2.11', '255.255.255.0', '192.168.2.1'), hint: 'Double-clic sur un PC → onglet « Configuration IP »' },
    { t: 'Ping PC1 → PC2 (même LAN)', c: n => C.ping(n, 'PC1', '192.168.1.11') },
    { t: 'Ping PC1 → passerelle 192.168.1.1', c: n => C.ping(n, 'PC1', '192.168.1.1') },
    { t: 'Ping PC1 → PC3 (LAN distant, à travers R1)', c: n => C.ping(n, 'PC1', '192.168.2.10') },
    { t: 'Sauvegarder la configuration de R1 (copy running-config startup-config)', c: n => C.saved(n, 'R1', /192\.168\.2\.1/) }
  ],
  solution: [{ dev: 'R1', text: () => LAB.sol('phase-1-fondamentaux/lab-1.1-premier-reseau/solution/R1.txt') },
    { pc: 'PC1', ip: '192.168.1.10', mask: '255.255.255.0', gw: '192.168.1.1' }, { pc: 'PC2', ip: '192.168.1.11', mask: '255.255.255.0', gw: '192.168.1.1' },
    { pc: 'PC3', ip: '192.168.2.10', mask: '255.255.255.0', gw: '192.168.2.1' }, { pc: 'PC4', ip: '192.168.2.11', mask: '255.255.255.0', gw: '192.168.2.1' },
    { links: [['PC1', 'fa0', 'SW1', 'fa0/1'], ['PC2', 'fa0', 'SW1', 'fa0/2'], ['SW1', 'fa0/24', 'R1', 'g0/0/0'], ['PC3', 'fa0', 'SW2', 'fa0/1'], ['PC4', 'fa0', 'SW2', 'fa0/2'], ['SW2', 'fa0/24', 'R1', 'g0/0/1']] }],
  extra: 'Expérience : supprimez la passerelle de PC3 puis refaites PC1 → PC3. La requête arrive mais la réponse ne peut pas revenir : une communication nécessite un chemin aller ET retour.',
  questions: [['Quelle couche OSI gère l\'adressage IP ? Et l\'adressage MAC ?', 'Couche 3 (réseau) / couche 2 (liaison).'],
    ['Différence entre une route C et une route L ?', 'C = réseau directement connecté ; L = adresse locale de l\'interface elle-même (/32).'],
    ['Qu\'indique un compteur « late collisions » qui augmente ?', 'Un mismatch de duplex (un côté full, l\'autre half).']]
});

LABS.push({
  id: '1.2', phase: 1, title: 'Navigation IOS & configuration de base', level: '🟢', duration: '1 h 30', blueprint: '2.8, 5.3',
  readme: 'phase-1-fondamentaux/lab-1.2-ios-config-base',
  intro: `Parcourez les modes IOS (<code>enable</code>, <code>configure terminal</code>, <code>interface</code>, <code>exit</code>, <code>end</code>). Utilisez <b>?</b> et la touche <b>Tab</b>.
  Tapez une commande inconnue (<code>hello</code>) : observez le délai de résolution DNS, puis corrigez avec <code>no ip domain-lookup</code>.`,
  build: async net => {
    LAB.devs(net, [['router', 'R1', 560, 150], ['switch', 'SW1', 330, 300], ['pc', 'PC1', 160, 470], ['pc', 'PC-ADMIN', 480, 470]]);
    LAB.links(net, [['PC1', 'fa0', 'SW1', 'fa0/1'], ['PC-ADMIN', 'fa0', 'SW1', 'fa0/2'], ['SW1', 'fa0/24', 'R1', 'g0/0/1']]);
    LAB.pc(net, 'PC1', '192.168.10.10', '255.255.255.0', '192.168.10.1');
    LAB.pc(net, 'PC-ADMIN', '192.168.10.20', '255.255.255.0', '192.168.10.1');
  },
  tasks: [
    { t: 'Hostnames : R1 et SW1', c: n => n.dev('R1').hostname === 'R1' && n.dev('SW1').hostname === 'SW1' },
    { t: 'no ip domain-lookup (R1 et SW1)', c: n => !n.dev('R1').domainLookup && !n.dev('SW1').domainLookup },
    { t: 'enable secret class (R1 et SW1)', c: n => ['R1', 'SW1'].every(l => n.dev(l).enableSecret && n.dev(l).enableSecret.plain === 'class') },
    { t: 'Console : password cisco + login + logging synchronous + exec-timeout 5 0', c: n => ['R1', 'SW1'].every(l => { const c = n.dev(l).lines.con; return c.pw && c.pw.pw === 'cisco' && c.login && c.logsync && c.execTimeout === '5 0'; }) },
    { t: 'VTY : password cisco + login + transport input telnet', c: n => ['R1', 'SW1'].every(l => { const v = n.dev(l).lines.vty; return v.pw && v.pw.pw === 'cisco' && v.login && v.transport === 'telnet'; }) },
    { t: 'service password-encryption (mots de passe type 7 dans show run)', c: n => C.cfg(n, 'R1', /line con 0[\s\S]*password 7 /) && C.cfg(n, 'SW1', /line con 0[\s\S]*password 7 /) },
    { t: 'Bannière MOTD « Acces reserve au personnel autorise »', c: n => ['R1', 'SW1'].every(l => /Acces reserve/i.test(n.dev(l).banner || '')) },
    { t: 'Descriptions sur les interfaces utilisées (R1 G0/0/1, SW1 Fa0/1, Fa0/2, Fa0/24)', c: n => C.it(n, 'R1', 'g0/0/1').desc && ['fa0/1', 'fa0/2', 'fa0/24'].every(i => C.it(n, 'SW1', i).desc) },
    { t: 'R1 G0/0/1 = 192.168.10.1/24 up/up', c: n => C.ip(n, 'R1', 'g0/0/1', '192.168.10.1', '255.255.255.0') && C.up(n, 'R1', 'g0/0/1') },
    { t: 'SW1 : SVI VLAN 1 = 192.168.10.254/24 (no shutdown) + ip default-gateway 192.168.10.1', c: n => C.ip(n, 'SW1', 'vlan1', '192.168.10.254', '255.255.255.0') && C.up(n, 'SW1', 'vlan1') && n.dev('SW1').defaultGw === '192.168.10.1' },
    { t: 'Depuis PC-ADMIN : telnet 192.168.10.254 fonctionne (bannière puis mot de passe)', c: n => C.tcp(n, 'PC-ADMIN', '192.168.10.254', 23) && n.dev('SW1').lines.vty.pw },
    { t: 'Sauvegarder les deux équipements (copy running-config startup-config)', c: n => C.saved(n, 'R1', /hostname R1/) && C.saved(n, 'SW1', /hostname SW1/) }
  ],
  solution: [{ dev: 'R1', text: () => LAB.sol('phase-1-fondamentaux/lab-1.2-ios-config-base/solution/R1.txt') }, { dev: 'SW1', text: () => LAB.sol('phase-1-fondamentaux/lab-1.2-ios-config-base/solution/SW1.txt') }],
  extra: 'Bonus : changez le hostname en TEST puis « reload » SANS sauvegarder. Quel hostname au redémarrage ? Comparez show startup-config et show running-config.',
  questions: [['Différence enable password / enable secret ? Lequel gagne ?', 'enable secret est haché (MD5 type 5 ou mieux) et prend toujours le dessus.'],
    ['Pourquoi un switch L2 a-t-il besoin d\'une ip default-gateway ?', 'Pour que sa SVI de management réponde aux hôtes d\'autres sous-réseaux (il ne route pas).'],
    ['Où sont stockées startup-config, running-config et l\'IOS ?', 'Startup = NVRAM ; running = RAM ; IOS = Flash.']]
});

LABS.push({
  id: '1.3', phase: 1, title: 'Subnetting VLSM', level: '🟢', duration: '2 h', blueprint: '1.6, 1.7, 1.10',
  readme: 'phase-1-fondamentaux/lab-1.3-subnetting-vlsm',
  intro: `Bloc <b>192.168.50.0/24</b> à découper en VLSM : LAN-A 100 hôtes, LAN-B 50, LAN-C 20, LAN-D 10, WAN 2. Commencez par l'<b>exercice papier</b> ci-dessous (il est corrigé automatiquement), puis configurez.`,
  quiz: [
    { q: 'LAN-A (100 hôtes) — préfixe', a: ['/25', '25', '255.255.255.128'] }, { q: 'LAN-A — adresse réseau', a: ['192.168.50.0'] }, { q: 'LAN-A — broadcast', a: ['192.168.50.127'] },
    { q: 'LAN-B (50 hôtes) — préfixe', a: ['/26', '26', '255.255.255.192'] }, { q: 'LAN-B — adresse réseau', a: ['192.168.50.128'] }, { q: 'LAN-B — broadcast', a: ['192.168.50.191'] },
    { q: 'LAN-C (20 hôtes) — préfixe', a: ['/27', '27', '255.255.255.224'] }, { q: 'LAN-C — adresse réseau', a: ['192.168.50.192'] },
    { q: 'LAN-D (10 hôtes) — préfixe', a: ['/28', '28', '255.255.255.240'] }, { q: 'LAN-D — adresse réseau', a: ['192.168.50.224'] },
    { q: 'WAN (2 hôtes) — préfixe', a: ['/30', '30', '255.255.255.252'] }, { q: 'WAN — adresse réseau', a: ['192.168.50.240'] }
  ],
  build: async net => {
    LAB.devs(net, [['router', 'R1', 330, 260], ['router', 'R2', 630, 260], ['switch', 'SW-A', 140, 140], ['switch', 'SW-B', 140, 400], ['switch', 'SW-C', 820, 140], ['switch', 'SW-D', 820, 400],
      ['pc', 'PC-A', 60, 40], ['pc', 'PC-B', 60, 520], ['pc', 'PC-C', 900, 40], ['pc', 'PC-D', 900, 520]]);
    LAB.links(net, [['R1', 'g0/0/0', 'SW-A', 'fa0/24'], ['R1', 'g0/0/1', 'SW-B', 'fa0/24'], ['R1', 'g0/0/2', 'R2', 'g0/0/2'], ['R2', 'g0/0/0', 'SW-C', 'fa0/24'], ['R2', 'g0/0/1', 'SW-D', 'fa0/24'],
      ['PC-A', 'fa0', 'SW-A', 'fa0/1'], ['PC-B', 'fa0', 'SW-B', 'fa0/1'], ['PC-C', 'fa0', 'SW-C', 'fa0/1'], ['PC-D', 'fa0', 'SW-D', 'fa0/1']]);
  },
  tasks: [
    { t: 'R1 : G0/0/0 .1/25, G0/0/1 .129/26, G0/0/2 .241/30 (up/up)', c: n => C.ip(n, 'R1', 'g0/0/0', '192.168.50.1', '255.255.255.128') && C.ip(n, 'R1', 'g0/0/1', '192.168.50.129', '255.255.255.192') && C.ip(n, 'R1', 'g0/0/2', '192.168.50.241', '255.255.255.252') && C.up(n, 'R1', 'g0/0/2') },
    { t: 'R2 : G0/0/0 .193/27, G0/0/1 .225/28, G0/0/2 .242/30 (up/up)', c: n => C.ip(n, 'R2', 'g0/0/0', '192.168.50.193', '255.255.255.224') && C.ip(n, 'R2', 'g0/0/1', '192.168.50.225', '255.255.255.240') && C.ip(n, 'R2', 'g0/0/2', '192.168.50.242', '255.255.255.252') && C.up(n, 'R2', 'g0/0/0') },
    { t: 'PC-A .126/25, PC-B .190/26, PC-C .222/27, PC-D .238/28 (dernière adresse utilisable)', c: n => C.pc(n, 'PC-A', '192.168.50.126', '255.255.255.128', '192.168.50.1') && C.pc(n, 'PC-B', '192.168.50.190', '255.255.255.192', '192.168.50.129') && C.pc(n, 'PC-C', '192.168.50.222', '255.255.255.224', '192.168.50.193') && C.pc(n, 'PC-D', '192.168.50.238', '255.255.255.240', '192.168.50.225') },
    { t: 'R1 : route statique RÉSUMÉE 192.168.50.192/26 via 192.168.50.242', c: n => C.route(n, 'R1', '192.168.50.192/26', 'S') },
    { t: 'R2 : routes vers 192.168.50.0/25 et 192.168.50.128/26 via 192.168.50.241', c: n => C.route(n, 'R2', '192.168.50.0/25', 'S') && C.route(n, 'R2', '192.168.50.128/26', 'S') },
    { t: 'Ping PC-A → PC-D et PC-B → PC-C', c: n => C.ping(n, 'PC-A', '192.168.50.238') && C.ping(n, 'PC-B', '192.168.50.222') },
    { t: 'Piège : essayez de donner 192.168.50.191 à PC-B (le simulateur refuse : pourquoi ?) — cochez en ayant compris', c: () => true, manual: true }
  ],
  solution: [{ dev: 'R1', text: () => LAB.sol('phase-1-fondamentaux/lab-1.3-subnetting-vlsm/solution/R1.txt') }, { dev: 'R2', text: () => LAB.sol('phase-1-fondamentaux/lab-1.3-subnetting-vlsm/solution/R2.txt') },
    { pc: 'PC-A', ip: '192.168.50.126', mask: '255.255.255.128', gw: '192.168.50.1' }, { pc: 'PC-B', ip: '192.168.50.190', mask: '255.255.255.192', gw: '192.168.50.129' },
    { pc: 'PC-C', ip: '192.168.50.222', mask: '255.255.255.224', gw: '192.168.50.193' }, { pc: 'PC-D', ip: '192.168.50.238', mask: '255.255.255.240', gw: '192.168.50.225' }],
  questions: [['10.45.77.200/19 : réseau, broadcast, hôtes ?', '10.45.64.0 – 10.45.95.255 – 8190 hôtes'], ['172.20.130.5/21 ?', '172.20.128.0 – 172.20.135.255 – 2046 hôtes'], ['192.168.7.99/27 ?', '192.168.7.96 – 192.168.7.127 – 30 hôtes']]
});

LABS.push({
  id: '2.1', phase: 2, title: 'VLAN & ports d\'accès', level: '🟢', duration: '1 h', blueprint: '2.1',
  readme: 'phase-2-acces-reseau/lab-2.1-vlan',
  intro: `Un seul switch, 6 VLAN. PC5 est branché sur Fa0/5 (port « téléphone » : data VLAN 10 + voice VLAN 50). Commencez par <code>show vlan brief</code>.`,
  build: async net => {
    LAB.devs(net, [['switch', 'SW1', 450, 200], ['pc', 'PC1', 120, 420], ['pc', 'PC2', 240, 450], ['pc', 'PC3', 380, 470], ['pc', 'PC4', 520, 470], ['server', 'SRV1', 660, 450], ['pc', 'PC5', 790, 410]]);
    LAB.links(net, [['PC1', 'fa0', 'SW1', 'fa0/1'], ['PC2', 'fa0', 'SW1', 'fa0/2'], ['PC3', 'fa0', 'SW1', 'fa0/11'], ['PC4', 'fa0', 'SW1', 'fa0/12'], ['SRV1', 'fa0', 'SW1', 'fa0/21'], ['PC5', 'fa0', 'SW1', 'fa0/5']]);
    LAB.pc(net, 'PC1', '192.168.10.11', '255.255.255.0', '192.168.10.1'); LAB.pc(net, 'PC2', '192.168.10.12', '255.255.255.0', '192.168.10.1');
    LAB.pc(net, 'PC3', '192.168.20.13', '255.255.255.0', '192.168.20.1'); LAB.pc(net, 'PC4', '192.168.20.14', '255.255.255.0', '192.168.20.1');
    LAB.pc(net, 'SRV1', '192.168.30.100', '255.255.255.0', '192.168.30.1'); LAB.pc(net, 'PC5', '192.168.10.15', '255.255.255.0', '192.168.10.1');
    await LAB.script(net, 'SW1', 'configure terminal\nhostname SW1\nend');
  },
  tasks: [
    { t: 'Créer les VLAN 10 USERS, 20 COMPTA, 30 SERVERS, 50 VOICE, 99 MGMT, 666 BLACKHOLE', c: n => [[10, 'USERS'], [20, 'COMPTA'], [30, 'SERVERS'], [50, 'VOICE'], [99, 'MGMT'], [666, 'BLACKHOLE']].every(([v, nm]) => C.vlan(n, 'SW1', v, nm)) },
    { t: 'Fa0/1-2 en access VLAN 10 (interface range)', c: n => C.access(n, 'SW1', 'fa0/1', 10) && C.access(n, 'SW1', 'fa0/2', 10) },
    { t: 'Fa0/11-12 en access VLAN 20', c: n => C.access(n, 'SW1', 'fa0/11', 20) && C.access(n, 'SW1', 'fa0/12', 20) },
    { t: 'Fa0/21 en access VLAN 30', c: n => C.access(n, 'SW1', 'fa0/21', 30) },
    { t: 'Fa0/5 : access VLAN 10 + voice VLAN 50', c: n => C.access(n, 'SW1', 'fa0/5', 10) && C.it(n, 'SW1', 'fa0/5').voiceVlan === 50 },
    { t: 'Ports inutilisés (Fa0/3-4, 6-10, 13-20, 22-24, G0/1-2) : VLAN 666 + shutdown', c: n => { const used = ['FastEthernet0/1', 'FastEthernet0/2', 'FastEthernet0/5', 'FastEthernet0/11', 'FastEthernet0/12', 'FastEthernet0/21']; return Object.values(n.dev('SW1').intfs).filter(i => i.kind === 'phys' && !used.includes(i.name)).every(i => i.accessVlan === 666 && i.shutdown); } },
    { t: 'SVI VLAN 99 = 192.168.99.254/24 et shutdown de la SVI VLAN 1', c: n => C.ip(n, 'SW1', 'vlan99', '192.168.99.254', '255.255.255.0') && C.it(n, 'SW1', 'vlan1').shutdown },
    { t: 'Test : PC1 → PC2 ✅ et PC5 → PC1 ✅', c: n => C.ping(n, 'PC1', '192.168.10.12') && C.ping(n, 'PC5', '192.168.10.11') },
    { t: 'Test : PC1 → PC3 ❌ (deux VLAN = deux domaines de broadcast, pas de routage)', c: n => C.noping(n, 'PC1', '192.168.20.13') && C.access(n, 'SW1', 'fa0/11', 20) }
  ],
  solution: [{ dev: 'SW1', text: () => LAB.sol('phase-2-acces-reseau/lab-2.1-vlan/solution/SW1.txt') }],
  extra: 'Expérience : « no vlan 20 » puis show vlan brief : Fa0/11-12 disparaissent (ports inactifs). Recréez le VLAN 20.',
  questions: [['Où sont stockés les VLAN 1-1005 ? Survivent-ils à erase startup-config ?', 'Dans flash:vlan.dat — oui ; il faut aussi « delete flash:vlan.dat » (essayez-le ici, puis reload !).'],
    ['Plage normale / étendue ?', 'Normale 1-1005, étendue 1006-4094.'], ['Pourquoi éviter le VLAN 1 ?', 'VLAN par défaut de tous les ports, natif des trunks, porte CDP/VTP/DTP : bonne pratique de sécurité.']]
});

LABS.push({
  id: '2.2', phase: 2, title: 'Trunks 802.1Q, VLAN natif & DTP', level: '🟢', duration: '1 h', blueprint: '2.2',
  readme: 'phase-2-acces-reseau/lab-2.2-trunk-8021q',
  intro: `Trois switches en chaîne. Avant toute configuration de trunk, observez <code>show interfaces g0/1 switchport</code> : <i>dynamic auto</i> + <i>dynamic auto</i> = pas de trunk !`,
  build: async net => {
    LAB.devs(net, [['switch', 'SW1', 200, 200], ['switch', 'SW2', 480, 200], ['switch', 'SW3', 760, 200],
      ['pc', 'PC1', 100, 380], ['pc', 'PC3', 280, 400], ['pc', 'PC2', 420, 400], ['pc', 'PC4', 560, 400], ['pc', 'PC5', 700, 400], ['server', 'SRV1', 860, 380]]);
    LAB.links(net, [['SW1', 'g0/1', 'SW2', 'g0/1'], ['SW2', 'g0/2', 'SW3', 'g0/1'], ['PC1', 'fa0', 'SW1', 'fa0/1'], ['PC3', 'fa0', 'SW1', 'fa0/11'], ['PC2', 'fa0', 'SW2', 'fa0/1'], ['PC4', 'fa0', 'SW2', 'fa0/11'], ['PC5', 'fa0', 'SW3', 'fa0/1'], ['SRV1', 'fa0', 'SW3', 'fa0/21']]);
    LAB.pc(net, 'PC1', '192.168.10.11', '255.255.255.0', '192.168.10.1'); LAB.pc(net, 'PC2', '192.168.10.12', '255.255.255.0', '192.168.10.1'); LAB.pc(net, 'PC5', '192.168.10.15', '255.255.255.0', '192.168.10.1');
    LAB.pc(net, 'PC3', '192.168.20.13', '255.255.255.0', '192.168.20.1'); LAB.pc(net, 'PC4', '192.168.20.14', '255.255.255.0', '192.168.20.1'); LAB.pc(net, 'SRV1', '192.168.30.100', '255.255.255.0', '192.168.30.1');
    for (const s of ['SW1', 'SW2', 'SW3']) await LAB.script(net, s, 'configure terminal\nhostname ' + s + '\nend');
  },
  tasks: [
    { t: 'VLAN 10, 20, 30, 99, 999 créés sur les trois switches', c: n => ['SW1', 'SW2', 'SW3'].every(s => [10, 20, 30, 99, 999].every(v => C.vlan(n, s, v))) },
    { t: 'Ports d\'accès : Fa0/1 → VLAN 10, Fa0/11 → VLAN 20 (SW1, SW2), SW3 Fa0/1 → 10 et Fa0/21 → 30', c: n => C.access(n, 'SW1', 'fa0/1', 10) && C.access(n, 'SW1', 'fa0/11', 20) && C.access(n, 'SW2', 'fa0/1', 10) && C.access(n, 'SW2', 'fa0/11', 20) && C.access(n, 'SW3', 'fa0/1', 10) && C.access(n, 'SW3', 'fa0/21', 30) },
    { t: 'Trunks statiques (switchport mode trunk + nonegotiate) sur SW1 G0/1, SW2 G0/1-2, SW3 G0/1', c: n => [['SW1', 'g0/1'], ['SW2', 'g0/1'], ['SW2', 'g0/2'], ['SW3', 'g0/1']].every(([s, i]) => C.trunk(n, s, i) && C.it(n, s, i).swMode === 'trunk' && C.it(n, s, i).nonegotiate) },
    { t: 'VLAN natif 999 sur tous les trunks', c: n => [['SW1', 'g0/1'], ['SW2', 'g0/1'], ['SW2', 'g0/2'], ['SW3', 'g0/1']].every(([s, i]) => C.it(n, s, i).nativeVlan === 999) },
    { t: 'Allowed : SW1–SW2 = 10,20,30,99 ; SW2–SW3 = 10,30,99', c: n => { const a = (s, i) => U.vlanListStr(C.it(n, s, i).allowed || []); return a('SW1', 'g0/1') === '10,20,30,99' && a('SW2', 'g0/1') === '10,20,30,99' && a('SW2', 'g0/2') === '10,30,99' && a('SW3', 'g0/1') === '10,30,99'; } },
    { t: 'SVI VLAN 99 : SW1 .251, SW2 .252, SW3 .253 (192.168.99.0/24)', c: n => C.ip(n, 'SW1', 'vlan99', '192.168.99.251') && C.ip(n, 'SW2', 'vlan99', '192.168.99.252') && C.ip(n, 'SW3', 'vlan99', '192.168.99.253') },
    { t: 'Tests : PC1 ↔ PC2 ↔ PC5 ✅, PC3 ↔ PC4 ✅', c: n => C.ping(n, 'PC1', '192.168.10.12') && C.ping(n, 'PC1', '192.168.10.15') && C.ping(n, 'PC3', '192.168.20.14') },
    { t: 'Depuis SW1 : ping 192.168.99.253 ✅ (management à travers 2 trunks)', c: n => C.ping(n, 'SW1', '192.168.99.253') },
    { t: 'Panne volontaire : remettez le natif à 1 sur SW3 G0/1, observez %CDP-4-NATIVE_VLAN_MISMATCH, puis corrigez (cochez quand c\'est fait)', c: () => true, manual: true }
  ],
  solution: ['SW1', 'SW2', 'SW3'].map(s => ({ dev: s, text: () => LAB.sol('phase-2-acces-reseau/lab-2.2-trunk-8021q/solution/' + s + '.txt') })),
  questions: [['Quelle trame n\'est pas étiquetée sur un trunk 802.1Q ?', 'Celles du VLAN natif.'], ['Taille et champs du tag 802.1Q ?', '4 octets : TPID 0x8100, PCP (3 bits), DEI (1 bit), VLAN ID (12 bits).'],
    ['Pourquoi changer le VLAN natif ?', 'Pour contrer le VLAN hopping par double-tagging (avec nonegotiate).']]
});

LABS.push({
  id: '2.3A', phase: 2, title: 'Inter-VLAN : Router-on-a-Stick', level: '🟡', duration: '1 h', blueprint: '2.1, 3.1',
  readme: 'phase-2-acces-reseau/lab-2.3-inter-vlan',
  intro: `R1 route entre les VLAN grâce à des <b>sous-interfaces 802.1Q</b> sur G0/0/1. Pensez au <code>no shutdown</code> sur l'interface <b>physique</b>.`,
  build: async net => {
    LAB.devs(net, [['router', 'R1', 450, 80], ['switch', 'SW1', 450, 270], ['pc', 'PC1', 220, 440], ['pc', 'PC2', 450, 470], ['server', 'SRV1', 680, 440]]);
    LAB.links(net, [['R1', 'g0/0/1', 'SW1', 'g0/1'], ['PC1', 'fa0', 'SW1', 'fa0/1'], ['PC2', 'fa0', 'SW1', 'fa0/11'], ['SRV1', 'fa0', 'SW1', 'fa0/21']]);
    LAB.pc(net, 'PC1', '192.168.10.11', '255.255.255.0', '192.168.10.1'); LAB.pc(net, 'PC2', '192.168.20.12', '255.255.255.0', '192.168.20.1'); LAB.pc(net, 'SRV1', '192.168.30.100', '255.255.255.0', '192.168.30.1');
  },
  tasks: [
    { t: 'SW1 : VLAN 10/20/30/99/999 + ports d\'accès Fa0/1 (10), Fa0/11 (20), Fa0/21 (30)', c: n => [10, 20, 30, 99, 999].every(v => C.vlan(n, 'SW1', v)) && C.access(n, 'SW1', 'fa0/1', 10) && C.access(n, 'SW1', 'fa0/11', 20) && C.access(n, 'SW1', 'fa0/21', 30) },
    { t: 'SW1 G0/1 en trunk, natif 999', c: n => C.it(n, 'SW1', 'g0/1').swMode === 'trunk' && C.it(n, 'SW1', 'g0/1').nativeVlan === 999 },
    { t: 'R1 : no shutdown sur G0/0/1 (physique, sans IP)', c: n => C.up(n, 'R1', 'g0/0/1') },
    { t: 'Sous-interfaces G0/0/1.10/.20/.30/.99 avec encapsulation dot1Q et IP .1', c: n => [10, 20, 30, 99].every(v => { const it = C.it(n, 'R1', 'g0/0/1.' + v); return it && it.encap && it.encap.vlan === v && it.ip && it.ip.addr === '192.168.' + v + '.1'; }) },
    { t: 'G0/0/1.999 : encapsulation dot1Q 999 native', c: n => { const it = C.it(n, 'R1', 'g0/0/1.999'); return !!(it && it.encap && it.encap.native && it.encap.vlan === 999); } },
    { t: 'SW1 : SVI 99 = 192.168.99.254/24 + ip default-gateway 192.168.99.1', c: n => C.ip(n, 'SW1', 'vlan99', '192.168.99.254') && n.dev('SW1').defaultGw === '192.168.99.1' },
    { t: 'PC1 → PC2 → SRV1 : routage inter-VLAN fonctionnel', c: n => C.ping(n, 'PC1', '192.168.20.12') && C.ping(n, 'PC2', '192.168.30.100') },
    { t: 'PC1 → SW1 (192.168.99.254) : management joignable via le routeur', c: n => C.ping(n, 'PC1', '192.168.99.254') }
  ],
  solution: [{ dev: 'SW1', text: () => LAB.sol('phase-2-acces-reseau/lab-2.3-inter-vlan/solution/SW1.txt') }, { dev: 'R1', text: () => LAB.sol('phase-2-acces-reseau/lab-2.3-inter-vlan/solution/A-R1-ROAS.txt') }],
  questions: [['Que faut-il sur l\'interface physique d\'un ROAS ?', 'no shutdown (l\'état des sous-interfaces en dépend), pas d\'IP en général.']]
});

LABS.push({
  id: '2.3B', phase: 2, title: 'Inter-VLAN : switch multicouche (SVI)', level: '🟡', duration: '1 h', blueprint: '2.1, 3.1',
  readme: 'phase-2-acces-reseau/lab-2.3-inter-vlan',
  intro: `Migration vers un switch L3 <b>3650</b> (DSW1) : <code>ip routing</code>, SVI par VLAN, port routé (<code>no switchport</code>) vers R1. SW1 est déjà configuré (VLAN + trunk).
  ⚠️ Sur un 3650, <code>switchport trunk encapsulation dot1q</code> doit précéder <code>switchport mode trunk</code>.`,
  build: async net => {
    LAB.devs(net, [['router', 'R1', 450, 60], ['l3switch', 'DSW1', 450, 210], ['switch', 'SW1', 450, 360], ['pc', 'PC1', 230, 510], ['pc', 'PC2', 450, 530], ['server', 'SRV1', 670, 510]]);
    LAB.links(net, [['R1', 'g0/0/0', 'DSW1', 'g1/0/24'], ['DSW1', 'g1/0/1', 'SW1', 'g0/1'], ['PC1', 'fa0', 'SW1', 'fa0/1'], ['PC2', 'fa0', 'SW1', 'fa0/11'], ['SRV1', 'fa0', 'SW1', 'fa0/21']]);
    LAB.pc(net, 'PC1', '192.168.10.11', '255.255.255.0', '192.168.10.1'); LAB.pc(net, 'PC2', '192.168.20.12', '255.255.255.0', '192.168.20.1'); LAB.pc(net, 'SRV1', '192.168.30.100', '255.255.255.0', '192.168.30.1');
    await LAB.script(net, 'SW1', LAB.sol('phase-2-acces-reseau/lab-2.3-inter-vlan/solution/SW1.txt'));
    await LAB.script(net, 'R1', 'configure terminal\nhostname R1\nend');
    await LAB.script(net, 'DSW1', 'configure terminal\nhostname DSW1\nend');
  },
  tasks: [
    { t: 'DSW1 : VLAN 10/20/30/99/999 et ip routing', c: n => [10, 20, 30, 99, 999].every(v => C.vlan(n, 'DSW1', v)) && n.dev('DSW1').ipRouting },
    { t: 'DSW1 G1/0/1 : trunk 802.1Q (encapsulation dot1q puis mode trunk), natif 999', c: n => C.trunk(n, 'DSW1', 'g1/0/1') && C.it(n, 'DSW1', 'g1/0/1').nativeVlan === 999 },
    { t: 'DSW1 G1/0/24 : port routé (no switchport) 10.255.255.2/30', c: n => !C.it(n, 'DSW1', 'g1/0/24').switchport && C.ip(n, 'DSW1', 'g1/0/24', '10.255.255.2', '255.255.255.252') },
    { t: 'SVI 10/20/30/99 = 192.168.x.1/24 toutes up/up', c: n => [10, 20, 30, 99].every(v => C.ip(n, 'DSW1', 'vlan' + v, '192.168.' + v + '.1') && C.up(n, 'DSW1', 'vlan' + v)) },
    { t: 'R1 : G0/0/0 10.255.255.1/30 + Loopback0 1.1.1.1/32', c: n => C.ip(n, 'R1', 'g0/0/0', '10.255.255.1') && C.up(n, 'R1', 'g0/0/0') && C.ip(n, 'R1', 'loopback0', '1.1.1.1', '255.255.255.255') },
    { t: 'DSW1 : route par défaut vers R1 ; R1 : route vers 192.168.0.0/16 (résumé)', c: n => C.route(n, 'DSW1', '0.0.0.0/0', 'S*') && (C.route(n, 'R1', '192.168.0.0/16') || ['10', '20', '30', '99'].every(v => C.route(n, 'R1', '192.168.' + v + '.0/24'))) },
    { t: 'PC1 → PC2 (routé localement par DSW1) et PC1 → 1.1.1.1', c: n => C.ping(n, 'PC1', '192.168.20.12') && C.ping(n, 'PC1', '1.1.1.1') }
  ],
  solution: [{ dev: 'DSW1', text: () => LAB.sol('phase-2-acces-reseau/lab-2.3-inter-vlan/solution/B-DSW1.txt') }, { dev: 'R1', text: () => LAB.sol('phase-2-acces-reseau/lab-2.3-inter-vlan/solution/B-R1.txt') }],
  questions: [['Avantages du switch L3 par rapport au ROAS ?', 'Routage matériel (ASIC), pas de goulot sur un seul lien, scalabilité, redondance possible.'], ['Commande pour rendre un port 3650 routé ?', 'no switchport']]
});

LABS.push({
  id: '3.1', phase: 3, title: 'Routage statique IPv4 (triangle)', level: '🟡', duration: '2 h', blueprint: '3.1 – 3.3',
  readme: 'phase-3-connectivite-ip/lab-3.1-routage-statique-ipv4',
  intro: `Topologie <b>Triangle</b>. Les interfaces sont déjà configurées (fichier « triangle-base »). Configurez routes par défaut, routes <b>flottantes</b> (AD 5), une route <b>fully specified</b> et une <b>route hôte /32</b>.`,
  build: async net => { await TOPO.triangleBase(net); },
  tasks: [
    { t: 'R1 : route par défaut vers l\'ISP 203.0.113.1 (Gateway of last resort)', c: n => C.route(n, 'R1', '0.0.0.0/0', 'S*') },
    { t: 'R1 : LAN R2 (10.2.0.0/24) via R2 + flottante via R3 AD 5', c: n => n.dev('R1').staticRoutes.some(r => r.net === '10.2.0.0' && r.nh === '10.255.255.2' && r.ad === 1) && n.dev('R1').staticRoutes.some(r => r.net === '10.2.0.0' && r.nh === '10.255.255.6' && r.ad === 5) },
    { t: 'R1 : LAN R3 (10.3.0.0/24) via R3 + flottante via R2 AD 5', c: n => n.dev('R1').staticRoutes.some(r => r.net === '10.3.0.0' && r.nh === '10.255.255.6' && r.ad === 1) && n.dev('R1').staticRoutes.some(r => r.net === '10.3.0.0' && r.nh === '10.255.255.2' && r.ad === 5) },
    { t: 'R2 : défaut via R1 + flottante via R3 (AD 5) ; LAN R3 en fully specified', c: n => { const r = n.dev('R2').staticRoutes; return r.some(x => x.net === '0.0.0.0' && x.nh === '10.255.255.1') && r.some(x => x.net === '0.0.0.0' && x.ad === 5) && r.some(x => x.net === '10.3.0.0' && x.intf && x.nh); } },
    { t: 'R3 : défaut interface + next-hop via R1, flottante via R2 ; LAN R2 via R2 ; route hôte 10.2.0.100/32 via R1', c: n => { const r = n.dev('R3').staticRoutes; return r.some(x => x.net === '0.0.0.0' && x.intf && x.nh === '10.255.255.5') && r.some(x => x.net === '0.0.0.0' && x.ad === 5) && r.some(x => x.net === '10.2.0.0' && x.nh === '10.255.255.9') && r.some(x => x.net === '10.2.0.100' && x.mask === '255.255.255.255'); } },
    { t: 'Tests : PC2 → PC3, PC2 → 8.8.8.8, PC3 → 8.8.8.8', c: n => C.ping(n, 'PC2', '10.3.0.10') && C.ping(n, 'PC2', '8.8.8.8') && C.ping(n, 'PC3', '8.8.8.8') },
    { t: 'Bascule : shutdown R1 G0/0/0 → les flottantes apparaissent (show ip route static) → PC2 joint toujours 8.8.8.8 via R3. Puis no shutdown.', c: () => true, manual: true },
    { t: 'Longest match : sur R3 « show ip route 10.2.0.100 » puis « show ip route 10.2.0.10 » (cochez après analyse)', c: () => true, manual: true }
  ],
  solution: ['ISP', 'R1', 'R2', 'R3'].map(s => ({ dev: s, text: () => LAB.sol('phase-3-connectivite-ip/lab-3.1-routage-statique-ipv4/solution/' + s + '.txt') })),
  questions: [['Table : S 10.0.0.0/8, O 10.10.0.0/16, D 10.10.10.0/24, O 10.10.10.64/26, S* 0/0. Où part 10.10.10.70 ?', 'Vers le next-hop du /26 (plus long préfixe : .64 – .127).']]
});

LABS.push({
  id: '3.3', phase: 3, title: 'OSPFv2 single-area point-à-point', level: '🟡', duration: '2 h', blueprint: '3.4',
  readme: 'phase-3-connectivite-ip/lab-3.3-ospf-point-a-point',
  intro: `Triangle avec interfaces + défaut de R1 + route ISP. Configurez OSPF avec les deux méthodes (<code>network</code> et <code>ip ospf 1 area 0</code>), router-ID, passive-interface, point-to-point, bande passante de référence 10000 et <code>default-information originate</code>.`,
  build: async net => { await TOPO.triangleBase(net); },
  tasks: [
    { t: 'Router-ID : R1 1.1.1.1, R2 2.2.2.2, R3 3.3.3.3', c: n => ['R1', 'R2', 'R3'].every((r, i) => (n.dev(r).ospf[1] || {}).rid === `${i + 1}.${i + 1}.${i + 1}.${i + 1}`) },
    { t: 'R1 : network 10.0.0.0 0.255.255.255 area 0 (sans inclure 203.0.113.0/30)', c: n => (n.dev('R1').ospf[1] || { networks: [] }).networks.some(x => x.ip === '10.0.0.0' && x.wc === '0.255.255.255') },
    { t: 'R2 : network précis par interface (wildcards /30 et /24)', c: n => (n.dev('R2').ospf[1] || { networks: [] }).networks.length >= 3 },
    { t: 'R3 : OSPF activé directement sur les interfaces (ip ospf 1 area 0)', c: n => ['g0/0/0', 'g0/0/1', 'g0/0/2'].every(i => C.it(n, 'R3', i).ospf) },
    { t: 'Liens inter-routeurs en ip ospf network point-to-point (état FULL/ -)', c: n => C.nbr(n, 'R1', '2.2.2.2', /FULL\/-/) && C.nbr(n, 'R1', '3.3.3.3', /FULL\/-/) && C.nbr(n, 'R2', '3.3.3.3', /FULL\/-/) },
    { t: 'passive-interface : R1 Lo1, R2 G0/0/2, R3 G0/0/2', c: n => (n.dev('R1').ospf[1] || {}).passive?.includes('Loopback1') && (n.dev('R2').ospf[1] || {}).passive?.includes('GigabitEthernet0/0/2') && (n.dev('R3').ospf[1] || {}).passive?.includes('GigabitEthernet0/0/2') },
    { t: 'auto-cost reference-bandwidth 10000 sur les trois routeurs', c: n => ['R1', 'R2', 'R3'].every(r => (n.dev(r).ospf[1] || {}).refBw === 10000) },
    { t: 'R1 : default-information originate → O*E2 0.0.0.0/0 sur R2 et R3', c: n => C.route(n, 'R2', '0.0.0.0/0', 'O*E2') && C.route(n, 'R3', '0.0.0.0/0', 'O*E2') },
    { t: 'Les LAN distants apparaissent en O (R1 voit 10.2.0.0/24 et 10.3.0.0/24)', c: n => C.route(n, 'R1', '10.2.0.0/24', 'O') && C.route(n, 'R1', '10.3.0.0/24', 'O') },
    { t: 'PC2 → 8.8.8.8 et PC2 → PC3 ✅', c: n => C.ping(n, 'PC2', '8.8.8.8') && C.ping(n, 'PC2', '10.3.0.10') },
    { t: 'Ingénierie de trafic : ip ospf cost 100 sur R2 G0/0/1 → R2 joint le LAN de R3 via R1 (vérifiez avec tracert)', c: n => C.it(n, 'R2', 'g0/0/1').ospfCost === 100 && C.path(n, 'R2', '10.3.0.1', '10.255.255.1') }
  ],
  solution: ['R1', 'R2', 'R3'].map(s => ({ dev: s, text: () => LAB.sol('phase-3-connectivite-ip/lab-3.3-ospf-point-a-point/solution/' + s + '.txt') })).concat([{ dev: 'R2', text: () => 'configure terminal\ninterface g0/0/1\n ip ospf cost 100\nend' }]),
  extra: 'Pannes à créer puis réparer : hello-interval 5 sur R2 G0/0/0 ; router-id dupliqué ; area 1 sur R3 G0/0/0 ; passive-interface sur un lien de transit. Observez show ip ospf neighbor et les messages %OSPF.',
  questions: [['Pourquoi O*E2 pour la défaut ?', 'Injectée en LSA externe type 5, métrique E2 (coût fixe, ne s\'incrémente pas).'], ['Coût d\'un lien FastEthernet avec la référence par défaut ? Avec 10000 ?', '100/100 = 1 ; 10000/100 = 100.']]
});

LABS.push({
  id: '3.4', phase: 3, title: 'OSPF multi-accès : élection DR/BDR', level: '🟡', duration: '1 h 30', blueprint: '3.4',
  readme: 'phase-3-connectivite-ip/lab-3.4-ospf-multi-acces-dr-bdr',
  intro: `4 routeurs sur un segment broadcast. L'élection n'est <b>pas préemptive</b> : le premier routeur configuré devient DR ! Après avoir changé les priorités, utilisez <code>clear ip ospf process</code>.`,
  build: async net => {
    LAB.devs(net, [['router', 'R1', 150, 120], ['router', 'R2', 370, 120], ['router', 'R3', 590, 120], ['router', 'R4', 810, 120], ['switch', 'SW1', 480, 340]]);
    LAB.links(net, [['R1', 'g0/0/0', 'SW1', 'fa0/1'], ['R2', 'g0/0/0', 'SW1', 'fa0/2'], ['R3', 'g0/0/0', 'SW1', 'fa0/3'], ['R4', 'g0/0/0', 'SW1', 'fa0/4']]);
  },
  tasks: [
    { t: 'IP des G0/0/0 (10.0.123.x/24) et Loopback0 (10.10.x.1/24, point-to-point) sur R1..R4', c: n => [1, 2, 3, 4].every(i => C.ip(n, 'R' + i, 'g0/0/0', '10.0.123.' + i) && C.up(n, 'R' + i, 'g0/0/0') && C.ip(n, 'R' + i, 'loopback0', '10.10.' + i + '.1')) },
    { t: 'OSPF area 0 sur les 4 routeurs, router-ID x.x.x.x', c: n => [1, 2, 3, 4].every(i => (n.dev('R' + i).ospf[1] || {}).rid === `${i}.${i}.${i}.${i}`) },
    { t: 'Priorités : R1 255, R2 100, R3 1, R4 0', c: n => C.it(n, 'R1', 'g0/0/0').priority === 255 && C.it(n, 'R2', 'g0/0/0').priority === 100 && (C.it(n, 'R3', 'g0/0/0').priority ?? 1) === 1 && C.it(n, 'R4', 'g0/0/0').priority === 0 },
    { t: 'Après clear ip ospf process : R3 voit R1 FULL/DR et R2 FULL/BDR', c: n => C.nbr(n, 'R3', '1.1.1.1', /FULL\/DR$/) && C.nbr(n, 'R3', '2.2.2.2', /FULL\/BDR$/) },
    { t: 'R3 ↔ R4 en 2WAY/DROTHER', c: n => C.nbr(n, 'R3', '4.4.4.4', /2WAY\/DROTHER/) },
    { t: 'Chaque routeur apprend les 3 loopbacks distantes en /24 (show ip route ospf)', c: n => [1, 2, 3, 4].every(i => [1, 2, 3, 4].filter(j => j !== i).every(j => C.route(n, 'R' + i, '10.10.' + j + '.0/24', 'O'))) },
    { t: 'Shutdown R1 G0/0/0 : R2 devient DR. Rallumez R1 : reprend-il le rôle ? (cochez après observation)', c: () => true, manual: true }
  ],
  solution: [1, 2, 3, 4].map(i => ({ dev: 'R' + i, text: () => LAB.sol('phase-3-connectivite-ip/lab-3.4-ospf-multi-acces-dr-bdr/solution/R' + i + '.txt') })).concat([{ fn: net => { net.ospfSeg = {}; for (const i of [1, 2, 3, 4]) IOS.clearOspf(net, net.dev('R' + i)); } }]),
  questions: [['Pourquoi un DR ?', 'Réduire le nombre d\'adjacences complètes ; DROTHER → DR/BDR via 224.0.0.6, DR → tous via 224.0.0.5.'], ['Priorité 0 ?', 'Ne participe pas à l\'élection.'], ['Quel LSA génère le DR ?', 'LSA type 2 (Network).']]
});

LABS.push({
  id: '4.1', phase: 4, title: 'DHCP : serveur IOS, serveur dédié, relais', level: '🟡', duration: '1 h 30', blueprint: '4.3, 4.6',
  readme: 'phase-4-services-ip/lab-4.1-dhcp-relais',
  intro: `Topologie <b>Services</b> (déjà construite et configurée : routage, VLAN, trunk). PC1, PC2, PC3 sont en DHCP mais n'obtiennent rien (APIPA). Le serveur DHCP du VLAN 20 se configure dans <b>SRV-DNS → onglet Services</b>.`,
  build: async net => { await TOPO.services(net); for (const p of ['PC1', 'PC2', 'PC3']) LAB.pcDhcp(net, p); },
  tasks: [
    { t: 'R1-EDGE : exclusions 10.10.10.1-49 et 10.10.10.251-254', c: n => { const e = n.dev('R1-EDGE').dhcp.excluded; return e.some(([a, b]) => a === '10.10.10.1' && b === '10.10.10.49') && e.some(([a, b]) => a === '10.10.10.251' && b === '10.10.10.254'); } },
    { t: 'Pool USERS : 10.10.10.0/24, default-router .1, dns-server 10.10.30.10, domain netcorp.local, lease 7', c: n => { const p = n.dev('R1-EDGE').dhcp.pools.USERS; return !!(p && p.network === '10.10.10.0' && p.defaultRouter === '10.10.10.1' && p.dns === '10.10.30.10' && p.domain === 'netcorp.local' && p.lease === 7); } },
    { t: 'DSW1 interface vlan 10 : ip helper-address 10.255.255.1', c: n => C.it(n, 'DSW1', 'vlan10').helper.includes('10.255.255.1') },
    { t: 'PC1 et PC2 obtiennent une adresse ≥ 10.10.10.50 (ipconfig /renew)', c: n => ['PC1', 'PC2'].every(p => { const h = n.dev(p).host; return h.ip && U.inSubnet(h.ip, '10.10.10.0', '255.255.255.0') && U.ip2n(h.ip) >= U.ip2n('10.10.10.50') && h.gw === '10.10.10.1'; }) },
    { t: 'SRV-DNS → Services → DHCP : pool STAFF (gw 10.10.20.1, DNS 10.10.30.10, start 10.10.20.50, max 100), service On', c: n => { const d = n.dev('SRV-DNS').services.dhcp; return d.on && d.pools.some(p => p.gw === '10.10.20.1' && p.start === '10.10.20.50'); } },
    { t: 'DSW1 interface vlan 20 : ip helper-address 10.10.30.10', c: n => C.it(n, 'DSW1', 'vlan20').helper.includes('10.10.30.10') },
    { t: 'PC3 obtient une adresse 10.10.20.50+ avec DNS 10.10.30.10', c: n => { const h = n.dev('PC3').host; return h.ip && U.inSubnet(h.ip, '10.10.20.0', '255.255.255.0') && h.dns === '10.10.30.10'; } },
    { t: 'PC1 → SRV-EXT 8.8.8.8 (route de retour temporaire chez l\'ISP)', c: n => C.ping(n, 'PC1', '8.8.8.8') }
  ],
  solution: [{ dev: 'R1-EDGE', text: () => LAB.sol('phase-4-services-ip/lab-4.1-dhcp-relais/solution/R1-EDGE.txt') }, { dev: 'DSW1', text: () => LAB.sol('phase-4-services-ip/lab-4.1-dhcp-relais/solution/DSW1.txt') },
    { fn: net => TOPO.dhcpSrv(net) }, { fn: net => { for (const p of ['PC1', 'PC2', 'PC3']) LAB.pcDhcp(net, p); } }],
  extra: 'Bonus : ajoutez un routeur R-HOME sur ASW1 Fa0/3 (VLAN 10) avec « ip address dhcp » sur G0/0/0 : il obtient une adresse et une route S* [254/0].',
  questions: [['Ports DHCP ? Messages DORA ?', 'UDP 67 (serveur) / 68 (client). Discover (broadcast), Offer, Request (broadcast), Ack.'], ['Rôle du champ giaddr ?', 'Rempli par le relais avec l\'IP de l\'interface qui a reçu la requête : le serveur choisit le bon pool.']]
});

LABS.push({
  id: '4.2', phase: 4, title: 'NAT statique, dynamique et PAT', level: '🟡', duration: '1 h 30', blueprint: '1.7, 4.1',
  readme: 'phase-4-services-ip/lab-4.2-nat-pat',
  intro: `Topologie Services après le lab 4.1 (DHCP opérationnel). Commencez par supprimer chez l'ISP les routes de retour vers les adresses privées : Internet ne connaît pas les RFC 1918 !`,
  build: async net => { await TOPO.services(net, { dhcp: true }); },
  tasks: [
    { t: 'ISP : suppression des routes 10.0.0.0/8 et 172.16.0.0/24 (PC1 → 8.8.8.8 échoue alors)', c: n => !n.dev('ISP').staticRoutes.some(r => r.net === '10.0.0.0' || r.net === '172.16.0.0') },
    { t: 'R1-EDGE : ip nat inside (G0/0/0, G0/0/2) et ip nat outside (G0/0/1)', c: n => C.it(n, 'R1-EDGE', 'g0/0/0').nat === 'inside' && C.it(n, 'R1-EDGE', 'g0/0/2').nat === 'inside' && C.it(n, 'R1-EDGE', 'g0/0/1').nat === 'outside' },
    { t: 'NAT statique : 172.16.0.10 ↔ 198.51.100.10 ; SRV-EXT : http 198.51.100.10 ✅', c: n => n.dev('R1-EDGE').nat.statics.some(s => s.local === '172.16.0.10' && s.global === '198.51.100.10') && C.tcp(n, 'SRV-EXT', '198.51.100.10', 80) },
    { t: 'NAT dynamique : ACL NAT-STAFF (10.10.20.0/24) → pool POOL-STAFF 198.51.100.20-30', c: n => n.dev('R1-EDGE').nat.rules.some(r => r.pool && n.dev('R1-EDGE').nat.pools[r.pool]) },
    { t: 'PAT : ACL NAT-PAT (10.10.10.0/24, 10.10.30.0/24, 10.10.99.0/24) → interface G0/0/1 overload', c: n => n.dev('R1-EDGE').nat.rules.some(r => r.intf === 'GigabitEthernet0/0/1' && r.overload) },
    { t: 'PC1 (VLAN 10) et PC3 (VLAN 20) → http 8.8.8.8 ✅', c: n => C.tcp(n, 'PC1', '8.8.8.8', 80) && C.tcp(n, 'PC3', '8.8.8.8', 80) },
    { t: 'show ip nat translations : entrées statique, dynamique et PAT (générez du trafic puis cochez)', c: n => n.dev('R1-EDGE').rt.natTrans.length > 0 }
  ],
  solution: [{ dev: 'ISP', text: () => LAB.sol('phase-4-services-ip/lab-4.2-nat-pat/solution/ISP.txt') }, { dev: 'R1-EDGE', text: () => LAB.sol('phase-4-services-ip/lab-4.2-nat-pat/solution/R1-EDGE.txt') }],
  extra: 'Réduisez le pool dynamique à une seule adresse et faites sortir deux PC du VLAN 20 : le second échoue → c\'est pour cela qu\'on utilise PAT.',
  questions: [['Inside local / inside global / outside local / outside global ?', 'IP réelle interne / IP publique qui la représente / IP externe vue de l\'intérieur / IP réelle externe.'], ['L\'ACL de NAT bloque-t-elle du trafic ?', 'Non, elle SÉLECTIONNE ce qui est traduit.']]
});

LABS.push({
  id: '4.5', phase: 4, title: 'SSH v2 + restriction des VTY', level: '🟡', duration: '45 min', blueprint: '4.8, 5.3',
  readme: 'phase-4-services-ip/lab-4.5-ssh-tftp-ftp',
  intro: `Remplacez Telnet par <b>SSHv2</b> sur ASW1 (puis DSW1 et R1-EDGE). Depuis PC-ADMIN : <code>ssh -l admin 10.10.99.251</code>.`,
  build: async net => { await TOPO.services(net); },
  tasks: [
    { t: 'ASW1 : ip domain-name netcorp.local', c: n => n.dev('ASW1').domainName === 'netcorp.local' },
    { t: 'ASW1 : username admin privilege 15 secret Cisco123!', c: n => { const u = n.dev('ASW1').users.admin; return !!(u && u.secret && u.priv === 15); } },
    { t: 'ASW1 : crypto key generate rsa (modulus 2048) + ip ssh version 2', c: n => n.dev('ASW1').rsa >= 2048 && n.dev('ASW1').sshVer === 2 },
    { t: 'ASW1 line vty 0 15 : transport input ssh + login local', c: n => { const v = n.dev('ASW1').lines.vty; return v.transport === 'ssh' && v.loginLocal; } },
    { t: 'ACL 10 (10.10.99.0/24) appliquée en access-class 10 in sur les VTY', c: n => n.dev('ASW1').lines.vty.accessClass === '10' && !!n.dev('ASW1').acls['10'] },
    { t: 'PC-ADMIN : SSH vers 10.10.99.251 possible ✅, Telnet refusé ❌', c: n => C.tcp(n, 'PC-ADMIN', '10.10.99.251', 22) && C.notcp(n, 'PC-ADMIN', '10.10.99.251', 23) },
    { t: 'PC1 ne peut pas ouvrir de session SSH (ACL)', c: n => n.dev('ASW1').lines.vty.accessClass === '10' && C.tcp(n, 'PC-ADMIN', '10.10.99.251', 22) && C.notcp(n, 'PC1', '10.10.99.251', 22) }
  ],
  solution: [{ dev: 'ASW1', text: () => LAB.sol('phase-4-services-ip/lab-4.5-ssh-tftp-ftp/solution/ssh-tous-equipements.txt') }],
  questions: [['Pourquoi faut-il un hostname et un domain-name avant de générer la clé RSA ?', 'Le nom de la paire de clés est hostname.domain-name.'], ['Taille minimale pour SSHv2 ?', '768 bits (2048 recommandé).']]
});

LABS.push({
  id: '5.2', phase: 5, title: 'ACL étendue nommée USERS-IN (P2)', level: '🟠', duration: '1 h', blueprint: '5.6',
  readme: 'phase-5-securite/lab-5.2-acl',
  intro: `Politique P2 : le VLAN 10 peut obtenir une adresse DHCP, utiliser le DNS interne, le FTP de SRV-FTP, pinguer partout et aller sur Internet ; il ne doit <b>pas</b> accéder au VLAN 99 ni aux autres services du VLAN 30.
  ACL étendue nommée <code>USERS-IN</code> appliquée <b>in</b> sur la SVI VLAN 10 de DSW1. ⚠️ Pensez au DHCP (source 0.0.0.0) et au <i>deny implicite</i> !`,
  build: async net => { await TOPO.services(net, { dhcp: true }); await LAB.script(net, 'R1-EDGE', 'configure terminal\nip http server\nend'); net.dev('SRV-LOG').services.http.on = true; },
  tasks: [
    { t: 'ACL étendue nommée USERS-IN créée sur DSW1', c: n => n.dev('DSW1').acls['USERS-IN']?.type === 'extended' },
    { t: 'USERS-IN appliquée en entrée (in) sur interface vlan 10', c: n => C.it(n, 'DSW1', 'vlan10').aclIn === 'USERS-IN' },
    { t: 'PC1 obtient toujours une adresse DHCP (ipconfig /renew)', c: n => { const d = n.dev('PC1'); return !!n.dhcpRequest(d, d.intfs.FastEthernet0, { dry: true }); } },
    { t: 'PC1 : DNS 10.10.30.10 ✅ (nslookup log.netcorp.local)', c: n => C.tcp(n, 'PC1', '10.10.30.10', 53) || n.tcp(n.dev('PC1'), '10.10.30.10', 53, { proto: 'udp', dry: true }).ok },
    { t: 'PC1 : ftp 10.10.30.40 ✅ et ping 10.10.30.20 ✅', c: n => C.tcp(n, 'PC1', '10.10.30.40', 21) && C.ping(n, 'PC1', '10.10.30.20') },
    { t: 'PC1 : http 10.10.30.20 ❌ (service interne non autorisé)', c: n => C.it(n, 'DSW1', 'vlan10').aclIn === 'USERS-IN' && n.dev('DSW1').acls['USERS-IN'] && C.notcp(n, 'PC1', '10.10.30.20', 80) },
    { t: 'PC1 : ssh 10.10.99.251 ❌ (VLAN 99 interdit) et ping 10.10.99.251 autorisé ou non selon votre politique', c: n => C.notcp(n, 'PC1', '10.10.99.251', 22) && n.dev('DSW1').acls['USERS-IN'] && C.it(n, 'DSW1', 'vlan10').aclIn === 'USERS-IN' },
    { t: 'PC1 : http 8.8.8.8 ✅ (Internet)', c: n => C.tcp(n, 'PC1', '8.8.8.8', 80) },
    { t: 'Édition : insérez une ligne 35 puis supprimez-la (« no 35 ») ; observez les compteurs avec show access-lists', c: () => true, manual: true }
  ],
  solution: [{ dev: 'DSW1', text: () => LAB.sol('phase-5-securite/lab-5.2-acl/solution/DSW1.txt') }],
  questions: [['Règle de placement ?', 'Standard près de la destination, étendue près de la source.'], ['Le trafic généré par le routeur est-il filtré par une ACL sortante ?', 'Non.'], ['Plages de numéros ?', 'Standard 1-99, 1300-1999 ; étendue 100-199, 2000-2699.']]
});

LABS.push({
  id: '5.3', phase: 5, title: 'Port-security (sécurité L2)', level: '🟠', duration: '45 min', blueprint: '5.7',
  readme: 'phase-5-securite/lab-5.3-securite-l2',
  intro: `Sur ASW1 : limitez les MAC par port. PC-PIRATE est branché sur Fa0/3 (VLAN 10). Pour provoquer une violation, <b>changez la MAC de PC-PIRATE</b> (onglet Configuration IP) ou débranchez/rebranchez des câbles, puis faites un ping.
  <br><i>DHCP snooping et DAI : commandes acceptées mais non simulées.</i>`,
  build: async net => {
    await TOPO.services(net, { dhcp: true });
    net.addDevice('pc', 'PC-PIRATE', 30, 560);
    net.connect('PC-PIRATE', 'fa0', 'ASW1', 'fa0/3');
    await LAB.script(net, 'ASW1', 'configure terminal\ninterface fa0/3\n switchport mode access\n switchport access vlan 10\nend');
    LAB.pc(net, 'PC-PIRATE', '10.10.10.66', '255.255.255.0', '10.10.10.1');
  },
  tasks: [
    { t: 'Fa0/1-2 : port-security, maximum 2, mac-address sticky, violation restrict', c: n => ['fa0/1', 'fa0/2'].every(i => { const p = C.it(n, 'ASW1', i).ps; return p && p.enabled && p.max === 2 && p.sticky && p.violation === 'restrict'; }) },
    { t: 'Générez du trafic depuis PC1/PC2 : les MAC sticky apparaissent dans show run', c: n => C.cfg(n, 'ASW1', /mac-address sticky [0-9a-f]{4}\./) },
    { t: 'Fa0/3 : port-security, maximum 1, violation shutdown', c: n => { const p = C.it(n, 'ASW1', 'fa0/3').ps; return p && p.enabled && p.max === 1 && p.violation === 'shutdown'; } },
    { t: 'Provoquez une violation sur Fa0/3 (changez la MAC de PC-PIRATE puis ping) → err-disabled', c: n => !!(n.dev('ASW1').rt.errdis || {})['FastEthernet0/3'] },
    { t: 'Récupération : shutdown / no shutdown sur Fa0/3 (puis remettez la MAC d\'origine ou sticky)', c: n => n.dev('ASW1').rt.psViol?.['FastEthernet0/3'] > 0 && !(n.dev('ASW1').rt.errdis || {})['FastEthernet0/3'] }
  ],
  solution: [{ dev: 'ASW1', text: () => 'configure terminal\ninterface range fa0/1 - 2\n switchport port-security\n switchport port-security maximum 2\n switchport port-security mac-address sticky\n switchport port-security violation restrict\ninterface fa0/3\n switchport port-security\n switchport port-security maximum 1\n switchport port-security violation shutdown\nend' }],
  questions: [['Modes de violation ?', 'protect (drop silencieux), restrict (drop + log + compteur), shutdown (err-disabled, défaut).'], ['Récupérer un port err-disabled ?', 'shutdown puis no shutdown, ou errdisable recovery cause psecure-violation.']]
});

/* ---------------- Troubleshooting (phase 7) ---------------- */
const FAULTS = [
  { id: 'T01', base: 'trunk', title: 'PC5 ne joint plus PC1', sym: 'PC5 (VLAN 10 sur SW3) ne ping plus PC1. Le reste fonctionne.', dev: 'SW3', break: 'configure terminal\ninterface fa0/1\n switchport access vlan 20\nend', test: n => C.ping(n, 'PC5', '192.168.10.11'), sol: 'Port dans le mauvais VLAN : switchport access vlan 10 sur SW3 Fa0/1.' },
  { id: 'T02', base: 'trunk', title: 'Le VLAN 10 est coupé entre SW2 et SW3', sym: 'PC1 ↔ PC2 OK mais PC5 isolé.', dev: 'SW2', break: 'configure terminal\ninterface g0/2\n switchport trunk allowed vlan 30,99\nend', test: n => C.ping(n, 'PC1', '192.168.10.15'), sol: 'VLAN 10 retiré du trunk : switchport trunk allowed vlan add 10.' },
  { id: 'T03', base: 'trunk', title: 'Messages CDP et fuite entre VLAN', sym: '%CDP-4-NATIVE_VLAN_MISMATCH sur SW2.', dev: 'SW3', break: 'configure terminal\ninterface g0/1\n switchport trunk native vlan 1\nend', test: n => C.it(n, 'SW3', 'g0/1').nativeVlan === C.it(n, 'SW2', 'g0/2').nativeVlan, sol: 'VLAN natif différent des deux côtés : remettre native vlan 999.' },
  { id: 'T06', base: 'ospf', title: 'PC2 ne sort pas de son réseau', sym: 'PC2 ping sa passerelle 10.2.0.1… ou pas ? Rien au-delà.', pc: ['PC2', '10.2.0.10', '255.255.255.0', '10.2.0.254'], test: n => C.ping(n, 'PC2', '8.8.8.8'), sol: 'Passerelle incorrecte sur l\'hôte : 10.2.0.1.' },
  { id: 'T07', base: 'ospf', title: 'R3 n\'a plus de route via R2', sym: 'show ip ospf neighbor sur R3 ne montre que R1.', dev: 'R2', break: 'configure terminal\ninterface g0/0/1\n ip ospf hello-interval 5\nend', test: n => C.nbr(n, 'R3', '2.2.2.2', /FULL/), sol: 'Timers Hello/Dead différents : no ip ospf hello-interval.' },
  { id: 'T08', base: 'ospf', title: 'Le LAN de R3 n\'est plus annoncé', sym: 'R1 et R2 n\'ont plus 10.3.0.0/24 mais les voisinages sont FULL.', dev: 'R3', break: 'configure terminal\ninterface g0/0/2\n no ip ospf 1 area 0\nend', test: n => C.route(n, 'R1', '10.3.0.0/24', 'O'), sol: 'Réseau retiré d\'OSPF : ip ospf 1 area 0 sur R3 G0/0/2.' },
  { id: 'T09', base: 'ospf', title: 'Internet ne marche plus nulle part', sym: 'Tous les LAN se joignent, mais pas 8.8.8.8. R2/R3 n\'ont plus de O*E2.', dev: 'R1', break: 'configure terminal\nrouter ospf 1\n no default-information originate\nend', test: n => C.route(n, 'R2', '0.0.0.0/0', 'O*E2') && C.ping(n, 'PC3', '8.8.8.8'), sol: 'Route par défaut non propagée : default-information originate.' },
  { id: 'T10', base: 'ospf', title: 'Adjacence R1–R3 impossible', sym: 'R1 et R3 ne sont plus voisins ; un message %OSPF-4-ERRRCV apparaît.', dev: 'R3', break: 'configure terminal\ninterface g0/0/0\n ip ospf 1 area 1\nend', test: n => C.nbr(n, 'R1', '3.3.3.3', /FULL/), sol: 'Area différente sur le lien : ip ospf 1 area 0.' },
  { id: 'T11', base: 'ospf', title: 'R2 ne parle plus OSPF à R1', sym: 'Plus de voisin R1 sur R2 G0/0/0, aucun message d\'erreur.', dev: 'R2', break: 'configure terminal\nrouter ospf 1\n passive-interface g0/0/0\nend', test: n => C.nbr(n, 'R2', '1.1.1.1', /FULL/), sol: 'Interface de transit passive : no passive-interface g0/0/0.' }
];
LAB.trunkBase = async function (net) {
  await LABS.find(l => l.id === '2.2').build(net);
  for (const s of ['SW1', 'SW2', 'SW3']) await LAB.script(net, s, LAB.sol('phase-2-acces-reseau/lab-2.2-trunk-8021q/solution/' + s + '.txt'));
};
LABS.push({
  id: '7', phase: 7, title: 'Dépannage : panne mystère', level: '🔴', duration: '15 min / panne', blueprint: 'Tous domaines',
  readme: 'phase-7-troubleshooting',
  intro: `Un réseau fonctionnel a été <b>cassé</b> par un « stagiaire ». Lisez le symptôme, diagnostiquez avec les commandes <code>show</code> (méthode : couche 1 → 7), réparez. Cliquez sur « 🎲 Nouvelle panne » pour en tirer une autre.`,
  random: true,
  build: async (net, state) => {
    const f = FAULTS.find(x => x.id === state.fault) || FAULTS[Math.floor(Math.random() * FAULTS.length)];
    state.fault = f.id;
    if (f.base === 'trunk') await LAB.trunkBase(net);
    else { await TOPO.triangleBase(net); await TOPO.ospfSolution(net); }
    if (f.dev) await LAB.script(net, f.dev, f.break);
    if (f.pc) LAB.pc(net, ...f.pc);
    LAB.saveAll(net);
  },
  faultInfo: state => FAULTS.find(x => x.id === state.fault),
  tasks: [
    { t: 'Identifier l\'équipement en cause et la cause (indice disponible)', c: () => true, manual: true },
    { t: 'Rétablir le service (le symptôme disparaît)', c: (n, st) => { const f = FAULTS.find(x => x.id === st.fault); return !!(f && f.test(n)); } }
  ],
  questions: []
});

LABS.push({
  id: 'sandbox', phase: 0, title: 'Bac à sable libre', level: '🧪', duration: '∞', blueprint: '—',
  intro: `Construisez votre propre topologie : ajoutez des équipements avec la barre d'outils, câblez-les avec <b>🔌 Câble</b>, double-cliquez pour configurer. Idéal pour refaire les labs non guidés (2.4 STP, Capstone…) ou expérimenter.`,
  build: async net => {
    LAB.devs(net, [['router', 'R1', 450, 120], ['switch', 'SW1', 450, 300], ['pc', 'PC1', 300, 460], ['pc', 'PC2', 600, 460]]);
    LAB.links(net, [['R1', 'g0/0/0', 'SW1', 'g0/1'], ['PC1', 'fa0', 'SW1', 'fa0/1'], ['PC2', 'fa0', 'SW1', 'fa0/2']]);
  },
  tasks: []
});

if (typeof module !== 'undefined') module.exports = { LAB, LABS, C, TOPO, FAULTS };
