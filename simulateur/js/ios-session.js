/* ============================================================
 * ios-session.js — session CLI (console ou VTY) sur un équipement IOS
 *   modes, invite, login, mots de passe, sessions imbriquées (telnet/ssh)
 * ============================================================ */
'use strict';

const PROMPTS = {
  user: '>', priv: '#', config: '(config)#', if: '(config-if)#', range: '(config-if-range)#', subif: '(config-subif)#',
  line: '(config-line)#', router: '(config-router)#', vlan: '(config-vlan)#', dhcp: '(dhcp-config)#',
  stdacl: '(config-std-nacl)#', extacl: '(config-ext-nacl)#'
};
const CFG_MODES = ['config', 'if', 'range', 'subif', 'line', 'router', 'vlan', 'dhcp', 'stdacl', 'extacl'];

class Session {
  constructor(net, dev, opts) {
    opts = opts || {};
    this.net = net; this.dev = dev;
    this.via = opts.via || 'con';
    this.write = opts.write || (() => {});
    this.onClose = opts.onClose || null;
    this.from = opts.from || null;        // IP source (vty)
    this.mode = 'user'; this.ctx = {};
    this.hist = [];
    this.pending = null; this.child = null; this.closed = false;
    this.state = 'off';                   // off | ready
    this.abort = false;
  }

  /* ---------- sortie ---------- */
  print(s) {
    if (this.capture) { this.capture.push(...String(s).split('\n')); return; }
    this.write(String(s) + '\n');
  }
  raw(s) { this.write(String(s)); }
  sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  get prompt() {
    if (this.child) return this.child.prompt;
    if (this.pending) return this.pending.prompt;
    if (this.state !== 'ready') return '';
    return this.dev.hostname + PROMPTS[this.mode];
  }
  get hidden() {
    if (this.child) return this.child.hidden;
    return !!(this.pending && this.pending.hidden);
  }
  get busy() { return !!this._running && !this.pending; }

  ask(prompt, hidden) {
    return new Promise(res => { this.pending = { prompt, hidden, res }; this._settle(); });
  }
  _settle() { const w = this._wake; this._wake = null; if (w) w(); }

  /* démarrage (console : bannière + login) */
  start() { return this.startWith(() => this.boot()); }
  startWith(fn) {
    return new Promise(resolve => {
      this._wake = resolve;
      this._running = true;
      fn().catch(e => this.print('% Erreur interne : ' + e.message)).finally(() => { this._running = false; this._settle(); });
    });
  }

  /* une ligne saisie */
  input(line) {
    return new Promise(resolve => {
      if (this.child) {
        this.child.input(line).then(() => {
          if (this.child && this.child.closed) this.child = null;
          resolve();
        });
        return;
      }
      this._wake = resolve;
      if (this.pending) { const p = this.pending; this.pending = null; p.res(line); return; }
      this._running = true;
      this.run(line).catch(e => { this.print('% Erreur interne du simulateur : ' + e.message); console.error(e); })
        .finally(() => { this._running = false; this._settle(); });
    });
  }

  close(msg) {
    this.closed = true;
    this.state = 'off';
    if (msg) this.print(msg);
    if (this.onClose) this.onClose(this);
  }

  /* ---------- séquence de démarrage / login ---------- */
  async boot() {
    const d = this.dev;
    if (this.via === 'con') {
      if (d.type === 'router' && !d.rt.setupAsked && !d.startup && d.hostname === 'Router' && !d._preconf) {
        d.rt.setupAsked = true;
        this.print('\n         --- System Configuration Dialog ---\n');
        let a = await this.ask('Would you like to enter the initial configuration dialog? [yes/no]: ');
        while (!/^(y|yes|n|no)$/i.test(a.trim())) a = await this.ask('% Please answer \'yes\' or \'no\'.\nWould you like to enter the initial configuration dialog? [yes/no]: ');
        if (/^y/i.test(a)) this.print('\n(Le dialogue de configuration initiale n\'est pas simulé : configuration manuelle.)\n');
        this.print('\nPress RETURN to get started!\n');
      }
      d.rt.booted = true;
      await this.login();
    } else {
      await this.login();
    }
  }

  async login() {
    const d = this.dev;
    this.mode = 'user'; this.ctx = {};
    if (d.banner) this.print(d.banner);
    const line = this.via === 'con' ? d.lines.con : d.lines.vty;
    if (this.via === 'vty' && line.login && !line.loginLocal && !line.pw) {
      this.print('\nPassword required, but none set\n');
      this.close();
      return;
    }
    if (line.loginLocal) {
      this.print('\nUser Access Verification\n');
      for (let i = 0; i < 3; i++) {
        const u = await this.ask('Username: ');
        const p = await this.ask('Password: ', true);
        const usr = d.users[u.trim()];
        if (usr && this.checkPw(usr.secret || usr.password, p)) {
          this.state = 'ready';
          if (usr.priv === 15) this.mode = 'priv';
          return;
        }
        this.print('% Login invalid\n');
      }
      if (this.via === 'vty') { this.close('% Connection timed out'); return; }
      return this.login();
    }
    if (line.login && line.pw) {
      this.print('\nUser Access Verification\n');
      for (let i = 0; i < 3; i++) {
        const p = await this.ask('Password: ', true);
        if (p === line.pw.pw) { this.state = 'ready'; return; }
      }
      this.print('% Bad passwords\n');
      if (this.via === 'vty') { this.close(); return; }
      return this.login();
    }
    this.state = 'ready';
  }

  checkPw(rec, plain) {
    if (!rec) return false;
    if (rec.pw !== undefined) return rec.pw === plain;
    if (rec.plain !== undefined) return rec.plain === plain;
    return false;
  }

  /* ---------- exécution ---------- */
  async run(line) {
    line = line.replace(/\t/g, ' ').replace(/\s+$/, '');
    if (this.state !== 'ready') { await this.login(); return; }
    if (!line.trim() || /^\s*!/.test(line)) return;
    this.hist.push(line);
    if (this.hist.length > 50) this.hist.shift();
    await this.exec(line, this.mode, true);
  }

  async exec(line, mode, top) {
    // filtre de sortie  | include / exclude / begin / section
    let filt = null;
    const pm = line.match(/^(.*?)\s*\|\s*(\S+)\s+(.+)$/);
    if (pm && /^(do\s+)?sh/i.test(line.trim())) {
      const t = pm[2].toLowerCase();
      const ty = ['include', 'exclude', 'begin', 'section', 'count'].find(x => x.startsWith(t));
      if (ty) { filt = { type: ty, pat: pm[3].trim() }; line = pm[1]; }
    }
    let r = IOS.parse(mode, line);
    let runMode = mode;
    if (!r.ok && CFG_MODES.includes(mode) && mode !== 'config') {
      const r2 = IOS.parse('config', line);
      if (r2.ok) { r = r2; runMode = 'config'; this.mode = 'config'; this.ctx = {}; }
    }
    if (!r.ok) {
      if (r.empty) return;
      if ((mode === 'user' || mode === 'priv') && r.err === 'invalid' && r.at === 0 && r.toks.length === 1 && top) {
        return this.translating(r.toks[0].t);
      }
      return this.parseError(r, line);
    }
    const a = r.args;
    a.$line = line;
    if (filt) this.capture = [];
    try {
      await r.fn(this, a);
    } finally {
      if (filt) {
        const lines = this.capture; this.capture = null;
        this.print(Session.filter(lines, filt).join('\n'));
      }
    }
    if (CFG_MODES.includes(runMode) && !(r.opts && r.opts.noChange)) this.net.changed();
  }

  static filter(lines, f) {
    let re;
    try { re = new RegExp(f.pat, 'i'); } catch (e) { re = { test: s => s.toLowerCase().includes(f.pat.toLowerCase()) }; }
    if (f.type === 'include') return lines.filter(l => re.test(l));
    if (f.type === 'exclude') return lines.filter(l => !re.test(l));
    if (f.type === 'count') return ['Number of lines which match regexp = ' + lines.filter(l => re.test(l)).length];
    if (f.type === 'begin') { const i = lines.findIndex(l => re.test(l)); return i < 0 ? [] : lines.slice(i); }
    if (f.type === 'section') {
      const out = [];
      let inSec = false;
      for (const l of lines) {
        if (!/^\s/.test(l)) inSec = re.test(l);
        else if (!inSec && re.test(l)) { out.push(l); continue; }
        if (inSec) out.push(l);
      }
      return out;
    }
    return lines;
  }

  parseError(r, line) {
    if (r.err === 'ambiguous') return this.print(`% Ambiguous command:  "${line.trim()}"`);
    if (r.err === 'incomplete') return this.print('% Incomplete command.\n');
    const promptLen = this.prompt.length;
    this.print(' '.repeat(promptLen + r.pos) + '^');
    this.print("% Invalid input detected at '^' marker.\n");
  }
  /* erreur positionnée sur le n-ième token de la commande */
  invalidAt(a, idx) {
    const toks = IOS.tokenize(a.$line);
    const pos = toks[Math.min(idx, toks.length - 1)].pos;
    this.print(' '.repeat(this.prompt.length + pos) + '^');
    this.print("% Invalid input detected at '^' marker.\n");
  }

  async translating(word) {
    if (this.dev.domainLookup) {
      this.print(`Translating "${word}"...domain server (255.255.255.255)`);
      await this.sleep(2500);
      this.print('% Unknown command or computer name, or unable to find computer address');
    } else {
      this.print(`Translating "${word}"`);
      this.print('% Unknown command or computer name, or unable to find computer address');
    }
  }

  /* interfaces du contexte courant */
  ifs() { return (this.ctx.ifs || []).map(n => this.dev.intfs[n]).filter(Boolean); }

  /* ---------- historique / aide ---------- */
  helpFor(line) {
    if (this.child) return this.child.helpFor(line);
    if (this.state !== 'ready' || this.pending) return null;
    let res = IOS.help(this.mode, line);
    if (CFG_MODES.includes(this.mode) && this.mode !== 'config' && line.trim()) {
      const r2 = IOS.help('config', line);
      if ((!res || !res.length) && r2) res = r2;
    }
    if (res === null) return ['% Unrecognized command'];
    return res;
  }
  complete(line) {
    if (this.child) return this.child.complete(line);
    if (this.state !== 'ready' || this.pending) return null;
    return IOS.complete(this.mode, line) || (CFG_MODES.includes(this.mode) ? IOS.complete('config', line) : null);
  }
  ctrlZ() {
    if (this.child) return this.child.ctrlZ();
    if (CFG_MODES.includes(this.mode)) {
      this.mode = 'priv'; this.ctx = {};
      this.print('^Z');
      this.net.log(this.dev, '%SYS-5-CONFIG_I: Configured from console by console');
      return true;
    }
    return false;
  }
  ctrlC() {
    if (this.child) return this.child.ctrlC();
    this.abort = true;
    if (this.pending) { const p = this.pending; this.pending = null; p.res('\u0003'); }
  }
}

if (typeof module !== 'undefined') module.exports = Session;
