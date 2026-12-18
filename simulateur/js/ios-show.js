/* ============================================================
 * ios-show.js — commandes show (format proche du vrai IOS)
 * ============================================================ */
'use strict';

(function () {
  const def = IOS.def;
  const EX = 'user,priv', P = 'priv';
  const pad = U.pad, padL = U.padL;
  const sw = s => M.isSwitch(s.dev);

  /* ---------------- running / startup ---------------- */
  def(P, 'show running-config', s => s.print(CFG.runningText(s.net, s.dev).join('\n')));
  def(P, 'show running-config interface <i:if>', (s, a) => {
    const it = s.dev.intfs[a.i];
    if (!it) return s.print('%Invalid interface type and number');
    const body = CFG.intfLines(s.net, s.dev, it);
    s.print(['Building configuration...', '', 'Current configuration : ' + body.join('\n').length + ' bytes', '!'].concat(body, 'end').join('\n'));
  });
  def(P, 'show startup-config', s => {
    const d = s.dev;
    if (!d.startupText) return s.print('startup-config is not present');
    s.print(['Using ' + d.startupText.join('\n').length + ' out of 262136 bytes'].concat(d.startupText).join('\n'));
  });

  /* ---------------- version / flash / clock ---------------- */
  def(EX, 'show version', s => {
    const d = s.dev, m = M.MODELS[d.type];
    const up = U.uptime(d.bootTime);
    const L = m.ios.split('\n');
    L.push('Technical Support: http://www.cisco.com/techsupport', 'Copyright (c) 1986-2019 by Cisco Systems, Inc.', 'Compiled Thu 22-Aug-19 18:09 by mcpre', '',
      'ROM: ' + (d.type === 'router' ? 'IOS-XE ROMMON' : 'Bootstrap program is C2960 boot loader'), '',
      d.hostname + ' uptime is ' + up, 'System returned to ROM by power-on',
      'System image file is "' + (d.type === 'router' ? 'bootflash:isr4300-universalk9.16.09.04.SPA.bin' : d.type === 'switch' ? 'flash:c2960-lanbasek9-mz.150-2.SE4.bin' : 'flash:cat3k_caa-universalk9.16.03.02.SPA.bin') + '"', '');
    if (d.type === 'router') L.push('cisco ISR4331/K9 (1RU) processor with 1795999K/6147K bytes of memory.', 'Processor board ID FLM2041W2HD', '3 Gigabit Ethernet interfaces',
      '32768K bytes of non-volatile configuration memory.', '4194304K bytes of physical memory.', '3207167K bytes of flash memory at bootflash:.');
    else if (d.type === 'switch') L.push('cisco WS-C2960-24TT-L (PowerPC405) processor (revision B0) with 65536K bytes of memory.', 'Processor board ID FOC1010X104',
      '24 FastEthernet interfaces', '2 Gigabit Ethernet interfaces', '64K bytes of flash-simulated non-volatile configuration memory.',
      'Base ethernet MAC Address       : ' + Object.values(d.intfs)[0].mac, 'Model number                    : WS-C2960-24TT-L');
    else L.push('cisco WS-C3650-24PS (MIPS) processor (revision N0) with 865815K/6147K bytes of memory.', 'Processor board ID FDO1633Q14S',
      '28 Gigabit Ethernet interfaces', '2048K bytes of non-volatile configuration memory.', 'Base Ethernet MAC Address          : ' + Object.values(d.intfs)[0].mac);
    L.push('', 'Configuration register is 0x2102', '');
    s.print(L.join('\n'));
  });
  def(EX, 'show (flash:|flash):x', s => {
    const d = s.dev;
    const L = ['Directory of flash:/', ''];
    if (d.type === 'router') L.push('    1  -rw-   517153193          <no date>  isr4300-universalk9.16.09.04.SPA.bin');
    else if (d.type === 'switch') L.push('    1  -rw-     4414921          <no date>  c2960-lanbasek9-mz.150-2.SE4.bin');
    else L.push('    1  -rw-   437128308          <no date>  cat3k_caa-universalk9.16.03.02.SPA.bin');
    if (M.isSwitch(d) && !d.rt.vlanDatDeleted) L.push('    2  -rw-         736          <no date>  vlan.dat');
    L.push('', '64016384 bytes total (59601463 bytes free)');
    s.print(L.join('\n'));
  });
  def(EX, 'show clock', s => {
    const n = new Date();
    s.print('*' + n.toTimeString().slice(0, 8) + '.' + String(n.getMilliseconds()).padStart(3, '0') + ' UTC ' + n.toDateString());
  });
  def(EX, 'show history', s => s.print(s.hist.map(h => '  ' + h).join('\n')));
  def(EX, 'show users', s => s.print('    Line       User       Host(s)              Idle       Location\n' +
    (s.via === 'vty' ? '*  2 vty 0                idle                 00:00:00 ' + (s.from || '') : '*  0 con 0                idle                 00:00:00')));
  def(EX, 'show (spanning-tree|etherchannel|standby|ipv6|vtp|ntp|logging|snmp|controllers|processes|crypto):x [<r:rest>]', (s, a) =>
    s.print('% « show ' + a.x + ' » : fonctionnalité non simulée dans cette version du simulateur.'));
  def(EX, 'show ip ssh', s => {
    const d = s.dev;
    if (!d.rsa) return s.print('SSH Disabled - version 1.99\n%Please create RSA keys to enable SSH (and of atleast 768 bits for SSH v2).');
    s.print('SSH Enabled - version ' + (d.sshVer === 2 ? '2.0' : '1.99') + '\nAuthentication timeout: 120 secs; Authentication retries: 3');
  });

  /* ---------------- interfaces ---------------- */
  const method = it => it.ipDhcp ? 'DHCP' : it.ip ? 'manual' : 'unset';
  def(EX, 'show ip interface brief', s => {
    const d = s.dev, net = s.net;
    const L = ['Interface              IP-Address      OK? Method Status                Protocol'];
    for (const it of M.sortedIntfs(d)) {
      const st = net.state(d, it);
      const ip = it.ip ? it.ip.addr : 'unassigned';
      L.push(pad(it.name, 23) + pad(ip, 16) + 'YES ' + pad(method(it), 7) + pad(st.st, 22) + st.pr);
    }
    s.print(L.join('\n'));
  });
  def(EX, 'show ip interface', s => { for (const it of M.sortedIntfs(s.dev)) ipIntf(s, it); });
  def(EX, 'show ip interface <i:if>', (s, a) => { const it = s.dev.intfs[a.i]; if (!it) return s.print('%Invalid interface type and number'); ipIntf(s, it); });
  function ipIntf(s, it) {
    const st = s.net.state(s.dev, it);
    const L = [it.name + ' is ' + st.st + ', line protocol is ' + st.pr];
    if (it.kind === 'phys' && it.switchport) { s.print(L.concat('  Internet protocol processing disabled').join('\n')); return; }
    if (!it.ip) { L.push('  Internet protocol processing disabled'); s.print(L.join('\n')); return; }
    L.push('  Internet address is ' + it.ip.addr + '/' + U.maskLen(it.ip.mask), '  Broadcast address is 255.255.255.255',
      '  Address determined by ' + (it.ipDhcp ? 'DHCP' : 'setup command'), '  MTU is 1500 bytes');
    L.push(it.helper.length ? '  Helper address' + (it.helper.length > 1 ? 'es are ' : ' is ') + it.helper.join(', ') : '  Helper address is not set');
    L.push('  Directed broadcast forwarding is disabled',
      '  Outgoing access list is ' + (it.aclOut || 'not set'), '  Inbound  access list is ' + (it.aclIn || 'not set'),
      '  Proxy ARP is enabled', '  Security level is default', '  Split horizon is enabled', '  ICMP redirects are always sent',
      '  ICMP unreachables are always sent', '  ICMP mask replies are never sent', '  IP fast switching is enabled',
      '  IP CEF switching is enabled', '  Router Discovery is disabled', '  IP output packet accounting is disabled',
      '  Network address translation is ' + (it.nat ? 'enabled, interface in domain ' + it.nat : 'disabled'));
    s.print(L.join('\n'));
  }

  function showIntf(s, it) {
    const d = s.dev, net = s.net;
    const st = net.state(d, it);
    const ed = net.errdis(d, it);
    const L = [it.name + ' is ' + st.st + ', line protocol is ' + st.pr + (ed ? ' (err-disabled)' : st.pr === 'up' && it.switchport ? ' (connected)' : (it.switchport && st.pr === 'down' && st.st !== 'administratively down') ? ' (notconnect)' : '')];
    const hw = it.kind === 'loop' ? 'Loopback' : it.kind === 'svi' ? 'EtherSVI' : d.type === 'router' ? 'ISR4331-3x1GE' : it.speed === 100 ? 'Fast Ethernet' : 'Gigabit Ethernet';
    if (it.kind === 'loop') L.push('  Hardware is Loopback');
    else L.push('  Hardware is ' + hw + ', address is ' + net.macOf(d, it) + ' (bia ' + net.macOf(d, it) + ')');
    if (it.desc) L.push('  Description: ' + it.desc);
    if (it.ip && !(it.kind === 'phys' && it.switchport)) L.push('  Internet address is ' + it.ip.addr + '/' + U.maskLen(it.ip.mask));
    const bw = it.bandwidth || (it.kind === 'loop' ? 8000000 : (it.kind === 'sub' ? net.parentOf(d, it).speed : it.speed) * 1000);
    L.push('  MTU 1500 bytes, BW ' + bw + ' Kbit/sec, DLY ' + (it.kind === 'loop' ? 5000 : 10) + ' usec,', '     reliability 255/255, txload 1/255, rxload 1/255');
    if (it.kind === 'sub' && it.encap) L.push('  Encapsulation 802.1Q Virtual LAN, Vlan ID  ' + it.encap.vlan + '.');
    else L.push('  Encapsulation ' + (it.kind === 'loop' ? 'LOOPBACK' : 'ARPA') + ', loopback not set');
    if (it.kind === 'phys') {
      const dup = (it.extra.find(x => x.startsWith('duplex ')) || 'duplex auto').split(' ')[1];
      const spd = (it.extra.find(x => x.startsWith('speed ')) || 'speed auto').split(' ')[1];
      const peer = net.peer(d, it.name);
      const neg = peer ? Math.min(it.speed, peer.it.speed) : it.speed;
      L.push('  Keepalive set (10 sec)');
      if (st.pr === 'up') L.push('  ' + (dup === 'half' ? 'Half' : 'Full') + '-duplex, ' + (spd !== 'auto' ? spd : neg) + 'Mb/s, media type is 10/100/1000BaseTX');
      else L.push('  Auto-duplex, Auto-speed, media type is 10/100/1000BaseTX');
      L.push('  input flow-control is off, output flow-control is unsupported');
    }
    L.push('  ARP type: ARPA, ARP Timeout 04:00:00', '  Last input 00:00:0' + U.rand(0, 9) + ', output 00:00:0' + U.rand(0, 9) + ', output hang never',
      '  Last clearing of "show interface" counters never', '  Input queue: 0/75/0/0 (size/max/drops/flushes); Total output drops: 0',
      '  Queueing strategy: fifo', '  Output queue: 0/40 (size/max)', '  5 minute input rate 0 bits/sec, 0 packets/sec',
      '  5 minute output rate 0 bits/sec, 0 packets/sec', '     0 packets input, 0 bytes, 0 no buffer',
      '     Received 0 broadcasts (0 multicasts)', '     0 runts, 0 giants, 0 throttles', '     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored, 0 abort',
      '     0 packets output, 0 bytes, 0 underruns', '     0 output errors, 0 collisions, 0 interface resets', '     0 late collision, 0 deferred');
    s.print(L.join('\n'));
  }
  def(EX, 'show interfaces', s => { for (const it of M.sortedIntfs(s.dev)) showIntf(s, it); });
  def(EX, 'show interfaces <i:if>', (s, a) => { const it = s.dev.intfs[a.i]; if (!it) return s.print('%Invalid interface type and number'); showIntf(s, it); });
  def(EX, 'show interfaces description', s => {
    const L = ['Interface                      Status         Protocol Description'];
    for (const it of M.sortedIntfs(s.dev)) {
      const st = s.net.state(s.dev, it);
      L.push(pad(M.short(it.name), 31) + pad(st.st === 'administratively down' ? 'admin down' : st.st, 15) + pad(st.pr, 9) + it.desc);
    }
    s.print(L.join('\n'));
  });
  def(EX, 'show interfaces status', s => {
    if (!sw(s)) return s.invalidAt(s._a || { $line: 'show interfaces status' }, 2);
    const d = s.dev, net = s.net;
    const L = ['Port      Name               Status       Vlan       Duplex  Speed Type'];
    for (const it of M.sortedIntfs(d)) {
      if (it.kind !== 'phys') continue;
      const st = net.state(d, it);
      const status = net.errdis(d, it) ? 'err-disabled' : it.shutdown ? 'disabled' : st.pr === 'up' ? 'connected' : 'notconnect';
      const mode = it.switchport ? net.opMode(d, it) : 'routed';
      const vlan = mode === 'routed' ? 'routed' : mode === 'trunk' ? 'trunk' : (d.vlans[it.accessVlan] ? String(it.accessVlan) : String(it.accessVlan));
      const up = st.pr === 'up';
      L.push(pad(M.short(it.name), 10) + pad(it.desc.slice(0, 18), 19) + pad(status, 13) + pad(vlan, 11) + pad(up ? 'a-full' : 'auto', 8) +
        pad(up ? 'a-' + it.speed : 'auto', 6) + (it.speed === 100 ? '10/100BaseTX' : '10/100/1000BaseTX'));
    }
    s.print(L.join('\n'));
  });
  def(EX, 'show interfaces trunk', s => {
    if (!sw(s)) return;
    const d = s.dev, net = s.net;
    const tr = M.sortedIntfs(d).filter(it => it.switchport && net.physUp(d, it) && net.opMode(d, it) === 'trunk');
    if (!tr.length) return;
    const L = ['', 'Port        Mode             Encapsulation  Status        Native vlan'];
    for (const it of tr) {
      const mode = it.swMode === 'trunk' ? 'on' : it.swMode.replace('dynamic ', '');
      const enc = d.type === 'l3switch' && it.trunkEncap === 'auto' ? 'n-802.1q' : '802.1q';
      L.push(pad(M.short(it.name), 12) + pad(mode, 17) + pad(enc, 15) + pad('trunking', 14) + it.nativeVlan);
    }
    L.push('', 'Port        Vlans allowed on trunk');
    for (const it of tr) L.push(pad(M.short(it.name), 12) + (it.allowed === null ? '1-4094' : it.allowed.length ? U.vlanListStr(it.allowed) : 'none'));
    L.push('', 'Port        Vlans allowed and active in management domain');
    for (const it of tr) { const v = net.trunkActiveVlans(d, it); L.push(pad(M.short(it.name), 12) + (v.length ? U.vlanListStr(v) : 'none')); }
    L.push('', 'Port        Vlans in spanning tree forwarding state and not pruned');
    for (const it of tr) { const v = net.trunkActiveVlans(d, it); L.push(pad(M.short(it.name), 12) + (v.length ? U.vlanListStr(v) : 'none')); }
    s.print(L.join('\n'));
  });
  const swport = (s, it) => {
    const d = s.dev, net = s.net;
    const L = ['Name: ' + M.short(it.name)];
    if (!it.switchport) { L.push('Switchport: Disabled'); return s.print(L.join('\n')); }
    const admin = it.swMode === 'access' ? 'static access' : it.swMode;
    const op = !net.physUp(d, it) ? 'down' : net.opMode(d, it) === 'trunk' ? 'trunk' : 'static access';
    const vn = v => v + ' (' + (d.vlans[v] || 'Inactive') + ')';
    L.push('Switchport: Enabled', 'Administrative Mode: ' + admin, 'Operational Mode: ' + op,
      'Administrative Trunking Encapsulation: ' + (d.type === 'l3switch' ? (it.trunkEncap === 'auto' ? 'negotiate' : 'dot1q') : 'dot1q'),
      'Operational Trunking Encapsulation: ' + (op === 'trunk' ? 'dot1q' : 'native'),
      'Negotiation of Trunking: ' + (it.swMode === 'access' || it.nonegotiate ? 'Off' : 'On'),
      'Access Mode VLAN: ' + vn(it.accessVlan), 'Trunking Native Mode VLAN: ' + vn(it.nativeVlan),
      'Administrative Native VLAN tagging: enabled', 'Voice VLAN: ' + (it.voiceVlan ? vn(it.voiceVlan) : 'none'),
      'Administrative private-vlan host-association: none', 'Administrative private-vlan mapping: none',
      'Operational private-vlan: none', 'Trunking VLANs Enabled: ' + (it.allowed === null ? 'ALL' : it.allowed.length ? U.vlanListStr(it.allowed) : 'NONE'),
      'Pruning VLANs Enabled: 2-1001', 'Capture Mode Disabled', 'Capture VLANs Allowed: ALL', '', 'Protected: false',
      'Unknown unicast blocked: disabled', 'Unknown multicast blocked: disabled', 'Appliance trust: none');
    s.print(L.join('\n'));
  };
  def(EX, 'show interfaces <i:if> switchport', (s, a) => {
    const it = s.dev.intfs[a.i];
    if (!it || !sw(s) || it.kind !== 'phys') return s.print('%Invalid interface type and number');
    swport(s, it);
  });
  def(EX, 'show interfaces switchport', s => { if (sw(s)) for (const it of M.sortedIntfs(s.dev)) if (it.kind === 'phys') swport(s, it); });

  /* ---------------- VLAN ---------------- */
  const vlanTable = (s, full) => {
    const d = s.dev, net = s.net;
    if (!sw(s)) return s.invalidAt({ $line: 'show vlan' }, 1);
    const L = ['', 'VLAN Name                             Status    Ports', '---- -------------------------------- --------- -------------------------------'];
    const ids = Object.keys(d.vlans).map(Number).sort((a, b) => a - b);
    for (const v of ids) {
      const ports = M.sortedIntfs(d).filter(it => it.switchport && it.kind === 'phys' && net.opMode(d, it) !== 'trunk' &&
        (it.accessVlan === v || it.voiceVlan === v)).map(it => M.short(it.name));
      const st = v >= 1002 ? 'act/unsup' : 'active';
      const chunks = [];
      for (let i = 0; i < ports.length; i += 4) chunks.push(ports.slice(i, i + 4).join(', '));
      L.push(pad(v, 5) + pad(d.vlans[v], 33) + pad(st, 10) + (chunks[0] || ''));
      for (const c of chunks.slice(1)) L.push(' '.repeat(48) + c);
    }
    if (full) {
      L.push('', 'VLAN Type  SAID       MTU   Parent RingNo BridgeNo Stp  BrdgMode Trans1 Trans2', '---- ----- ---------- ----- ------ ------ -------- ---- -------- ------ ------');
      for (const v of ids) L.push(pad(v, 5) + pad(v === 1003 ? 'tr' : v === 1002 ? 'fddi' : v === 1004 ? 'fdnet' : v === 1005 ? 'trnet' : 'enet', 6) + pad(100000 + v, 11) + '1500  -      -      -        -    -        0      0');
    }
    s.print(L.join('\n'));
  };
  def(EX, 'show vlan brief', s => vlanTable(s, false));
  def(EX, 'show vlan', s => vlanTable(s, true));
  def(EX, 'show vlan id <v:1-4094>', (s, a) => {
    if (!s.dev.vlans || !s.dev.vlans[a.v]) return s.print('VLAN id ' + a.v + ' not found in current VLAN database');
    vlanTable(s, false);
  });
  def(EX, 'show vlans', s => {
    const d = s.dev;
    const subs = M.sortedIntfs(d).filter(i => i.kind === 'sub' && i.encap);
    const L = [];
    for (const it of subs) {
      L.push('', 'Virtual LAN ID:  ' + it.encap.vlan + ' (IEEE 802.1Q Encapsulation)', '', '   vLAN Trunk Interface:   ' + it.name, '');
      if (it.encap.native) L.push('   This is configured as native Vlan for the following interface(s) :', '   ' + it.name.split('.')[0], '');
      L.push('   Protocols Configured:   Address:              Received:        Transmitted:');
      if (it.ip) L.push('           IP              ' + pad(it.ip.addr, 22) + padL(U.rand(0, 40), 9) + padL(U.rand(0, 40), 18));
    }
    s.print(L.join('\n'));
  });

  /* ---------------- MAC / ARP / CDP ---------------- */
  const macTable = s => {
    const d = s.dev;
    if (!sw(s)) return s.invalidAt({ $line: 'show mac' }, 1);
    const L = ['          Mac Address Table', '-------------------------------------------', '', 'Vlan    Mac Address       Type        Ports', '----    -----------       --------    -----'];
    const rows = [];
    for (const it of Object.values(d.intfs)) if (it.ps) for (const m of it.ps.macs) rows.push([it.accessVlan, m.mac, 'STATIC', M.short(it.name)]);
    for (const [port, list] of Object.entries(d.rt.psDyn || {})) for (const m of list) rows.push([d.intfs[port].accessVlan, m, 'STATIC', M.short(port)]);
    for (const e of Object.values(d.rt.mac)) if (!rows.find(r => r[1] === e.mac && r[0] === e.vlan)) rows.push([e.vlan, e.mac, 'DYNAMIC', M.short(e.port)]);
    rows.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
    for (const r of rows) L.push(padL(r[0], 4) + '    ' + pad(r[1], 18) + pad(r[2], 12) + r[3]);
    s.print(L.join('\n'));
  };
  def(EX, 'show mac address-table [dynamic]', macTable);
  def(EX, 'show mac-address-table [dynamic]', macTable);
  const arp = s => {
    const d = s.dev, net = s.net;
    const L = ['Protocol  Address          Age (min)  Hardware Addr   Type   Interface'];
    const rows = [];
    for (const it of net.l3Intfs(d)) rows.push([it.ip.addr, '-', net.macOf(d, it), it.name]);
    for (const [ip, e] of Object.entries(d.rt.arp)) if (!rows.find(r => r[0] === ip)) rows.push([ip, String(Math.floor((Date.now() - e.t) / 60000)), e.mac, e.intf]);
    rows.sort((a, b) => U.ip2n(a[0]) - U.ip2n(b[0]));
    for (const r of rows) L.push('Internet  ' + pad(r[0], 17) + padL(r[1], 9) + '   ' + pad(r[2], 16) + 'ARPA   ' + r[3]);
    s.print(L.join('\n'));
  };
  def(EX, 'show arp', arp);
  def(EX, 'show ip arp', arp);
  const platform = d => M.MODELS[d.type].cdp;
  const capOf = d => d.type === 'router' ? 'R B S I' : d.type === 'l3switch' ? 'R S I' : 'S I';
  def(EX, 'show cdp neighbors', s => {
    if (!s.dev.cdp) return s.print('% CDP is not enabled');
    const L = ['Capability Codes: R - Router, T - Trans Bridge, B - Source Route Bridge', '                  S - Switch, H - Host, I - IGMP, r - Repeater, P - Phone', '',
      'Device ID        Local Intrfce     Holdtme    Capability   Platform    Port ID'];
    for (const n of s.net.cdpNeighbors(s.dev))
      L.push(pad(n.dev.hostname, 17) + pad(M.cdpName(n.local.name), 18) + pad(U.rand(130, 178), 11) + pad(capOf(n.dev), 13) + pad(platform(n.dev).slice(0, 11), 12) + M.cdpName(n.remote.name));
    s.print(L.join('\n'));
  });
  def(EX, 'show cdp neighbors detail', s => {
    if (!s.dev.cdp) return s.print('% CDP is not enabled');
    const L = [];
    for (const n of s.net.cdpNeighbors(s.dev)) {
      const ips = s.net.l3Intfs(n.dev).map(i => i.ip.addr);
      L.push('', '-------------------------', 'Device ID: ' + n.dev.hostname, 'Entry address(es):');
      for (const ip of ips.slice(0, 1)) L.push('  IP address: ' + ip);
      L.push('Platform: cisco ' + platform(n.dev) + ',  Capabilities: ' + (n.dev.type === 'router' ? 'Router Source-Route-Bridge Switch IGMP' : n.dev.type === 'l3switch' ? 'Router Switch IGMP' : 'Switch IGMP'),
        'Interface: ' + n.local.name + ',  Port ID (outgoing port): ' + n.remote.name, 'Holdtime : ' + U.rand(130, 178) + ' sec', '', 'Version :', M.MODELS[n.dev.type].ios.split('\n').pop(),
        '', 'advertisement version: 2');
      if (M.isSwitch(n.dev) && n.remote.switchport) L.push('Native VLAN: ' + n.remote.nativeVlan, 'Duplex: full');
    }
    s.print(L.join('\n'));
  });
  def(EX, 'show cdp', s => s.print(s.dev.cdp ? 'Global CDP information:\n        Sending CDP packets every 60 seconds\n        Sending a holdtime value of 180 seconds\n        Sending CDPv2 advertisements is  enabled' : '% CDP is not enabled'));
  def(EX, 'show lldp neighbors', s => {
    if (!s.dev.lldp) return s.print('% LLDP is not enabled');
    const L = ['Capability codes:', '    (R) Router, (B) Bridge, (T) Telephone, (C) DOCSIS Cable Device', '    (W) WLAN Access Point, (P) Repeater, (S) Station, (O) Other', '',
      'Device ID           Local Intf     Hold-time  Capability      Port ID'];
    for (const n of s.net.lldpNeighbors(s.dev)) L.push(pad(n.dev.hostname, 20) + pad(M.short(n.local.name), 15) + pad(120, 11) + pad(n.dev.type === 'router' ? 'R' : 'B', 16) + M.short(n.remote.name));
    s.print(L.join('\n'));
  });

  /* ---------------- ROUTAGE ---------------- */
  const CODES = `Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP
       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area
       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2
       E1 - OSPF external type 1, E2 - OSPF external type 2, E - EGP
       i - IS-IS, L1 - IS-IS level-1, L2 - IS-IS level-2, ia - IS-IS inter area
       * - candidate default, U - per-user static route, o - ODR
       P - periodic downloaded static route`;
  const classful = n => { const a = n >>> 24; return a < 128 ? 8 : a < 192 ? 16 : 24; };
  const age = () => '00:' + String(U.rand(0, 59)).padStart(2, '0') + ':' + String(U.rand(0, 59)).padStart(2, '0');
  function routeLines(r) {
    const pfx = U.n2ip(r.net) + '/' + r.len;
    const out = [];
    r.nhs.forEach((nh, i) => {
      let txt;
      if (r.src === 'conn' || r.src === 'local') txt = 'is directly connected, ' + nh.intf;
      else if (r.src === 'static' && nh.direct) txt = 'is directly connected, ' + nh.intf;
      else if (r.src === 'static') txt = '[' + r.ad + '/' + r.metric + '] via ' + nh.ip + (r.sr && r.sr.intf ? ', ' + nh.intf : '');
      else txt = '[' + r.ad + '/' + r.metric + '] via ' + nh.ip + ', ' + age() + ', ' + nh.intf;
      out.push(i === 0 ? { pfx, txt } : { pfx: null, txt });
    });
    return out;
  }
  function showRoutes(s, filter) {
    const d = s.dev, net = s.net;
    if (!M.routes(d)) {
      return s.print('Default gateway is ' + (d.defaultGw || 'not set') + '\n\nHost               Gateway           Last Use    Total Uses  Interface\nICMP redirect cache is empty');
    }
    let tab = net.routeTable(d);
    const all = tab;
    if (filter) tab = tab.filter(filter);
    const L = filter ? [] : [CODES, ''];
    if (!filter) {
      const def0 = all.find(r => r.len === 0);
      L.push(def0 ? 'Gateway of last resort is ' + (def0.nhs[0].ip || '0.0.0.0') + ' to network 0.0.0.0' : 'Gateway of last resort is not set', '');
    }
    // regroupement par réseau classful
    const groups = new Map();
    const major = r => (r.net & U.len2mask(classful(r.net))) >>> 0;
    const subnetted = new Set(all.filter(r => r.len > classful(r.net)).map(major));
    const inGroup = r => r.len >= classful(r.net) && subnetted.has(major(r));
    for (const r of tab) {
      const cl = classful(r.net);
      if (!inGroup(r)) { groups.set('x' + r.net + '/' + r.len, { single: r }); continue; }
      const key = (r.net & U.len2mask(cl)) >>> 0;
      if (!groups.has(key)) groups.set(key, { cl, net: key, routes: [] });
      groups.get(key).routes.push(r);
    }
    const sorted = [...groups.values()].sort((a, b) => (a.single ? a.single.net : a.net) - (b.single ? b.single.net : b.net) || (a.single ? -1 : 1));
    for (const g of sorted) {
      if (g.single) {
        for (const l of routeLines(g.single)) L.push(l.pfx ? pad(g.single.code, 5) + l.pfx + ' ' + l.txt : ' '.repeat(5 + 1 + U.n2ip(g.single.net).length + 3) + l.txt);
        continue;
      }
      const masks = new Set(g.routes.map(r => r.len));
      const allRoutesInGroup = all.filter(r => inGroup(r) && major(r) === g.net);
      const masksAll = new Set(allRoutesInGroup.map(r => r.len));
      if (masksAll.size > 1) L.push('     ' + U.n2ip(g.net) + '/' + g.cl + ' is variably subnetted, ' + allRoutesInGroup.length + ' subnets, ' + masksAll.size + ' masks');
      else L.push('     ' + U.n2ip(g.net) + '/' + [...masks][0] + ' is subnetted, ' + allRoutesInGroup.length + ' subnets');
      g.routes.sort((a, b) => a.net - b.net || a.len - b.len);
      for (const r of g.routes) {
        for (const l of routeLines(r)) L.push(l.pfx ? pad(r.code, 8) + l.pfx + ' ' + l.txt : ' '.repeat(8 + l.txt.length * 0 + 8 + U.n2ip(r.net).length + 3) + l.txt);
      }
    }
    s.print(L.join('\n'));
  }
  def(EX, 'show ip route', s => showRoutes(s));
  def(EX, 'show ip route static', s => showRoutes(s, r => r.src === 'static'));
  def(EX, 'show ip route connected', s => showRoutes(s, r => r.src === 'conn' || r.src === 'local'));
  def(EX, 'show ip route ospf', s => showRoutes(s, r => r.src === 'ospf'));
  def(EX, 'show ip route <ip:ip:Network to display information about or hostname> [<m:ip>]', (s, a) => {
    const d = s.dev, net = s.net;
    if (!M.routes(d)) return s.print('% IP routing table does not exist');
    const r = a.m ? net.routeTable(d).find(x => x.net === U.ip2n(a.ip) && x.len === U.maskLen(a.m)) : Net.lpm(net.routeTable(d), a.ip);
    if (!r) return s.print('% Network not in table');
    const src = r.src === 'conn' || r.src === 'local' ? 'connected' : r.src === 'static' ? 'static' : 'ospf 1';
    const L = ['Routing entry for ' + U.n2ip(r.net) + '/' + r.len + (r.len === 0 ? ', supernet' : ''), '  Known via "' + src + '", distance ' + r.ad + ', metric ' + r.metric + (r.code === 'O*E2' ? ', candidate default path' : '') + (r.src === 'conn' || r.src === 'local' ? ' (connected, via interface)' : '')];
    if (r.code === 'O*E2') L.push('  Tag 1, type extern 2, forward metric ' + r.fwd);
    L.push('  Routing Descriptor Blocks:');
    r.nhs.forEach((nh, i) => {
      L.push((i === 0 ? '  * ' : '    ') + (nh.ip && !nh.direct ? nh.ip + (r.src === 'ospf' ? ', from ' + nh.ip + ', ' + age() + ' ago, via ' + nh.intf : '') : 'directly connected, via ' + nh.intf));
      L.push('      Route metric is ' + r.metric + ', traffic share count is 1');
    });
    s.print(L.join('\n'));
  });

  /* ---------------- OSPF ---------------- */
  def(EX, 'show ip ospf neighbor [detail]', s => {
    const nb = s.net.ospf().nbrs[s.dev.id] || [];
    const L = ['', 'Neighbor ID     Pri   State           Dead Time   Address         Interface'];
    for (const n of nb) {
      const state = n.state + '/' + (n.role === '-' ? '  -' : n.role);
      L.push(pad(n.rid, 16) + padL(n.role === '-' ? 0 : n.prio, 3) + '   ' + pad(state, 16) + pad('00:00:' + String(U.rand(30, 39)), 12) + pad(n.addr, 16) + n.intf);
    }
    s.print(L.join('\n'));
  });
  const ospfStateName = x => x.netType === 'loopback' ? 'LOOP' : x.netType === 'point-to-point' ? 'P2P' : x.rid === x.dr ? 'DR' : x.rid === x.bdr ? 'BDR' : 'DROTH';
  def(EX, 'show ip ospf interface brief', s => {
    const o = s.net.ospf();
    const mine = o.ifaces.filter(x => x.dev === s.dev);
    const L = ['Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C'];
    for (const x of mine) {
      const nb = (o.nbrs[s.dev.id] || []).filter(n => n.intf === x.it.name);
      const full = nb.filter(n => n.state === 'FULL').length;
      L.push(pad(M.short(x.it.name), 13) + pad(x.pid, 6) + pad(x.area, 16) + pad(x.ip + '/' + U.maskLen(x.mask), 19) + pad(x.cost, 6) + pad(ospfStateName(x), 6) + full + '/' + nb.length);
    }
    s.print(L.join('\n'));
  });
  const ospfIntf = (s, x) => {
    const o = s.net.ospf();
    const nb = (o.nbrs[s.dev.id] || []).filter(n => n.intf === x.it.name);
    const nt = x.netType === 'loopback' ? 'LOOPBACK' : x.netType === 'point-to-point' ? 'POINT_TO_POINT' : 'BROADCAST';
    const st = s.net.state(s.dev, x.it);
    const L = [x.it.name + ' is ' + st.st + ', line protocol is ' + st.pr, '  Internet Address ' + x.ip + '/' + U.maskLen(x.mask) + ', Area ' + x.area,
      '  Process ID ' + x.pid + ', Router ID ' + x.rid + ', Network Type ' + nt + ', Cost: ' + x.cost];
    if (x.netType === 'loopback') { L.push('  Loopback interface is treated as a stub Host'); return s.print(L.join('\n')); }
    const stName = x.netType === 'point-to-point' ? 'POINT_TO_POINT' : x.rid === x.dr ? 'DR' : x.rid === x.bdr ? 'BDR' : 'DROTHER';
    L.push('  Transmit Delay is 1 sec, State ' + stName + ', Priority ' + x.prio);
    if (x.netType === 'broadcast') {
      const ipOfRid = rid => { const z = o.ifaces.find(y => y.rid === rid && y.seg === x.seg); return z ? z.ip : '0.0.0.0'; };
      if (x.dr) L.push('  Designated Router (ID) ' + x.dr + ', Interface address ' + ipOfRid(x.dr));
      else L.push('  No designated router on this network');
      if (x.bdr) L.push('  Backup Designated Router (ID) ' + x.bdr + ', Interface address ' + ipOfRid(x.bdr));
      else L.push('  No backup designated router on this network');
    }
    L.push('  Timer intervals configured, Hello ' + x.hello + ', Dead ' + x.dead + ', Wait ' + x.dead + ', Retransmit 5');
    if (x.passive) L.push('    No Hellos (Passive interface)');
    else L.push('    Hello due in 00:00:0' + U.rand(1, 9));
    const adjN = nb.filter(n => n.state === 'FULL');
    L.push('  Index 1/1, flood queue length 0', '  Neighbor Count is ' + nb.length + ', Adjacent neighbor count is ' + adjN.length);
    for (const n of adjN) L.push('    Adjacent with neighbor ' + n.rid + (n.role === 'DR' ? '  (Designated Router)' : n.role === 'BDR' ? '  (Backup Designated Router)' : ''));
    L.push('  Suppress hello for 0 neighbor(s)');
    s.print(L.join('\n'));
  };
  def(EX, 'show ip ospf interface', s => { for (const x of s.net.ospf().ifaces.filter(x => x.dev === s.dev)) ospfIntf(s, x); });
  def(EX, 'show ip ospf interface <i:if>', (s, a) => {
    const x = s.net.ospf().ifaces.find(x => x.dev === s.dev && x.it.name === a.i);
    if (!x) return s.print(a.i in s.dev.intfs ? '%OSPF: OSPF not enabled on ' + a.i : '%Invalid interface type and number');
    ospfIntf(s, x);
  });
  def(EX, 'show ip ospf', s => {
    const d = s.dev;
    const L = [];
    for (const [pid, p] of Object.entries(d.ospf || {})) {
      const rid = d.rt.ospfRid[pid] || '0.0.0.0';
      const areas = new Set(s.net.ospf().ifaces.filter(x => x.dev === d).map(x => x.area));
      L.push(' Routing Process "ospf ' + pid + '" with ID ' + rid, ' Start time: 00:00:01.000, Time elapsed: ' + U.hms(d.bootTime),
        ' Supports only single TOS(TOS0) routes', ' Supports opaque LSA', ' Supports Link-local Signaling (LLS)',
        p.defOrig ? ' It is an autonomous system boundary router' : '', ' Router is not originating router-LSAs with maximum metric',
        ' Initial SPF schedule delay 5000 msecs', ' Reference bandwidth unit is ' + (p.refBw || 100) + ' mbps',
        ' Number of areas in this router is ' + areas.size + '. ' + areas.size + ' normal 0 stub 0 nssa');
      for (const a of areas) L.push('    Area ' + (a === '0' ? 'BACKBONE(0)' : a), '        Number of interfaces in this area is ' + s.net.ospf().ifaces.filter(x => x.dev === d && x.area === a).length);
    }
    s.print(L.filter(x => x !== '').join('\n') || '% OSPF: No router process is configured');
  });
  def(EX, 'show ip ospf database', s => {
    const d = s.dev, o = s.net.ospf();
    const mine = o.ifaces.find(x => x.dev === d);
    if (!mine) return;
    const L = ['', '            OSPF Router with ID (' + mine.rid + ') (Process ID ' + mine.pid + ')'];
    const areas = [...new Set(o.ifaces.map(x => x.area))].sort();
    for (const ar of areas) {
      L.push('', '                Router Link States (Area ' + ar + ')', '', 'Link ID         ADV Router      Age         Seq#       Checksum Link count');
      const rids = [...new Set(o.ifaces.filter(x => x.area === ar).map(x => x.rid))];
      for (const r of rids) {
        const n = o.ifaces.filter(x => x.area === ar && x.rid === r).length;
        L.push(pad(r, 16) + pad(r, 16) + pad(U.rand(10, 900), 12) + pad('0x8000000' + U.rand(1, 9), 11) + pad('0x00' + (U.ip2n(r) % 65535).toString(16).padStart(4, '0'), 9) + n);
      }
      const segs = Object.entries(o.segs).filter(([k, st]) => st.dr && o.ifaces.find(x => x.seg === k && x.area === ar));
      if (segs.length) {
        L.push('', '                Net Link States (Area ' + ar + ')', '', 'Link ID         ADV Router      Age         Seq#       Checksum');
        for (const [k, st] of segs) { const z = o.ifaces.find(x => x.rid === st.dr && x.seg === k); if (z) L.push(pad(z.ip, 16) + pad(st.dr, 16) + pad(U.rand(10, 900), 12) + pad('0x80000002', 11) + '0x00' + U.rand(1000, 9999)); }
      }
    }
    const asbr = o.ifaces.filter(x => x.proc.defOrig).map(x => x.rid);
    if (asbr.length) {
      L.push('', '                Type-5 AS External Link States', '', 'Link ID         ADV Router      Age         Seq#       Checksum Tag');
      for (const r of [...new Set(asbr)]) L.push(pad('0.0.0.0', 16) + pad(r, 16) + pad(U.rand(10, 900), 12) + pad('0x80000001', 11) + '0x00' + U.rand(1000, 9999) + ' 1');
    }
    s.print(L.join('\n'));
  });
  def(EX, 'show ip protocols', s => {
    const d = s.dev, o = s.net.ospf();
    const L = [];
    for (const [pid, p] of Object.entries(d.ospf || {})) {
      const mine = o.ifaces.filter(x => x.dev === d && x.pid === +pid);
      const areas = new Set(mine.map(x => x.area));
      L.push('', 'Routing Protocol is "ospf ' + pid + '"', '  Outgoing update filter list for all interfaces is not set', '  Incoming update filter list for all interfaces is not set',
        '  Router ID ' + (d.rt.ospfRid[pid] || '0.0.0.0'), (p.defOrig ? '  It is an autonomous system boundary router\n  Redistributing External Routes from,\n' : '') +
        '  Number of areas in this router is ' + areas.size + '. ' + areas.size + ' normal 0 stub 0 nssa', '  Maximum path: 4', '  Routing for Networks:');
      for (const n of p.networks) L.push('    ' + n.ip + ' ' + n.wc + ' area ' + n.area);
      const expl = mine.filter(x => x.it.ospf);
      if (expl.length) { L.push('  Routing on Interfaces Configured Explicitly (Area ' + expl[0].area + '):'); for (const x of expl) L.push('    ' + x.it.name); }
      const pas = mine.filter(x => x.passive && x.netType !== 'loopback' || (x.netType === 'loopback' && (p.passive.includes(x.it.name) || p.passiveDefault)));
      if (pas.length) { L.push('  Passive Interface(s):'); for (const x of pas) L.push('    ' + x.it.name); }
      L.push('  Routing Information Sources:', '    Gateway         Distance      Last Update');
      const srcs = new Set((o.nbrs[d.id] || []).map(n => n.rid));
      for (const r of srcs) L.push('    ' + pad(r, 16) + padL(110, 8) + '      ' + age());
      L.push('  Distance: (default is 110)');
    }
    if (d.type === 'router' || d.ipRouting) {
      if (!L.length) L.push('*** IP Routing is NSF aware ***', '');
    }
    s.print(L.join('\n'));
  });

  /* ---------------- ACL ---------------- */
  const showAcl = (s, filter) => {
    const L = [];
    for (const acl of Object.values(s.dev.acls)) {
      if (filter && acl.name !== filter) continue;
      L.push((acl.type === 'standard' ? 'Standard' : 'Extended') + ' IP access list ' + acl.name);
      for (const e of acl.entries) {
        if (e.remark) continue;
        L.push('    ' + e.seq + ' ' + CFG.aceText(acl, e, true) + (e.hits ? ' (' + e.hits + ' match(es))' : ''));
      }
    }
    s.print(L.join('\n'));
  };
  def(EX, 'show access-lists [<n:word>]', (s, a) => showAcl(s, a.n));
  def(EX, 'show ip access-lists [<n:word>]', (s, a) => showAcl(s, a.n));

  /* ---------------- DHCP ---------------- */
  def(EX, 'show ip dhcp binding', s => {
    const L = ['Bindings from all pools not associated with VRF:', 'IP address          Client-ID/              Lease expiration        Type', '                    Hardware address/', '                    User name'];
    for (const b of s.dev.rt.dhcpBind) {
      const exp = new Date(b.t + (b.lease === Infinity ? 0 : b.lease) * 86400000);
      L.push(pad(b.ip, 20) + pad('01' + b.mac.replace(/\./g, '').replace(/(.{4})/g, '$1.').replace(/\.$/, ''), 24) + pad(b.lease === Infinity ? 'Infinite' : exp.toDateString().slice(4) + ' ' + exp.toTimeString().slice(0, 5), 24) + 'Automatic');
    }
    s.print(L.join('\n'));
  });
  def(EX, 'show ip dhcp pool [<n:word>]', (s, a) => {
    const d = s.dev;
    const L = [];
    for (const p of Object.values(d.dhcp.pools)) {
      if (a.n && p.name !== a.n) continue;
      if (!p.network) { L.push('', 'Pool ' + p.name + ' :', ' (no network configured)'); continue; }
      const total = U.bcast(p.network, p.mask) - U.net(p.network, p.mask) - 1;
      const leased = d.rt.dhcpBind.filter(b => b.pool === p.name).length;
      let excl = 0;
      for (let n = U.net(p.network, p.mask) + 1; n < U.bcast(p.network, p.mask); n++) if (d.dhcp.excluded.some(([x, y]) => n >= U.ip2n(x) && n <= U.ip2n(y || x))) excl++;
      L.push('', 'Pool ' + p.name + ' :', ' Utilization mark (high/low)    : 100 / 0', ' Subnet size (first/next)       : 0 / 0', ' Total addresses                : ' + total,
        ' Leased addresses               : ' + leased, ' Excluded addresses             : ' + excl, ' Pending event                  : none', '',
        ' 1 subnet is currently in the pool :', ' Current index        IP address range                    Leased/Excluded/Total',
        ' ' + pad(U.n2ip(U.net(p.network, p.mask) + 1 + leased + excl), 21) + pad(U.n2ip(U.net(p.network, p.mask) + 1), 17) + '- ' + pad(U.n2ip(U.bcast(p.network, p.mask) - 1), 18) + leased + '    / ' + excl + '    / ' + total);
    }
    s.print(L.join('\n'));
  });
  def(EX, 'show ip dhcp server statistics', s => {
    const st = s.dev.rt.dhcpStats;
    s.print(['Memory usage         42011', 'Address pools        ' + Object.keys(s.dev.dhcp.pools).length, 'Database agents      0', 'Automatic bindings   ' + s.dev.rt.dhcpBind.length,
      'Manual bindings      0', 'Expired bindings     0', 'Malformed messages   0', '', 'Message              Received', 'BOOTREQUEST          0',
      'DHCPDISCOVER         ' + st.discover, 'DHCPREQUEST          ' + st.request, 'DHCPDECLINE          0', 'DHCPRELEASE          0', 'DHCPINFORM           0', '',
      'Message              Sent', 'BOOTREPLY            0', 'DHCPOFFER            ' + st.offer, 'DHCPACK              ' + st.ack, 'DHCPNAK              0'].join('\n'));
  });

  /* ---------------- NAT ---------------- */
  def(EX, 'show ip nat translations [verbose]', s => {
    const d = s.dev;
    const L = ['Pro  Inside global         Inside local          Outside local         Outside global'];
    for (const st of d.nat.statics) L.push('---  ' + pad(st.global, 22) + pad(st.local, 22) + pad('---', 22) + '---');
    for (const t of d.rt.natTrans) {
      const pr = t.proto === 'icmp' ? 'icmp' : t.proto;
      if (t.port) L.push(pad(pr, 5) + pad(t.ig + ':' + t.port, 22) + pad(t.il + ':' + t.lport, 22) + pad(t.og + ':' + t.dport, 22) + t.og + ':' + t.dport);
      else L.push(pad('---', 5) + pad(t.ig, 22) + pad(t.il, 22) + pad('---', 22) + '---');
    }
    // éviter les doublons d'entrées dynamiques non-PAT
    const seen = new Set();
    s.print(L.filter(l => !seen.has(l) && seen.add(l)).join('\n'));
  });
  def(EX, 'show ip nat statistics', s => {
    const d = s.dev;
    const ins = Object.values(d.intfs).filter(i => i.nat === 'inside').map(i => i.name);
    const outs = Object.values(d.intfs).filter(i => i.nat === 'outside').map(i => i.name);
    const L = ['Total active translations: ' + (d.nat.statics.length + d.rt.natTrans.length) + ' (' + d.nat.statics.length + ' static, ' + d.rt.natTrans.length + ' dynamic; ' + d.rt.natTrans.filter(t => t.port).length + ' extended)',
      'Outside interfaces:', '  ' + outs.join(', '), 'Inside interfaces:', '  ' + ins.join(', '),
      'Hits: ' + d.rt.natStats.hits + '  Misses: ' + d.rt.natStats.misses, 'Expired translations: 0', 'Dynamic mappings:'];
    for (const r of d.nat.rules) {
      L.push('-- Inside Source', '[Id: 1] access-list ' + r.acl + (r.intf ? ' interface ' + r.intf : ' pool ' + r.pool) + (r.overload ? ' overload' : '') + ' refcount ' + d.rt.natTrans.filter(t => !r.pool || t.pool === r.pool).length);
      if (r.pool && d.nat.pools[r.pool]) {
        const p = d.nat.pools[r.pool];
        const tot = U.ip2n(p.end) - U.ip2n(p.start) + 1;
        const used = new Set(d.rt.natTrans.filter(t => t.pool === r.pool).map(t => t.ig)).size;
        L.push(' pool ' + p.name + ': netmask ' + p.mask, '\tstart ' + p.start + ' end ' + p.end, '\ttype generic, total addresses ' + tot + ', allocated ' + used + ' (' + Math.round(used * 100 / tot) + '%), misses ' + d.rt.natStats.misses);
      }
    }
    s.print(L.join('\n'));
  });

  /* ---------------- PORT-SECURITY ---------------- */
  def(EX, 'show port-security', s => {
    const d = s.dev;
    const L = ['Secure Port  MaxSecureAddr  CurrentAddr  SecurityViolation  Security Action', '                (Count)       (Count)          (Count)',
      '---------------------------------------------------------------------------'];
    for (const it of M.sortedIntfs(d)) {
      if (!it.ps || !it.ps.enabled) continue;
      const cur = it.ps.macs.length + ((d.rt.psDyn || {})[it.name] || []).length;
      L.push(padL(M.short(it.name), 11) + padL(it.ps.max, 15) + padL(cur, 13) + padL((d.rt.psViol || {})[it.name] || 0, 19) + '         ' + it.ps.violation[0].toUpperCase() + it.ps.violation.slice(1));
    }
    L.push('---------------------------------------------------------------------------', 'Total Addresses in System (excluding one mac per port)     : 0', 'Max Addresses limit in System (excluding one mac per port) : 8192');
    s.print(L.join('\n'));
  });
  def(EX, 'show port-security interface <i:if>', (s, a) => {
    const d = s.dev, it = d.intfs[a.i];
    if (!it) return s.print('%Invalid interface type and number');
    const ps = it.ps || { enabled: false, max: 1, violation: 'shutdown', sticky: false, macs: [] };
    const dyn = (d.rt.psDyn || {})[it.name] || [];
    const ed = s.net.errdis(d, it);
    s.print(['Port Security              : ' + (ps.enabled ? 'Enabled' : 'Disabled'),
      'Port Status                : ' + (!ps.enabled ? 'Secure-down' : ed ? 'Secure-shutdown' : s.net.physUp(d, it) ? 'Secure-up' : 'Secure-down'),
      'Violation Mode             : ' + ps.violation[0].toUpperCase() + ps.violation.slice(1), 'Aging Time                 : 0 mins', 'Aging Type                 : Absolute',
      'SecureStatic Address Aging : Disabled', 'Maximum MAC Addresses      : ' + ps.max, 'Total MAC Addresses        : ' + (ps.macs.length + dyn.length),
      'Configured MAC Addresses   : ' + ps.macs.filter(m => !m.sticky).length, 'Sticky MAC Addresses       : ' + ps.macs.filter(m => m.sticky).length,
      'Last Source Address:Vlan   : ' + ((d.rt.psLast || {})[it.name] || (ps.macs[0] || {}).mac || dyn[0] || '0000.0000.0000') + ':' + it.accessVlan,
      'Security Violation Count   : ' + ((d.rt.psViol || {})[it.name] || 0)].join('\n'));
  });
  def(EX, 'show port-security address', s => {
    const d = s.dev;
    const L = ['               Secure Mac Address Table', '-----------------------------------------------------------------------------', 'Vlan    Mac Address       Type                          Ports   Remaining Age', '                                                                   (mins)', '----    -----------       ----                          -----   -------------'];
    for (const it of M.sortedIntfs(d)) {
      if (!it.ps) continue;
      for (const m of it.ps.macs) L.push(padL(it.accessVlan, 4) + '    ' + pad(m.mac, 18) + pad(m.sticky ? 'SecureSticky' : 'SecureConfigured', 30) + pad(M.short(it.name), 8) + '    -');
      for (const m of ((d.rt.psDyn || {})[it.name] || [])) L.push(padL(it.accessVlan, 4) + '    ' + pad(m, 18) + pad('SecureDynamic', 30) + pad(M.short(it.name), 8) + '    -');
    }
    s.print(L.join('\n'));
  });
  def(EX, 'show errdisable recovery', s => s.print('ErrDisable Reason            Timer Status\n-----------------            --------------\npsecure-violation            Disabled\n\nTimer interval: 300 seconds'));
  def(EX, 'show (sessions|ssh):x', s => s.print(''));
})();
