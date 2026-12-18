/* ============================================================
 * ios-parser.js — analyseur de commandes façon Cisco IOS
 *   - arbre de commandes par mode, abréviations (sh ip int b)
 *   - aide contextuelle ?, complétion Tab
 *   - messages d'erreur IOS (% Invalid input, % Ambiguous, % Incomplete)
 * ============================================================ */
'use strict';

const IOS = { modes: {}, desc: {}, cmds: [] };

/* Descriptions affichées par "?" (en anglais, comme le vrai IOS) */
IOS.desc = {
  access: 'Set access mode characteristics of the interface', 'access-class': 'Filter connections based on an IP access list',
  'access-group': 'Specify access control for packets', 'access-list': 'Add an access list entry', 'access-lists': 'List access lists',
  add: 'add VLANs to the current list', address: 'Address', all: 'all VLANs', allowed: 'Set allowed VLAN characteristics when interface is in trunking mode',
  any: 'Any source host', area: 'OSPF area parameters', arp: 'ARP table', 'auto-cost': 'Calculate OSPF interface cost according to bandwidth',
  auto: 'Set trunking mode dynamic negotiation parameter to AUTO', bandwidth: 'Set bandwidth informational parameter',
  banner: 'Define a login banner', binding: 'DHCP address bindings', brief: 'Brief summary', broadcast: 'Specify OSPF broadcast multi-access network',
  cdp: 'CDP information', clear: 'Reset functions', clock: 'Manage the system clock', configure: 'Enter configuration mode',
  console: 'Primary terminal line', copy: 'Copy from one file to another', cost: 'Interface cost', crypto: 'Encryption module',
  'dead-interval': 'Interval after which a neighbor is declared dead', debug: 'Debugging functions (see also \'undebug\')',
  'default-gateway': 'Specify default gateway (if not routing IP)', 'default-information': 'Control distribution of default information',
  'default-router': 'Default routers', delete: 'Delete a file', deny: 'Specify packets to reject', description: 'Interface specific description',
  desirable: 'Set trunking mode dynamic negotiation parameter to DESIRABLE', detail: 'Show detailed information', dhcp: 'Configure DHCP server and relay parameters',
  disable: 'Turn off privileged commands', 'dns-server': 'DNS servers', do: 'To run exec commands in config mode', dot1Q: 'IEEE 802.1Q Virtual LAN',
  dot1q: 'Interface uses only 802.1q trunking encapsulation when trunking', 'domain-lookup': 'Enable IP Domain Name System hostname translation',
  'domain-name': 'Define the default domain name', dynamic: 'Set trunking mode to dynamically negotiate access or trunk mode', duplex: 'Configure duplex operation.',
  enable: 'Turn on privileged commands', encapsulation: 'Set encapsulation type for an interface', end: 'Exit from configure mode',
  erase: 'Erase a filesystem', 'excluded-address': 'Prevent DHCP from assigning certain addresses', 'exec-timeout': 'Set the EXEC timeout', exit: 'Exit from the EXEC',
  extended: 'Extended Access List', 'hello-interval': 'Time between HELLO packets', 'helper-address': 'Specify a destination address for UDP broadcasts',
  history: 'Display the session command history', host: 'A single host address', hostname: 'Set system\'s network name', inside: 'Inside interface for address translation',
  interface: 'Select an interface to configure', interfaces: 'Interface status and configuration', ip: 'Global IP configuration subcommands', lease: 'Address lease time',
  line: 'Configure a terminal line', lldp: 'LLDP information', 'logging': 'Modify message logging facilities', login: 'Enable password checking', logout: 'Exit from the EXEC',
  'mac-address': 'Secure mac address', 'mac': 'MAC configuration', maximum: 'Max secure addresses', memory: 'Write to NV memory', mode: 'Set trunking mode of the interface',
  name: 'Ascii name of the VLAN', nat: 'NAT configuration commands', native: 'Set trunking native characteristics when interface is in trunking mode',
  neighbor: 'Neighbor list', network: 'Enable routing on an IP network', no: 'Negate a command or set its defaults', nonegotiate: 'Device will not engage in negotiation protocol on this interface',
  ospf: 'OSPF information', originate: 'Distribute a default route', outside: 'Outside interface for address translation', passive: 'Passive interface',
  'passive-interface': 'Suppress routing updates on an interface', password: 'Set a password', permit: 'Specify packets to forward', ping: 'Send echo messages',
  pool: 'Configure DHCP address pools', 'port-security': 'Security related command', priority: 'Router priority', protocols: 'IP routing protocol process parameters and statistics',
  range: 'interface range command', reload: 'Halt and perform a cold restart', remark: 'Access list entry comment', remove: 'remove VLANs from the current list',
  route: 'Establish static routes', 'router-id': 'router-id for this OSPF process', router: 'Enable a routing process', routing: 'Enable IP routing',
  'running-config': 'Current operating configuration', secret: 'Assign the privileged level secret', service: 'Modify use of network based services',
  show: 'Show running system information', shutdown: 'Shutdown the selected interface', source: 'Source address translation', 'startup-config': 'Contents of startup configuration',
  standard: 'Standard Access List', static: 'Static entry', sticky: 'Configure dynamic secure addresses as sticky', switchport: 'Set switching mode characteristics',
  ssh: 'Open a secure shell client connection', telnet: 'Open a telnet connection', terminal: 'Configure from the terminal', traceroute: 'Trace route to destination',
  transport: 'Define transport protocols for line', trunk: 'Set trunking mode to TRUNK unconditionally', version: 'System hardware and software status',
  violation: 'Security violation mode', vlan: 'VLAN commands', voice: 'Set voice mode characteristics', vty: 'Virtual terminal', write: 'Write running configuration to memory, network, or terminal',
  'point-to-point': 'Specify OSPF point-to-point network', 'reference-bandwidth': 'Use reference bandwidth method to assign OSPF cost', translations: 'Translation entries',
  statistics: 'Translation statistics', 'mac-address-table': 'MAC forwarding table', 'address-table': 'MAC forwarding table', status: 'Show interface line status',
  database: 'Database summary', process: 'Reset OSPF process', in: 'inbound packets', out: 'outbound packets', overload: 'Overload an address translation',
  list: 'Specify access list describing local addresses', netmask: 'Specify the network mask', 'prefix-length': 'Specify the prefix length', local: 'Local password checking',
  synchronous: 'Synchronized message output', input: 'Define which protocols to use when connecting to the terminal server', 'ip-address': 'IP address',
  domain: 'IP DNS Resolver', 'domain name': 'Define the default domain name', motd: 'Set Message of the Day banner', 'password-encryption': 'Encrypt system passwords',
  keys: 'Generate keys', key: 'Long term key operations', generate: 'Generate new keys', rsa: 'Generate RSA keys', 'general-keys': 'Generate a general purpose RSA key pair for signing and encryption',
  modulus: 'Provide number of modulus bits on the command line', 'switchport': 'Set switching mode characteristics', flash: 'display flash: files', 'flash:': 'display flash: files',
  users: 'Display information about terminal lines', clock2: '', always: 'Always advertise default route', 'vlan.dat': 'VLAN database file', 'vlans': 'Virtual LANs Information',
  'ip': 'IP information', sessions: 'Information about Telnet connections', privilege: 'Set user privilege level', username: 'Establish User Name Authentication',
  dhcp2: '', 'server': 'Miscellaneous DHCP server information', 'secure': 'Secure', 'sticky2': '', 'trust': 'Set trust value for the interface'
};

/* --------- construction de l'arbre --------- */
/* découpe sur les espaces, sauf à l'intérieur de <...> (texte d'aide) */
function splitSpec(str) {
  const out = [];
  let cur = '', depth = 0;
  for (const ch of str) {
    if (ch === '<') depth++;
    if (ch === '>') depth = Math.max(0, depth - 1);
    if (/\s/.test(ch) && depth === 0) { if (cur) out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
function parseSpec(spec) {
  // découpe en segments : tokens requis, et groupes optionnels [ ... ]
  const segs = [];
  let i = 0;
  const s = spec.trim();
  let buf = '';
  let depth = 0, group = '', ang = 0;
  for (i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '<') ang++;
    if (ch === '>') ang = Math.max(0, ang - 1);
    if (ch === '[' && !ang) { if (depth === 0) { if (buf.trim()) segs.push({ req: splitSpec(buf) }); buf = ''; } else group += ch; depth++; continue; }
    if (ch === ']' && !ang) { depth--; if (depth === 0) { segs.push({ opt: group.trim() }); group = ''; } else group += ch; continue; }
    if (depth > 0) group += ch; else buf += ch;
  }
  if (buf.trim()) segs.push({ req: splitSpec(buf) });
  // expansion des optionnels (ordre conservé)
  let combos = [[]];
  for (const sg of segs) {
    if (sg.req) combos = combos.map(c => c.concat(sg.req));
    else {
      const sub = parseSpec(sg.opt);
      const nc = [];
      for (const c of combos) { nc.push(c); for (const x of sub) nc.push(c.concat(x)); }
      combos = nc;
    }
  }
  return combos;
}

function parseTok(t) {
  let m;
  if ((m = t.match(/^\(([^)]+)\)(?::(\w+))?$/))) return { kind: 'alt', words: m[1].split('|'), name: m[2] || null };
  if ((m = t.match(/^<(\w+):([^:>]+)(?::([^>]*))?>$/))) {
    const tok = { kind: 'param', name: m[1], type: m[2], help: m[3] || null };
    const r = m[2].match(/^(\d+)-(\d+)$/);
    if (r) { tok.type = 'num'; tok.lo = +r[1]; tok.hi = +r[2]; }
    return tok;
  }
  return { kind: 'lit', word: t };
}

function newNode() { return { kids: [], fn: null }; }

IOS.def = function (modes, spec, fn, opts) {
  if (typeof modes === 'string') modes = modes.split(',');
  const insert = (node, toks, i) => {
    if (i === toks.length) { if (!node.fn) { node.fn = fn; node.opts = opts || {}; } return; }
    const tok = parseTok(toks[i]);
    const list = tok.kind === 'alt' ? tok.words.map(w => ({ kind: 'lit', word: w, cap: tok.name })) : [tok];
    for (const lt of list) {
      let k = node.kids.find(k => sameTok(k.tok, lt));
      if (!k) { k = { tok: lt, node: newNode() }; node.kids.push(k); }
      insert(k.node, toks, i + 1);
    }
  };
  for (const combo of parseSpec(spec)) {
    for (const mode of modes) {
      const root = IOS.modes[mode] || (IOS.modes[mode] = newNode());
      insert(root, combo, 0);
    }
  }
};
function sameTok(a, b) {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'lit') return a.word.toLowerCase() === b.word.toLowerCase() && (a.cap || null) === (b.cap || null);
  return a.name === b.name && a.type === b.type && a.lo === b.lo && a.hi === b.hi;
}

/* --------- tokenisation --------- */
IOS.tokenize = function (line) {
  const toks = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(line))) toks.push({ t: m[0], pos: m.index });
  return toks;
};

/* --------- validation des paramètres --------- */
IOS.validParam = function (tok, t) {
  switch (tok.type) {
    case 'ip': return U.isIp(t);
    case 'num': return /^\d+$/.test(t) && +t >= tok.lo && +t <= tok.hi;
    case 'word': return true;
    case 'vlist': return U.parseVlanList(t) !== null;
    case 'mac': return /^[0-9a-fA-F]{4}\.[0-9a-fA-F]{4}\.[0-9a-fA-F]{4}$/.test(t);
    case 'area': return /^\d+$/.test(t) || U.isIp(t);
    case 'if': return !!M.parseIfName(t);
    case 'prefix': return /^\/\d{1,2}$/.test(t);
  }
  return false;
};

/* --------- parcours --------- */
function walk(node, toks, i, args, best) {
  if (i === toks.length) {
    if (node.fn) return { ok: true, node, args };
    best.incomplete = Math.max(best.incomplete ?? -1, i);
    if (best.far < i) best.far = i;
    return null;
  }
  const t = toks[i].t;
  const tl = t.toLowerCase();
  const lits = node.kids.filter(k => k.tok.kind === 'lit' && k.tok.word.toLowerCase().startsWith(tl));
  const exact = lits.filter(k => k.tok.word.toLowerCase() === tl);
  const words = [...new Set(lits.map(k => k.tok.word.toLowerCase()))];
  let tryLits = [];
  if (exact.length) tryLits = exact;
  else if (words.length === 1) tryLits = lits;
  else if (words.length > 1) best.ambig = best.ambig ?? i;
  for (const k of tryLits) {
    const a = { ...args };
    if (k.tok.cap) a[k.tok.cap] = k.tok.word;
    a['$' + k.tok.word.toLowerCase()] = true;
    const r = walk(k.node, toks, i + 1, a, best);
    if (r) return r;
  }
  for (const k of node.kids) {
    if (k.tok.kind !== 'param' || k.tok.type === 'line' || k.tok.type === 'rest') continue;
    if (k.tok.type === 'if') {
      // interface sur 1 ou 2 tokens ("g0/0/0" ou "gigabitEthernet 0/0/0")
      const cands = [];
      if (M.parseIfName(t)) cands.push([t, 1]);
      if (i + 1 < toks.length && /^[a-zA-Z-]+$/.test(t) && M.parseIfName(t + toks[i + 1].t)) cands.push([t + toks[i + 1].t, 2]);
      for (const [v, n] of cands) {
        const r = walk(k.node, toks, i + n, { ...args, [k.tok.name]: M.parseIfName(v).full }, best);
        if (r) return r;
      }
      continue;
    }
    if (IOS.validParam(k.tok, t)) {
      const v = k.tok.type === 'num' ? +t : t;
      const r = walk(k.node, toks, i + 1, { ...args, [k.tok.name]: v }, best);
      if (r) return r;
    }
  }
  // paramètres "reste de ligne"
  for (const k of node.kids) {
    if (k.tok.kind === 'param' && (k.tok.type === 'line' || k.tok.type === 'rest')) {
      const a = { ...args, [k.tok.name]: k.tok.type === 'line' ? toks.slice(i) : toks.slice(i).map(x => x.t) };
      if (k.node.fn) return { ok: true, node: k.node, args: a };
    }
  }
  if (best.far < i) best.far = i;
  return null;
}

IOS.parse = function (mode, line) {
  const toks = IOS.tokenize(line);
  const root = IOS.modes[mode];
  if (!toks.length) return { empty: true };
  if (!root) return { err: 'invalid', pos: 0, toks };
  const best = { far: -1, ambig: null, incomplete: null };
  const r = walk(root, toks, 0, {}, best);
  if (r) return { ok: true, fn: r.node.fn, opts: r.node.opts, args: r.args, toks };
  if (best.ambig !== null && best.ambig >= best.far) return { err: 'ambiguous', pos: toks[best.ambig].pos, toks };
  if (best.incomplete !== null && best.incomplete >= best.far) return { err: 'incomplete', toks };
  const fi = Math.max(0, best.far);
  return { err: 'invalid', pos: fi < toks.length ? toks[fi].pos : line.length, toks, at: fi };
};

/* --------- noeuds atteignables (pour ? et Tab) --------- */
function reach(node, toks, i, out) {
  if (i === toks.length) { out.push(node); return; }
  const t = toks[i].t, tl = t.toLowerCase();
  for (const k of node.kids) {
    if (k.tok.kind === 'lit') {
      const lits = node.kids.filter(x => x.tok.kind === 'lit' && x.tok.word.toLowerCase().startsWith(tl));
      const exact = lits.find(x => x.tok.word.toLowerCase() === tl);
      const words = new Set(lits.map(x => x.tok.word.toLowerCase()));
      if (k.tok.word.toLowerCase() === tl || (!exact && words.size === 1 && k.tok.word.toLowerCase().startsWith(tl))) reach(k.node, toks, i + 1, out);
    } else if (k.tok.type === 'line' || k.tok.type === 'rest') {
      out.push({ restOf: k, node: k.node });
    } else if (k.tok.type === 'if') {
      if (M.parseIfName(t)) reach(k.node, toks, i + 1, out);
      else if (i + 1 < toks.length && M.parseIfName(t + toks[i + 1].t)) reach(k.node, toks, i + 2, out);
    } else if (IOS.validParam(k.tok, t)) reach(k.node, toks, i + 1, out);
  }
}

function paramHelp(tok) {
  const d = tok.help;
  switch (tok.type) {
    case 'ip': return ['A.B.C.D', d || 'IP address'];
    case 'num': return ['<' + tok.lo + '-' + tok.hi + '>', d || ''];
    case 'word': return ['WORD', d || ''];
    case 'line': case 'rest': return ['LINE', d || ''];
    case 'vlist': return ['WORD', d || 'VLAN IDs of the allowed VLANs when this port is in trunking mode'];
    case 'mac': return ['H.H.H', d || '48 bit mac address'];
    case 'area': return ['<0-4294967295>', d || 'OSPF area ID as a decimal value'];
    case 'if': return null;
    case 'prefix': return ['/nn', d || 'Prefix length'];
  }
  return [tok.type, d || ''];
}
const IFHELP = [['FastEthernet', 'FastEthernet IEEE 802.3'], ['GigabitEthernet', 'GigabitEthernet IEEE 802.3z'], ['Loopback', 'Loopback interface'], ['Vlan', 'Catalyst Vlans'], ['range', 'interface range command']];

/* aide "?" : retourne lignes */
IOS.help = function (mode, line) {
  const root = IOS.modes[mode];
  if (!root) return [];
  const endsSpace = /\s$/.test(line) || line === '';
  const toks = IOS.tokenize(line);
  if (!endsSpace) {
    // aide partielle : mots commençant par le dernier token
    const last = toks.pop();
    const nodes = [];
    reach(root, toks, 0, nodes);
    const words = new Set();
    for (const n of nodes) for (const k of (n.kids || [])) {
      if (k.tok.kind === 'lit' && k.tok.word.toLowerCase().startsWith(last.t.toLowerCase())) words.add(k.tok.word);
      if (k.tok.kind === 'param' && k.tok.type === 'if') for (const [w] of IFHELP) if (w.toLowerCase().startsWith(last.t.toLowerCase()) && w !== 'range') words.add(w);
    }
    if (!words.size) return null;
    return [[...words].sort().join('  ')];
  }
  const nodes = [];
  reach(root, toks, 0, nodes);
  if (!nodes.length) return null;
  const rows = [];
  let cr = false;
  for (const n of nodes) {
    if (n.restOf) { const h = paramHelp(n.restOf.tok); rows.push(h); if (n.node.fn) cr = true; continue; }
    if (n.fn) cr = true;
    for (const k of n.kids) {
      if (k.tok.kind === 'lit') rows.push([k.tok.word, IOS.desc[k.tok.word] || IOS.desc[k.tok.word.toLowerCase()] || '']);
      else if (k.tok.type === 'if') for (const r of IFHELP) { if (r[0] === 'range' && !n.kids.find(x => x.tok.word === 'range')) continue; if (r[0] !== 'range') rows.push(r); }
      else rows.push(paramHelp(k.tok));
    }
  }
  const seen = new Set();
  const uniq = rows.filter(r => r && !seen.has(r[0]) && seen.add(r[0])).sort((a, b) => {
    const pa = /^[<A-Z]/.test(a[0]) && !/[a-z]/.test(a[0][1] || '') ? 0 : 1, pb = /^[<A-Z]/.test(b[0]) && !/[a-z]/.test(b[0][1] || '') ? 0 : 1;
    return pa - pb || a[0].localeCompare(b[0]);
  });
  const w = Math.max(...uniq.map(r => r[0].length), 4) + 2;
  const out = uniq.map(r => '  ' + U.pad(r[0], w) + r[1]);
  if (cr) out.push('  <cr>');
  return out;
};

/* complétion Tab : retourne la ligne complétée ou null */
IOS.complete = function (mode, line) {
  const root = IOS.modes[mode];
  if (!root || /\s$/.test(line) || !line) return null;
  const toks = IOS.tokenize(line);
  const last = toks.pop();
  const nodes = [];
  reach(root, toks, 0, nodes);
  const words = new Set();
  for (const n of nodes) for (const k of (n.kids || [])) {
    if (k.tok.kind === 'lit' && k.tok.word.toLowerCase().startsWith(last.t.toLowerCase())) words.add(k.tok.word);
    if (k.tok.kind === 'param' && k.tok.type === 'if') {
      const m = last.t.match(/^([a-zA-Z-]+)(.*)$/);
      if (m) for (const [w] of IFHELP) if (w !== 'range' && w.toLowerCase().startsWith(m[1].toLowerCase())) words.add(w + m[2]);
    }
  }
  if (words.size !== 1) return null;
  const w = [...words][0];
  return line.slice(0, last.pos) + w + (/\d$/.test(w) ? '' : ' ');
};

if (typeof module !== 'undefined') module.exports = IOS;
