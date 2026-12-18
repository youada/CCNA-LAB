/* ============================================================
 * ios-cmds.js — commandes IOS (EXEC, configuration globale, sous-modes)
 * ============================================================ */
'use strict';

(function () {
  const def = IOS.def;
  const EX = 'user,priv', P = 'priv', C = 'config', IFM = 'if,subif,range', ALL = CFG_MODES.join(',');

  const ack = (s, msg) => s.print(msg);
  const cfgLog = s => s.net.log(s.dev, '%SYS-5-CONFIG_I: Configured from console by ' + (s.via === 'con' ? 'console' : 'vty0 (' + (s.from || '') + ')'));
  const isSw = s => M.isSwitch(s.dev);
  const modified = d => !d.startup || JSON.stringify(M.snapshot(d)) !== JSON.stringify(d.startup);

  /* ======================= EXEC ======================= */
  def(EX, 'enable', async s => {
    if (s.mode === 'priv') return;
    const d = s.dev;
    const rec = d.enableSecret ? { plain: d.enableSecret.plain } : d.enablePassword ? { pw: d.enablePassword.pw } : null;
    if (!rec) {
      if (s.via === 'vty') return s.print('% No password set');
      s.mode = 'priv'; return;
    }
    for (let i = 0; i < 3; i++) {
      const p = await s.ask('Password: ', true);
      if (s.checkPw(rec, p)) { s.mode = 'priv'; return; }
    }
    s.print('% Bad secrets\n');
  });
  def(P, 'disable', s => { s.mode = 'user'; });
  const exitExec = s => {
    if (s.via === 'vty') return s.close();
    s.mode = 'user'; s.ctx = {}; s.state = 'off';
    s.print('\n' + s.dev.hostname + ' con0 is now available\n\n\n\n\n\nPress RETURN to get started.\n');
  };
  def(EX, '(exit|logout|quit)', exitExec);

  def(P, 'configure terminal', s => {
    s.print('Enter configuration commands, one per line.  End with CNTL/Z.');
    s.mode = 'config'; s.ctx = {};
  });
  def(P, 'configure', async s => {
    const a = (await s.ask('Configuring from terminal, memory, or network [terminal]? ')).trim();
    if (a && !'terminal'.startsWith(a.toLowerCase())) return s.print('?Must be "terminal", "memory" or "network"');
    s.print('Enter configuration commands, one per line.  End with CNTL/Z.');
    s.mode = 'config'; s.ctx = {};
  });

  const saveCfg = s => {
    const d = s.dev;
    d.startup = M.snapshot(d);
    d.startupText = CFG.running(s.net, d);
    s.print('Building configuration...\n[OK]');
  };
  def(P, 'copy running-config startup-config', async s => {
    const a = await s.ask('Destination filename [startup-config]? ');
    if (a.trim() && a.trim() !== 'startup-config') return s.print('%Error opening nvram:/' + a.trim() + ' (Permission denied)');
    saveCfg(s);
  });
  def(P, 'copy startup-config running-config', async s => {
    await s.ask('Destination filename [running-config]? ');
    const d = s.dev;
    if (!d.startup) return s.print('%Error opening nvram:/startup-config (No such file or directory)');
    M.restore(d, d.startup); d.rt.booted = true;
    s.print(d.startupText.join('\n').length + ' bytes copied in 0.416 secs (2 bytes/sec)');
    s.net.changed();
  });
  def(P, '(write|wr)', saveCfg);
  def(P, 'write memory', saveCfg);
  def(P, 'write terminal', s => s.print(CFG.runningText(s.net, s.dev).join('\n')));
  const erase = async s => {
    const a = await s.ask('Erasing the nvram filesystem will remove all configuration files! Continue? [confirm]');
    if (/^n/i.test(a.trim())) return;
    s.dev.startup = null; s.dev.startupText = null;
    s.print('[OK]\nErase of nvram: complete');
    s.net.log(s.dev, '%SYS-7-NV_BLOCK_INIT: Initialized the geometry of nvram');
  };
  def(P, 'write erase', erase);
  def(P, 'erase (startup-config|nvram:)', erase);

  def(P, 'delete <f:word>', async (s, a) => {
    const f = a.f.replace(/^flash:\/?/, '');
    if (f !== 'vlan.dat' || !isSw(s)) return s.print(`%Error deleting flash:/${f} (No such file or directory)`);
    const n = (await s.ask('Delete filename [vlan.dat]? ')).trim();
    if (n && n !== 'vlan.dat') return;
    const c = await s.ask('Delete flash:/vlan.dat? [confirm]');
    if (/^n/i.test(c.trim())) return;
    s.dev.rt.vlanDatDeleted = true;
  });

  def(P, 'reload', async s => {
    const d = s.dev;
    if (modified(d)) {
      let a = (await s.ask('System configuration has been modified. Save? [yes/no]: ')).trim().toLowerCase();
      while (!/^(y|yes|n|no)$/.test(a)) a = (await s.ask('% Please answer \'yes\' or \'no\'.\nSystem configuration has been modified. Save? [yes/no]: ')).trim().toLowerCase();
      if (a.startsWith('y')) saveCfg(s);
    }
    const c = await s.ask('Proceed with reload? [confirm]');
    if (/^n/i.test(c.trim())) return;
    s.print('%SYS-5-RELOAD: Reload requested by ' + (s.via === 'con' ? 'console' : 'vty') + '. Reload Reason: Reload Command.');
    await IOS.reboot(s.net, d, s);
    if (s.via === 'vty') return s.close();
  });

  IOS.reboot = async function (net, d, s) {
    const vlans = d.rt.vlanDatDeleted ? null : d.vlans;
    if (d.startup) M.restore(d, d.startup); else M.factory(d, true);
    if (M.isSwitch(d)) d.vlans = vlans || { 1: 'default', 1002: 'fddi-default', 1003: 'token-ring-default', 1004: 'fddinet-default', 1005: 'trnet-default' };
    for (const it of Object.values(d.intfs)) if (it.ipDhcp) { it.ip = null; it.dhcpGw = null; }
    d.rt.booted = true; d.rt.setupAsked = !!d.startup;
    for (const k of Object.keys(net.ospfSeg)) { const st = net.ospfSeg[k]; }
    if (s) {
      s.mode = 'user'; s.ctx = {};
      s.print('\nSystem Bootstrap, Version 16.9(4r), RELEASE SOFTWARE (fc2)\nInitializing Hardware ...\n');
      await s.sleep(500);
      s.print('Readonly ROMMON initialized\n\n' + M.MODELS[d.type].ios.split('\n')[0] + '\n\n' +
        (d.startup ? '' : 'Configuration de démarrage absente : configuration d\'usine chargée.\n'));
      await s.sleep(500);
      s.state = 'off';
      if (d.type === 'router' && !d.startup) {
        s.state = 'ready';
        d.rt.setupAsked = true;
        s.print('\n         --- System Configuration Dialog ---\n');
        let a = await s.ask('Would you like to enter the initial configuration dialog? [yes/no]: ');
        s.state = 'off';
      }
      s.print('\nPress RETURN to get started!\n');
    }
    net.changed();
  };

  /* ---- ping ---- */
  async function iosPing(s, a) {
    const d = s.dev, net = s.net;
    let dst = a.ip;
    if (!U.isIp(dst)) {
      if (d.domainLookup) { s.print(`Translating "${dst}"...domain server (255.255.255.255)`); await s.sleep(1500); }
      return s.print('% Unrecognized host or address, or protocol not running.\n');
    }
    const n = a.n || 5;
    let srcIp = null;
    if (a.src) {
      if (U.isIp(a.src)) srcIp = a.src;
      else { const p = M.parseIfName(a.src); const it = p && d.intfs[p.full]; if (!it || !it.ip) return s.print('% Invalid source address- IP address not on any of our up interfaces'); srcIp = it.ip.addr; }
    }
    s.print('Type escape sequence to abort.');
    s.print(`Sending ${n}, 100-byte ICMP Echos to ${dst}, timeout is 2 seconds:`);
    if (srcIp) s.print('Packet sent with a source address of ' + srcIp);
    let ok = 0, line = '';
    s.abort = false;
    for (let i = 0; i < n; i++) {
      if (s.abort) break;
      const r = net.ping(d, dst, { src: srcIp });
      let ch;
      if (r.ok) { ch = (i === 0 && r.arpMiss) ? '.' : '!'; }
      else ch = r.fail && (r.fail.why === 'unreach' || r.fail.why === 'acl') && r.fail.dev !== d ? 'U' : '.';
      if (ch === '!') ok++;
      line += ch;
      s.raw(ch);
      await s.sleep(ch === '!' ? 120 : 600);
    }
    s.raw('\n');
    const pct = Math.floor(ok * 100 / n);
    s.print(`Success rate is ${pct} percent (${ok}/${n})` + (ok ? ', round-trip min/avg/max = 0/' + U.rand(0, 1) + '/' + U.rand(1, 4) + ' ms' : '') + '\n');
  }
  def(EX, 'ping <ip:word:Ping destination address or hostname> [repeat <n:1-2147483647:Repeat count>] [source <src:word:Source address or interface>]', iosPing);
  def(EX, 'ping', async s => {
    // ping étendu (interactif)
    let proto = (await s.ask('Protocol [ip]: ')).trim();
    const ip = (await s.ask('Target IP address: ')).trim();
    if (!U.isIp(ip)) return s.print('% Bad IP address');
    const rep = (await s.ask('Repeat count [5]: ')).trim();
    await s.ask('Datagram size [100]: ');
    await s.ask('Timeout in seconds [2]: ');
    const ext = (await s.ask('Extended commands [n]: ')).trim();
    let src = null;
    if (/^y/i.test(ext)) {
      src = (await s.ask('Source address or interface: ')).trim() || null;
      await s.ask('Type of service [0]: ');
      await s.ask('Set DF bit in IP header? [no]: ');
      await s.ask('Validate reply data? [no]: ');
      await s.ask('Data pattern [0xABCD]: ');
      await s.ask('Loose, Strict, Record, Timestamp, Verbose[none]: ');
    }
    await s.ask('Sweep range of sizes [n]: ');
    return iosPing(s, { ip, n: rep ? +rep : 5, src });
  });

  def(EX, '(traceroute|tracert) <ip:word:Trace route to destination address or hostname>', async (s, a) => {
    if (!U.isIp(a.ip)) return s.print('% Unrecognized host or address, or protocol not running.\n');
    s.print('Type escape sequence to abort.\nTracing the route to ' + a.ip + '\nVRF info: (vrf in name/id, vrf out name/id)');
    const hops = s.net.trace(s.dev, a.ip);
    s.abort = false;
    for (let i = 0; i < hops.length; i++) {
      if (s.abort) break;
      const h = hops[i];
      await s.sleep(h.ip ? 250 : 900);
      s.print(U.padL(i + 1, 3) + ' ' + (h.ip ? h.ip + ' ' + U.rand(0, 1) + ' msec ' + U.rand(0, 2) + ' msec ' + U.rand(0, 1) + ' msec' + (h.unreach ? ' !H' : '') : '*  *  * '));
    }
    if (hops.cut) s.print('(traceroute interrompu après 4 sauts sans réponse — Ctrl+C sur un vrai IOS)');
  });

  /* ---- telnet / ssh depuis IOS ---- */
  IOS.remote = async function (s, ip, port, user) {
    const net = s.net;
    s.print('Trying ' + ip + ' ...' + (port === 23 ? ' Open' : ''));
    const r = net.tcp(s.dev, ip, port);
    if (!r.ok) {
      await s.sleep(800);
      if (r.refused) return s.print(port === 22 ? '% Connection refused by remote host' : '% Connection refused by remote host');
      return s.print('% Connection timed out; remote host not responding');
    }
    if (!M.isIos(r.dev)) return s.print('% Connection refused by remote host');
    const child = new Session(net, r.dev, { via: 'vty', write: s.write, from: s.dev.hostname, onClose: () => { s.print('\n[Connection to ' + ip + ' closed by foreign host]'); } });
    if (port === 22) child.sshUser = user;
    s.child = child;
    await IOS.vtyStart(child, port, user);
    if (child.closed) s.child = null;
  };
  /* démarrage VTY (telnet/ssh) : gère ssh -l user */
  IOS.vtyStart = async function (child, port, user) {
    if (port === 22) {
      return child.startWith(async () => {
        const d = child.dev;
        const vl = d.lines.vty;
        for (let i = 0; i < 3; i++) {
          const p = await child.ask('Password: ', true);
          const u = d.users[user];
          let okp = false;
          if (vl.loginLocal) okp = !!(u && child.checkPw(u.secret || u.password, p));
          else okp = !!(vl.pw && vl.pw.pw === p);
          if (okp) {
            if (d.banner) child.print(d.banner);
            child.state = 'ready';
            if (u && u.priv === 15) child.mode = 'priv';
            return;
          }
        }
        child.print('% Authentication failed.');
        child.close();
      });
    }
    return child.start();
  };
  def(EX, 'telnet <ip:ip:IP address of a remote system>', async (s, a) => IOS.remote(s, a.ip, 23));
  def(EX, 'ssh -l <u:word:Login name> <ip:ip:IP address of a remote system>', async (s, a) => IOS.remote(s, a.ip, 22, a.u));

  /* ---- clear / debug / divers ---- */
  def(P, 'clear ip ospf [<pid:1-65535>] process', async s => {
    const a = (await s.ask('Reset ALL OSPF processes? [no]: ')).trim().toLowerCase();
    if (!a.startsWith('y')) return;
    IOS.clearOspf(s.net, s.dev);
  });
  IOS.clearOspf = function (net, d) {
    const rids = Object.values(d.rt.ospfRid);
    for (const st of Object.values(net.ospfSeg)) {
      if (rids.includes(st.dr)) st.dr = null;
      if (rids.includes(st.bdr)) st.bdr = null;
    }
    d.rt.ospfRid = {};
    net.changed();
  };
  def(P, 'clear ip nat translation *', s => { s.dev.rt.natTrans = []; s.net.changed(); });
  def(P, 'clear (arp-cache|arp)', s => { s.dev.rt.arp = {}; });
  def(P, 'clear ip arp', s => { s.dev.rt.arp = {}; });
  def(P, 'clear mac address-table [dynamic]', s => { s.dev.rt.mac = {}; });
  def(P, 'clear mac-address-table [dynamic]', s => { s.dev.rt.mac = {}; });
  def(P, 'clear access-list counters', s => { for (const a of Object.values(s.dev.acls)) for (const e of a.entries) e.hits = 0; });
  def(P, 'clear counters', async s => { await s.ask('Clear "show interface" counters on all interfaces [confirm]'); });
  def(P, 'clear ip dhcp binding *', s => { s.dev.rt.dhcpBind = []; });
  def(P, 'clear port-security (all|sticky|dynamic)', s => { s.dev.rt.psDyn = {}; for (const it of Object.values(s.dev.intfs)) if (it.ps) it.ps.macs = it.ps.macs.filter(m => !m.sticky); s.net.changed(); });
  def(P, 'debug <r:rest>', (s, a) => s.print(a.r.join(' ').replace(/^ip /, 'IP ').toUpperCase().replace(/^IP /, 'IP ') + ' debugging is on\n(Les messages de debug ne sont pas simulés.)'));
  def(P, '(undebug|u|un) all', s => s.print('All possible debugging has been turned off'));
  def(P, 'no debug all', s => s.print('All possible debugging has been turned off'));
  def(EX, 'terminal <r:rest>', () => {});
  def(P, 'clock set <r:rest>', () => {});

  /* ======================= CONFIG GLOBALE ======================= */
  def(ALL, 'do <cmd:line>', async (s, a) => {
    const text = a.$line.replace(/^\s*do\s+/i, '');
    await s.exec(text, 'priv');
  }, { noChange: false });
  def(ALL, 'end', s => { s.mode = 'priv'; s.ctx = {}; cfgLog(s); }, { noChange: true });
  def(ALL, 'exit', s => {
    if (s.mode === 'config') { s.mode = 'priv'; cfgLog(s); }
    else if (s.mode === 'if' || s.mode === 'range' || s.mode === 'subif' || s.mode === 'line' || s.mode === 'router' || s.mode === 'vlan' || s.mode === 'dhcp' || s.mode === 'stdacl' || s.mode === 'extacl') s.mode = 'config';
    s.ctx = {};
  });

  def(C, 'hostname <h:word:This system\'s network name>', (s, a) => {
    if (!/^[A-Za-z][A-Za-z0-9-_]*$/.test(a.h)) return s.print('% Hostname contains one or more illegal characters.');
    s.dev.hostname = a.h.slice(0, 63);
  });
  def(C, 'no hostname', s => { s.dev.hostname = M.defaultHostname(s.dev.type); });

  const setSecret = (s, plain, hash) => {
    if (!hash) hash = U.secret5(plain);
    if (plain) s.net.secrets[hash] = plain;
    else plain = s.net.secrets[hash] || null;
    s.dev.enableSecret = { hash, plain };
    if (s.dev.enablePassword && s.dev.enablePassword.pw === plain)
      s.print('The enable secret you have chosen is the same as your enable password.\nThis is not recommended.  Re-enter the enable secret.');
  };
  def(C, 'enable secret <pw:word:The UNENCRYPTED (cleartext) \'enable\' secret>', (s, a) => setSecret(s, a.pw));
  def(C, 'enable secret 0 <pw:word>', (s, a) => setSecret(s, a.pw));
  def(C, 'enable secret 5 <h:word:The ENCRYPTED \'enable\' secret string>', (s, a) => setSecret(s, null, a.h));
  def(C, 'enable algorithm-type <t:word> secret <pw:word>', (s, a) => setSecret(s, a.pw));
  def(C, 'no enable secret', s => { s.dev.enableSecret = null; });
  def(C, 'enable password <pw:word:The UNENCRYPTED (cleartext) \'enable\' password>', (s, a) => {
    if (s.dev.enableSecret && s.dev.enableSecret.plain === a.pw) return s.print('The enable password you have chosen is the same as your enable secret.\nThis is not recommended.  Re-enter the enable password.');
    s.dev.enablePassword = CFG.setPw(s.dev, a.pw);
  });
  def(C, 'enable password 7 <e:word>', (s, a) => { s.dev.enablePassword = { pw: U.untype7(a.e), enc: a.e }; });
  def(C, 'no enable password', s => { s.dev.enablePassword = null; });

  def(C, 'service password-encryption', s => {
    const d = s.dev; d.spe = true;
    const enc = r => { if (r && !r.enc) r.enc = U.type7(r.pw); };
    enc(d.lines.con.pw); enc(d.lines.vty.pw); enc(d.enablePassword);
    for (const u of Object.values(d.users)) enc(u.password);
  });
  def(C, 'no service password-encryption', s => { s.dev.spe = false; });
  def(C, 'service <r:rest>', (s, a) => rawAdd(s.dev, 'service ' + a.r.join(' ')));

  def(C, 'banner motd <l:line:c banner-text c, where \'c\' is a delimiting character>', async (s, a) => {
    const text = a.$line.replace(/^\s*banner\s+motd\s+/i, '');
    const delim = text[0];
    const rest = text.slice(1);
    const end = rest.indexOf(delim);
    if (end >= 0) { s.dev.banner = rest.slice(0, end); return; }
    s.print(`Enter TEXT message.  End with the character '${delim}'.`);
    const lines = [rest];
    for (let i = 0; i < 50; i++) {
      const l = await s.ask('');
      const k = l.indexOf(delim);
      if (k >= 0) { lines.push(l.slice(0, k)); break; }
      lines.push(l);
    }
    s.dev.banner = lines.join('\n').replace(/^\n/, '');
  });
  def(C, 'no banner motd', s => { s.dev.banner = null; });

  def(C, 'no ip domain-lookup', s => { s.dev.domainLookup = false; });
  def(C, 'no ip domain lookup', s => { s.dev.domainLookup = false; });
  def(C, 'ip domain-lookup', s => { s.dev.domainLookup = true; });
  def(C, 'ip domain lookup', s => { s.dev.domainLookup = true; });
  def(C, 'ip domain-name <n:word:Default domain name>', (s, a) => { s.dev.domainName = a.n; });
  def(C, 'ip domain name <n:word:Default domain name>', (s, a) => { s.dev.domainName = a.n; });
  def(C, 'no ip domain-name', s => { s.dev.domainName = null; });
  def(C, 'no ip domain name', s => { s.dev.domainName = null; });

  def(C, 'ip routing', s => {
    if (s.dev.type === 'switch') return s.invalidAt({ $line: 'ip routing' }, 1);
    s.dev.ipRouting = true;
  });
  def(C, 'no ip routing', s => { if (s.dev.type !== 'switch') s.dev.ipRouting = false; });
  def(C, 'ip default-gateway <ip:ip:IP address of default gateway>', (s, a) => { s.dev.defaultGw = a.ip; });
  def(C, 'no ip default-gateway [<ip:ip>]', s => { s.dev.defaultGw = null; });

  def(C, 'cdp run', s => { s.dev.cdp = true; });
  def(C, 'no cdp run', s => { s.dev.cdp = false; });
  def(C, 'lldp run', s => { s.dev.lldp = true; });
  def(C, 'no lldp run', s => { s.dev.lldp = false; });

  /* ---- utilisateurs ---- */
  const setUser = (s, a) => {
    const toks = a.pw.map(t => t.t);
    const d = s.dev;
    const rec = { priv: a.p !== undefined ? a.p : 1 };
    if (a.k === 'secret') {
      if (toks[0] === '5' && toks[1]) { rec.secret = { hash: toks[1], plain: s.net.secrets[toks[1]] || null }; }
      else { const pl = toks[0] === '0' ? toks[1] : toks[0]; const h = U.secret5(pl); s.net.secrets[h] = pl; rec.secret = { hash: h, plain: pl }; }
    } else {
      if (toks[0] === '7' && toks[1]) rec.password = { pw: U.untype7(toks[1]), enc: toks[1] };
      else rec.password = CFG.setPw(d, toks[0] === '0' ? toks[1] : toks[0]);
    }
    d.users[a.u] = rec;
  };
  def(C, 'username <u:word:User name> [privilege <p:0-15:User privilege level>] (secret|password):k <pw:line>', setUser);
  def(C, 'no username <u:word>', (s, a) => { delete s.dev.users[a.u]; });

  /* ---- SSH ---- */
  def(C, 'crypto key generate rsa [general-keys] [modulus <m:360-4096>]', async (s, a) => {
    const d = s.dev;
    if (d.hostname === M.defaultHostname(d.type)) return s.print('% Please define a hostname other than ' + d.hostname + '.');
    if (!d.domainName) return s.print('% Please define a domain-name first.');
    s.print('The name for the keys will be: ' + d.hostname + '.' + d.domainName);
    let m = a.m;
    if (!m) {
      s.print('Choose the size of the key modulus in the range of 360 to 4096 for your\n  General Purpose Keys. Choosing a key modulus greater than 512 may take\n  a few minutes.\n');
      const r = (await s.ask('How many bits in the modulus [512]: ')).trim();
      m = r ? +r : 512;
      if (!(m >= 360 && m <= 4096)) return s.print('% Invalid modulus');
    }
    s.print(`% Generating ${m} bit RSA keys, keys will be non-exportable...[OK]`);
    d.rsa = m;
    s.net.log(d, m >= 768 ? '%SSH-5-ENABLED: SSH 1.99 has been enabled' : '%SSH-5-ENABLED: SSH 1.5 has been enabled');
  });
  def(C, 'crypto key zeroize rsa', s => { s.dev.rsa = false; s.net.log(s.dev, '%SSH-5-DISABLED: SSH 1.99 has been disabled'); });
  def(C, 'ip ssh version (1|2):v', (s, a) => {
    if (a.v === '2' && s.dev.rsa && s.dev.rsa < 768) return s.print('Please create RSA keys (of at least 768 bits size) to enable SSH v2.');
    s.dev.sshVer = +a.v; rawSet(s.dev, 'ip ssh version', 'ip ssh version ' + a.v);
  });

  /* ---- commandes "acceptées mais non simulées" : conservées dans la config ---- */
  function rawAdd(d, line) { if (!d.raw.includes(line)) d.raw.push(line); }
  function rawSet(d, key, line) { d.raw = d.raw.filter(r => !r.startsWith(key)); d.raw.push(line); }
  function rawDel(d, line) { d.raw = d.raw.filter(r => !r.startsWith(line)); }
  IOS.rawAdd = rawAdd;
  const RAW = ['ntp', 'logging', 'snmp-server', 'spanning-tree', 'ipv6', 'clock', 'aaa', 'radius', 'tacacs', 'radius-server', 'tacacs-server',
    'login', 'security', 'errdisable', 'vtp', 'mls', 'archive', 'boot', 'license', 'track', 'wlan', 'port-channel', 'lldp', 'ip http', 'ip ssh',
    'ip dhcp snooping', 'ip arp inspection', 'ip name-server', 'ip ftp', 'ip tftp', 'ip scp', 'ip sla', 'key', 'class-map', 'policy-map',
    'event', 'kron', 'ip ospf', 'ip flow-export', 'ip cef', 'ipv6 cef', 'cdp', 'memory', 'process', 'redundancy', 'vlan internal', 'system', 'line aux', 'ip classless'];
  for (const r of RAW) {
    def(C, r + ' <r:rest>', (s, a) => {
      const line = r + ' ' + a.r.join(' ');
      if (/^(ip classless|ip cef|ipv6 cef|ip flow-export)/.test(line)) return;
      const single = ['spanning-tree mode', 'clock timezone', 'security passwords min-length', 'login block-for', 'vtp mode', 'vtp domain', 'ip ssh time-out', 'ip ssh authentication-retries'];
      const k = single.find(x => line.startsWith(x));
      if (k) rawSet(s.dev, k, line); else rawAdd(s.dev, line);
      if (/^(class-map|policy-map)/.test(line)) s.print('(QoS : la commande est mémorisée mais ses sous-commandes ne sont pas simulées.)');
    });
    def(C, 'no ' + r + ' <r:rest>', (s, a) => rawDel(s.dev, r + ' ' + a.r.join(' ')));
  }
  def(C, 'ip classless', () => {});
  def(C, 'ip cef', () => {});
  def(C, 'no ipv6 cef', () => {});
  def(C, 'ip http server', s => rawAdd(s.dev, 'ip http server'));
  def(C, 'no ip http server', s => rawDel(s.dev, 'ip http server'));
  def(C, 'version <r:rest>', () => {});
  def(C, 'no service <r:rest>', (s, a) => rawDel(s.dev, 'service ' + a.r.join(' ')));

  /* ---- lignes ---- */
  def(C, 'line (console|con):t 0', s => { s.mode = 'line'; s.ctx = { line: 'con' }; });
  def(C, 'line vty <a:0-15> [<b:0-15>]', (s, a) => {
    s.mode = 'line'; s.ctx = { line: 'vty' };
    const b = a.b ?? a.a;
    if (b >= 5 || a.a >= 5) s.dev.lines.vty.range = '0 15';
  });
  def(C, 'line aux 0', s => { s.mode = 'line'; s.ctx = { line: 'aux' }; });
  const L = s => s.ctx.line === 'aux' ? {} : s.dev.lines[s.ctx.line];
  def('line', 'password <pw:line:The UNENCRYPTED (cleartext) line password>', (s, a) => {
    const toks = a.pw.map(t => t.t);
    if (toks[0] === '7' && toks[1]) L(s).pw = { pw: U.untype7(toks[1]), enc: toks[1] };
    else L(s).pw = CFG.setPw(s.dev, toks.join(' '));
  });
  def('line', 'no password', s => { L(s).pw = null; });
  def('line', 'login', s => { L(s).login = true; L(s).loginLocal = false; if (s.ctx.line === 'con' && !L(s).pw) s.print('% Login disabled on line 0, until \'password\' is set'); });
  def('line', 'login local', s => { L(s).login = true; L(s).loginLocal = true; });
  def('line', 'no login', s => { L(s).login = false; L(s).loginLocal = false; });
  def('line', 'logging synchronous', s => { L(s).logsync = true; });
  def('line', 'no logging synchronous', s => { L(s).logsync = false; });
  def('line', 'exec-timeout <m:0-35791:Timeout in minutes> [<sec:0-2147483:Timeout in seconds>]', (s, a) => { L(s).execTimeout = a.m + ' ' + (a.sec || 0); if (a.m === 10 && !a.sec) L(s).execTimeout = null; });
  def('line', 'no exec-timeout', s => { L(s).execTimeout = null; });
  def('line', 'transport input (telnet|ssh|all|none):t [(telnet|ssh):t2]', (s, a) => {
    if (s.ctx.line !== 'vty') return s.invalidAt(a, 0);
    L(s).transport = a.t2 ? a.t + ' ' + a.t2 : a.t;
  });
  def('line', 'access-class <acl:word:IP access list> in', (s, a) => { if (s.ctx.line === 'vty') L(s).accessClass = a.acl; });
  def('line', 'no access-class [<acl:word>] [in]', s => { if (s.ctx.line === 'vty') L(s).accessClass = null; });
  def('line', '(privilege|history|session-timeout|motd-banner|exec):x <r:rest>', () => {});

  /* ======================= INTERFACES ======================= */
  function getOrCreateIf(s, full, create) {
    const d = s.dev;
    if (d.intfs[full]) return d.intfs[full];
    const p = M.parseIfName(full);
    if (!create) return null;
    if (p.type === 'Loopback') return M.newIntf(d, full);
    if (p.type === 'Vlan') {
      if (!isSw(s)) return null;
      const it = M.newIntf(d, full);
      it.shutdown = false;
      return it;
    }
    if (p.num.includes('.')) {
      const parent = d.intfs[p.type + p.num.split('.')[0]];
      if (!parent || parent.kind !== 'phys' || parent.switchport || d.type === 'switch') return null;
      return M.newIntf(d, full);
    }
    return null;
  }
  def(C, 'interface <i:if>', (s, a) => {
    const it = getOrCreateIf(s, a.i, true);
    if (!it) return s.print('%Invalid interface type and number');
    s.mode = it.kind === 'sub' ? 'subif' : 'if';
    s.ctx = { ifs: [it.name] };
  });
  def(C, 'no interface <i:if>', (s, a) => {
    const d = s.dev, it = d.intfs[a.i];
    if (!it) return s.print('%Invalid interface type and number');
    if (it.kind === 'phys') return s.print('% Physical interfaces can\'t be deleted');
    if (it.kind === 'svi' && it.vlan === 1) return s.print('% Vlan1 can\'t be deleted');
    delete d.intfs[a.i];
  });
  function parseRange(s, text) {
    const parts = text.replace(/\s+/g, '').split(',');
    const out = [];
    for (const part of parts) {
      const m = part.match(/^([a-zA-Z-]+)((?:\d+\/)*)(\d+)(?:-(\d+))?$/);
      if (!m) return null;
      const from = +m[3], to = m[4] ? +m[4] : from;
      if (to < from) return null;
      for (let i = from; i <= to; i++) {
        const p = M.parseIfName(m[1] + m[2] + i);
        if (!p) return null;
        let it = s.dev.intfs[p.full];
        if (!it && p.type === 'Vlan' && isSw(s)) it = getOrCreateIf(s, p.full, true);
        if (!it) return null;
        out.push(it.name);
      }
    }
    return out;
  }
  def(C, 'interface range <r:line>', (s, a) => {
    const text = a.$line.replace(/^\s*interface\s+range\s+/i, '').replace(/^int\S*\s+ra\S*\s+/i, '');
    const raw = a.r.map(t => t.t).join(' ');
    const list = parseRange(s, raw);
    if (!list || !list.length) return s.print('% Command rejected: Bad interface range (' + raw + ')');
    s.mode = 'range'; s.ctx = { ifs: list };
  });

  /* --- helpers interface --- */
  const each = (s, fn) => { for (const it of s.ifs()) fn(it); };
  const needSwitchport = (s, a, idx) => {
    if (!isSw(s) || s.ifs().some(it => it.kind !== 'phys')) { s.invalidAt(a, idx || 0); return false; }
    return true;
  };

  def(IFM, 'description <d:line:Up to 240 characters describing this interface>', (s, a) => {
    const text = a.$line.replace(/^\s*\S+\s+/, '');
    each(s, it => { it.desc = text; });
  });
  def(IFM, 'no description', s => each(s, it => { it.desc = ''; }));
  def(IFM, 'shutdown', s => each(s, it => { it.shutdown = true; }));
  def(IFM, 'no shutdown', s => each(s, it => {
    it.shutdown = false;
    if (s.dev.rt.errdis && s.dev.rt.errdis[it.name]) { delete s.dev.rt.errdis[it.name]; if (s.dev.rt.psDyn) delete s.dev.rt.psDyn[it.name]; }
  }));

  def(IFM, 'ip address <ip:ip:IP address> <m:ip:IP subnet mask>', (s, a) => {
    const d = s.dev;
    for (const it of s.ifs()) {
      if (it.kind === 'phys' && it.switchport) return s.print('% IP addresses may not be configured on L2 links.');
      if (it.kind === 'sub' && !it.encap) return s.print('% Configuring IP routing on a LAN subinterface is only allowed if that\nsubinterface is already configured as part of an IEEE 802.10, IEEE 802.1Q,\nor ISL vLAN.\n');
      if (!U.isMask(a.m)) return s.print('% Bad mask ' + U.maskHex(a.m) + ' for address ' + a.ip);
      const len = U.maskLen(a.m);
      if (len < 31 && it.kind !== 'loop') {
        const n = U.net(a.ip, a.m), b = U.bcast(a.ip, a.m), x = U.ip2n(a.ip);
        if (x === n || x === b) return s.print('% Bad mask /' + len + ' for address ' + a.ip);
      }
      for (const o of Object.values(d.intfs)) {
        if (o === it || !o.ip) continue;
        if (U.net(o.ip.addr, a.m) === U.net(a.ip, a.m) || U.net(a.ip, o.ip.mask) === U.net(o.ip.addr, o.ip.mask)) {
          return s.print('% ' + U.netStr(a.ip, a.m) + ' overlaps with ' + o.name);
        }
      }
      if (it.ip && it.ip.addr !== a.ip) { for (const k of Object.keys(d.rt.arp)) if (d.rt.arp[k].intf === it.name) delete d.rt.arp[k]; }
      it.ip = { addr: a.ip, mask: a.m };
      it.ipDhcp = false;
    }
  });
  def(IFM, 'ip address dhcp', s => each(s, it => {
    if (it.kind === 'phys' && it.switchport) return s.print('% IP addresses may not be configured on L2 links.');
    it.ipDhcp = true; it.ip = null;
  }));
  def(IFM, 'no ip address [<ip:ip>] [<m:ip>]', s => each(s, it => { it.ip = null; it.ipDhcp = false; it.dhcpGw = null; }));
  def(IFM, 'ip address <ip:ip> <m:ip> secondary', s => s.print('(Adresses secondaires non simulées.)'));

  /* --- switchport --- */
  def(IFM, 'switchport mode (access|trunk):m', (s, a) => {
    if (!needSwitchport(s, a, 0)) return;
    for (const it of s.ifs()) {
      if (!it.switchport) { s.print('% Interface ' + it.name + ' is not a switchport.'); continue; }
      if (a.m === 'trunk' && s.dev.type === 'l3switch' && it.trunkEncap === 'auto')
        return s.print('Command rejected: An interface whose trunk encapsulation is "Auto" can not be configured to "trunk" mode.');
      it.swMode = a.m;
      if (a.m === 'access' && it.ps === null) { /* rien */ }
    }
  });
  def(IFM, 'switchport mode dynamic (auto|desirable):m', (s, a) => {
    if (!needSwitchport(s, a, 0)) return;
    for (const it of s.ifs()) {
      if (it.nonegotiate) return s.print('Command rejected: Conflict between \'nonegotiate\' and \'dynamic\' status.');
      if (it.ps && it.ps.enabled) return s.print('Command rejected: ' + it.name + ' is a port-security enabled port.');
      it.swMode = 'dynamic ' + a.m;
    }
  });
  def(IFM, 'no switchport mode', (s, a) => { if (needSwitchport(s, a, 1)) each(s, it => { it.swMode = 'dynamic auto'; }); });
  def(IFM, 'switchport access vlan <v:1-4094:VLAN ID of the VLAN when this port is in access mode>', (s, a) => {
    if (!needSwitchport(s, a, 0)) return;
    if (!s.dev.vlans[a.v]) { s.print('% Access VLAN does not exist. Creating vlan ' + a.v); s.dev.vlans[a.v] = 'VLAN' + String(a.v).padStart(4, '0'); }
    each(s, it => { it.accessVlan = a.v; });
  });
  def(IFM, 'no switchport access vlan [<v:1-4094>]', (s, a) => { if (needSwitchport(s, a, 1)) each(s, it => { it.accessVlan = 1; }); });
  def(IFM, 'switchport voice vlan <v:1-4094:Vlan for voice traffic>', (s, a) => {
    if (!needSwitchport(s, a, 0)) return;
    if (!s.dev.vlans[a.v]) { s.print('% Voice VLAN does not exist. Creating vlan ' + a.v); s.dev.vlans[a.v] = 'VLAN' + String(a.v).padStart(4, '0'); }
    each(s, it => { it.voiceVlan = a.v; });
  });
  def(IFM, 'no switchport voice vlan [<v:1-4094>]', (s, a) => { if (needSwitchport(s, a, 1)) each(s, it => { it.voiceVlan = null; }); });
  def(IFM, 'switchport trunk native vlan <v:1-4094:VLAN ID of the native VLAN when this port is in trunking mode>', (s, a) => {
    if (needSwitchport(s, a, 0)) each(s, it => { it.nativeVlan = a.v; });
  });
  def(IFM, 'no switchport trunk native vlan [<v:1-4094>]', (s, a) => { if (needSwitchport(s, a, 1)) each(s, it => { it.nativeVlan = 1; }); });
  def(IFM, 'switchport trunk allowed vlan <l:vlist>', (s, a) => { if (needSwitchport(s, a, 0)) each(s, it => { it.allowed = U.parseVlanList(a.l); }); });
  def(IFM, 'switchport trunk allowed vlan add <l:vlist>', (s, a) => {
    if (needSwitchport(s, a, 0)) each(s, it => { if (it.allowed !== null) it.allowed = [...new Set(it.allowed.concat(U.parseVlanList(a.l)))].sort((x, y) => x - y); });
  });
  def(IFM, 'switchport trunk allowed vlan remove <l:vlist>', (s, a) => {
    if (!needSwitchport(s, a, 0)) return;
    const rm = U.parseVlanList(a.l);
    each(s, it => {
      const cur = it.allowed === null ? Array.from({ length: 4094 }, (_, i) => i + 1) : it.allowed;
      it.allowed = cur.filter(v => !rm.includes(v));
    });
  });
  def(IFM, 'switchport trunk allowed vlan except <l:vlist>', (s, a) => {
    if (!needSwitchport(s, a, 0)) return;
    const rm = U.parseVlanList(a.l);
    each(s, it => { it.allowed = Array.from({ length: 4094 }, (_, i) => i + 1).filter(v => !rm.includes(v)); });
  });
  def(IFM, 'switchport trunk allowed vlan all', (s, a) => { if (needSwitchport(s, a, 0)) each(s, it => { it.allowed = null; }); });
  def(IFM, 'switchport trunk allowed vlan none', (s, a) => { if (needSwitchport(s, a, 0)) each(s, it => { it.allowed = []; }); });
  def(IFM, 'no switchport trunk allowed vlan', (s, a) => { if (needSwitchport(s, a, 1)) each(s, it => { it.allowed = null; }); });
  def(IFM, 'switchport trunk encapsulation (dot1q|isl|negotiate):e', (s, a) => {
    if (s.dev.type !== 'l3switch') return s.invalidAt(a, 2);
    if (a.e === 'isl') return s.print('% ISL n\'est pas supporté sur ce modèle (802.1Q uniquement).');
    each(s, it => { it.trunkEncap = a.e === 'negotiate' ? 'auto' : 'dot1q'; });
  });
  def(IFM, 'switchport nonegotiate', (s, a) => {
    if (!needSwitchport(s, a, 0)) return;
    for (const it of s.ifs()) {
      if (it.swMode.startsWith('dynamic')) return s.print('Command rejected: Conflict between \'nonegotiate\' and \'dynamic\' status.');
      it.nonegotiate = true;
    }
  });
  def(IFM, 'no switchport nonegotiate', (s, a) => { if (needSwitchport(s, a, 1)) each(s, it => { it.nonegotiate = false; }); });
  def(IFM, 'no switchport', (s, a) => {
    if (s.dev.type !== 'l3switch' || s.ifs().some(it => it.kind !== 'phys')) return s.invalidAt(a, 1);
    each(s, it => { it.switchport = false; });
  });
  def(IFM, 'switchport', (s, a) => {
    if (s.dev.type !== 'l3switch' || s.ifs().some(it => it.kind !== 'phys')) return s.invalidAt(a, 0);
    each(s, it => { it.switchport = true; it.ip = null; });
  });
  /* port-security */
  const psOf = it => it.ps || (it.ps = { enabled: false, max: 1, violation: 'shutdown', sticky: false, macs: [] });
  const psCheck = (s) => {
    for (const it of s.ifs()) {
      if (!it.switchport) { s.print('Command rejected: ' + it.name + ' is not a switchport.'); return false; }
      if (it.swMode !== 'access') { s.print('Command rejected: ' + it.name + ' is a dynamic port.'); return false; }
    }
    return true;
  };
  def(IFM, 'switchport port-security', (s, a) => { if (needSwitchport(s, a, 0) && psCheck(s)) each(s, it => { psOf(it).enabled = true; }); });
  def(IFM, 'no switchport port-security', (s, a) => { if (needSwitchport(s, a, 1)) each(s, it => { if (it.ps) it.ps.enabled = false; }); });
  def(IFM, 'switchport port-security maximum <n:1-132:Maximum addresses>', (s, a) => { if (needSwitchport(s, a, 0) && psCheck(s)) each(s, it => { psOf(it).max = a.n; }); });
  def(IFM, 'switchport port-security violation (protect|restrict|shutdown):v', (s, a) => { if (needSwitchport(s, a, 0) && psCheck(s)) each(s, it => { psOf(it).violation = a.v; }); });
  def(IFM, 'switchport port-security mac-address sticky', (s, a) => {
    if (!needSwitchport(s, a, 0) || !psCheck(s)) return;
    each(s, it => {
      const ps = psOf(it); ps.sticky = true;
      const dyn = (s.dev.rt.psDyn || {})[it.name] || [];
      for (const m of dyn) if (!ps.macs.find(x => x.mac === m)) ps.macs.push({ mac: m, sticky: true });
      if (s.dev.rt.psDyn) delete s.dev.rt.psDyn[it.name];
    });
  });
  def(IFM, 'switchport port-security mac-address [sticky] <m:mac>', (s, a) => {
    if (!needSwitchport(s, a, 0) || !psCheck(s)) return;
    each(s, it => { const ps = psOf(it); if (!ps.macs.find(x => x.mac === a.m.toLowerCase())) ps.macs.push({ mac: a.m.toLowerCase(), sticky: !!a.$sticky }); });
  });
  def(IFM, 'no switchport port-security mac-address sticky', (s, a) => { if (needSwitchport(s, a, 1)) each(s, it => { if (it.ps) { it.ps.sticky = false; it.ps.macs = it.ps.macs.filter(m => !m.sticky); } }); });
  def(IFM, 'no switchport port-security (maximum|violation):x [<r:rest>]', (s, a) => {
    if (!needSwitchport(s, a, 1)) return;
    each(s, it => { if (it.ps) { if (a.x === 'maximum') it.ps.max = 1; else it.ps.violation = 'shutdown'; } });
  });
  def(IFM, 'switchport port-security aging <r:rest>', (s, a) => each(s, it => { it.extra.push('switchport port-security aging ' + a.r.join(' ')); }));

  /* --- sous-interfaces --- */
  def('subif', 'encapsulation (dot1Q|dot1q):e <v:1-4094:IEEE 802.1Q VLAN ID required> [native]', (s, a) => {
    const d = s.dev, it = s.ifs()[0];
    const parent = it.name.split('.')[0];
    for (const o of Object.values(d.intfs)) {
      if (o !== it && o.kind === 'sub' && o.name.split('.')[0] === parent && o.encap && o.encap.vlan === a.v)
        return s.print('% Configuration of multiple subinterfaces of the same main\n% interface with the same VID (' + a.v + ') is not permitted.\n% This VID is already configured on ' + o.name + '.');
    }
    it.encap = { vlan: a.v, native: !!a.$native };
  });
  def('if,range', 'encapsulation <r:rest>', (s, a) => s.invalidAt(a, 0));
  def('subif', 'no encapsulation [<r:rest>]', s => { const it = s.ifs()[0]; it.encap = null; it.ip = null; });

  /* --- OSPF interface --- */
  def(IFM, 'ip ospf <pid:1-65535:Process ID> area <ar:area:OSPF area ID>', (s, a) => each(s, it => { it.ospf = { pid: a.pid, area: String(a.ar) }; }));
  def(IFM, 'no ip ospf <pid:1-65535> area [<ar:area>]', s => each(s, it => { it.ospf = null; }));
  def(IFM, 'ip ospf cost <c:1-65535:Cost>', (s, a) => each(s, it => { it.ospfCost = a.c; }));
  def(IFM, 'no ip ospf cost [<c:1-65535>]', s => each(s, it => { it.ospfCost = null; }));
  def(IFM, 'ip ospf network (point-to-point|broadcast):n', (s, a) => each(s, it => {
    if (it.kind === 'loop' && a.n === 'broadcast') return s.print('% OSPF: Invalid type for interface');
    it.ospfNet = a.n;
  }));
  def(IFM, 'no ip ospf network [<r:rest>]', s => each(s, it => { it.ospfNet = null; }));
  def(IFM, 'ip ospf hello-interval <h:1-65535:Seconds>', (s, a) => each(s, it => { it.hello = a.h; }));
  def(IFM, 'no ip ospf hello-interval [<h:1-65535>]', s => each(s, it => { it.hello = null; }));
  def(IFM, 'ip ospf dead-interval <h:1-65535:Seconds>', (s, a) => each(s, it => { it.dead = a.h; }));
  def(IFM, 'no ip ospf dead-interval [<h:1-65535>]', s => each(s, it => { it.dead = null; }));
  def(IFM, 'ip ospf priority <p:0-255:Priority>', (s, a) => each(s, it => { it.priority = a.p; }));
  def(IFM, 'no ip ospf priority [<p:0-255>]', s => each(s, it => { it.priority = null; }));
  def(IFM, 'ip ospf (authentication|authentication-key|message-digest-key|mtu-ignore):x [<r:rest>]', (s, a) => each(s, it => { it.extra.push(a.$line.trim()); }));
  def(IFM, 'bandwidth <b:1-10000000:Bandwidth in kilobits>', (s, a) => each(s, it => { it.bandwidth = a.b; }));
  def(IFM, 'no bandwidth [<b:1-10000000>]', s => each(s, it => { it.bandwidth = null; }));

  /* --- services L3 sur interface --- */
  def(IFM, 'ip helper-address <ip:ip:IP destination address>', (s, a) => each(s, it => { if (!it.helper.includes(a.ip)) it.helper.push(a.ip); }));
  def(IFM, 'no ip helper-address [<ip:ip>]', (s, a) => each(s, it => { it.helper = a.ip ? it.helper.filter(h => h !== a.ip) : []; }));
  def(IFM, 'ip access-group <acl:word:IP access list (standard or extended)> (in|out):dir', (s, a) => each(s, it => {
    if (it.kind === 'phys' && it.switchport) return s.print('(ACL de port L2 non simulées : appliquez l\'ACL sur une SVI ou une interface routée.)');
    if (a.dir === 'in') it.aclIn = a.acl; else it.aclOut = a.acl;
  }));
  def(IFM, 'no ip access-group [<acl:word>] (in|out):dir', (s, a) => each(s, it => { if (a.dir === 'in') it.aclIn = null; else it.aclOut = null; }));
  def(IFM, 'ip nat (inside|outside):n', (s, a) => each(s, it => { it.nat = a.n; }));
  def(IFM, 'no ip nat (inside|outside):n', s => each(s, it => { it.nat = null; }));
  def(IFM, 'cdp enable', s => each(s, it => { it.noCdp = false; }));
  def(IFM, 'no cdp enable', s => each(s, it => { it.noCdp = true; }));

  /* --- extras mémorisés --- */
  const IFRAW = ['spanning-tree', 'mls', 'speed', 'duplex', 'ipv6', 'standby', 'channel-group', 'channel-protocol', 'storm-control', 'ip dhcp snooping',
    'ip arp inspection', 'ip verify', 'power', 'service-policy', 'lldp', 'ip flow', 'negotiation', 'priority-queue', 'srr-queue', 'auto qos', 'ip virtual-reassembly', 'mtu', 'ip mtu', 'keepalive', 'load-interval', 'switchport block', 'switchport protected'];
  const single = ['speed', 'duplex', 'mtu', 'ip mtu', 'negotiation'];
  for (const r of IFRAW) {
    def(IFM, r + ' [<r:rest>]', (s, a) => {
      const line = (r + ' ' + (a.r || []).join(' ')).trim();
      if (r === 'spanning-tree' && /portfast/.test(line) && !/disable/.test(line))
        s.print('%Warning: portfast should only be enabled on ports connected to a single\n host. Connecting hubs, concentrators, switches, bridges, etc... to this\n interface  when portfast is enabled, can cause temporary bridging loops.\n Use with CAUTION\n');
      each(s, it => {
        if (single.includes(r) || r === 'channel-group') it.extra = it.extra.filter(x => !x.startsWith(r + ' '));
        if (!it.extra.includes(line)) it.extra.push(line);
        if ((r === 'speed' && /auto/.test(line)) || (r === 'duplex' && /auto/.test(line))) it.extra = it.extra.filter(x => x !== line);
      });
      if (/^(standby|channel-group)/.test(line)) s.print('(HSRP / EtherChannel : commande mémorisée mais non simulée dans cette version.)');
    });
    def(IFM, 'no ' + r + ' [<r:rest>]', (s, a) => each(s, it => { const p = (r + ' ' + (a.r || []).join(' ')).trim(); it.extra = it.extra.filter(x => !x.startsWith(p)); }));
  }
  def(IFM, 'ip virtual-reassembly', () => {});

  /* ======================= VLAN ======================= */
  def(C, 'vlan <l:vlist:ISL VLAN IDs 1-4094>', (s, a) => {
    if (!isSw(s)) return s.invalidAt(a, 0);
    const ids = U.parseVlanList(a.l);
    for (const v of ids) {
      if (v >= 1002 && v <= 1005) return s.print('Default VLAN ' + v + ' may not have its name changed.');
      if (!s.dev.vlans[v]) s.dev.vlans[v] = 'VLAN' + String(v).padStart(4, '0');
    }
    s.mode = 'vlan'; s.ctx = { vlans: ids };
  });
  def(C, 'no vlan <l:vlist>', (s, a) => {
    if (!isSw(s)) return s.invalidAt(a, 1);
    for (const v of U.parseVlanList(a.l)) {
      if (v === 1 || (v >= 1002 && v <= 1005)) { s.print('Default VLAN ' + v + ' may not be deleted.'); continue; }
      delete s.dev.vlans[v];
    }
  });
  def('vlan', 'name <n:word:The ascii name for the VLAN>', (s, a) => { for (const v of s.ctx.vlans) s.dev.vlans[v] = a.n.slice(0, 32); });
  def('vlan', 'no name', s => { for (const v of s.ctx.vlans) s.dev.vlans[v] = 'VLAN' + String(v).padStart(4, '0'); });
  def('vlan', 'state (active|suspend):x', () => {});

  /* ======================= ROUTAGE STATIQUE ======================= */
  const addRoute = (s, a) => {
    const d = s.dev;
    if (!U.isMask(a.m)) return s.print('%Inconsistent address and mask');
    if (U.net(a.net, a.m) !== U.ip2n(a.net)) return s.print('%Inconsistent address and mask');
    if (d.type === 'switch') return s.invalidAt(a, 1);
    const r = { net: a.net, mask: a.m, nh: a.nh || null, intf: a.oif || null, ad: a.ad || 1 };
    if (r.intf && !d.intfs[r.intf]) return s.print('%Invalid interface type and number');
    if (r.nh && Object.values(d.intfs).some(i => i.ip && i.ip.addr === r.nh)) return s.print('%Invalid next hop address (it\'s this router)');
    d.staticRoutes = d.staticRoutes.filter(x => !(x.net === r.net && x.mask === r.mask && x.nh === r.nh && x.intf === r.intf));
    d.staticRoutes.push(r);
  };
  def(C, 'ip route <net:ip:Destination prefix> <m:ip:Destination prefix mask> <nh:ip:Forwarding router\'s address> [<ad:1-255:Distance metric for this route>] [permanent]', addRoute);
  def(C, 'ip route <net:ip:Destination prefix> <m:ip:Destination prefix mask> <oif:if> [<nh:ip:Forwarding router\'s address>] [<ad:1-255:Distance metric for this route>] [permanent]', addRoute);
  def(C, 'no ip route <net:ip> <m:ip> [<nh:ip>] [<ad:1-255>]', (s, a) => {
    s.dev.staticRoutes = s.dev.staticRoutes.filter(x => !(x.net === a.net && x.mask === a.m && (!a.nh || x.nh === a.nh)));
  });
  def(C, 'no ip route <net:ip> <m:ip> <oif:if> [<nh:ip>] [<ad:1-255>]', (s, a) => {
    s.dev.staticRoutes = s.dev.staticRoutes.filter(x => !(x.net === a.net && x.mask === a.m && x.intf === a.oif && (!a.nh || x.nh === a.nh)));
  });

  /* ======================= OSPF ======================= */
  def(C, 'router ospf <pid:1-65535:Process ID>', (s, a) => {
    const d = s.dev;
    if (d.type === 'switch') return s.invalidAt(a, 0);
    if (!d.ospf[a.pid]) d.ospf[a.pid] = { rid: null, networks: [], passive: [], noPassive: [], passiveDefault: false, refBw: 100, defOrig: null };
    s.mode = 'router'; s.ctx = { pid: a.pid };
  });
  def(C, 'no router ospf <pid:1-65535>', (s, a) => {
    delete s.dev.ospf[a.pid]; delete s.dev.rt.ospfRid[a.pid];
  });
  def(C, 'router (rip|eigrp|bgp):p [<r:rest>]', s => s.print('(Seul OSPF est simulé — RIP/EIGRP/BGP ne font pas partie du CCNA 200-301 v1.1 pour la configuration.)'));
  const proc = s => s.dev.ospf[s.ctx.pid];
  def('router', 'router-id <ip:ip:OSPF router-id in IP address format>', (s, a) => {
    const p = proc(s), d = s.dev;
    for (const o of s.net.devices) if (o !== d && M.isIos(o)) for (const pp of Object.values(o.ospf || {})) if (pp.rid === a.ip) s.print('% OSPF: Router-ID ' + a.ip + ' is in use by ospf process ' + s.ctx.pid);
    p.rid = a.ip;
    const nbrs = (s.net.ospf().nbrs[d.id] || []).filter(n => n.pid === s.ctx.pid);
    if (d.rt.ospfRid[s.ctx.pid] && d.rt.ospfRid[s.ctx.pid] !== a.ip) {
      if (nbrs.length) s.print('% OSPF: Reload or use "clear ip ospf process" command, for this to take effect');
      else d.rt.ospfRid[s.ctx.pid] = a.ip;
    }
  });
  def('router', 'no router-id', s => { proc(s).rid = null; });
  def('router', 'network <ip:ip:Network number> <wc:ip:OSPF wild card bits> area <ar:area:OSPF area ID>', (s, a) => {
    const p = proc(s);
    if (p.networks.find(n => n.ip === a.ip && n.wc === a.wc)) {
      const n = p.networks.find(n => n.ip === a.ip && n.wc === a.wc);
      if (n.area !== String(a.ar)) return s.print('% OSPF: "network ' + a.ip + ' ' + a.wc + ' area ' + n.area + '" is already configured');
      return;
    }
    p.networks.push({ ip: U.n2ip((U.ip2n(a.ip) & ~U.ip2n(a.wc)) >>> 0), wc: a.wc, area: String(a.ar) });
  });
  def('router', 'no network <ip:ip> <wc:ip> area <ar:area>', (s, a) => {
    const p = proc(s);
    const base = U.n2ip((U.ip2n(a.ip) & ~U.ip2n(a.wc)) >>> 0);
    p.networks = p.networks.filter(n => !(n.ip === base && n.wc === a.wc));
  });
  def('router', 'passive-interface <i:if>', (s, a) => {
    const p = proc(s);
    if (!s.dev.intfs[a.i]) return s.print('%Invalid interface type and number');
    if (p.passiveDefault) p.noPassive = p.noPassive.filter(n => n !== a.i);
    else if (!p.passive.includes(a.i)) p.passive.push(a.i);
  });
  def('router', 'passive-interface default', s => { const p = proc(s); p.passiveDefault = true; p.noPassive = []; p.passive = []; });
  def('router', 'no passive-interface default', s => { const p = proc(s); p.passiveDefault = false; p.noPassive = []; });
  def('router', 'no passive-interface <i:if>', (s, a) => {
    const p = proc(s);
    if (p.passiveDefault) { if (!p.noPassive.includes(a.i)) p.noPassive.push(a.i); }
    else p.passive = p.passive.filter(n => n !== a.i);
  });
  def('router', 'auto-cost reference-bandwidth <b:1-4294967:The reference bandwidth in terms of Mbits per second>', (s, a) => {
    proc(s).refBw = a.b;
    s.print('% OSPF: Reference bandwidth is changed.\n        Please ensure reference bandwidth is consistent across all routers.');
  });
  def('router', 'no auto-cost reference-bandwidth [<b:1-4294967>]', s => { proc(s).refBw = 100; });
  def('router', 'default-information originate [always]', (s, a) => { proc(s).defOrig = a.$always ? 'always' : true; });
  def('router', 'no default-information originate [always]', s => { proc(s).defOrig = null; });
  def('router', 'log-adjacency-changes [detail]', () => {});
  def('router', '(maximum-paths|distance|area|redistribute|timers|summary-address):x <r:rest>', () => {});

  /* ======================= DHCP ======================= */
  def(C, 'ip dhcp excluded-address <a1:ip:Low IP address> [<a2:ip:High IP address>]', (s, a) => {
    const d = s.dev;
    if (!d.dhcp.excluded.find(([x, y]) => x === a.a1 && (y || x) === (a.a2 || a.a1))) d.dhcp.excluded.push([a.a1, a.a2 || null]);
  });
  def(C, 'no ip dhcp excluded-address <a1:ip> [<a2:ip>]', (s, a) => {
    s.dev.dhcp.excluded = s.dev.dhcp.excluded.filter(([x, y]) => !(x === a.a1 && (y || x) === (a.a2 || a.a1)));
  });
  def(C, 'ip dhcp pool <n:word:Pool name>', (s, a) => {
    const d = s.dev;
    if (!d.dhcp.pools[a.n]) d.dhcp.pools[a.n] = { name: a.n, network: null, mask: null, defaultRouter: null, dns: null, domain: null, lease: 1, leaseStr: null };
    s.mode = 'dhcp'; s.ctx = { pool: a.n };
  });
  def(C, 'no ip dhcp pool <n:word>', (s, a) => { delete s.dev.dhcp.pools[a.n]; });
  def(C, 'ip dhcp <r:rest>', (s, a) => rawAdd(s.dev, 'ip dhcp ' + a.r.join(' ')));
  const pool = s => s.dev.dhcp.pools[s.ctx.pool];
  def('dhcp', 'network <ip:ip:Network number in dotted-decimal notation> <m:ip:Network mask>', (s, a) => {
    if (!U.isMask(a.m)) return s.print('% Invalid mask');
    pool(s).network = U.netStr(a.ip, a.m); pool(s).mask = a.m;
  });
  def('dhcp', 'network <ip:ip> <p:prefix>', (s, a) => {
    const m = U.n2ip(U.len2mask(+a.p.slice(1)));
    pool(s).network = U.netStr(a.ip, m); pool(s).mask = m;
  });
  def('dhcp', 'default-router <ip:ip:Router\'s IP address> [<ip2:ip>]', (s, a) => { pool(s).defaultRouter = a.ip; });
  def('dhcp', 'dns-server <ip:ip:Server\'s IP address> [<ip2:ip>]', (s, a) => { pool(s).dns = a.ip; pool(s).dns2 = a.ip2 || null; });
  def('dhcp', 'domain-name <n:word:Domain name>', (s, a) => { pool(s).domain = a.n; });
  def('dhcp', 'lease <dd:0-365:Days> [<hh:0-23:Hours>] [<mm:0-59:Minutes>]', (s, a) => {
    pool(s).lease = a.dd; pool(s).leaseStr = [a.dd, a.hh, a.mm].filter(x => x !== undefined).join(' ');
  });
  def('dhcp', 'lease infinite', s => { pool(s).lease = Infinity; pool(s).leaseStr = 'infinite'; });
  def('dhcp', 'no (default-router|dns-server|domain-name|network|lease):x [<r:rest>]', (s, a) => {
    const p = pool(s);
    ({ 'default-router': () => { p.defaultRouter = null; }, 'dns-server': () => { p.dns = null; }, 'domain-name': () => { p.domain = null; },
      network: () => { p.network = null; p.mask = null; }, lease: () => { p.lease = 1; p.leaseStr = null; } })[a.x]();
  });
  def('dhcp', '(option|netbios-name-server|next-server|bootfile):x <r:rest>', () => {});

  /* ======================= NAT ======================= */
  def(C, 'ip nat pool <n:word:Pool name> <a1:ip:Start IP address> <a2:ip:End IP address> netmask <m:ip:Network mask>', (s, a) => {
    s.dev.nat.pools[a.n] = { name: a.n, start: a.a1, end: a.a2, mask: a.m };
  });
  def(C, 'ip nat pool <n:word> <a1:ip> <a2:ip> prefix-length <p:1-32>', (s, a) => {
    s.dev.nat.pools[a.n] = { name: a.n, start: a.a1, end: a.a2, mask: U.n2ip(U.len2mask(a.p)) };
  });
  def(C, 'no ip nat pool <n:word> [<r:rest>]', (s, a) => { delete s.dev.nat.pools[a.n]; });
  def(C, 'ip nat inside source static <l:ip:Inside local IP address> <g:ip:Inside global IP address>', (s, a) => {
    const d = s.dev;
    d.nat.statics = d.nat.statics.filter(x => x.local !== a.l);
    d.nat.statics.push({ local: a.l, global: a.g });
  });
  def(C, 'ip nat inside source static (tcp|udp):pr <l:ip> <lp:1-65535> <g:ip> <gp:1-65535>', (s, a) => {
    const d = s.dev;
    d.nat.statics = d.nat.statics.filter(x => x.local !== a.l);
    d.nat.statics.push({ local: a.l, global: a.g, proto: a.pr, lp: a.lp, gp: a.gp });
  });
  def(C, 'no ip nat inside source static <l:ip> <g:ip>', (s, a) => { s.dev.nat.statics = s.dev.nat.statics.filter(x => x.local !== a.l); });
  def(C, 'ip nat inside source list <acl:word:Access list number or name> interface <i:if> overload', (s, a) => {
    const d = s.dev;
    d.nat.rules = d.nat.rules.filter(r => r.acl !== a.acl);
    d.nat.rules.push({ acl: a.acl, intf: a.i, overload: true });
  });
  def(C, 'ip nat inside source list <acl:word> pool <p:word:Name pool of global addresses> [overload]', (s, a) => {
    const d = s.dev;
    d.nat.rules = d.nat.rules.filter(r => r.acl !== a.acl);
    d.nat.rules.push({ acl: a.acl, pool: a.p, overload: !!a.$overload });
  });
  def(C, 'no ip nat inside source list <acl:word> [<r:rest>]', (s, a) => { s.dev.nat.rules = s.dev.nat.rules.filter(r => r.acl !== a.acl); });

  /* ======================= ACL ======================= */
  IOS.parseAce = function (type, toks) {
    let i = 0;
    const e = {};
    const err = () => ({ err: true, at: i });
    const addr = () => {
      const t = toks[i];
      if (t === undefined) return null;
      if (t === 'any') { i++; return { any: true }; }
      if (t === 'host') { if (!U.isIp(toks[i + 1])) { i++; return 'ERR'; } i += 2; return { ip: toks[i - 1], wc: '0.0.0.0' }; }
      if (U.isIp(t)) {
        let wc = '0.0.0.0';
        if (U.isIp(toks[i + 1])) { wc = toks[i + 1]; i += 2; }
        else { if (type === 'extended') { i++; return 'ERR'; } i++; }
        return { ip: U.n2ip((U.ip2n(t) & ~U.ip2n(wc)) >>> 0), wc };
      }
      return 'ERR';
    };
    const portop = () => {
      const op = toks[i];
      if (!['eq', 'neq', 'gt', 'lt', 'range'].includes(op)) return null;
      i++;
      const ports = [];
      const pv = t => /^\d+$/.test(t) && +t <= 65535 ? +t : (U.PORTS[t] !== undefined ? U.PORTS[t] : null);
      const max = op === 'range' ? 2 : op === 'eq' || op === 'neq' ? 10 : 1;
      while (i < toks.length && ports.length < max && pv(toks[i]) !== null) { ports.push(pv(toks[i])); i++; }
      if (!ports.length || (op === 'range' && ports.length !== 2)) return 'ERR';
      return { op, ports };
    };
    if (type === 'standard') {
      const s = addr();
      if (!s || s === 'ERR') return err();
      e.src = s;
      if (toks[i] === 'log') { e.log = true; i++; }
      if (i < toks.length) return err();
      return e;
    }
    const pr = toks[i];
    if (!['ip', 'icmp', 'tcp', 'udp', 'ospf', 'gre', 'esp', 'ahp', 'eigrp'].includes(pr) && !/^\d+$/.test(pr || '')) return err();
    e.proto = pr === 'ospf' || pr === 'gre' || pr === 'esp' || pr === 'ahp' || pr === 'eigrp' || /^\d+$/.test(pr) ? pr : pr;
    i++;
    const s = addr(); if (!s || s === 'ERR') return err(); e.src = s;
    if (pr === 'tcp' || pr === 'udp') { const p = portop(); if (p === 'ERR') return err(); if (p) e.sport = p; }
    const d = addr(); if (!d || d === 'ERR') return err(); e.dst = d;
    if (pr === 'tcp' || pr === 'udp') { const p = portop(); if (p === 'ERR') return err(); if (p) e.dport = p; }
    while (i < toks.length) {
      const t = toks[i];
      if (t === 'established' && pr === 'tcp') e.established = true;
      else if (t === 'log' || t === 'log-input') e.log = true;
      else if (pr === 'icmp' && ['echo', 'echo-reply', 'unreachable', 'time-exceeded', 'ttl-exceeded', 'host-unreachable', 'port-unreachable', 'administratively-prohibited'].includes(t))
        e.icmpType = t === 'ttl-exceeded' ? 'time-exceeded' : /unreachable|prohibited/.test(t) ? 'unreachable' : t;
      else return err();
      i++;
    }
    return e;
  };
  function LAB_NEXTSEQ(acl) {
    const s = acl.entries.filter(x => !x.remark).map(x => x.seq);
    return s.length ? Math.max(...s) : 0;
  }
  const getAcl = (d, name, type, named) => {
    if (!d.acls[name]) d.acls[name] = { name, type, entries: [], namedSyntax: !!named };
    return d.acls[name];
  };
  const addAce = (s, acl, seq, action, toks, a, tokOffset) => {
    const e = IOS.parseAce(acl.type, toks);
    if (e.err) return s.invalidAt(a, tokOffset + e.at);
    e.action = action;
    if (seq) {
      if (acl.entries.find(x => x.seq === seq && !x.remark)) return s.print('% Duplicate sequence number');
      e.seq = seq;
      // une remarque saisie juste avant s'attache à cette entrée
      const rem = acl.entries.find(x => x.remark && x.pendingRemark);
      if (rem) { rem.seq = seq - 0.5; delete rem.pendingRemark; }
    } else e.seq = LAB_NEXTSEQ(acl) + 10;
    acl.entries.forEach(x => { if (x.pendingRemark) delete x.pendingRemark; });
    // doublon exact : ignoré comme IOS
    if (acl.entries.find(x => CFG.aceText(acl, x) === CFG.aceText(acl, e))) return;
    acl.entries.push(e);
    acl.entries.sort((x, y) => x.seq - y.seq);
  };
  def(C, 'access-list <n:1-2699:IP access list number> (permit|deny):act <r:rest>', (s, a) => {
    const n = String(a.n);
    const type = CFG.isStdNum(n) ? 'standard' : CFG.isExtNum(n) ? 'extended' : null;
    if (!type) return s.invalidAt(a, 1);
    const acl = getAcl(s.dev, n, type);
    addAce(s, acl, null, a.act, a.r, a, 3);
  });
  def(C, 'access-list <n:1-2699> remark <l:line:Comment up to 100 characters>', (s, a) => {
    const n = String(a.n);
    const type = CFG.isStdNum(n) ? 'standard' : 'extended';
    const acl = getAcl(s.dev, n, type);
    acl.entries.push({ seq: LAB_NEXTSEQ(acl) + 9.5, pendingRemark: true, remark: a.$line.replace(/^.*?remark\s+/i, '') });
  });
  def(C, 'no access-list <n:1-2699>', (s, a) => { delete s.dev.acls[String(a.n)]; });
  def(C, 'ip access-list (standard|extended):t <n:word:Access-list name>', (s, a) => {
    const d = s.dev;
    if (/^\d+$/.test(a.n)) {
      if (a.t === 'standard' && !CFG.isStdNum(a.n)) return s.print('% Invalid access list name.');
      if (a.t === 'extended' && !CFG.isExtNum(a.n)) return s.print('% Invalid access list name.');
    }
    if (d.acls[a.n] && d.acls[a.n].type !== a.t) return s.print('% A named ' + d.acls[a.n].type + ' IP access list with this name already exists');
    getAcl(d, a.n, a.t, true);
    s.mode = a.t === 'standard' ? 'stdacl' : 'extacl';
    s.ctx = { acl: a.n };
  });
  def(C, 'no ip access-list (standard|extended):t <n:word>', (s, a) => { delete s.dev.acls[a.n]; });
  const ACLM = 'stdacl,extacl';
  def(ACLM, '(permit|deny):act <r:rest>', (s, a) => addAce(s, s.dev.acls[s.ctx.acl], null, a.act, a.r, a, 1));
  def(ACLM, '<seq:1-2147483647:Sequence Number> (permit|deny):act <r:rest>', (s, a) => addAce(s, s.dev.acls[s.ctx.acl], a.seq, a.act, a.r, a, 2));
  def(ACLM, 'remark <l:line:Comment up to 100 characters>', (s, a) => {
    const acl = s.dev.acls[s.ctx.acl];
    acl.entries.push({ seq: LAB_NEXTSEQ(acl) + 9.5, pendingRemark: true, remark: a.$line.replace(/^\s*remark\s+/i, '') });
  });
  def(ACLM, 'no <seq:1-2147483647>', (s, a) => { const acl = s.dev.acls[s.ctx.acl]; acl.entries = acl.entries.filter(e => e.seq !== a.seq); });
  def(ACLM, 'no (permit|deny):act <r:rest>', (s, a) => {
    const acl = s.dev.acls[s.ctx.acl];
    const e = IOS.parseAce(acl.type, a.r);
    if (e.err) return s.invalidAt(a, 2 + e.at);
    e.action = a.act;
    acl.entries = acl.entries.filter(x => CFG.aceText(acl, x) !== CFG.aceText(acl, e));
  });
})();
