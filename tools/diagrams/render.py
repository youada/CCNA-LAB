"""Moteur de dessin de topologies réseau en SVG (style Packet Tracer), sans dépendance.

Une topologie = dict :
  title, w, h,
  zones : [(x, y, w, h, label, color)]
  nodes : {id: (type, x, y, label, [lignes d'info])}
  links : [(a, ifa, b, ifb, style, label)]   style ∈ eth, trunk, ec, serial, wifi, console, vpn, routed
"""
import math
from html import escape

C = {
    "router": "#1e6fb8", "switch": "#2b95d6", "l3switch": "#126e9e", "pc": "#4a5560",
    "server": "#5b6770", "cloud": "#8aa4bd", "ap": "#2e9e6b", "wlc": "#2e9e6b",
    "phone": "#4a5560", "laptop": "#4a5560", "controller": "#7a4fb5", "phone_m": "#4a5560",
}
LINK = {
    "eth": ("#222", 2, ""), "routed": ("#222", 2.4, ""), "trunk": ("#e07b00", 3, ""),
    "ec": ("#e07b00", 3, ""), "serial": ("#d11f1f", 2.4, "7,4"), "wifi": ("#2e9e6b", 2, "3,5"),
    "console": ("#29a8e0", 2, "2,4"), "vpn": ("#a2238f", 3, "10,6"),
}


def icon(t, x, y):
    col = C.get(t, "#555")
    s = []
    if t == "router":
        s.append(f'<ellipse cx="{x}" cy="{y+6}" rx="30" ry="11" fill="#124a7c"/>')
        s.append(f'<rect x="{x-30}" y="{y-6}" width="60" height="12" fill="{col}"/>')
        s.append(f'<ellipse cx="{x}" cy="{y-6}" rx="30" ry="11" fill="#3d8fd6" stroke="#124a7c"/>')
        for dx, dy in ((-1, 0), (1, 0)):
            s.append(f'<path d="M{x+dx*6},{y-6} l{dx*14},0 m{-dx*5},-4 l{dx*5},4 l{-dx*5},4" stroke="#fff" stroke-width="2" fill="none"/>')
        s.append(f'<path d="M{x},{y-10} l0,-0 M{x-3},{y-14} l3,-3 l3,3" stroke="#fff" stroke-width="2" fill="none"/>')
    elif t in ("switch", "l3switch"):
        s.append(f'<rect x="{x-34}" y="{y-14}" width="68" height="28" rx="3" fill="{col}" stroke="#0b3f5f"/>')
        s.append(f'<path d="M{x-20},{y-5} h34 m-5,-4 l5,4 l-5,4 M{x+20},{y+5} h-34 m5,-4 l-5,4 l5,4" stroke="#fff" stroke-width="2" fill="none"/>')
        if t == "l3switch":
            s.append(f'<rect x="{x+22}" y="{y-22}" width="20" height="14" rx="3" fill="#f2b705" stroke="#8a6900"/>')
            s.append(f'<text x="{x+32}" y="{y-11}" font-size="10" font-weight="700" text-anchor="middle" fill="#222">L3</text>')
    elif t in ("pc", "laptop"):
        if t == "pc":
            s.append(f'<rect x="{x-20}" y="{y-18}" width="40" height="27" rx="2" fill="{col}"/>')
            s.append(f'<rect x="{x-16}" y="{y-14}" width="32" height="19" fill="#9fd3f7"/>')
            s.append(f'<rect x="{x-4}" y="{y+9}" width="8" height="5" fill="{col}"/><rect x="{x-12}" y="{y+14}" width="24" height="4" fill="{col}"/>')
        else:
            s.append(f'<rect x="{x-17}" y="{y-16}" width="34" height="22" rx="2" fill="{col}"/><rect x="{x-14}" y="{y-13}" width="28" height="16" fill="#9fd3f7"/>')
            s.append(f'<path d="M{x-24},{y+12} l6,-6 h36 l6,6 z" fill="{col}"/>')
    elif t == "server":
        s.append(f'<rect x="{x-15}" y="{y-22}" width="30" height="44" rx="2" fill="{col}"/>')
        for i in range(3):
            s.append(f'<rect x="{x-11}" y="{y-18+i*11}" width="22" height="7" fill="#c9d3da"/>')
        s.append(f'<circle cx="{x+7}" cy="{y+16}" r="2.5" fill="#5ee35e"/>')
    elif t == "cloud":
        s.append(f'<path d="M{x-38},{y+14} a14,14 0 0 1 4,-26 a18,18 0 0 1 32,-8 a16,16 0 0 1 28,6 a13,13 0 0 1 12,28 z" fill="#dce8f3" stroke="{col}" stroke-width="2"/>')
    elif t == "ap":
        s.append(f'<rect x="{x-18}" y="{y-6}" width="36" height="14" rx="7" fill="{col}"/>')
        for r in (10, 17):
            s.append(f'<path d="M{x-r*0.7},{y-8-r*0.3} a{r},{r} 0 0 1 {r*1.4},0" stroke="{col}" stroke-width="2" fill="none"/>')
    elif t in ("wlc", "controller"):
        s.append(f'<rect x="{x-30}" y="{y-13}" width="60" height="26" rx="3" fill="{col}"/>')
        txt = "WLC" if t == "wlc" else "SDN"
        s.append(f'<text x="{x}" y="{y+5}" font-size="13" font-weight="700" text-anchor="middle" fill="#fff">{txt}</text>')
    elif t in ("phone", "phone_m"):
        if t == "phone":
            s.append(f'<path d="M{x-18},{y+12} l4,-18 h28 l4,18 z" fill="{col}"/><rect x="{x-9}" y="{y-12}" width="18" height="8" fill="#9fd3f7"/>')
        else:
            s.append(f'<rect x="{x-10}" y="{y-18}" width="20" height="36" rx="4" fill="{col}"/><rect x="{x-7}" y="{y-13}" width="14" height="24" fill="#9fd3f7"/>')
    return "".join(s)


HALF = {"router": 18, "switch": 15, "l3switch": 15, "pc": 18, "laptop": 16, "server": 22,
        "cloud": 22, "ap": 10, "wlc": 13, "controller": 13, "phone": 12, "phone_m": 18}


def render(topo):
    w, h0 = topo["w"], topo["h"]
    h = h0 + 26
    nodes = topo["nodes"]
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" '
           f'font-family="DejaVu Sans, Arial, sans-serif">',
           f'<rect width="{w}" height="{h}" fill="#ffffff"/>']
    for (x, y, zw, zh, label, color) in topo.get("zones", []):
        out.append(f'<rect x="{x}" y="{y}" width="{zw}" height="{zh}" rx="10" fill="{color}" fill-opacity="0.13" '
                   f'stroke="{color}" stroke-dasharray="6,4"/>')
        out.append(f'<text x="{x+10}" y="{y+18}" font-size="13" font-weight="700" fill="{color}">{escape(label)}</text>')
    labels = []
    # liens
    pair_count = {}
    for ln in topo["links"]:
        a, ifa, b, ifb, style, label = (list(ln) + [None] * 6)[:6]
        key = tuple(sorted((a, b)))
        k = pair_count.get(key, 0)
        pair_count[key] = k + 1
        ax, ay = nodes[a][1], nodes[a][2]
        bx, by = nodes[b][1], nodes[b][2]
        if k:  # liens parallèles : décalage
            dx, dy = by - ay, ax - bx
            n = math.hypot(dx, dy) or 1
            off = (30 if style == 'ec' else 18) * k
            ax, ay, bx, by = ax + dx / n * off, ay + dy / n * off, bx + dx / n * off, by + dy / n * off
        col, wd, dash = LINK[style or "eth"]
        da = f' stroke-dasharray="{dash}"' if dash else ""
        if style == "ec":
            dx, dy = by - ay, ax - bx
            n = math.hypot(dx, dy) or 1
            for sgn in (-1, 1):
                o = 4 * sgn
                out.append(f'<line x1="{ax+dx/n*o:.1f}" y1="{ay+dy/n*o:.1f}" x2="{bx+dx/n*o:.1f}" y2="{by+dy/n*o:.1f}" stroke="{col}" stroke-width="2.5"/>')
            mx, my = (ax + bx) / 2, (ay + by) / 2
            ang = math.degrees(math.atan2(by - ay, bx - ax)) + 90
            out.append(f'<ellipse cx="{mx:.1f}" cy="{my:.1f}" rx="14" ry="5" fill="none" stroke="#222" stroke-width="1.6" transform="rotate({ang:.1f} {mx:.1f} {my:.1f})"/>')
        else:
            out.append(f'<line x1="{ax:.1f}" y1="{ay:.1f}" x2="{bx:.1f}" y2="{by:.1f}" stroke="{col}" stroke-width="{wd}"{da}/>')
        L = math.hypot(bx - ax, by - ay) or 1
        for (px, py, qx, qy, txt, nd) in ((ax, ay, bx, by, ifa, nodes[a]), (bx, by, ax, ay, ifb, nodes[b])):
            if not txt:
                continue
            half = HALF.get(nd[0], 18)
            d = max(half + 22, L * 0.2)
            if (qy - py) / L > 0.35:  # lien qui descend : éviter le texte sous l'équipement
                d = max(d, half + 30 + 13 * len(nd[4] or []) + 8)
            d = min(d, L * 0.45)
            tx, ty = px + (qx - px) / L * d, py + (qy - py) / L * d
            labels.append((tx, ty, txt, 10.5, "#0b3f5f", "#eef6fd"))
        if label:
            mx, my = (ax + bx) / 2, (ay + by) / 2
            labels.append((mx, my + (14 if style == "ec" else 0), label, 10.5, "#7a3e00" if style in ("trunk", "ec") else "#333", "#fff7e6"))
    # équipements
    for nid, (t, x, y, label, info) in nodes.items():
        out.append(icon(t, x, y))
        top = y + HALF.get(t, 18) + 16
        for halo in (True, False):
            st = ' stroke="#fff" stroke-width="3.5" stroke-linejoin="round"' if halo else ""
            out.append(f'<text x="{x}" y="{top}" font-size="13" font-weight="700" text-anchor="middle" fill="{"#fff" if halo else "#111"}"{st}>{escape(label)}</text>')
            for i, line in enumerate(info or []):
                out.append(f'<text x="{x}" y="{top+14+i*13}" font-size="11" text-anchor="middle" fill="{"#fff" if halo else "#1e5a8a"}"{st}>{escape(line)}</text>')
    for (tx, ty, txt, fs, fg, bg) in labels:
        tw = len(txt) * fs * 0.6 + 8
        out.append(f'<rect x="{tx-tw/2:.1f}" y="{ty-fs*0.8:.1f}" width="{tw:.1f}" height="{fs*1.45:.1f}" rx="3" fill="{bg}" stroke="#c4d3e0" stroke-width="0.6"/>')
        out.append(f'<text x="{tx:.1f}" y="{ty+fs*0.35:.1f}" font-size="{fs}" text-anchor="middle" fill="{fg}">{escape(txt)}</text>')
    # légende
    leg = topo.get("legend", True)
    if leg:
        used = []
        for ln in topo["links"]:
            s = ln[4] or "eth"
            if s not in used:
                used.append(s)
        names = {"eth": "Ethernet (droit)", "routed": "Lien routé L3", "trunk": "Trunk 802.1Q", "ec": "EtherChannel",
                 "serial": "Série (DCE/DTE)", "wifi": "Sans-fil", "console": "Console", "vpn": "Tunnel VPN IPsec"}
        x0 = 12
        y0 = h - 14
        for s in used:
            col, wd, dash = LINK[s]
            da = f' stroke-dasharray="{dash}"' if dash else ""
            out.append(f'<line x1="{x0}" y1="{y0-4}" x2="{x0+26}" y2="{y0-4}" stroke="{col}" stroke-width="{wd}"{da}/>')
            out.append(f'<text x="{x0+32}" y="{y0}" font-size="11" fill="#444">{names[s]}</text>')
            x0 += 40 + len(names[s]) * 6.6
    if topo.get("title"):
        out.append(f'<text x="{w-12}" y="{h-10}" font-size="11" text-anchor="end" fill="#888">{escape(topo["title"])}</text>')
    out.append("</svg>")
    return "\n".join(out)
