/* ============================================================
 * engine.js — moteur de simulation réseau
 *   - couche 1/2 : liens, états d'interfaces, VLAN, trunk 802.1Q, DTP,
 *                  table MAC, port-security
 *   - couche 3   : ARP, table de routage (C/L/S/O), routage statique
 *                  (récursif, flottant), OSPFv2 (adjacences, DR/BDR, SPF)
 *   - services   : DHCP (serveur IOS, serveur PT, relais), NAT/PAT,
 *                  ACL standard/étendues, ping, traceroute, TCP
 * ============================================================ */
'use strict';

class Net {
  constructor() {
    this.devices = [];
    this.links = [];
    this.version = 1;
    this.ospfSeg = {};          // état persistant des élections DR/BDR
    this._cache = new Map();
    this._prev = null;          // état précédent pour journaliser les changements
    this.onLog = null;          // callback (dev, ligne)
    this.onChange = null;       // callback après chaque modification
    this.secrets = {};          // hash type 5 -> clair (pour la vérif. des mots de passe)
  }

  /* ---------- gestion des équipements / liens ---------- */
  dev(ref) {
    if (!ref) return null;
    if (typeof ref === 'object') return ref;
    const r = String(ref).toLowerCase();
    return this.devices.find(d => d.id === ref) || this.devices.find(d => d.label.toLowerCase() === r) ||
      this.devices.find(d => d.hostname.toLowerCase() === r) || null;
  }
  addDevice(type, label, x, y) {
    const d = M.createDevice(type, label);
    d.x = x ?? 100; d.y = y ?? 100;
    this.devices.push(d);
    this.changed();
    return d;
  }
  removeDevice(dev) {
    dev = this.dev(dev);
    this.links = this.links.filter(l => l.a.dev !== dev.id && l.b.dev !== dev.id);
    this.devices = this.devices.filter(d => d !== dev);
    this.changed();
  }
  intf(dev, name) {
    dev = this.dev(dev);
    if (!dev) return null;
    if (dev.intfs[name]) return dev.intfs[name];
    const p = M.parseIfName(name);
    if (p && dev.intfs[p.full]) return dev.intfs[p.full];
    return null;
  }
  linkOf(dev, ifname) {
    return this.links.find(l => (l.a.dev === dev.id && l.a.if === ifname) || (l.b.dev === dev.id && l.b.if === ifname)) || null;
  }
  connect(da, ia, db, ib, cable) {
    da = this.dev(da); db = this.dev(db);
    const A = this.intf(da, ia), B = this.intf(db, ib);
    if (!A || !B) throw new Error('Interface inconnue : ' + (A ? ib : ia));
    if (A.kind !== 'phys' || B.kind !== 'phys') throw new Error('Seules les interfaces physiques se câblent');
    if (this.linkOf(da, A.name) || this.linkOf(db, B.name)) throw new Error('Port déjà utilisé');
    if (da === db) throw new Error('Impossible de relier un équipement à lui-même');
    const l = { id: U.uid('l'), a: { dev: da.id, if: A.name }, b: { dev: db.id, if: B.name }, cable: cable || 'straight' };
    this.links.push(l);
    this.changed();
    return l;
  }
  disconnect(link) {
    this.links = this.links.filter(l => l !== link && l.id !== link);
    this.changed();
  }
  peer(dev, ifname) {
    const l = this.linkOf(dev, ifname);
    if (!l) return null;
    const o = (l.a.dev === dev.id && l.a.if === ifname) ? l.b : l.a;
    const d = this.dev(o.dev);
    return { dev: d, it: d.intfs[o.if] };
  }

  changed() {
    this.version++;
    this._cache.clear();
    if (this._batch) return;
    this.tick();
    this.logEvents();
    if (this.onChange) this.onChange();
  }
  batch(fn) {
    this._batch = true;
    try { fn(); } finally { this._batch = false; }
    this.changed();
  }
  cached(key, fn) {
    if (this._cache.has(key)) return this._cache.get(key);
    const v = fn();
    this._cache.set(key, v);
    return v;
  }
  log(dev, line) { if (this.onLog) this.onLog(dev, line); }

  /* =========================================================
   *  COUCHE 1 / 2
   * ========================================================= */
  errdis(dev, it) { return !!(dev.rt.errdis && dev.rt.errdis[it.name]); }

  physUp(dev, it) {
    if (it.kind !== 'phys') return false;
    if (it.shutdown || this.errdis(dev, it)) return false;
    const p = this.peer(dev, it.name);
    if (!p) return false;
    if (p.it.shutdown || this.errdis(p.dev, p.it)) return false;
    return true;
  }

  parentOf(dev, it) {
    if (it.kind !== 'sub') return null;
    return dev.intfs[it.name.split('.')[0]];
  }

  /* {st, pr} : état ligne / protocole tel qu'affiché par IOS */
  state(dev, it) {
    if (M.isHost(dev)) {
      return this.physUp(dev, it) ? { st: 'up', pr: 'up' } : { st: 'down', pr: 'down' };
    }
    if (it.kind === 'phys') {
      if (it.shutdown) return { st: 'administratively down', pr: 'down' };
      if (this.errdis(dev, it)) return { st: 'down', pr: 'down', err: true };
      return this.physUp(dev, it) ? { st: 'up', pr: 'up' } : { st: 'down', pr: 'down' };
    }
    if (it.kind === 'loop') return it.shutdown ? { st: 'administratively down', pr: 'down' } : { st: 'up', pr: 'up' };
    if (it.kind === 'sub') {
      if (it.shutdown) return { st: 'administratively down', pr: 'down' };
      const p = this.parentOf(dev, it);
      if (!p) return { st: 'down', pr: 'down' };
      const ps = this.state(dev, p);
      if (ps.st === 'administratively down') return { st: 'down', pr: 'down' };
      return ps.pr === 'up' ? { st: 'up', pr: 'up' } : { st: 'down', pr: 'down' };
    }
    if (it.kind === 'svi') {
      if (it.shutdown) return { st: 'administratively down', pr: 'down' };
      if (!dev.vlans || !dev.vlans[it.vlan]) return { st: 'down', pr: 'down' };
      return this.vlanActive(dev, it.vlan) ? { st: 'up', pr: 'up' } : { st: 'up', pr: 'down' };
    }
    return { st: 'down', pr: 'down' };
  }
  isUp(dev, it) { return this.state(dev, it).pr === 'up'; }

  vlanActive(dev, v) {
    for (const it of Object.values(dev.intfs)) {
      if (!it.switchport || !this.physUp(dev, it)) continue;
      const pv = this.portVlans(dev, it);
      if (pv.u === v || pv.t.has(v)) return true;
    }
    return false;
  }

  /* mode opérationnel : access | trunk | routed (avec DTP) */
  opMode(dev, it) {
    if (!it.switchport) return 'routed';
    if (it.swMode === 'access') return 'access';
    if (it.swMode === 'trunk') return 'trunk';
    const p = this.peer(dev, it.name);
    if (!p || !this.physUp(dev, it)) return 'access';
    if (!M.isSwitch(p.dev) || !p.it.switchport) return 'access';
    const pm = p.it.swMode;
    if (pm === 'trunk' && !p.it.nonegotiate) return 'trunk';
    if (pm === 'dynamic desirable') return 'trunk';
    if (pm === 'dynamic auto' && it.swMode === 'dynamic desirable') return 'trunk';
    return 'access';
  }

  trunkActiveVlans(dev, it) {
    const allowed = it.allowed;
    return Object.keys(dev.vlans).map(Number)
      .filter(v => (v < 1002 || v > 1005) && (allowed === null || allowed.includes(v)));
  }

  /* VLAN transportés par un port : u = VLAN non étiqueté, t = VLAN étiquetés */
  portVlans(dev, it) {
    const res = { u: null, t: new Set() };
    if (!it.switchport) return res;
    const mode = this.opMode(dev, it);
    if (mode === 'access') {
      if (dev.vlans[it.accessVlan]) res.u = it.accessVlan;
      if (it.voiceVlan && dev.vlans[it.voiceVlan]) res.t.add(it.voiceVlan);
    } else {
      for (const v of this.trunkActiveVlans(dev, it)) {
        if (v === it.nativeVlan) res.u = v; else res.t.add(v);
      }
    }
    return res;
  }

  /* ---- adresse IP d'une interface L3 (IOS ou hôte) ---- */
  ipOf(dev, it) {
    if (M.isHost(dev)) return dev.host.ip && dev.host.mask ? { ip: dev.host.ip, mask: dev.host.mask } : null;
    return it.ip ? { ip: it.ip.addr, mask: it.ip.mask } : null;
  }
  macOf(dev, it) {
    if (it.kind === 'sub') return this.parentOf(dev, it).mac;
    if (it.kind === 'svi') return Object.values(dev.intfs)[0].mac;
    return it.mac;
  }
  /* interface L3 vivante ? */
  l3Up(dev, it) {
    if (M.isHost(dev)) return this.physUp(dev, it);
    if (it.kind === 'phys' && it.switchport) return false;
    return this.isUp(dev, it);
  }

  /* ---- domaine de diffusion : toutes les interfaces L3 joignables en L2 depuis (dev,it) ---- */
  domain(dev, it, ctx) {
    ctx = ctx || {};
    const c = { found: [], visited: new Set(), srcMac: ctx.srcMac || this.macOf(dev, it), dry: ctx.dry !== false, blocked: false };
    if (it.kind === 'svi') this._flood(dev, it.vlan, null, c);
    else if (it.kind === 'sub') {
      const p = this.parentOf(dev, it);
      if (p && it.encap) this._wire(dev, p, it.encap.native ? null : it.encap.vlan, c);
    } else if (it.kind === 'phys') {
      if (it.switchport) return [];
      this._wire(dev, it, null, c);
    }
    return c.found.filter(e => !(e.dev === dev && e.it === it));
  }
  _wire(dev, it, tag, c) {
    if (!this.physUp(dev, it)) return;
    const p = this.peer(dev, it.name);
    this._arrive(p.dev, p.it, tag, c);
  }
  _arrive(dev, it, tag, c) {
    if (it.switchport && M.isSwitch(dev)) {
      const pv = this.portVlans(dev, it);
      let v = null;
      if (tag === null) v = pv.u;
      else if (pv.t.has(tag)) v = tag;
      if (v === null) return;
      if (!this._portSec(dev, it, c)) return;
      if (!c.dry) dev.rt.mac[v + '|' + c.srcMac] = { vlan: v, mac: c.srcMac, port: it.name };
      this._flood(dev, v, it, c);
      return;
    }
    // routeur / hôte / port routé
    if (M.isHost(dev)) { if (tag === null) c.found.push({ dev, it }); return; }
    const subs = Object.values(dev.intfs).filter(s => s.kind === 'sub' && s.name.split('.')[0] === it.name && s.encap);
    if (tag === null) {
      const nat = subs.find(s => s.encap.native);
      if (nat) c.found.push({ dev, it: nat });
      if (it.ip || it.ipDhcp || !nat) c.found.push({ dev, it });
    } else {
      const s = subs.find(s => !s.encap.native && s.encap.vlan === tag);
      if (s) c.found.push({ dev, it: s });
    }
  }
  _flood(dev, v, inPort, c) {
    const key = dev.id + '|' + v;
    if (c.visited.has(key)) return;
    c.visited.add(key);
    const svi = dev.intfs['Vlan' + v];
    if (svi && this.isUp(dev, svi)) c.found.push({ dev, it: svi });
    for (const p of Object.values(dev.intfs)) {
      if (!p.switchport || p === inPort || !this.physUp(dev, p)) continue;
      const pv = this.portVlans(dev, p);
      if (pv.u === v) this._wire(dev, p, null, c);
      else if (pv.t.has(v)) this._wire(dev, p, v, c);
    }
  }

  /* port-security : true = trame acceptée */
  _portSec(dev, it, c) {
    const ps = it.ps;
    if (!ps || !ps.enabled || !c.srcMac) return true;
    dev.rt.psDyn = dev.rt.psDyn || {};
    const dyn = dev.rt.psDyn[it.name] || (dev.rt.psDyn[it.name] = []);
    const known = ps.macs.map(m => m.mac).concat(dyn);
    if (known.includes(c.srcMac)) return true;
    if (known.length < ps.max) {
      if (!c.dry) {
        if (ps.sticky) ps.macs.push({ mac: c.srcMac, sticky: true });
        else dyn.push(c.srcMac);
      }
      return true;
    }
    if (c.dry) return false;
    dev.rt.psViol = dev.rt.psViol || {};
    dev.rt.psViol[it.name] = (dev.rt.psViol[it.name] || 0) + (ps.violation === 'protect' ? 0 : 1);
    dev.rt.psLast = dev.rt.psLast || {};
    dev.rt.psLast[it.name] = c.srcMac;
    if (ps.violation === 'shutdown') {
      dev.rt.errdis = dev.rt.errdis || {};
      dev.rt.errdis[it.name] = 'psecure-violation';
      this.log(dev, `%PM-4-ERR_DISABLE: psecure-violation error detected on ${M.short(it.name)}, putting ${M.short(it.name)} in err-disable state`);
      this.log(dev, `%PORT_SECURITY-2-PSECURE_VIOLATION: Security violation occurred, caused by MAC address ${c.srcMac} on port ${it.name}.`);
      this._cache.clear(); this.version++;
      this._psChanged = true;
    }
    return false;
  }

  /* ---- ARP : trouve l'interface qui possède targetIp sur le segment ---- */
  resolve(dev, it, targetIp, ctx) {
    const eps = this.domain(dev, it, { dry: ctx.dry, srcMac: this.macOf(dev, it) });
    const ep = eps.find(e => { const a = this.ipOf(e.dev, e.it); return a && a.ip === targetIp && this.l3Up(e.dev, e.it); });
    if (!ep) return null;
    if (!dev.rt.arp[targetIp]) ctx.arpMiss = true;
    if (!ctx.dry) {
      dev.rt.arp[targetIp] = { mac: this.macOf(ep.dev, ep.it), intf: it.name, t: Date.now() };
      const me = this.ipOf(dev, it);
      if (me) ep.dev.rt.arp[me.ip] = { mac: this.macOf(dev, it), intf: ep.it.name, t: Date.now() };
      // la réponse ARP fait apprendre la MAC de la cible aux switches
      this.domain(ep.dev, ep.it, { dry: false, srcMac: this.macOf(ep.dev, ep.it) });
    }
    return ep;
  }

  /* =========================================================
   *  COUCHE 3 : tables de routage
   * ========================================================= */
  l3Intfs(dev) {
    return Object.values(dev.intfs).filter(it => it.ip && !(it.kind === 'phys' && it.switchport) && this.isUp(dev, it));
  }

  connected(dev) {
    const out = [];
    for (const it of this.l3Intfs(dev)) {
      if (it.kind === 'svi' && !M.routes(dev) && dev.type !== 'router') {
        // SVI d'un switch non routant : pas de table, mais on garde l'info
      }
      const len = U.maskLen(it.ip.mask);
      const net = U.net(it.ip.addr, it.ip.mask);
      if (!out.find(r => r.net === net && r.len === len))
        out.push({ code: 'C', net, len, ad: 0, metric: 0, nhs: [{ ip: null, intf: it.name }], src: 'conn' });
      else out.find(r => r.net === net && r.len === len).nhs.push({ ip: null, intf: it.name });
      if (len < 32) out.push({ code: 'L', net: U.ip2n(it.ip.addr), len: 32, ad: 0, metric: 0, nhs: [{ ip: null, intf: it.name }], src: 'local' });
    }
    return out;
  }

  static lpm(table, ip) {
    const n = U.ip2n(ip);
    let best = null;
    for (const r of table) {
      if (((n & U.len2mask(r.len)) >>> 0) === r.net && (!best || r.len > best.len)) best = r;
    }
    return best;
  }

  /* résolution des routes statiques par rapport à une table de base */
  resolveStatics(dev, base) {
    const res = [];
    const add = (sr, nhs) => res.push({ code: (sr.len === 0 ? 'S*' : 'S'), net: sr.net, len: sr.len, ad: sr.ad, metric: 0, nhs, src: 'static', sr });
    const pending = [];
    for (const sr0 of dev.staticRoutes) {
      const sr = { ...sr0, net: U.net(sr0.net, sr0.mask), len: U.maskLen(sr0.mask) };
      if (sr.intf) {
        const it = dev.intfs[sr.intf];
        if (it && this.isUp(dev, it)) add(sr, [{ ip: sr.nh || null, intf: it.name, direct: !sr.nh }]);
      } else pending.push(sr);
    }
    // résolution récursive (quelques passes)
    for (let pass = 0; pass < 4 && pending.length; pass++) {
      for (let i = pending.length - 1; i >= 0; i--) {
        const sr = pending[i];
        const table = base.concat(res.filter(r => !(r.net === sr.net && r.len === sr.len)));
        const r = Net.lpm(table.filter(x => x.code !== 'L' || true), sr.nh);
        if (!r) continue;
        if (r.src === 'conn' || r.src === 'local') add(sr, [{ ip: sr.nh, intf: r.nhs[0].intf }]);
        else add(sr, [{ ip: sr.nh, intf: r.nhs[0].intf, via: r.nhs[0].ip || sr.nh }]);
        pending.splice(i, 1);
      }
    }
    return res;
  }

  /* table "statique seule" (sert pour default-information originate) */
  staticTable(dev) {
    return this.cached('st|' + dev.id, () => {
      const c = this.connected(dev);
      return this.best(c.concat(this.resolveStatics(dev, c), this.dhcpRoutes(dev)));
    });
  }

  dhcpRoutes(dev) {
    const out = [];
    for (const it of Object.values(dev.intfs)) {
      if (it.ipDhcp && it.ip && it.dhcpGw && this.isUp(dev, it))
        out.push({ code: 'S*', net: 0, len: 0, ad: 254, metric: 0, nhs: [{ ip: it.dhcpGw, intf: it.name }], src: 'static' });
    }
    return out;
  }

  /* garde la meilleure source (AD la plus faible) par préfixe */
  best(list) {
    const map = new Map();
    for (const r of list) {
      const k = r.net + '/' + r.len + (r.code === 'L' ? 'L' : '');
      const cur = map.get(k);
      if (!cur || r.ad < cur.ad || (r.ad === cur.ad && r.src === cur.src && r.metric < cur.metric)) map.set(k, { ...r, nhs: [...r.nhs] });
      else if (r.ad === cur.ad && r.src === cur.src && r.metric === cur.metric && r !== cur) {
        for (const nh of r.nhs) if (!cur.nhs.find(x => x.ip === nh.ip && x.intf === nh.intf)) cur.nhs.push(nh);
      }
    }
    return [...map.values()].sort((a, b) => a.net - b.net || a.len - b.len);
  }

  routeTable(dev) {
    return this.cached('rt|' + dev.id, () => {
      if (!M.isIos(dev)) return [];
      const conn = this.connected(dev);
      const ospf = M.routes(dev) ? (this.ospf().routes[dev.id] || []) : [];
      const statics = this.resolveStatics(dev, conn.concat(ospf));
      return this.best(conn.concat(ospf, statics, this.dhcpRoutes(dev)));
    });
  }
  lookup(dev, ip) { return Net.lpm(this.routeTable(dev), ip); }

  /* =========================================================
   *  OSPF
   * ========================================================= */
  ospfIfCost(dev, proc, it) {
    if (it.ospfCost) return it.ospfCost;
    if (it.kind === 'loop') return 1;
    let bw = it.bandwidth ? it.bandwidth / 1000 : (it.kind === 'sub' ? this.parentOf(dev, it).speed : it.speed);
    const ref = proc.refBw || 100;
    return Math.max(1, Math.floor(ref / bw));
  }

  ospfRid(dev, pid) {
    const proc = dev.ospf[pid];
    const cands = () => {
      if (proc.rid) return proc.rid;
      const loops = Object.values(dev.intfs).filter(i => i.kind === 'loop' && i.ip && !i.shutdown).map(i => i.ip.addr);
      if (loops.length) return loops.sort((a, b) => U.ip2n(b) - U.ip2n(a))[0];
      const ips = this.l3Intfs(dev).map(i => i.ip.addr);
      if (ips.length) return ips.sort((a, b) => U.ip2n(b) - U.ip2n(a))[0];
      return null;
    };
    if (!dev.rt.ospfRid[pid]) {
      const r = cands();
      if (r) dev.rt.ospfRid[pid] = r;
    }
    return dev.rt.ospfRid[pid] || null;
  }

  ospfIfaces(dev) {
    const out = [];
    if (!M.routes(dev) || !dev.ospf) return out;
    for (const it of this.l3Intfs(dev)) {
      let pid = null, area = null;
      if (it.ospf) { pid = it.ospf.pid; area = it.ospf.area; }
      else {
        let bestWc = null;
        for (const [p, proc] of Object.entries(dev.ospf)) {
          for (const n of proc.networks) {
            if (U.wcMatch(it.ip.addr, n.ip, n.wc)) {
              const w = U.ip2n(n.wc);
              if (bestWc === null || w < bestWc) { bestWc = w; pid = +p; area = n.area; }
            }
          }
        }
      }
      if (pid === null || !dev.ospf[pid]) continue;
      const proc = dev.ospf[pid];
      const rid = this.ospfRid(dev, pid);
      if (!rid) continue;
      const netType = it.ospfNet || (it.kind === 'loop' ? 'loopback' : 'broadcast');
      const hello = it.hello || (netType === 'non-broadcast' ? 30 : 10);
      const dead = it.dead || hello * 4;
      const passive = proc.passiveDefault ? !proc.noPassive.includes(it.name) : proc.passive.includes(it.name);
      out.push({ dev, pid, proc, it, rid, ip: it.ip.addr, mask: it.ip.mask, area: String(area), cost: this.ospfIfCost(dev, proc, it),
        netType, hello, dead, prio: it.priority ?? 1, passive: passive || netType === 'loopback' });
    }
    return out;
  }

  ospf() {
    return this.cached('ospf', () => {
      const R = { ifaces: [], adj: [], nbrs: {}, routes: {}, errors: [], segs: {} };
      for (const d of this.devices) if (M.isIos(d)) R.ifaces.push(...this.ospfIfaces(d));
      const byIt = new Map(R.ifaces.map(x => [x.it, x]));
      // rid dupliqués
      const ridCount = {};
      for (const d of this.devices) if (M.isIos(d) && M.routes(d)) for (const pid of Object.keys(d.ospf || {})) {
        const r = d.rt.ospfRid[pid]; if (r) (ridCount[r] = ridCount[r] || new Set()).add(d.id);
      }
      const dupRid = r => ridCount[r] && ridCount[r].size > 1;

      // adjacences
      const seen = new Set();
      for (const A of R.ifaces) {
        if (A.passive) continue;
        const eps = this.domain(A.dev, A.it, { dry: true });
        for (const e of eps) {
          const B = byIt.get(e.it);
          if (!B || B.passive || B.dev === A.dev) continue;
          const key = [A.dev.id + A.it.name, B.dev.id + B.it.name].sort().join('#');
          if (seen.has(key)) continue;
          seen.add(key);
          const p2p = A.netType === 'point-to-point' && B.netType === 'point-to-point';
          const sameNet = U.net(A.ip, A.mask) === U.net(B.ip, A.mask) && (p2p || A.mask === B.mask) &&
            U.net(B.ip, B.mask) === U.net(A.ip, B.mask);
          if (!sameNet) continue;
          let err = null;
          if (A.area !== B.area) err = 'area';
          else if (A.hello !== B.hello || A.dead !== B.dead) err = 'timers';
          else if (A.rid === B.rid) err = 'duprid';
          else if (A.netType !== B.netType) err = 'nettype';
          if (err) { R.errors.push({ A, B, err }); continue; }
          R.adj.push({ A, B, p2p });
        }
      }
      // élection DR/BDR sur les segments broadcast
      const segMembers = {};
      for (const x of R.ifaces) {
        if (x.netType !== 'broadcast' || x.passive) continue;
        const k = U.n2ip(U.net(x.ip, x.mask)) + '/' + U.maskLen(x.mask);
        (segMembers[k] = segMembers[k] || []).push(x);
      }
      const bestOf = arr => arr.sort((a, b) => b.prio - a.prio || U.ip2n(b.rid) - U.ip2n(a.rid))[0] || null;
      for (const [k, mem] of Object.entries(segMembers)) {
        const st = this.ospfSeg[k] || (this.ospfSeg[k] = { dr: null, bdr: null });
        const elig = mem.filter(m => m.prio > 0);
        const has = r => elig.find(m => m.rid === r);
        if (st.dr && !has(st.dr)) st.dr = null;
        if (st.bdr && !has(st.bdr)) st.bdr = null;
        if (!st.dr) { if (st.bdr) { st.dr = st.bdr; st.bdr = null; } else { const b = bestOf([...elig]); st.dr = b ? b.rid : null; } }
        if (!st.bdr) { const b = bestOf(elig.filter(m => m.rid !== st.dr)); st.bdr = b ? b.rid : null; }
        R.segs[k] = st;
        for (const m of mem) { m.seg = k; m.dr = st.dr; m.bdr = st.bdr; }
      }
      const roleOf = x => x.netType !== 'broadcast' ? '-' : (x.rid === x.dr ? 'DR' : x.rid === x.bdr ? 'BDR' : 'DROTHER');
      for (const a of R.adj) {
        for (const [X, Y] of [[a.A, a.B], [a.B, a.A]]) {
          let state = 'FULL';
          if (!a.p2p && roleOf(X) === 'DROTHER' && roleOf(Y) === 'DROTHER') state = '2WAY';
          (R.nbrs[X.dev.id] = R.nbrs[X.dev.id] || []).push({ rid: Y.rid, prio: Y.prio, state, role: roleOf(Y), addr: Y.ip, intf: X.it.name, pid: X.pid, me: X, nb: Y });
        }
      }
      // SPF
      const nodes = new Map(); // key dev.id
      for (const x of R.ifaces) {
        if (!nodes.has(x.dev.id)) nodes.set(x.dev.id, { dev: x.dev, edges: [], prefixes: [], areas: new Set(), asbr: null, rid: x.rid });
        const n = nodes.get(x.dev.id);
        n.areas.add(x.area);
        const net = x.netType === 'loopback' ? U.ip2n(x.ip) : U.net(x.ip, x.mask);
        const len = x.netType === 'loopback' ? 32 : U.maskLen(x.mask);
        n.prefixes.push({ net, len, cost: x.cost, area: x.area });
      }
      for (const a of R.adj) {
        nodes.get(a.A.dev.id).edges.push({ to: a.B.dev.id, cost: a.A.cost, nh: a.B.ip, intf: a.A.it.name });
        nodes.get(a.B.dev.id).edges.push({ to: a.A.dev.id, cost: a.B.cost, nh: a.A.ip, intf: a.B.it.name });
      }
      // ASBR : default-information originate
      for (const n of nodes.values()) {
        for (const proc of Object.values(n.dev.ospf)) {
          if (!proc.defOrig) continue;
          const hasDef = this.staticTable(n.dev).find(r => r.len === 0);
          if (proc.defOrig === 'always' || hasDef) n.asbr = true;
        }
      }
      for (const [id, src] of nodes) {
        const dist = new Map([[id, 0]]);
        const fh = new Map([[id, []]]);
        const done = new Set();
        while (true) {
          let u = null, du = Infinity;
          for (const [k, v] of dist) if (!done.has(k) && v < du) { u = k; du = v; }
          if (u === null) break;
          done.add(u);
          for (const e of nodes.get(u).edges) {
            if (dupRid(nodes.get(e.to).rid) && e.to !== id) continue;
            const nd = du + e.cost;
            const hops = u === id ? [{ ip: e.nh, intf: e.intf }] : fh.get(u);
            if (!dist.has(e.to) || nd < dist.get(e.to)) { dist.set(e.to, nd); fh.set(e.to, [...hops]); }
            else if (nd === dist.get(e.to)) {
              const cur = fh.get(e.to);
              for (const h of hops) if (!cur.find(c => c.ip === h.ip)) cur.push(h);
            }
          }
        }
        const conn = this.connected(src.dev);
        const routes = new Map();
        for (const [k, d] of dist) {
          if (k === id) continue;
          const n = nodes.get(k);
          for (const p of n.prefixes) {
            if (conn.find(c => c.net === p.net && c.len === p.len && c.code === 'C')) continue;
            const m = d + p.cost;
            const key = p.net + '/' + p.len;
            const cur = routes.get(key);
            const code = src.areas.has(p.area) ? 'O' : 'O IA';
            if (!cur || m < cur.metric) routes.set(key, { code, net: p.net, len: p.len, ad: 110, metric: m, nhs: [...fh.get(k)], src: 'ospf' });
            else if (m === cur.metric) for (const h of fh.get(k)) if (!cur.nhs.find(c => c.ip === h.ip)) cur.nhs.push(h);
          }
          if (n.asbr && !this.staticTable(src.dev).find(r => r.len === 0 && r.ad < 110)) {
            const cur = routes.get('0/0');
            if (!cur || d < cur.fwd) routes.set('0/0', { code: 'O*E2', net: 0, len: 0, ad: 110, metric: 1, fwd: d, nhs: [...fh.get(k)], src: 'ospf' });
          }
        }
        R.routes[id] = [...routes.values()];
      }
      return R;
    });
  }

  /* =========================================================
   *  ACL
   * ========================================================= */
  aclPermit(dev, name, pkt, ctx) {
    const acl = dev.acls[name];
    if (!acl) return true;
    for (const e of acl.entries) {
      if (e.remark) continue;
      if (this.aclMatch(acl, e, pkt)) {
        if (!ctx || !ctx.dry) { e.hits = (e.hits || 0) + 1; }
        return e.action === 'permit';
      }
    }
    return false;
  }
  static addrMatch(spec, ip) {
    if (!spec || spec.any) return true;
    return U.wcMatch(ip, spec.ip, spec.wc);
  }
  static portMatch(spec, port) {
    if (!spec) return true;
    if (port == null) return false;
    switch (spec.op) {
      case 'eq': return spec.ports.includes(port);
      case 'neq': return !spec.ports.includes(port);
      case 'gt': return port > spec.ports[0];
      case 'lt': return port < spec.ports[0];
      case 'range': return port >= spec.ports[0] && port <= spec.ports[1];
    }
    return false;
  }
  aclMatch(acl, e, pkt) {
    if (acl.type === 'standard') return Net.addrMatch(e.src, pkt.src);
    if (e.proto !== 'ip' && e.proto !== pkt.proto) return false;
    if (!Net.addrMatch(e.src, pkt.src) || !Net.addrMatch(e.dst, pkt.dst)) return false;
    if (e.proto === 'tcp' || e.proto === 'udp') {
      if (!Net.portMatch(e.sport, pkt.sport) || !Net.portMatch(e.dport, pkt.dport)) return false;
      if (e.established && !pkt.ack) return false;
    }
    if (e.proto === 'icmp' && e.icmpType && e.icmpType !== pkt.icmp) return false;
    return true;
  }

  /* =========================================================
   *  NAT
   * ========================================================= */
  natOut(dev, pkt, egress, ctx) {
    const st = dev.nat.statics.find(s => s.local === pkt.src);
    if (st) { pkt.src = st.global; dev.rt.natStats.hits++; return true; }
    const store = ctx.dry ? (ctx.tmpNat = ctx.tmpNat || []) : dev.rt.natTrans;
    const all = dev.rt.natTrans.concat(ctx.tmpNat || []);
    for (const rule of dev.nat.rules) {
      if (!this.aclPermit(dev, rule.acl, { ...pkt }, { dry: true })) continue;
      const ex = all.find(t => t.il === pkt.src && t.sess === pkt.sess);
      if (ex) { pkt.src = ex.ig; return true; }
      let ig = null;
      if (rule.intf) {
        const oi = dev.intfs[rule.intf];
        if (!oi || !oi.ip) return false;
        ig = oi.ip.addr;
      } else {
        const pool = dev.nat.pools[rule.pool];
        if (!pool) return false;
        if (!rule.overload) {
          const same = all.find(t => t.il === pkt.src && t.pool === rule.pool);
          if (same) ig = same.ig;
          else {
            for (let n = U.ip2n(pool.start); n <= U.ip2n(pool.end); n++) {
              const cand = U.n2ip(n);
              if (!all.find(t => t.ig === cand && t.il !== pkt.src)) { ig = cand; break; }
            }
          }
          if (!ig) { if (!ctx.dry) dev.rt.natStats.misses++; ctx.natFail = true; return false; }
        } else ig = pool.start;
      }
      const port = rule.overload || rule.intf ? 1024 + all.filter(t => t.ig === ig).length : null;
      const t = { proto: pkt.proto, il: pkt.src, ig, og: pkt.dst, sess: pkt.sess, port, lport: pkt.sport || 1, dport: pkt.dport || 1, pool: rule.pool || null, t: Date.now() };
      store.push(t);
      if (!ctx.dry) dev.rt.natStats.hits++;
      pkt.src = ig;
      return true;
    }
    if (!ctx.dry) dev.rt.natStats.misses++;
    return true; // pas de règle : paquet non traduit
  }
  natIn(dev, pkt, ctx) {
    const st = dev.nat.statics.find(s => s.global === pkt.dst);
    if (st) { pkt.dst = st.local; return; }
    const all = dev.rt.natTrans.concat(ctx.tmpNat || []);
    const t = all.find(t => t.ig === pkt.dst && t.og === pkt.src && t.sess === pkt.sess) ||
      all.find(t => t.ig === pkt.dst && !t.port);
    if (t) pkt.dst = t.il;
  }

  /* =========================================================
   *  ACHEMINEMENT DE PAQUETS
   * ========================================================= */
  localIp(dev, ip) {
    if (M.isHost(dev)) return dev.host.ip === ip && Object.values(dev.intfs).some(i => this.physUp(dev, i)) ? dev.intfs.FastEthernet0 : null;
    return this.l3Intfs(dev).find(i => i.ip.addr === ip) || null;
  }

  /* interface + next-hop pour un équipement qui ne route pas (hôte, switch L2, L3 sans ip routing) */
  hostEgress(dev, dst) {
    if (M.isHost(dev)) {
      const h = dev.host;
      const it = dev.intfs.FastEthernet0;
      if (!h.ip || !h.mask) return { err: 'noip' };
      if (U.inSubnet(dst, h.ip, h.mask)) return { it, nh: dst, src: h.ip };
      if (!h.gw) return { err: 'nogw' };
      return { it, nh: h.gw, src: h.ip };
    }
    const svis = this.l3Intfs(dev);
    for (const it of svis) if (U.inSubnet(dst, it.ip.addr, it.ip.mask)) return { it, nh: dst, src: it.ip.addr };
    if (!dev.defaultGw) return { err: 'nogw' };
    for (const it of svis) if (U.inSubnet(dev.defaultGw, it.ip.addr, it.ip.mask)) return { it, nh: dev.defaultGw, src: it.ip.addr };
    return { err: 'nogw' };
  }

  send(src, pkt, ctx) {
    ctx = ctx || {};
    let cur = src, ingress = null, originated = true;
    const hops = [];
    pkt = { ttl: 255, ...pkt };
    for (let guard = 0; guard < 40; guard++) {
      if (ingress && M.isIos(cur)) {
        if (ingress.aclIn && !this.aclPermit(cur, ingress.aclIn, pkt, ctx))
          return { ok: false, why: 'acl', dev: cur, ip: this.ipOf(cur, ingress)?.ip, hops, pkt };
        if (ingress.nat === 'outside') this.natIn(cur, pkt, ctx);
      }
      const li = this.localIp(cur, pkt.dst);
      if (li) return { ok: true, dev: cur, it: li, hops, pkt, ingress };
      if (!originated && !M.routes(cur)) return { ok: false, why: 'drop', dev: cur, hops, pkt };
      let egress, nh;
      if (!M.routes(cur)) {
        const e = this.hostEgress(cur, pkt.dst);
        if (e.err) return { ok: false, why: e.err, dev: cur, hops, pkt };
        egress = e.it; nh = e.nh;
        if (!pkt.src) pkt.src = e.src;
      } else {
        if (pkt.dst === '255.255.255.255') return { ok: false, why: 'drop', dev: cur, hops, pkt };
        const r = this.lookup(cur, pkt.dst);
        if (!r) return { ok: false, why: 'unreach', dev: cur, ip: ingress ? this.ipOf(cur, ingress)?.ip : null, hops, pkt };
        const h = r.nhs[0];
        egress = cur.intfs[h.intf];
        nh = (h.ip && !h.direct) ? h.ip : pkt.dst;
        if (r.src === 'conn') nh = pkt.dst;
        if (!pkt.src) pkt.src = egress.ip ? egress.ip.addr : null;
      }
      if (!originated) {
        pkt.ttl--;
        if (pkt.ttl <= 0) return { ok: false, why: 'ttl', dev: cur, ip: ingress ? this.ipOf(cur, ingress)?.ip : null, hops, pkt };
      }
      if (!originated && egress.aclOut && M.isIos(cur) && !this.aclPermit(cur, egress.aclOut, pkt, ctx))
        return { ok: false, why: 'acl', dev: cur, ip: this.ipOf(cur, ingress)?.ip, hops, pkt };
      if (M.isIos(cur) && ingress && ingress.nat === 'inside' && egress.nat === 'outside') {
        if (!this.natOut(cur, pkt, egress, ctx)) return { ok: false, why: 'nat', dev: cur, hops, pkt };
      }
      let ep = this.resolve(cur, egress, nh, ctx);
      if (!ep && M.routes(cur) && nh === pkt.dst) {
        // proxy ARP : un routeur du segment qui connaît la destination répond
        const eps = this.domain(cur, egress, { dry: true });
        ep = eps.find(e => M.routes(e.dev) && this.ipOf(e.dev, e.it) && this.lookup(e.dev, pkt.dst));
      }
      if (!ep) return { ok: false, why: 'arp', dev: cur, hops, pkt, nh };
      hops.push({ dev: cur, ingress, egress, nh });
      cur = ep.dev; ingress = ep.it; originated = false;
    }
    return { ok: false, why: 'loop', dev: cur, hops, pkt };
  }

  /* ping complet aller + retour. Retourne {ok, ttl, arpMiss, fail} */
  ping(src, dst, opts) {
    opts = opts || {};
    const ctx = { dry: !!opts.dry };
    const sess = 'p' + Math.random().toString(36).slice(2, 8);
    const f = this.send(src, { src: opts.src || null, dst, proto: 'icmp', icmp: 'echo', sess, ttl: M.isHost(src) ? 128 : 255 }, ctx);
    if (!f.ok) return { ok: false, fail: f, arpMiss: ctx.arpMiss };
    const startTtl = M.isHost(f.dev) ? 128 : 255;
    const r = this.send(f.dev, { src: f.pkt.dst, dst: f.pkt.src, proto: 'icmp', icmp: 'echo-reply', sess, ttl: startTtl }, ctx);
    if (!r.ok || r.dev !== src) return { ok: false, fail: r.ok ? { why: 'drop' } : r, back: true, arpMiss: ctx.arpMiss };
    return { ok: true, ttl: r.pkt.ttl, arpMiss: ctx.arpMiss, from: dst, fwd: f, rev: r };
  }

  /* connexion TCP (telnet, ssh, http, ftp…) : {ok, refused, fail, dev} */
  tcp(src, dst, port, opts) {
    opts = opts || {};
    const ctx = { dry: !!opts.dry };
    const sess = 't' + Math.random().toString(36).slice(2, 8);
    const sport = 1025 + U.rand(0, 3000);
    const f = this.send(src, { src: null, dst, proto: opts.proto || 'tcp', dport: port, sport, sess }, ctx);
    if (!f.ok) return { ok: false, fail: f };
    const listening = this.listening(f.dev, port, opts.proto || 'tcp', f.pkt.src);
    const r = this.send(f.dev, { src: f.pkt.dst, dst: f.pkt.src, proto: opts.proto || 'tcp', sport: port, dport: sport, ack: true, sess }, ctx);
    if (!r.ok || r.dev !== src) return { ok: false, fail: r.ok ? { why: 'drop' } : r };
    if (listening !== true) return { ok: false, refused: true, reason: listening, dev: f.dev };
    return { ok: true, dev: f.dev };
  }
  listening(dev, port, proto, srcIp) {
    if (M.isHost(dev)) {
      const s = dev.services;
      if (!s) return 'closed';
      if (port === 80 && s.http.on) return true;
      if (port === 21 && s.ftp.on) return true;
      if (port === 53 && s.dns.on) return true;
      return 'closed';
    }
    if (port === 23 || port === 22) {
      const v = dev.lines.vty;
      const tr = v.transport || 'telnet ssh';
      if (port === 23 && !tr.includes('telnet') && tr !== 'all') return 'closed';
      if (port === 22 && (!tr.includes('ssh') && tr !== 'all')) return 'closed';
      if (port === 22 && !dev.rsa) return 'closed';
      if (v.accessClass && !this.aclPermit(dev, v.accessClass, { src: srcIp }, { dry: true })) return 'closed';
      return true;
    }
    if (port === 80 && dev.raw.includes('ip http server')) return true;
    return 'closed';
  }

  /* traceroute : liste de sauts {ip|null} */
  trace(src, dst, max) {
    max = max || 30;
    const out = [];
    for (let ttl = 1; ttl <= max; ttl++) {
      const ctx = { dry: false };
      const sess = 'tr' + ttl + Math.random();
      const f = this.send(src, { src: null, dst, proto: 'icmp', icmp: 'echo', sess, ttl: M.isHost(src) ? ttl + 0 : ttl + 0 }, ctx);
      // l'hôte source décrémente au premier routeur : ttl=1 expire au 1er saut
      if (f.ok) {
        const r = this.send(f.dev, { src: f.pkt.dst, dst: f.pkt.src, proto: 'icmp', icmp: 'echo-reply', sess }, ctx);
        out.push({ ip: r.ok && r.dev === src ? dst : null, done: true });
        if (r.ok && r.dev === src) return out;
        continue;
      }
      if (f.why === 'ttl' && f.ip) {
        const r = this.send(f.dev, { src: f.ip, dst: f.pkt.src, proto: 'icmp', icmp: 'time-exceeded', sess }, ctx);
        out.push({ ip: r.ok && r.dev === src ? f.ip : null });
        continue;
      }
      if (f.why === 'unreach' && f.ip) { out.push({ ip: f.ip, unreach: true }); return out; }
      out.push({ ip: null });
      if (out.length >= 4 && out.slice(-4).every(h => !h.ip)) { out.cut = true; return out; }
    }
    return out;
  }

  /* =========================================================
   *  DHCP
   * ========================================================= */
  dhcpRequest(dev, it, ctx) {
    ctx = ctx || {};
    const mac = this.macOf(dev, it);
    const eps = this.domain(dev, it, { dry: !!ctx.dry, srcMac: mac });
    const disc = { src: '0.0.0.0', dst: '255.255.255.255', proto: 'udp', sport: 68, dport: 67 };
    // 1) serveur IOS local sur le segment
    for (const e of eps) {
      if (!M.isIos(e.dev) || !e.it.ip || !this.isUp(e.dev, e.it)) continue;
      if (e.it.aclIn && !this.aclPermit(e.dev, e.it.aclIn, disc, { dry: true })) continue;
      const l = this.iosAlloc(e.dev, e.it.ip.addr, mac, ctx, dev);
      if (l) return l;
    }
    // 2) serveur "PT" (Server-PT) sur le segment
    for (const e of eps) {
      if (e.dev.type !== 'server' || !e.dev.services.dhcp.on || !e.dev.host.ip) continue;
      const l = this.srvAlloc(e.dev, null, mac, ctx, dev);
      if (l) return l;
    }
    // 3) relais (ip helper-address)
    for (const e of eps) {
      if (!M.isIos(e.dev) || !e.it.ip || !e.it.helper.length || !this.isUp(e.dev, e.it)) continue;
      if (e.it.aclIn && !this.aclPermit(e.dev, e.it.aclIn, disc, { dry: true })) continue;
      const giaddr = e.it.ip.addr;
      for (const h of e.it.helper) {
        const c2 = { dry: !!ctx.dry };
        const f = this.send(e.dev, { src: giaddr, dst: h, proto: 'udp', sport: 67, dport: 67, sess: 'dh' + Math.random() }, c2);
        if (!f.ok) continue;
        const back = this.send(f.dev, { src: h, dst: giaddr, proto: 'udp', sport: 67, dport: 67, sess: 'dh2' }, c2);
        if (!back.ok) continue;
        let l = null;
        if (M.isIos(f.dev)) l = this.iosAlloc(f.dev, giaddr, mac, ctx, dev);
        else if (f.dev.type === 'server' && f.dev.services.dhcp.on) l = this.srvAlloc(f.dev, giaddr, mac, ctx, dev);
        if (l) return l;
      }
    }
    return null;
  }
  ipInUse(ip, exceptDev) {
    for (const d of this.devices) {
      if (d === exceptDev) continue;
      if (M.isHost(d)) { if (d.host.ip === ip) return true; }
      else for (const i of Object.values(d.intfs)) if (i.ip && i.ip.addr === ip) return true;
    }
    return false;
  }
  iosAlloc(srv, giaddr, mac, ctx, client) {
    const pool = Object.values(srv.dhcp.pools).find(p => p.network && U.inSubnet(giaddr, p.network, p.mask));
    if (!pool) return null;
    const binds = srv.rt.dhcpBind;
    let b = binds.find(x => x.mac === mac && x.pool === pool.name);
    if (!b) {
      const base = U.net(pool.network, pool.mask), bc = U.bcast(pool.network, pool.mask);
      let ip = null;
      for (let n = base + 1; n < bc; n++) {
        const cand = U.n2ip(n);
        if (srv.dhcp.excluded.some(([a, z]) => n >= U.ip2n(a) && n <= U.ip2n(z || a))) continue;
        if (binds.find(x => x.ip === cand)) continue;
        if (this.ipInUse(cand, client)) continue;
        ip = cand; break;
      }
      if (!ip) return null;
      b = { ip, mac, pool: pool.name, t: Date.now(), lease: pool.lease ?? 1 };
      if (!ctx.dry) binds.push(b);
    }
    if (!ctx.dry) { srv.rt.dhcpStats.discover++; srv.rt.dhcpStats.request++; srv.rt.dhcpStats.offer++; srv.rt.dhcpStats.ack++; }
    return { ip: b.ip, mask: pool.mask, gw: pool.defaultRouter || '', dns: pool.dns || '', domain: pool.domain || '', server: srv };
  }
  srvAlloc(srv, giaddr, mac, ctx, client) {
    const pools = srv.services.dhcp.pools;
    const pool = giaddr ? pools.find(p => U.inSubnet(giaddr, p.start, p.mask)) : (pools.find(p => U.inSubnet(p.start, srv.host.ip, srv.host.mask)) || pools[0]);
    if (!pool) return null;
    srv.rt.dhcpBind = srv.rt.dhcpBind || [];
    let b = srv.rt.dhcpBind.find(x => x.mac === mac);
    if (!b) {
      let ip = null;
      for (let i = 0; i < (pool.max || 256); i++) {
        const cand = U.n2ip(U.ip2n(pool.start) + i);
        if (srv.rt.dhcpBind.find(x => x.ip === cand) || this.ipInUse(cand, client)) continue;
        ip = cand; break;
      }
      if (!ip) return null;
      b = { ip, mac };
      if (!ctx.dry) srv.rt.dhcpBind.push(b);
    }
    return { ip: b.ip, mask: pool.mask, gw: pool.gw || '', dns: pool.dns || '', server: srv };
  }

  /* tâches de fond : clients DHCP IOS (ip address dhcp) */
  tick() {
    for (const d of this.devices) {
      if (!M.isIos(d)) continue;
      for (const it of Object.values(d.intfs)) {
        if (!it.ipDhcp) continue;
        if (!this.isUp(d, it)) { if (it.ip) { it.ip = null; it.dhcpGw = null; this._cache.clear(); } continue; }
        if (it.ip) continue;
        const l = this.dhcpRequest(d, it, { dry: false });
        if (l) {
          it.ip = { addr: l.ip, mask: l.mask }; it.dhcpGw = l.gw || null;
          this._cache.clear(); this.version++;
          this.log(d, `%DHCP-6-ADDRESS_ASSIGN: Interface ${it.name} assigned DHCP address ${l.ip}, mask ${l.mask}, hostname ${d.hostname}`);
        }
      }
    }
  }

  /* =========================================================
   *  JOURNAL : messages %LINK, %LINEPROTO, %OSPF, %CDP
   * ========================================================= */
  snapshotState() {
    const s = { ifs: {}, adj: {}, native: {} };
    for (const d of this.devices) {
      if (!M.isIos(d)) continue;
      for (const it of Object.values(d.intfs)) {
        const st = this.state(d, it);
        s.ifs[d.id + '|' + it.name] = st.st + '/' + st.pr;
      }
    }
    const o = this.ospf();
    for (const [id, list] of Object.entries(o.nbrs)) for (const n of list) s.adj[id + '|' + n.intf + '|' + n.rid] = n;
    for (const l of this.links) {
      const A = this.dev(l.a.dev), B = this.dev(l.b.dev);
      if (!M.isSwitch(A) || !M.isSwitch(B)) continue;
      const ia = A.intfs[l.a.if], ib = B.intfs[l.b.if];
      if (!ia.switchport || !ib.switchport || !this.physUp(A, ia)) continue;
      if (this.opMode(A, ia) === 'trunk' && this.opMode(B, ib) === 'trunk' && ia.nativeVlan !== ib.nativeVlan && A.cdp && B.cdp)
        s.native[l.id] = { A, B, ia, ib };
    }
    s.errors = o.errors.map(e => e.A.dev.id + e.A.it.name + e.err + e.B.dev.id);
    s.errObjs = o.errors;
    return s;
  }
  logEvents() {
    const cur = this.snapshotState();
    const prev = this._prev;
    this._prev = cur;
    if (!prev) return;
    for (const [k, v] of Object.entries(cur.ifs)) {
      const old = prev.ifs[k];
      if (!old || old === v) continue;
      const [id, name] = k.split('|');
      const d = this.dev(id);
      const [ost, opr] = old.split('/'), [nst, npr] = v.split('/');
      if (ost !== nst) {
        if (nst === 'administratively down') this.log(d, `%LINK-5-CHANGED: Interface ${name}, changed state to administratively down`);
        else if (nst === 'up') this.log(d, `%LINK-${ost === 'administratively down' ? 5 : 3}-${ost === 'administratively down' ? 'CHANGED' : 'UPDOWN'}: Interface ${name}, changed state to up`);
        else this.log(d, ost === 'administratively down' ? `%LINK-5-CHANGED: Interface ${name}, changed state to down` : `%LINK-3-UPDOWN: Interface ${name}, changed state to down`);
      }
      if (opr !== npr) this.log(d, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${name}, changed state to ${npr}`);
      if (npr === 'down') for (const [mk, me] of Object.entries(d.rt.mac)) if (me.port === name) delete d.rt.mac[mk];
    }
    for (const [k, n] of Object.entries(cur.adj)) {
      if (!prev.adj[k]) this.log(this.dev(k.split('|')[0]), `%OSPF-5-ADJCHG: Process ${n.pid}, Nbr ${n.rid} on ${n.intf} from LOADING to FULL, Loading Done`);
    }
    for (const [k, n] of Object.entries(prev.adj)) {
      if (!cur.adj[k]) {
        const d = this.dev(k.split('|')[0]);
        if (d) this.log(d, `%OSPF-5-ADJCHG: Process ${n.pid}, Nbr ${n.rid} on ${n.intf} from FULL to DOWN, Neighbor Down: Interface down or detached`);
      }
    }
    for (const [k, m] of Object.entries(cur.native)) {
      if (prev.native[k]) continue;
      this.log(m.A, `%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on ${m.ia.name} (${m.ia.nativeVlan}), with ${m.B.hostname} ${m.ib.name} (${m.ib.nativeVlan}).`);
      this.log(m.B, `%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on ${m.ib.name} (${m.ib.nativeVlan}), with ${m.A.hostname} ${m.ia.name} (${m.ia.nativeVlan}).`);
    }
    cur.errObjs.forEach((e, i) => {
      if (prev.errors.includes(cur.errors[i])) return;
      if (e.err === 'area') this.log(e.B.dev, `%OSPF-4-ERRRCV: Received invalid packet: mismatched area ID from ${e.A.ip}, ${e.B.it.name}`);
      if (e.err === 'duprid') this.log(e.B.dev, `%OSPF-4-DUP_RTRID_NBR: OSPF detected duplicate router-id ${e.A.rid} from ${e.A.ip} on interface ${e.B.it.name}`);
    });
  }

  /* CDP : voisins directs */
  cdpNeighbors(dev) {
    const out = [];
    if (!dev.cdp) return out;
    for (const it of Object.values(dev.intfs)) {
      if (it.kind !== 'phys' || !this.physUp(dev, it) || it.noCdp) continue;
      const p = this.peer(dev, it.name);
      if (!M.isIos(p.dev) || !p.dev.cdp || p.it.noCdp) continue;
      out.push({ dev: p.dev, local: it, remote: p.it });
    }
    return out;
  }
  lldpNeighbors(dev) {
    if (!dev.lldp) return [];
    return this.cdpNeighbors({ ...dev, cdp: true }).filter(n => n.dev.lldp);
  }

  /* =========================================================
   *  SÉRIALISATION
   * ========================================================= */
  toJSON() {
    return { v: 1, devices: this.devices, links: this.links, ospfSeg: this.ospfSeg, secrets: this.secrets };
  }
  static fromJSON(o) {
    const n = new Net();
    n.devices = o.devices || [];
    for (const d of n.devices) { d.rt = Object.assign(M.newRuntime(), d.rt || {}); d.bootTime = Date.now(); }
    n.links = o.links || [];
    n.ospfSeg = o.ospfSeg || {};
    n.secrets = o.secrets || {};
    return n;
  }
}

if (typeof module !== 'undefined') module.exports = Net;
