/* ============================================================
 * ui.js — interface : topologie SVG, consoles, bureaux PC, labs
 * ============================================================ */
'use strict';

const $ = s => document.querySelector(s);
const SVGNS = 'http://www.w3.org/2000/svg';
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
function s(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- stockage local ---------- */
const STORE = {
  k: k => 'ccnasim:v1:' + k,
  get(k) { try { return JSON.parse(localStorage.getItem(this.k(k))); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(this.k(k), JSON.stringify(v)); } catch (e) { /* quota / file:// */ } },
  del(k) { try { localStorage.removeItem(this.k(k)); } catch (e) { } }
};

const UI = {
  net: null, lab: null, state: null,
  terms: {},          // devId -> { tab, pane, ... }
  active: null,       // devId de l'onglet affiché
  logs: {},           // devId -> lignes reçues console fermée
  tool: null,         // null | 'cable' | 'delete'
  cable: null,        // { dev, port } premier bout
  drag: null, mouse: null, lastClick: null,
  view: { x: 0, y: 0, w: 900, h: 600 }
};

function toast(msg, bad) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 3200);
}

/* =================================================================
 *                         TERMINAL
 * ================================================================= */
class Terminal {
  constructor(parent) {
    this.root = h('div', { class: 'term' });
    this.out = h('pre');
    this.pr = h('span', { class: 'prompt' });
    this.inp = h('input', { spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off' });
    this.line = h('div', { class: 'line' }, this.pr, this.inp);
    this.root.append(this.out, this.line);
    parent.appendChild(this.root);
    this.shell = null; this.queue = []; this.proc = false; this.hist = []; this.hi = 0;
    this.root.addEventListener('mouseup', () => { if (!String(window.getSelection())) this.focus(); });
    this.inp.addEventListener('keydown', e => this.key(e));
    this.inp.addEventListener('paste', e => this.paste(e));
    this.inp.addEventListener('input', () => {   // "?" inséré sans keydown (IME, saisie automatisée)
      const v = this.inp.value, sh = this.shell;
      if (!sh || sh.hidden || this.proc || !v.endsWith('?') || this.inp.selectionStart !== v.length) return;
      const r = sh.helpFor ? sh.helpFor(v.slice(0, -1)) : null;
      if (!r) return;
      this.inp.value = v.slice(0, -1);
      this.write(sh.prompt + v + '\n' + r.join('\n') + '\n'); this.refresh();
    });
  }
  focus() { this.inp.focus({ preventScroll: true }); }
  atBottom() { const r = this.root; return r.scrollHeight - r.scrollTop - r.clientHeight < 40; }
  scroll() { this.root.scrollTop = this.root.scrollHeight; }
  write(t) {
    t = String(t);
    const i = t.lastIndexOf('\x1bCLS');
    if (i >= 0) { this.out.textContent = ''; t = t.slice(i + 4); }
    if (t) this.out.appendChild(document.createTextNode(t));
    if (this.out.childNodes.length > 4000) { const txt = this.out.textContent; this.out.textContent = txt.slice(-120000); }
    this.scroll();
  }
  log(line) {
    const txt = this.out.textContent;
    const pre = txt && !txt.endsWith('\n') ? '\n' : '';
    this.out.appendChild(h('span', { class: 'log' }, pre + line + '\n'));
    this.scroll();
  }
  refresh() {
    const sh = this.shell;
    const busy = this.proc || (sh && sh.busy);
    this.pr.textContent = !sh || busy ? '' : sh.prompt;
    this.inp.classList.toggle('hidden', !!(sh && sh.hidden));
    this.line.classList.toggle('busy', !!busy);
    this.scroll();
  }
  async submit(line) {
    if (this.proc) { this.queue.push(line); return; }
    this.proc = true;
    let l = line;
    try {
      while (l !== undefined) {
        const sh = this.shell;
        if (!sh) break;
        const hidden = sh.hidden;
        this.write(sh.prompt + (hidden ? '' : l) + '\n');
        this.pr.textContent = '';
        this.line.classList.add('busy');
        await sh.input(l);
        l = this.queue.shift();
      }
    } finally {
      this.proc = false;
      this.refresh();
    }
  }
  key(e) {
    const sh = this.shell; if (!sh) return;
    const v = this.inp.value;
    if (e.key === 'Enter') {
      e.preventDefault();
      this.inp.value = '';
      if (!sh.hidden && v.trim()) { this.hist.push(v); if (this.hist.length > 100) this.hist.shift(); }
      this.hi = this.hist.length;
      this.submit(v);
    } else if (e.key === '?' && !sh.hidden && !this.proc) {
      const r = sh.helpFor ? sh.helpFor(v) : null;
      if (r) { e.preventDefault(); this.write(sh.prompt + v + '?\n' + r.join('\n') + '\n'); this.refresh(); }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (sh.hidden || this.proc) return;
      const c = sh.complete ? sh.complete(v) : null;
      if (c) this.inp.value = c;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (this.hi > 0) { this.hi--; this.inp.value = this.hist[this.hi] || ''; }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (this.hi < this.hist.length) { this.hi++; this.inp.value = this.hist[this.hi] || ''; }
    } else if (e.ctrlKey && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      if (this.proc) return;
      const p = sh.prompt;
      this.write(p + v);
      const ok = sh.ctrlZ();
      if (!ok) this.write('\n');
      this.inp.value = '';
      this.refresh();
    } else if (e.ctrlKey && (e.key === 'c' || e.key === 'C' || e.key === '6' || e.key === '^')) {
      if (String(window.getSelection()) && e.key.toLowerCase() === 'c') return; // copier
      e.preventDefault();
      this.queue = [];
      if (!this.proc) this.write(sh.prompt + v + '^C\n');
      sh.ctrlC();
      this.inp.value = '';
      this.refresh();
    } else if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) {
      e.preventDefault(); this.out.textContent = '';
    }
  }
  paste(e) {
    const t = (e.clipboardData || window.clipboardData).getData('text');
    if (!/\n/.test(t)) return;
    e.preventDefault();
    const lines = (this.inp.value + t).replace(/\r/g, '').split('\n');
    const last = lines.pop();
    this.inp.value = last;
    for (const l of lines) this.submit(l);
  }
}

/* =================================================================
 *                 ONGLETS : CONSOLES & BUREAUX
 * ================================================================= */
function openDevice(dev, sub) {
  let T = UI.terms[dev.id];
  if (!T) T = UI.terms[dev.id] = M.isIos(dev) ? makeIosTab(dev) : makeHostTab(dev);
  activate(dev.id);
  if (sub && T.show) T.show(sub);
  return T;
}
function makeTab(dev) {
  const tab = h('div', { class: 'tab', title: dev.model },
    h('span', { class: 'nm' }, icon(dev) + ' ' + dev.label), h('span', { class: 'badge', hidden: true }),
    h('span', { class: 'x', title: 'Fermer', onclick: e => { e.stopPropagation(); closeTab(dev.id); } }, '✕'));
  tab.addEventListener('click', () => activate(dev.id));
  const empty = $('#tabs .empty'); if (empty) empty.remove();
  $('#tabs').appendChild(tab);
  const pane = h('div', { class: 'pane' });
  $('#tabBody').appendChild(pane);
  return { dev, tab, pane, unread: 0 };
}
function icon(d) { return { router: '🛜', switch: '🔀', l3switch: '🧱', pc: '🖥️', server: '🗄️' }[d.type] || ''; }

function makeIosTab(dev) {
  const T = makeTab(dev);
  const term = new Terminal(T.pane);
  T.term = term;
  const bar = h('div', { class: 'termbar' },
    h('span', {}, 'Console ' + dev.model + ' — '), h('code', {}, '?'), ' aide · ', h('code', {}, 'Tab'), ' compléter · ',
    h('code', {}, '↑↓'), ' historique · ', h('code', {}, 'Ctrl+Z'), ' fin config · ', h('code', {}, 'Ctrl+C'), ' interrompre',
    h('span', { class: 'spacer' }),
    h('button', { class: 'btn small', title: 'Effacer l\'écran (Ctrl+L)', onclick: () => { term.out.textContent = ''; term.focus(); } }, 'Effacer'));
  T.pane.appendChild(bar);
  const sess = new Session(UI.net, dev, { via: 'con', write: t => term.write(t) });
  term.shell = sess;
  const buf = UI.logs[dev.id];
  if (buf && buf.length) { for (const l of buf.slice(-40)) term.log(l); }
  delete UI.logs[dev.id];
  term.proc = true; term.refresh();
  sess.start().then(() => { term.proc = false; term.refresh(); });
  T.focus = () => term.focus();
  return T;
}

function makeHostTab(dev) {
  const T = makeTab(dev);
  const desk = h('div', { class: 'desk' });
  const tabs = h('div', { class: 'subtabs' });
  const body = h('div', { class: 'subbody' });
  desk.append(tabs, body);
  T.pane.appendChild(desk);
  const subs = [['ip', '⚙️ Configuration IP'], ['cmd', '⌨️ Invite de commandes']];
  if (dev.type === 'server') subs.push(['svc', '🧰 Services']);
  const views = {};
  T.show = name => {
    for (const b of tabs.children) b.classList.toggle('on', b.dataset.k === name);
    for (const [k, v] of Object.entries(views)) v.style.display = k === name ? 'flex' : 'none';
    T.cur = name;
    if (name === 'cmd') { if (!T.term) makeHostCmd(); T.term.focus(); }
    if (name === 'ip') T.updateIp();
    if (name === 'svc') T.renderSvc();
  };
  for (const [k, t] of subs) {
    tabs.appendChild(h('div', { class: 'subtab', 'data-k': k, onclick: () => T.show(k) }, t));
    views[k] = h('div', { style: 'display:none;flex-direction:column;flex:1;min-height:0' });
    body.appendChild(views[k]);
  }
  /* --- invite de commandes --- */
  const makeHostCmd = () => {
    const term = new Terminal(views.cmd);
    T.term = term;
    const sh = new HostShell(UI.net, dev, { write: t => term.write(t) });
    term.shell = sh;
    sh.start().then(() => term.refresh());
  };
  /* --- configuration IP --- */
  const it = dev.intfs.FastEthernet0;
  const f = {};
  const inp = (k, ph) => (f[k] = h('input', { type: 'text', placeholder: ph || '', spellcheck: 'false' }));
  const rD = h('input', { type: 'radio', name: 'm' + dev.id, onchange: () => setMode(true) });
  const rS = h('input', { type: 'radio', name: 'm' + dev.id, onchange: () => setMode(false) });
  const msg = h('div', { class: 'msg' });
  const form = h('div', { class: 'form' },
    h('label', {}, 'Nom'), inp('name'),
    h('label', {}, 'Mode'), h('div', { class: 'radios' }, h('label', {}, rD, ' DHCP'), h('label', {}, rS, ' Statique')),
    h('label', {}, 'Adresse IPv4'), inp('ip', 'ex. 192.168.1.10'),
    h('label', {}, 'Masque de sous-réseau'), inp('mask', 'ex. 255.255.255.0'),
    h('label', {}, 'Passerelle par défaut'), inp('gw', 'ex. 192.168.1.1'),
    h('label', {}, 'Serveur DNS'), inp('dns', 'optionnel'),
    h('label', {}, 'Adresse MAC (Fa0)'), inp('mac', 'xxxx.xxxx.xxxx'),
    h('label', {}, ''), h('div', { class: 'btnrow' },
      h('button', { class: 'btn primary', onclick: () => apply() }, 'Appliquer'),
      h('button', { class: 'btn', onclick: () => renew() }, 'Renouveler DHCP'),
      h('button', { class: 'btn', onclick: () => T.show('cmd') }, 'Invite de commandes →')),
    msg);
  views.ip.appendChild(form);
  f.ip.addEventListener('blur', () => {
    if (!f.mask.value.trim() && U.isIp(f.ip.value.trim())) {
      const a = +f.ip.value.split('.')[0];
      f.mask.value = a < 128 ? '255.0.0.0' : a < 192 ? '255.255.0.0' : '255.255.255.0';
    }
  });
  for (const k of ['ip', 'mask', 'gw', 'dns', 'name', 'mac']) f[k].addEventListener('keydown', e => { if (e.key === 'Enter') apply(); });
  const setMsg = (t, cls) => { msg.textContent = t; msg.className = 'msg ' + (cls || ''); };
  const setMode = dhcp => {
    for (const k of ['ip', 'mask', 'gw', 'dns']) f[k].disabled = dhcp;
    if (dhcp) renew();
  };
  const renew = () => {
    dev.host.dhcp = true; rD.checked = true;
    for (const k of ['ip', 'mask', 'gw', 'dns']) f[k].disabled = true;
    setMsg('Requête DHCP en cours…');
    setTimeout(() => {
      const ok = HOST.dhcp(UI.net, dev);
      T.updateIp(true);
      if (ok) setMsg('Requête DHCP réussie : ' + dev.host.ip + ' / ' + dev.host.mask, 'ok');
      else setMsg('Échec de la requête DHCP — adresse APIPA ' + dev.host.ip + ' attribuée. Vérifiez le serveur DHCP / relais (ip helper-address).', 'bad');
    }, 450);
  };
  const apply = () => {
    const n = f.name.value.trim();
    if (n && n !== dev.label) {
      if (UI.net.devices.some(d => d !== dev && d.label.toLowerCase() === n.toLowerCase())) return setMsg('Ce nom est déjà utilisé.', 'bad');
      dev.label = n; dev.hostname = n; T.tab.querySelector('.nm').textContent = icon(dev) + ' ' + n;
    }
    let mac = f.mac.value.trim().toLowerCase().replace(/[^0-9a-f]/g, '');
    if (mac.length !== 12) return setMsg('Adresse MAC invalide (12 chiffres hexadécimaux).', 'bad');
    mac = mac.slice(0, 4) + '.' + mac.slice(4, 8) + '.' + mac.slice(8);
    if (mac !== it.mac) {
      if (UI.net.devices.some(d => Object.values(d.intfs).some(i => i !== it && i.mac === mac))) return setMsg('Cette MAC est déjà utilisée sur le réseau.', 'bad');
      it.mac = mac;
      for (const d of UI.net.devices) if (d.rt && d.rt.arp) for (const [k, a] of Object.entries(d.rt.arp)) if (a && a.dev === dev.id) delete d.rt.arp[k];
    }
    if (rD.checked) { UI.net.changed(); return setMsg('Mode DHCP.', 'ok'); }
    const ip = f.ip.value.trim(), mask = f.mask.value.trim(), gw = f.gw.value.trim(), dns = f.dns.value.trim();
    if (ip && !mask) return setMsg('Masque requis.', 'bad');
    const err = HOST.validate(ip, mask, gw);
    if (err && !/^Attention/.test(err)) return setMsg(err, 'bad');
    if (dns && !U.isIp(dns)) return setMsg('Serveur DNS invalide.', 'bad');
    Object.assign(dev.host, { dhcp: false, ip, mask, gw, dns, apipa: false });
    UI.net.changed();
    setMsg(err ? '⚠️ ' + err + ' (appliqué quand même)' : 'Configuration appliquée.', err ? 'warn' : 'ok');
  };
  T.updateIp = force => {
    const hst = dev.host;
    const set = (k, v) => { if (force || document.activeElement !== f[k]) f[k].value = v || ''; };
    set('name', dev.label); set('ip', hst.ip); set('mask', hst.mask); set('gw', hst.gw); set('dns', hst.dns); set('mac', it.mac);
    rD.checked = !!hst.dhcp; rS.checked = !hst.dhcp;
    for (const k of ['ip', 'mask', 'gw', 'dns']) f[k].disabled = !!hst.dhcp;
  };
  /* --- services (serveur) --- */
  T.renderSvc = () => {
    if (!views.svc) return;
    const sv = dev.services;
    const v = views.svc; v.innerHTML = '';
    const box = h('div', { class: 'svc' });
    const tog = (lbl, o, after) => h('label', { style: 'display:block;margin:4px 0' },
      h('input', { type: 'checkbox', checked: o.on, onchange: e => { o.on = e.target.checked; UI.net.changed(); if (after) after(); } }), ' ' + lbl);
    box.append(h('h4', {}, 'HTTP / FTP'), tog('Service HTTP (port 80)', sv.http), tog('Service FTP (port 21)', sv.ftp));
    // DHCP
    box.append(h('h4', {}, 'DHCP'), tog('Service DHCP activé', sv.dhcp));
    const cols = [['name', 'Nom du pool'], ['gw', 'Passerelle'], ['dns', 'DNS'], ['start', 'IP de début'], ['mask', 'Masque'], ['max', 'Max']];
    const tb = h('table', {}, h('tr', {}, cols.map(c => h('th', {}, c[1])), h('th', {}, '')));
    sv.dhcp.pools.forEach((p, i) => {
      tb.appendChild(h('tr', {}, cols.map(([k]) => h('td', {}, h('input', { value: p[k] ?? '', style: k === 'max' ? 'width:50px' : '', onchange: e => { p[k] = k === 'max' ? (+e.target.value || 0) : e.target.value.trim(); UI.net.changed(); } }))),
        h('td', {}, h('button', { class: 'btn small danger', onclick: () => { sv.dhcp.pools.splice(i, 1); UI.net.changed(); T.renderSvc(); } }, '✕'))));
    });
    box.append(tb, h('div', { class: 'btnrow' }, h('button', { class: 'btn small', onclick: () => { sv.dhcp.pools.push({ name: 'pool' + (sv.dhcp.pools.length + 1), gw: '', dns: '', start: '', mask: '255.255.255.0', max: 50 }); T.renderSvc(); } }, '+ Ajouter un pool')),
      h('div', { class: 'mut' }, 'Un pool est choisi selon le giaddr du relais (ip helper-address) ou le réseau local du serveur.'));
    // DNS
    box.append(h('h4', {}, 'DNS'), tog('Service DNS activé', sv.dns));
    const tb2 = h('table', {}, h('tr', {}, h('th', {}, 'Nom'), h('th', {}, 'Adresse (A)'), h('th', {}, '')));
    sv.dns.records.forEach((r, i) => {
      tb2.appendChild(h('tr', {},
        h('td', {}, h('input', { value: r.name, style: 'width:180px', onchange: e => { r.name = e.target.value.trim(); UI.net.changed(); } })),
        h('td', {}, h('input', { value: r.ip, onchange: e => { r.ip = e.target.value.trim(); UI.net.changed(); } })),
        h('td', {}, h('button', { class: 'btn small danger', onclick: () => { sv.dns.records.splice(i, 1); UI.net.changed(); T.renderSvc(); } }, '✕'))));
    });
    box.append(tb2, h('div', { class: 'btnrow' }, h('button', { class: 'btn small', onclick: () => { sv.dns.records.push({ name: 'www.exemple.com', ip: '' }); T.renderSvc(); } }, '+ Ajouter un enregistrement')));
    v.appendChild(box);
  };
  T.focus = () => { if (T.cur === 'cmd' && T.term) T.term.focus(); };
  T.update = () => { if (T.cur === 'ip') T.updateIp(); };
  T.show('ip');
  return T;
}

function activate(id) {
  UI.active = id;
  for (const [k, T] of Object.entries(UI.terms)) {
    const on = k === id;
    T.tab.classList.toggle('on', on); T.pane.classList.toggle('on', on);
    if (on) { T.unread = 0; const b = T.tab.querySelector('.badge'); b.hidden = true; }
  }
  const T = UI.terms[id];
  if (T) { T.tab.scrollIntoView({ block: 'nearest', inline: 'nearest' }); setTimeout(() => T.focus && T.focus(), 0); if (T.term) T.term.scroll(); }
  draw();
}
function closeTab(id) {
  const T = UI.terms[id];
  if (!T) return;
  T.tab.remove(); T.pane.remove();
  delete UI.terms[id];
  if (UI.active === id) { const k = Object.keys(UI.terms); UI.active = null; if (k.length) activate(k[k.length - 1]); }
  if (!Object.keys(UI.terms).length) $('#tabs').appendChild(h('span', { class: 'empty' }, 'Double-cliquez sur un équipement pour ouvrir sa console (IOS) ou son bureau (PC/serveur).'));
  draw();
}
function closeAllTabs() { for (const id of Object.keys(UI.terms)) closeTab(id); UI.logs = {}; }

function onLog(dev, line) {
  if (!dev) return;
  const T = UI.terms[dev.id];
  if (T && T.term && M.isIos(dev)) {
    T.term.log(line);
    if (UI.active !== dev.id) { T.unread++; const b = T.tab.querySelector('.badge'); b.textContent = T.unread; b.hidden = false; }
  } else {
    (UI.logs[dev.id] = UI.logs[dev.id] || []).push(line);
    if (UI.logs[dev.id].length > 100) UI.logs[dev.id].shift();
  }
}

/* =================================================================
 *                         TOPOLOGIE
 * ================================================================= */
const COLORS = { router: '#2f6db5', switch: '#1f8a70', l3switch: '#7a4fb3', pc: '#46607a', server: '#5b5f86' };
function fitView() {
  const ds = UI.net ? UI.net.devices : [];
  if (!ds.length) { UI.view = { x: 0, y: 0, w: 900, h: 600 }; return applyView(); }
  let x0 = Math.min(...ds.map(d => d.x)) - 90, x1 = Math.max(...ds.map(d => d.x)) + 90;
  let y0 = Math.min(...ds.map(d => d.y)) - 60, y1 = Math.max(...ds.map(d => d.y)) + 80;
  const w = Math.max(x1 - x0, 600), hh = Math.max(y1 - y0, 380);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  UI.view = { x: cx - w / 2, y: cy - hh / 2, w, h: hh };
  applyView();
}
function applyView() { const v = UI.view; $('#topo').setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); }
function toSvg(e) {
  const svgEl = $('#topo');
  const pt = svgEl.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  return pt.matrixTransform(svgEl.getScreenCTM().inverse());
}

let _raf = 0;
function render() { if (_raf) return; _raf = requestAnimationFrame(() => { _raf = 0; draw(); }); }

function endState(dev, it) {
  const st = UI.net.state(dev, it);
  if (st.err) return ['err', 'err-disabled'];
  if (st.pr === 'up') return ['up', 'up/up'];
  return ['down', st.st + '/' + st.pr];
}
function portTip(dev, it) {
  const n = UI.net;
  const [, txt] = endState(dev, it);
  let t = `${dev.label} ${it.name} : ${txt}`;
  if (M.isSwitch(dev) && it.switchport) {
    const m = n.opMode(dev, it);
    t += m === 'trunk' ? ` — trunk (natif ${it.nativeVlan})` : ` — access VLAN ${it.accessVlan}`;
  } else if (it.ip) t += ` — ${it.ip.addr}/${U.maskLen(it.ip.mask)}`;
  else if (M.isHost(dev) && dev.host.ip) t += ` — ${dev.host.ip}`;
  return t;
}

function draw() {
  const svgEl = $('#topo');
  const n = UI.net; if (!n) return;
  svgEl.textContent = '';
  svgEl.classList.toggle('cable', UI.tool === 'cable');
  svgEl.classList.toggle('delete', UI.tool === 'delete');
  svgEl.classList.toggle('noports', !$('#chkPorts').checked);
  const gl = s('g', {}, svgEl), gd = s('g', {}, svgEl);
  for (const l of n.links) {
    const A = n.dev(l.a.dev), B = n.dev(l.b.dev);
    if (!A || !B) continue;
    const ia = A.intfs[l.a.if], ib = B.intfs[l.b.if];
    const g = s('g', { class: 'link', 'data-id': l.id }, gl);
    const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    s('line', { class: 'wire', x1: A.x, y1: A.y, x2: B.x, y2: B.y }, g);
    s('line', { class: 'hit', x1: A.x, y1: A.y, x2: B.x, y2: B.y }, g);
    s('title', {}, g).textContent = `${A.label} ${M.short(ia.name)} ↔ ${B.label} ${M.short(ib.name)}`;
    const dd = Math.min(36, len / 3), dl = Math.min(58, len / 2.2);
    for (const [D, I, sg] of [[A, ia, 1], [B, ib, -1]]) {
      const bx = sg === 1 ? A.x : B.x, by = sg === 1 ? A.y : B.y;
      const [cls] = endState(D, I);
      const c = s('circle', { class: 'dot ' + cls, r: 5, cx: bx + ux * dd * sg, cy: by + uy * dd * sg }, g);
      s('title', {}, c).textContent = portTip(D, I);
      s('text', { class: 'port', x: bx + ux * dl * sg - uy * 10, y: by + uy * dl * sg + ux * 10 }, g).textContent = M.short(I.name);
    }
  }
  if (UI.tool === 'cable' && UI.cable && UI.mouse) {
    const A = UI.cable.dev;
    s('line', { class: 'rubber', x1: A.x, y1: A.y, x2: UI.mouse.x, y2: UI.mouse.y }, gl);
  }
  for (const d of n.devices) {
    const g = s('g', { class: 'dev' + ((UI.cable && UI.cable.dev === d) || UI.active === d.id ? ' sel' : ''), 'data-id': d.id, transform: `translate(${d.x},${d.y})` }, gd);
    devShape(g, d);
    s('text', { class: 'lbl', y: 42 }, g).textContent = d.label;
    let sub = '';
    if (M.isHost(d)) sub = d.host.ip ? d.host.ip + (d.host.dhcp ? ' (DHCP)' : '') : (d.host.dhcp ? 'DHCP…' : 'pas d\'IP');
    else sub = d.hostname !== d.label ? 'hostname : ' + d.hostname : d.model;
    s('text', { class: 'sub', y: 55 }, g).textContent = sub;
    s('title', {}, g).textContent = `${d.label} — ${d.model}\nDouble-clic : ${M.isIos(d) ? 'console CLI' : 'bureau'} · clic droit : menu`;
  }
}
function devShape(g, d) {
  const col = COLORS[d.type];
  if (d.type === 'router') {
    s('circle', { class: 'devbox', r: 25, fill: col, stroke: '#ffffff40', 'stroke-width': 1.5 }, g);
    s('ellipse', { rx: 25, ry: 8, cy: -4, fill: '#ffffff18' }, g);
    for (const a of [0, 90, 180, 270]) {
      const p = s('path', { d: 'M 6 0 L 16 0 M 12 -4 L 16 0 L 12 4', stroke: '#fff', 'stroke-width': 2.2, fill: 'none', 'stroke-linecap': 'round', transform: `rotate(${a + 45})` }, g);
      p.style.pointerEvents = 'none';
    }
  } else if (d.type === 'switch' || d.type === 'l3switch') {
    s('rect', { class: 'devbox', x: -32, y: -18, width: 64, height: 36, rx: 6, fill: col, stroke: '#ffffff40', 'stroke-width': 1.5 }, g);
    const p = s('path', { d: 'M -16 -6 L 14 -6 M 9 -10 L 14 -6 L 9 -2 M 16 6 L -14 6 M -9 2 L -14 6 L -9 10', stroke: '#fff', 'stroke-width': 2.2, fill: 'none', 'stroke-linecap': 'round' }, g);
    p.style.pointerEvents = 'none';
    if (d.type === 'l3switch') { const t = s('text', { x: 24, y: -8, fill: '#ffd479', 'font-size': 10, 'font-weight': 700, 'text-anchor': 'middle' }, g); t.textContent = 'L3'; }
  } else if (d.type === 'pc') {
    s('rect', { class: 'devbox', x: -24, y: -22, width: 48, height: 32, rx: 4, fill: col, stroke: '#ffffff40', 'stroke-width': 1.5 }, g);
    s('rect', { x: -19, y: -18, width: 38, height: 24, rx: 2, fill: '#9fd3ff33' }, g);
    s('rect', { x: -5, y: 10, width: 10, height: 6, fill: col }, g);
    s('rect', { x: -14, y: 16, width: 28, height: 4, rx: 2, fill: col }, g);
  } else {
    s('rect', { class: 'devbox', x: -18, y: -26, width: 36, height: 52, rx: 4, fill: col, stroke: '#ffffff40', 'stroke-width': 1.5 }, g);
    for (const y of [-18, -10, -2]) s('rect', { x: -12, y, width: 24, height: 4, rx: 1, fill: '#ffffff40' }, g);
    s('circle', { cx: 0, cy: 14, r: 3, fill: '#2ecc71' }, g);
  }
}

/* ---------- interactions topologie ---------- */
function hidePopups() { $('#portMenu').hidden = true; $('#ctxMenu').hidden = true; }
function popupAt(el, e) {
  const wr = $('#topoWrap').getBoundingClientRect();
  el.hidden = false;
  const w = el.offsetWidth, hh = el.offsetHeight;
  el.style.left = Math.max(4, Math.min(e.clientX - wr.left + 8, wr.width - w - 6)) + 'px';
  el.style.top = Math.max(4, Math.min(e.clientY - wr.top + 8, wr.height - hh - 6)) + 'px';
}
function portMenu(dev, e, cb) {
  const pm = $('#portMenu');
  pm.innerHTML = '';
  pm.appendChild(h('div', { class: 'ttl' }, `${dev.label} — choisissez un port`));
  const grid = h('div', { class: 'grid' });
  for (const it of M.sortedIntfs(dev)) {
    if (it.kind !== 'phys') continue;
    const p = UI.net.peer(dev, it.name);
    const item = h('div', { class: 'it' + (p ? ' used' : ''), title: p ? `utilisé → ${p.dev.label} ${M.short(p.it.name)}` : it.name },
      M.short(it.name) + (p ? ' ✕' : ''));
    if (!p) item.addEventListener('click', ev => { ev.stopPropagation(); pm.hidden = true; cb(it.name); });
    grid.appendChild(item);
  }
  pm.appendChild(grid);
  popupAt(pm, e);
}
function setTool(t) {
  UI.tool = UI.tool === t ? null : t;
  UI.cable = null;
  $('#toolCable').classList.toggle('on', UI.tool === 'cable');
  $('#toolDelete').classList.toggle('on', UI.tool === 'delete');
  $('#hint').textContent = UI.tool === 'cable' ? 'Câble : cliquez sur le 1er équipement (Échap pour terminer)' :
    UI.tool === 'delete' ? 'Suppression : cliquez sur un équipement ou un câble (Échap pour terminer)' : '';
  hidePopups(); draw();
}
function cableClick(d, e) {
  if (!UI.cable) {
    portMenu(d, e, port => {
      UI.cable = { dev: d, port };
      $('#hint').textContent = `Câble depuis ${d.label} ${M.short(port)} : cliquez sur le 2ᵉ équipement`;
      draw();
    });
  } else {
    if (UI.cable.dev === d) { toast('Choisissez un autre équipement.', true); return; }
    portMenu(d, e, port => {
      try {
        UI.net.connect(UI.cable.dev, UI.cable.port, d, port);
        toast(`Câble posé : ${UI.cable.dev.label} ${M.short(UI.cable.port)} ↔ ${d.label} ${M.short(port)}`);
      } catch (err) { toast(err.message, true); }
      UI.cable = null;
      $('#hint').textContent = 'Câble : cliquez sur le 1er équipement (Échap pour terminer)';
      draw();
    });
  }
}
function deleteDevice(d) {
  if (!confirm(`Supprimer ${d.label} et ses câbles ?`)) return;
  closeTab(d.id);
  UI.net.removeDevice(d);
}
function renameDevice(d) {
  const n = prompt('Nouveau nom affiché (étiquette) :', d.label);
  if (!n || !n.trim() || n.trim() === d.label) return;
  const v = n.trim();
  if (UI.net.devices.some(x => x !== d && x.label.toLowerCase() === v.toLowerCase())) return toast('Nom déjà utilisé', true);
  d.label = v;
  if (M.isHost(d)) d.hostname = v;
  const T = UI.terms[d.id]; if (T) T.tab.querySelector('.nm').textContent = icon(d) + ' ' + v;
  UI.net.changed();
}
function ctxMenu(e, items) {
  const m = $('#ctxMenu');
  m.innerHTML = '';
  for (const [t, fn] of items) m.appendChild(h('div', { class: 'it menu', onclick: () => { m.hidden = true; fn(); } }, t));
  popupAt(m, e);
}
function addDevice(type) {
  const pre = { router: 'R', switch: 'SW', l3switch: 'DSW', pc: 'PC', server: 'SRV' }[type];
  let i = 1;
  while (UI.net.devices.some(d => d.label.toLowerCase() === (pre + i).toLowerCase())) i++;
  const v = UI.view;
  const d = UI.net.addDevice(type, pre + i, Math.round(v.x + v.w / 2 + (Math.random() - .5) * 160), Math.round(v.y + v.h / 2 + (Math.random() - .5) * 100));
  toast(`${d.label} ajouté (${d.model}) — déplacez-le, puis câblez-le.`);
}

function bindTopo() {
  const svgEl = $('#topo');
  svgEl.addEventListener('pointerdown', e => {
    hidePopups();
    if (e.button !== 0) return;
    const g = e.target.closest('.dev'), lk = e.target.closest('.link');
    if (g) {
      const d = UI.net.dev(g.dataset.id);
      if (UI.tool === 'cable') { cableClick(d, e); return; }
      if (UI.tool === 'delete') { deleteDevice(d); return; }
      const p = toSvg(e);
      UI.drag = { d, dx: p.x - d.x, dy: p.y - d.y, moved: false, sx: e.clientX, sy: e.clientY };
      svgEl.setPointerCapture(e.pointerId);
    } else if (lk && UI.tool === 'delete') {
      const l = UI.net.links.find(x => x.id === lk.dataset.id);
      if (l) UI.net.disconnect(l);
    }
  });
  svgEl.addEventListener('pointermove', e => {
    const D = UI.drag;
    if (D) {
      if (!D.moved && Math.hypot(e.clientX - D.sx, e.clientY - D.sy) < 4) return;
      D.moved = true;
      const p = toSvg(e);
      D.d.x = Math.round(p.x - D.dx); D.d.y = Math.round(p.y - D.dy);
      draw();
    } else if (UI.tool === 'cable' && UI.cable) { UI.mouse = toSvg(e); draw(); }
  });
  svgEl.addEventListener('pointerup', e => {
    const D = UI.drag; UI.drag = null;
    if (!D) return;
    if (D.moved) { scheduleSave(); return; }
    const now = Date.now(), lc = UI.lastClick;
    if (lc && lc.id === D.d.id && now - lc.t < 400) { UI.lastClick = null; openDevice(D.d); }
    else UI.lastClick = { id: D.d.id, t: now };
  });
  svgEl.addEventListener('contextmenu', e => {
    e.preventDefault();
    const g = e.target.closest('.dev'), lk = e.target.closest('.link');
    if (g) {
      const d = UI.net.dev(g.dataset.id);
      const items = [[M.isIos(d) ? '⌨️ Ouvrir la console' : '🖥️ Ouvrir le bureau', () => openDevice(d)]];
      if (M.isHost(d)) items.push(['⌨️ Invite de commandes', () => openDevice(d, 'cmd')]);
      items.push(['✏️ Renommer', () => renameDevice(d)], ['🔌 Câbler depuis cet équipement', () => { if (UI.tool !== 'cable') setTool('cable'); cableClick(d, e); }], ['🗑️ Supprimer', () => deleteDevice(d)]);
      ctxMenu(e, items);
    } else if (lk) {
      const l = UI.net.links.find(x => x.id === lk.dataset.id);
      if (l) ctxMenu(e, [['✂️ Débrancher ce câble', () => UI.net.disconnect(l)]]);
    }
  });
  window.addEventListener('resize', () => draw());
}

/* =================================================================
 *                    LABS : chargement & suivi
 * ================================================================= */
function attachNet(net) {
  UI.net = net;
  net.onLog = onLog;
  net.onChange = () => {
    render(); scheduleCheck(); scheduleSave();
    const T = UI.terms[UI.active]; if (T && T.update) T.update();
  };
}

async function loadLab(id, opts) {
  opts = opts || {};
  const lab = LABS.find(l => l.id === id) || LABS[0];
  closeAllTabs(); setTool(null);
  UI.lab = lab;
  $('#labPanel').innerHTML = '<p class="mut">Construction de la topologie…</p>';
  $('#labTitle').innerHTML = `<b>Lab ${esc(lab.id)}</b> — ${esc(lab.title)}`;
  let net = null, state = null;
  const saved = opts.fresh ? null : STORE.get('lab:' + lab.id);
  if (saved && saved.net) {
    try { net = Net.fromJSON(saved.net); state = saved.state || {}; } catch (e) { console.error(e); net = null; }
  }
  if (!net) {
    net = new Net();
    state = { fault: opts.fault || null };
    net._batch = true;
    try { await lab.build(net, state); }
    catch (e) { console.error(e); toast('Erreur lors de la construction : ' + e.message, true); }
    net._batch = false;
    state.fresh = true;
  }
  state.manual = state.manual || {}; state.quiz = state.quiz || {}; state.hints = state.hints || {}; state.done = state.done || {};
  net._prev = null; net.changed();
  UI.state = state;
  attachNet(net);
  if (state.fresh) {   // tâches déjà vraies au départ : non mémorisées
    state.init = {};
    (lab.tasks || []).forEach((t, i) => { if (!t.manual && safe(() => t.c(net, state))) state.init[i] = true; });
    delete state.fresh;
  }
  STORE.set('last', lab.id);
  renderLab();
  fitView(); draw();
  checkTasks();
  save();
}
function safe(fn) { try { return !!fn(); } catch (e) { return false; } }

let _chk = 0, _sav = 0;
function scheduleCheck() { clearTimeout(_chk); _chk = setTimeout(checkTasks, 250); }
function scheduleSave() { clearTimeout(_sav); _sav = setTimeout(save, 800); }
function save() {
  if (!UI.net || !UI.lab) return;
  STORE.set('lab:' + UI.lab.id, { net: UI.net.toJSON(), state: UI.state, t: Date.now() });
}

function taskStatus() {
  const lab = UI.lab, st = UI.state, n = UI.net;
  return (lab.tasks || []).map((t, i) => {
    if (t.manual) return st.manual[i] ? 'done' : 'todo';
    const live = safe(() => t.c(n, st));
    if (live) { if (!(st.init && st.init[i])) st.done[i] = true; return 'done'; }
    return st.done[i] ? 'was' : 'todo';
  });
}
function checkTasks() {
  if (!UI.lab || !UI.net) return;
  const lab = UI.lab, st = UI.state;
  const res = taskStatus();
  const ol = $('#tasks');
  if (ol) res.forEach((r, i) => {
    const li = ol.children[i]; if (!li) return;
    li.classList.toggle('done', r !== 'todo');
    const ic = li.querySelector('.st');
    ic.textContent = r === 'done' ? '✅' : r === 'was' ? '☑️' : '⬜';
    ic.title = r === 'was' ? 'Accompli précédemment (la condition n\'est plus vraie actuellement)' : lab.tasks[i].manual ? 'Cliquez pour cocher' : '';
  });
  const quiz = lab.quiz || [];
  const qok = quiz.filter((q, i) => quizOk(q, st.quiz[i])).length;
  const done = res.filter(r => r !== 'todo').length + qok;
  const total = res.length + quiz.length;
  const bar = $('#prog'); if (bar) { bar.style.width = (total ? 100 * done / total : 0) + '%'; $('#ptxt').textContent = `${done} / ${total} étapes validées`; }
  const prog = STORE.get('progress') || {};
  const complete = total > 0 && done === total;
  if (!prog[lab.id] || prog[lab.id].done !== done || prog[lab.id].total !== total) {
    prog[lab.id] = { done, total, complete: complete || !!(prog[lab.id] && prog[lab.id].complete) };
    STORE.set('progress', prog);
  }
  if (complete && !st.completed) { st.completed = true; toast('🎉 Bravo ! Toutes les étapes du lab ' + lab.id + ' sont validées.'); scheduleSave(); }
}
const norm = v => String(v || '').trim().toLowerCase().replace(/\s+/g, '');
function quizOk(q, v) { return !!v && q.a.some(a => norm(a) === norm(v)); }

function renderLab() {
  const lab = UI.lab, st = UI.state;
  const p = $('#labPanel');
  p.innerHTML = '';
  p.appendChild(h('h2', {}, `${lab.level} Lab ${lab.id} — ${lab.title}`));
  p.appendChild(h('div', { class: 'meta' }, h('span', {}, '⏱ ' + lab.duration), h('span', {}, '📘 Blueprint ' + lab.blueprint),
    lab.readme ? h('a', { href: '../' + lab.readme + '/README.md', target: '_blank', title: 'Ouvre le README original du dépôt' }, '📄 README du lab') : null));
  p.appendChild(h('div', { class: 'intro', html: lab.intro || '' }));
  if (lab.random) {
    const f = lab.faultInfo(st);
    if (f) {
      const box = h('div', { class: 'box fault' }, h('b', {}, `🚨 Ticket ${f.id} — ${f.title}`), h('div', {}, f.sym));
      const hint = h('div', { class: 'mut', hidden: !st.hints.dev }, '💡 Équipement à examiner : ' + (f.dev || (f.pc && f.pc[0])));
      const sol = h('div', { class: 'msg ok', hidden: !st.hints.sol }, '✅ ' + f.sol);
      box.append(hint, sol);
      p.appendChild(box);
      p.appendChild(h('div', { class: 'btnrow' },
        h('button', { class: 'btn', onclick: () => { st.hints.dev = true; hint.hidden = false; save(); } }, '💡 Indice'),
        h('button', { class: 'btn', onclick: () => { if (confirm('Afficher la solution ?')) { st.hints.sol = true; sol.hidden = false; save(); } } }, '🔍 Solution'),
        h('button', { class: 'btn primary', onclick: () => newFault() }, '🎲 Nouvelle panne')));
    }
  }
  if (lab.quiz && lab.quiz.length) {
    p.appendChild(h('h3', {}, 'Exercice papier'));
    const qz = h('div', { class: 'quiz' });
    lab.quiz.forEach((q, i) => {
      const mark = h('span', {}, quizOk(q, st.quiz[i]) ? '✅' : '');
      const inp = h('input', { value: st.quiz[i] || '', oninput: e => { st.quiz[i] = e.target.value; const ok = quizOk(q, e.target.value); mark.textContent = ok ? '✅' : ''; e.target.classList.toggle('ok', ok); checkTasks(); scheduleSave(); } });
      if (quizOk(q, st.quiz[i])) inp.classList.add('ok');
      qz.append(h('span', {}, q.q), inp, mark);
    });
    p.appendChild(qz);
  }
  if (lab.tasks && lab.tasks.length) {
    p.appendChild(h('h3', {}, 'Étapes'));
    p.appendChild(h('div', { class: 'progress' }, h('div', { id: 'prog' })));
    p.appendChild(h('div', { class: 'ptxt', id: 'ptxt' }));
    const ol = h('ol', { class: 'tasks', id: 'tasks' });
    lab.tasks.forEach((t, i) => {
      const hint = t.hint ? h('p', { class: 'hint', hidden: !st.hints['t' + i] }, '💡 ' + t.hint) : null;
      const li = h('li', { class: t.manual ? 'manual' : '' },
        h('span', { class: 'st', onclick: () => { if (!t.manual) return; st.manual[i] = !st.manual[i]; checkTasks(); scheduleSave(); } }, '⬜'),
        h('span', { class: 'tt' }, t.t, t.hint ? h('span', { class: 'hbtn', title: 'Indice', onclick: () => { st.hints['t' + i] = !st.hints['t' + i]; hint.hidden = !st.hints['t' + i]; scheduleSave(); } }, ' 💡') : null),
        hint);
      ol.appendChild(li);
    });
    p.appendChild(ol);
  }
  const row = h('div', { class: 'btnrow' },
    h('button', { class: 'btn', onclick: () => restartLab() }, '🔄 Recommencer'));
  if (lab.solution && lab.solution.length) row.appendChild(h('button', { class: 'btn', onclick: () => showSolution() }, '🧩 Solution'));
  p.appendChild(row);
  if (lab.extra) p.appendChild(h('div', { class: 'box extra' }, h('b', {}, '🧪 Pour aller plus loin — '), lab.extra));
  if (lab.questions && lab.questions.length) {
    p.appendChild(h('h3', {}, 'Questions de révision'));
    for (const [q, a] of lab.questions) p.appendChild(h('details', { class: 'q' }, h('summary', {}, q), h('p', {}, a)));
  }
  p.appendChild(h('p', { class: 'mut', style: 'margin-top:18px' }, 'Progression enregistrée automatiquement dans ce navigateur. Les étapes se valident toutes seules dès que la configuration est correcte.'));
}

function restartLab() {
  if (!confirm('Recommencer ce lab depuis le début ? Votre configuration actuelle sera perdue.')) return;
  STORE.del('lab:' + UI.lab.id);
  loadLab(UI.lab.id, { fresh: true, fault: UI.lab.random ? UI.state.fault : null });
}
function newFault() {
  const cur = UI.state.fault;
  const pool = FAULTS.filter(f => f.id !== cur);
  const f = pool[Math.floor(Math.random() * pool.length)];
  STORE.del('lab:' + UI.lab.id);
  loadLab(UI.lab.id, { fresh: true, fault: f.id });
}

/* ---------- solution ---------- */
async function applyStep(step) {
  const n = UI.net;
  if (step.dev) await LAB.script(n, step.dev, step.text());
  else if (step.pc) { LAB.pc(n, step.pc, step.ip, step.mask, step.gw, step.dns); }
  else if (step.links) { for (const [a, ia, b, ib] of step.links) { if (!C.link(n, a, ia, b, ib)) { try { n.connect(a, ia, b, ib); } catch (e) { toast(e.message, true); } } } }
  else if (step.fn) await step.fn(n, UI.state);
  n.changed();
}
function stepTitle(step) {
  if (step.dev) return `⌨️ ${step.dev} — script IOS`;
  if (step.pc) return `🖥️ ${step.pc} — ${step.ip} / ${step.mask}${step.gw ? ' gw ' + step.gw : ''}`;
  if (step.links) return '🔌 Câblage';
  return '⚙️ ' + (step.title || 'Étape');
}
function showSolution() {
  const lab = UI.lab;
  const body = h('div', {});
  body.appendChild(h('h2', {}, '🧩 Solution — Lab ' + lab.id));
  body.appendChild(h('p', { class: 'mut' }, 'Essayez d\'abord par vous-même ! « Appliquer » exécute les commandes sur l\'état actuel du lab (comme un copier-coller dans la console).'));
  body.appendChild(h('div', { class: 'btnrow' }, h('button', { class: 'btn primary', onclick: async e => {
    e.target.disabled = true;
    for (const st of lab.solution) await applyStep(st);
    toast('Solution complète appliquée.'); closeModal();
  } }, '⚡ Tout appliquer')));
  for (const st of lab.solution) {
    const btn = h('button', { class: 'btn small ok', onclick: async e => { e.target.disabled = true; await applyStep(st); e.target.textContent = '✓ Appliqué'; } }, 'Appliquer');
    body.appendChild(h('div', { class: 'solhead' }, h('b', {}, stepTitle(st)), btn));
    if (st.dev) body.appendChild(h('pre', { class: 'sol' }, st.text() || '(fichier de solution introuvable — relancez build-solutions.ps1)'));
    if (st.links) body.appendChild(h('pre', { class: 'sol' }, st.links.map(l => `${l[0]} ${l[1]}  ↔  ${l[2]} ${l[3]}`).join('\n')));
  }
  openModal(body);
}

/* ---------- modales ---------- */
function openModal(content) {
  const m = $('#modal');
  const b = m.querySelector('.modal-body'); b.innerHTML = ''; b.appendChild(content);
  m.hidden = false;
}
function closeModal() { $('#modal').hidden = true; }

const PHASES = { 0: '🧪 Bac à sable', 1: 'Phase 1 — Fondamentaux', 2: 'Phase 2 — Accès réseau (VLAN, trunk, inter-VLAN)', 3: 'Phase 3 — Connectivité IP (statique, OSPF)', 4: 'Phase 4 — Services IP (DHCP, NAT, SSH)', 5: 'Phase 5 — Sécurité (ACL, port-security)', 7: 'Phase 7 — Dépannage' };
function openLabs() {
  const prog = STORE.get('progress') || {};
  const body = h('div', {});
  body.appendChild(h('h2', {}, '📚 Choisir un lab'));
  body.appendChild(h('p', { class: 'mut' }, 'Chaque lab reprend un lab du dépôt ccna-lab : topologie déjà posée, étapes vérifiées automatiquement, solution consultable. Votre progression est conservée pour chaque lab.'));
  const phases = [...new Set(LABS.map(l => l.phase))].sort((a, b) => (a || 99) - (b || 99));
  for (const ph of phases) {
    body.appendChild(h('div', { class: 'phase' }, PHASES[ph] || 'Phase ' + ph));
    const grid = h('div', { class: 'labgrid' });
    for (const l of LABS.filter(x => x.phase === ph)) {
      const pr = prog[l.id];
      const st = pr ? (pr.complete ? h('span', { class: 'done' }, '✅ terminé') : h('span', {}, `${pr.done}/${pr.total}`)) : h('span', {}, '');
      grid.appendChild(h('div', { class: 'labcard' + (UI.lab && UI.lab.id === l.id ? ' cur' : ''), onclick: () => { closeModal(); loadLab(l.id); } },
        h('div', { class: 'lt' }, `${l.level} ${l.id === 'sandbox' ? '' : l.id + ' — '}${l.title}`),
        h('div', { class: 'lm' }, h('span', {}, `⏱ ${l.duration} · ${l.blueprint}`), st)));
    }
    body.appendChild(grid);
  }
  body.appendChild(h('p', { class: 'mut', style: 'margin-top:16px' }, 'Non simulés automatiquement (STP, EtherChannel, HSRP, IPv6, Wi-Fi, automatisation) : les commandes sont acceptées et stockées, mais leur effet n\'est pas calculé. Pour ces labs, suivez le README dans le bac à sable.'));
  openModal(body);
}
function openHelp() {
  const body = h('div', { class: 'help', html: `
  <h2>❓ Mode d'emploi</h2>
  <p>Ce simulateur fonctionne <b>entièrement dans le navigateur, hors-ligne</b> : aucun logiciel externe n'est nécessaire. Il émule la CLI Cisco IOS (routeur ISR4331, switch 2960, switch multicouche 3650) et des PC/serveurs.</p>
  <h3>Topologie</h3>
  <ul>
    <li><b>Double-clic</b> sur un équipement : console CLI (IOS) ou bureau (PC/serveur). <b>Clic droit</b> : menu (renommer, câbler, supprimer).</li>
    <li><b>Glisser</b> pour déplacer. Barre d'outils pour ajouter des équipements, <b>🔌 Câble</b> pour relier deux ports, <b>🗑️ Supprimer</b>.</li>
    <li>Pastilles des liens : <span style="color:#2ecc71">●</span> up/up · <span style="color:#e74c3c">●</span> down / administratively down · <span style="color:#f39c12">●</span> err-disabled. Survolez-les pour le détail.</li>
  </ul>
  <h3>Console IOS</h3>
  <ul>
    <li><kbd>?</kbd> aide contextuelle · <kbd>Tab</kbd> complétion · abréviations (<code>sh ip int br</code>, <code>conf t</code>, <code>int g0/0/0</code>).</li>
    <li><kbd>↑</kbd> <kbd>↓</kbd> historique · <kbd>Ctrl</kbd>+<kbd>Z</kbd> retour en mode privilégié · <kbd>Ctrl</kbd>+<kbd>C</kbd> interrompre un ping · <kbd>Ctrl</kbd>+<kbd>L</kbd> effacer.</li>
    <li>Vous pouvez <b>coller</b> plusieurs lignes de configuration d'un coup.</li>
    <li>Filtres : <code>| include</code>, <code>| exclude</code>, <code>| begin</code>, <code>| section</code>. <code>do</code> en mode configuration.</li>
    <li>Sauvegarde : <code>copy running-config startup-config</code> / <code>write</code>. <code>reload</code> recharge la startup-config.</li>
  </ul>
  <h3>PC / serveur</h3>
  <ul>
    <li>Onglet <b>Configuration IP</b> : statique ou DHCP, MAC modifiable. <b>Invite de commandes</b> : <code>ipconfig</code>, <code>ping</code>, <code>tracert</code>, <code>arp -a</code>, <code>telnet</code>, <code>ssh -l</code>, <code>nslookup</code>, <code>http</code>, <code>ftp</code>.</li>
    <li>Serveurs : onglet <b>Services</b> (DHCP avec pools, DNS, HTTP, FTP).</li>
  </ul>
  <h3>Ce qui est simulé</h3>
  <p>Interfaces et états, VLAN, trunk 802.1Q (DTP, VLAN natif, allowed), SVI, router-on-a-stick, ports routés, table MAC, port-security, ARP, routage statique (récursif, flottant, /32), OSPFv2 (voisinages, DR/BDR, coûts, passive, default-information), ACL standard/étendues (numérotées/nommées), NAT statique/dynamique/PAT, DHCP (serveur IOS, serveur, relais), Telnet/SSH, CDP/LLDP, mots de passe et sauvegarde.</p>
  <p class="mut">Non calculés (commandes acceptées mais sans effet) : STP, EtherChannel, HSRP, IPv6, QoS, NTP/Syslog/SNMP.</p>
  <h3>Sauvegarde</h3>
  <p>La progression est enregistrée automatiquement dans le navigateur. <b>💾 Exporter</b> / <b>📂 Importer</b> permettent de garder un fichier de votre travail.</p>` });
  openModal(body);
}

/* ---------- export / import ---------- */
function exportJson() {
  const data = { app: 'ccna-sim', v: 1, lab: UI.lab.id, state: UI.state, net: UI.net.toJSON(), date: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `ccna-sim-lab-${UI.lab.id}.json` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function importJson(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const o = JSON.parse(r.result);
      if (!o.net || !o.net.devices) throw new Error('fichier non reconnu');
      const lab = LABS.find(l => l.id === o.lab) || LABS.find(l => l.id === 'sandbox');
      STORE.set('lab:' + lab.id, { net: o.net, state: o.state || {} });
      loadLab(lab.id);
      toast('Import réussi (lab ' + lab.id + ')');
    } catch (e) { toast('Import impossible : ' + e.message, true); }
  };
  r.readAsText(file);
}

/* ---------- séparateurs redimensionnables ---------- */
function bindSplitters() {
  const sv = $('#splitV'), sh = $('#splitH');
  sv.addEventListener('pointerdown', e => {
    sv.setPointerCapture(e.pointerId);
    const mv = ev => { $('#labPanel').style.width = Math.max(240, Math.min(ev.clientX, window.innerWidth * .7)) + 'px'; draw(); };
    const up = () => { sv.removeEventListener('pointermove', mv); sv.removeEventListener('pointerup', up); };
    sv.addEventListener('pointermove', mv); sv.addEventListener('pointerup', up);
  });
  sh.addEventListener('pointerdown', e => {
    sh.setPointerCapture(e.pointerId);
    const top = $('#work').getBoundingClientRect().top;
    const mv = ev => {
      const tot = $('#work').clientHeight;
      const hgt = Math.max(80, Math.min(tot - 140, tot - (ev.clientY - top)));
      $('#consoles').style.height = hgt + 'px'; draw();
    };
    const up = () => { sh.removeEventListener('pointermove', mv); sh.removeEventListener('pointerup', up); };
    sh.addEventListener('pointermove', mv); sh.addEventListener('pointerup', up);
  });
}

/* =================================================================
 *                            INIT
 * ================================================================= */
function init() {
  bindTopo(); bindSplitters();
  $('#btnLabs').onclick = openLabs;
  $('#btnHelp').onclick = openHelp;
  $('#btnExport').onclick = exportJson;
  $('#btnImport').onclick = () => $('#fileImport').click();
  $('#fileImport').onchange = e => { if (e.target.files[0]) importJson(e.target.files[0]); e.target.value = ''; };
  $('#chkPorts').onchange = () => draw();
  $('#toolCable').onclick = () => setTool('cable');
  $('#toolDelete').onclick = () => setTool('delete');
  for (const b of document.querySelectorAll('[data-add]')) b.onclick = () => addDevice(b.dataset.add);
  $('#modal .modal-x').onclick = closeModal;
  $('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!$('#modal').hidden) closeModal(); else if (UI.tool) setTool(null); hidePopups(); }
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.popup') && !e.target.closest('#topo')) hidePopups(); });
  window.addEventListener('beforeunload', save);
  setInterval(checkTasks, 3000);
  if (typeof SOLUTIONS === 'undefined') toast('js/solutions.js manquant : exécutez build-solutions.ps1', true);
  const last = STORE.get('last');
  loadLab(last && LABS.find(l => l.id === last) ? last : '1.1').then(() => { if (!last) openLabs(); });
}
document.addEventListener('DOMContentLoaded', init);
