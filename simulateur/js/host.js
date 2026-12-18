/* ============================================================
 * host.js — PC / serveur : configuration IP et invite de commandes
 * ============================================================ */
'use strict';

const HOST = {};

/* validation façon Packet Tracer. Retourne null si OK, sinon message */
HOST.validate = function (ip, mask, gw) {
  if (ip && !U.isIp(ip)) return 'Adresse IP invalide.';
  if (mask && !U.isMask(mask)) return 'Masque de sous-réseau invalide.';
  if (ip && mask) {
    const len = U.maskLen(mask);
    if (len < 31) {
      if (U.ip2n(ip) === U.net(ip, mask)) return 'Adresse invalide : ' + ip + ' est l\'adresse RÉSEAU du sous-réseau /' + len + '.';
      if (U.ip2n(ip) === U.bcast(ip, mask)) return 'Adresse invalide : ' + ip + ' est l\'adresse de BROADCAST du sous-réseau /' + len + ' (' + U.netStr(ip, mask) + '/' + len + ').';
    }
    const first = U.ip2n(ip) >>> 24;
    if (first === 0 || first === 127 || first >= 224) return 'Adresse IP réservée (classe D/E, loopback ou 0.x).';
  }
  if (gw && !U.isIp(gw)) return 'Passerelle invalide.';
  if (gw && ip && mask && !U.inSubnet(gw, ip, mask)) return 'Attention : la passerelle ' + gw + ' n\'est pas dans le sous-réseau de l\'hôte.';
  return null;
};

HOST.dhcp = function (net, dev) {
  const it = dev.intfs.FastEthernet0;
  const h = dev.host;
  const l = net.dhcpRequest(dev, it, { dry: false });
  if (l) {
    h.ip = l.ip; h.mask = l.mask; h.gw = l.gw; h.dns = l.dns; h.dhcpServer = net.ipOf(l.server, Object.values(l.server.intfs).find(i => i.ip) || l.server.intfs.FastEthernet0)?.ip || '';
    h.apipa = false;
    net.changed();
    return true;
  }
  h.ip = '169.254.' + U.rand(1, 254) + '.' + U.rand(1, 254); h.mask = '255.255.0.0'; h.gw = ''; h.dns = ''; h.apipa = true;
  net.changed();
  return false;
};

/* résolution DNS simulée */
HOST.resolve = function (net, dev, name) {
  if (U.isIp(name)) return name;
  const dnsIp = dev.host.dns;
  if (!dnsIp) return null;
  const r = net.tcp(dev, dnsIp, 53, { proto: 'udp', dry: true });
  if (!r.ok) return null;
  const srv = r.dev;
  if (!srv.services || !srv.services.dns.on) return null;
  const rec = srv.services.dns.records.find(x => x.name.toLowerCase() === name.toLowerCase());
  return rec ? rec.ip : null;
};

class HostShell {
  constructor(net, dev, opts) {
    this.net = net; this.dev = dev;
    this.write = opts.write || (() => {});
    this.child = null; this.pending = null;
    this.hist = [];
    this.abort = false;
  }
  print(s) { this.write(String(s) + '\n'); }
  raw(s) { this.write(String(s)); }
  sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
  get prompt() { if (this.child) return this.child.prompt; if (this.pending) return this.pending.prompt; return 'C:\\>'; }
  get hidden() { if (this.child) return this.child.hidden; return !!(this.pending && this.pending.hidden); }
  ask(prompt, hidden) { return new Promise(res => { this.pending = { prompt, hidden, res }; this._settle(); }); }
  _settle() { const w = this._wake; this._wake = null; if (w) w(); }
  start() { this.print('\nInvite de commandes PC (simulateur) — tapez help'); return Promise.resolve(); }
  helpFor(line) { if (this.child) return this.child.helpFor(line); return null; }
  complete(line) { if (this.child) return this.child.complete(line); return null; }
  ctrlZ() { if (this.child) return this.child.ctrlZ(); return false; }
  ctrlC() { if (this.child) return this.child.ctrlC(); this.abort = true; }

  input(line) {
    return new Promise(resolve => {
      if (this.child) {
        this.child.input(line).then(() => { if (this.child && this.child.closed) this.child = null; resolve(); });
        return;
      }
      this._wake = resolve;
      if (this.pending) { const p = this.pending; this.pending = null; p.res(line); return; }
      this.run(line).catch(e => { this.print('Erreur : ' + e.message); console.error(e); }).finally(() => this._settle());
    });
  }

  async run(line) {
    const t = line.trim();
    if (!t) return;
    this.hist.push(t);
    const parts = t.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);
    switch (cmd) {
      case 'help': case '?':
        return this.print(['Available Commands:', '?         Display the list of available commands', 'arp       Display the arp table', 'cls       Clear screen',
          'ftp       Test d\'une connexion FTP (TCP 21)', 'help      Display the list of available commands', 'http      Navigateur simulé : http <ip|nom>',
          'ipconfig  Display network configuration', 'nslookup  DNS Lookup', 'ping      Send echo messages', 'ssh       Ssh client (ssh -l <user> <ip>)',
          'telnet    Telnet client', 'tracert   Trace route to destination'].join('\n'));
      case 'ipconfig': return this.ipconfig(args);
      case 'ping': return this.ping(args);
      case 'tracert': case 'traceroute': return this.tracert(args);
      case 'arp': return this.arp(args);
      case 'telnet': {
        if (!args[0]) return this.print('Invalid Command.');
        const ip = HOST.resolve(this.net, this.dev, args[0]);
        if (!ip) return this.print('Translating "' + args[0] + '"...\n% Unknown command or computer name, or unable to find computer address');
        return IOS.remote(this, ip, 23);
      }
      case 'ssh': {
        const i = args.indexOf('-l');
        if (i < 0 || !args[i + 1] || !args[i + 2]) return this.print('Usage: ssh -l <username> <ip>\nInvalid Command.');
        const ip = HOST.resolve(this.net, this.dev, args[i + 2]);
        if (!ip) return this.print('% Unknown host');
        return IOS.remote(this, ip, 22, args[i + 1]);
      }
      case 'http': case 'web': case 'browser': return this.http(args);
      case 'ftp': return this.ftp(args);
      case 'nslookup': return this.nslookup(args);
      case 'cls': case 'clear': return this.write('\x1bCLS');
      case 'exit': return;
      default: return this.print('Invalid Command.');
    }
  }

  ipconfig(args) {
    const h = this.dev.host, it = this.dev.intfs.FastEthernet0;
    const a = (args[0] || '').toLowerCase();
    if (a === '/release') {
      if (!h.dhcp) return this.print('\n Release is only valid for DHCP-enabled interfaces.');
      h.ip = ''; h.mask = ''; h.gw = ''; h.dns = '';
      this.net.changed();
    } else if (a === '/renew') {
      if (!h.dhcp) return this.print('\n Renew is only valid for DHCP-enabled interfaces.');
      if (!HOST.dhcp(this.net, this.dev)) return this.print('DHCP request failed. ');
    } else if (a && a !== '/all') return this.print('Invalid Command.');
    const L = ['', 'FastEthernet0 Connection:(default port)', '', '   Connection-specific DNS Suffix..: '];
    if (a === '/all') L.push('   Physical Address................: ' + U.macWin(it.mac).replace(/-/g, '').replace(/(.{4})/g, '$1.').replace(/\.$/, ''));
    L.push('   Link-local IPv6 Address.........: FE80::' + it.mac.replace(/\./g, '').slice(0, 4).toUpperCase() + ':' + it.mac.replace(/\./g, '').slice(4, 8).toUpperCase(),
      '   IPv6 Address....................: ::', '   IPv4 Address....................: ' + (h.ip || '0.0.0.0'),
      '   Subnet Mask.....................: ' + (h.mask || '0.0.0.0'), '   Default Gateway.................: ::', '                                     ' + (h.gw || '0.0.0.0'));
    if (a === '/all') {
      L.push('   DHCP Servers....................: ' + (h.dhcp ? (h.dhcpServer || '0.0.0.0') : '0.0.0.0'), '   DHCPv6 IAID.....................: ', '   DHCPv6 Client DUID..............: 00-01-00-01-' + U.macWin(it.mac),
        '   DNS Servers.....................: ::', '                                     ' + (h.dns || '0.0.0.0'));
    }
    if (h.apipa) L.push('', '   (Adresse APIPA 169.254.x.x : aucun serveur DHCP n\'a répondu)');
    this.print(L.join('\n'));
  }

  async ping(args) {
    let n = 4;
    const i = args.indexOf('-n');
    if (i >= 0) { n = Math.min(+args[i + 1] || 4, 100); args.splice(i, 2); }
    const ti = args.indexOf('-t'); if (ti >= 0) { n = 100; args.splice(ti, 1); }
    if (!args[0]) return this.print('Invalid Command.');
    let ip = args[0];
    if (!U.isIp(ip)) {
      const r = HOST.resolve(this.net, this.dev, ip);
      if (!r) return this.print('Ping request could not find host ' + ip + '. Please check the name and try again.');
      ip = r;
    }
    this.print('\nPinging ' + ip + ' with 32 bytes of data:\n');
    let ok = 0;
    const times = [];
    this.abort = false;
    for (let k = 0; k < n; k++) {
      if (this.abort) { this.print('Control-C\n^C'); break; }
      const r = this.net.ping(this.dev, ip);
      await this.sleep(r.ok ? 350 : 900);
      if (r.ok && !(k === 0 && r.arpMiss && Math.random() < 0.7)) {
        ok++;
        const t = U.rand(0, 1);
        times.push(t);
        this.print('Reply from ' + ip + ': bytes=32 time' + (t ? '=' + t + 'ms' : '<1ms') + ' TTL=' + r.ttl);
      } else if (!r.ok && r.fail && (r.fail.why === 'unreach' || r.fail.why === 'acl') && r.fail.ip && !r.back) {
        this.print('Reply from ' + r.fail.ip + ': Destination host unreachable.');
      } else this.print('Request timed out.');
    }
    const sent = Math.max(1, times.length + (n - ok)) && n;
    this.print('\nPing statistics for ' + ip + ':\n    Packets: Sent = ' + sent + ', Received = ' + ok + ', Lost = ' + (sent - ok) + ' (' + Math.round((sent - ok) * 100 / sent) + '% loss),');
    if (ok) this.print('Approximate round trip times in milli-seconds:\n    Minimum = ' + Math.min(...times) + 'ms, Maximum = ' + Math.max(...times) + 'ms, Average = ' + Math.round(times.reduce((a, b) => a + b, 0) / ok) + 'ms');
    this.print('');
  }

  async tracert(args) {
    if (!args[0]) return this.print('Invalid Command.');
    const ip = HOST.resolve(this.net, this.dev, args[0]);
    if (!ip) return this.print('Unable to resolve target system name ' + args[0] + '.');
    this.print('\nTracing route to ' + ip + ' over a maximum of 30 hops: \n');
    const hops = this.net.trace(this.dev, ip);
    this.abort = false;
    for (let i = 0; i < hops.length; i++) {
      if (this.abort) break;
      const h = hops[i];
      await this.sleep(h.ip ? 300 : 1200);
      if (h.ip && !h.unreach) this.print(U.padL(i + 1, 3) + '   ' + U.pad(U.rand(0, 1) + ' ms', 10) + U.pad(U.rand(0, 1) + ' ms', 10) + U.pad(U.rand(0, 2) + ' ms', 10) + h.ip);
      else if (h.unreach) this.print(U.padL(i + 1, 3) + '   ' + U.pad('0 ms', 10) + U.pad('0 ms', 10) + U.pad('0 ms', 10) + h.ip + '  reports: Destination host unreachable.');
      else this.print(U.padL(i + 1, 3) + '   ' + U.pad('*', 10) + U.pad('*', 10) + U.pad('*', 10) + 'Request timed out.');
    }
    if (hops.cut) this.print('(tracert interrompu : 4 sauts consécutifs sans réponse)');
    this.print('\nTrace complete.');
  }

  arp(args) {
    const d = this.dev;
    if (args[0] === '-d') { d.rt.arp = {}; return; }
    if (args[0] !== '-a') return this.print('Invalid Command.');
    const e = Object.entries(d.rt.arp);
    if (!e.length) return this.print('No ARP Entries Found');
    const L = ['  Internet Address      Physical Address      Type'];
    for (const [ip, x] of e) L.push('  ' + U.pad(ip, 22) + U.pad(x.mac.toLowerCase(), 22) + 'dynamic');
    this.print(L.join('\n'));
  }

  async http(args) {
    if (!args[0]) return this.print('Usage : http <adresse IP ou nom>   (équivalent du Web Browser de Packet Tracer)');
    const target = args[0].replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const ip = HOST.resolve(this.net, this.dev, target);
    if (!ip) return this.print('Server Reset Connection\n(nom introuvable : vérifiez le serveur DNS de l\'hôte)');
    this.print('Connexion à http://' + target + ' (' + ip + ':80) ...');
    await this.sleep(500);
    const r = this.net.tcp(this.dev, ip, 80);
    if (r.ok) {
      const name = r.dev.label || r.dev.hostname;
      this.print('HTTP/1.1 200 OK\n<html><body><h1>Cisco Packet Tracer</h1><p>Bienvenue sur ' + name + '</p></body></html>');
    } else if (r.refused) this.print('Server Reset Connection (service HTTP inactif sur la cible)');
    else this.print('Request Timeout');
  }
  async ftp(args) {
    if (!args[0]) return this.print('Invalid Command.');
    const ip = HOST.resolve(this.net, this.dev, args[0]);
    this.print('Trying to connect...' + ip);
    await this.sleep(600);
    const r = ip ? this.net.tcp(this.dev, ip, 21) : { ok: false };
    if (r.ok) this.print('Connected to ' + ip + '\n220- Welcome to PT Ftp server\n(Session FTP simulée : connexion TCP 21 réussie.)\nftp>quit\n221- Service closing control connection.');
    else if (r.refused) this.print('%Error ftp://' + ip + '/ (Connection refused)');
    else this.print('%Error opening ftp://' + ip + '/ (Timed out)');
  }
  nslookup(args) {
    const h = this.dev.host;
    if (!args[0]) return this.print('Usage : nslookup <nom>');
    this.print('Server: [' + (h.dns || '0.0.0.0') + ']\nAddress:  ' + (h.dns || '0.0.0.0') + '\n');
    const ip = HOST.resolve(this.net, this.dev, args[0]);
    if (ip) this.print('Non-authoritative answer:\nName:\t' + args[0] + '\nAddress:  ' + ip);
    else this.print('*** UnKnown can\'t find ' + args[0] + ': Non-existent domain');
  }
}

if (typeof module !== 'undefined') module.exports = { HOST, HostShell };
