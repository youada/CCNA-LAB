"""Définition de toutes les topologies du lab (coordonnées + adressage). Rendu : build.py"""

T = {}

# ---------------- PHASE 1 ----------------
T["phase-1-fondamentaux/lab-1.1-premier-reseau"] = [dict(
    title="Lab 1.1 — Premier réseau & câblage", w=1000, h=560,
    zones=[(60, 200, 380, 290, "LAN A — 192.168.1.0/24", "#1e6fb8"), (560, 200, 380, 290, "LAN B — 192.168.2.0/24", "#2e9e6b")],
    nodes={
        "R1": ("router", 500, 90, "R1", ["ISR4331"]),
        "ADM": ("pc", 860, 90, "PC-ADMIN", ["console 9600 bauds"]),
        "SW1": ("switch", 250, 270, "SW1", ["2960-24TT"]),
        "SW2": ("switch", 750, 270, "SW2", ["2960-24TT"]),
        "PC1": ("pc", 150, 410, "PC1", ["192.168.1.10/24", "GW 192.168.1.1"]),
        "PC2": ("pc", 350, 410, "PC2", ["192.168.1.11/24", "GW 192.168.1.1"]),
        "PC3": ("pc", 650, 410, "PC3", ["192.168.2.10/24", "GW 192.168.2.1"]),
        "PC4": ("pc", 850, 410, "PC4", ["192.168.2.11/24", "GW 192.168.2.1"]),
    },
    links=[("R1", "G0/0/0 .1", "SW1", "Fa0/24", "eth"), ("R1", "G0/0/1 .1", "SW2", "Fa0/24", "eth"),
           ("ADM", "RS232", "R1", "Console", "console"),
           ("SW1", "Fa0/1", "PC1", "Fa0", "eth"), ("SW1", "Fa0/2", "PC2", "Fa0", "eth"),
           ("SW2", "Fa0/1", "PC3", "Fa0", "eth"), ("SW2", "Fa0/2", "PC4", "Fa0", "eth")])]

T["phase-1-fondamentaux/lab-1.2-ios-config-base"] = [dict(
    title="Lab 1.2 — Configuration de base IOS", w=900, h=520,
    zones=[(40, 30, 820, 440, "192.168.10.0/24", "#1e6fb8")],
    nodes={
        "R1": ("router", 650, 110, "R1", ["G0/0/1 192.168.10.1/24"]),
        "SW1": ("switch", 400, 250, "SW1", ["SVI VLAN1 192.168.10.254/24", "default-gw 192.168.10.1"]),
        "PC1": ("pc", 220, 390, "PC1", ["192.168.10.10/24", "GW .1"]),
        "ADM": ("pc", 580, 390, "PC-ADMIN", ["192.168.10.20/24", "GW .1"]),
    },
    links=[("SW1", "Fa0/24", "R1", "G0/0/1", "eth"), ("SW1", "Fa0/1", "PC1", "Fa0", "eth"),
           ("SW1", "Fa0/2", "ADM", "Fa0", "eth"), ("ADM", "RS232", "SW1", "Console", "console")])]

T["phase-1-fondamentaux/lab-1.3-subnetting-vlsm"] = [dict(
    title="Lab 1.3 — VLSM 192.168.50.0/24", w=1100, h=600,
    nodes={
        "R1": ("router", 330, 110, "R1", []), "R2": ("router", 770, 110, "R2", []),
        "SWA": ("switch", 160, 290, "SW-A", ["LAN-A Ventes", "192.168.50.0/25"]),
        "SWB": ("switch", 440, 290, "SW-B", ["LAN-B Compta", "192.168.50.128/26"]),
        "SWC": ("switch", 660, 290, "SW-C", ["LAN-C RH", "192.168.50.192/27"]),
        "SWD": ("switch", 940, 290, "SW-D", ["LAN-D Direction", "192.168.50.224/28"]),
        "PCA": ("pc", 160, 470, "PC-A", [".126/25 GW .1"]),
        "PCB": ("pc", 440, 470, "PC-B", [".190/26 GW .129"]),
        "PCC": ("pc", 660, 470, "PC-C", [".222/27 GW .193"]),
        "PCD": ("pc", 940, 470, "PC-D", [".238/28 GW .225"]),
    },
    links=[("R1", "G0/0/2 .241", "R2", "G0/0/2 .242", "eth", "WAN 192.168.50.240/30"),
           ("R1", "G0/0/0 .1", "SWA", "Fa0/24", "eth"), ("R1", "G0/0/1 .129", "SWB", "Fa0/24", "eth"),
           ("R2", "G0/0/0 .193", "SWC", "Fa0/24", "eth"), ("R2", "G0/0/1 .225", "SWD", "Fa0/24", "eth"),
           ("SWA", "Fa0/1", "PCA", "", "eth"), ("SWB", "Fa0/1", "PCB", "", "eth"),
           ("SWC", "Fa0/1", "PCC", "", "eth"), ("SWD", "Fa0/1", "PCD", "", "eth")])]

T["phase-1-fondamentaux/lab-1.4-ipv6"] = [dict(
    title="Lab 1.4 — IPv6", w=1150, h=420,
    nodes={
        "PC1": ("pc", 80, 200, "PC1", ["2001:db8:acad:1::10/64", "GW fe80::1"]),
        "SW1": ("switch", 270, 200, "SW1", []),
        "R1": ("router", 470, 200, "R1", ["LLA fe80::1", "ipv6 unicast-routing"]),
        "R2": ("router", 730, 200, "R2", ["LLA fe80::2", "ipv6 unicast-routing"]),
        "SW2": ("switch", 910, 200, "SW2", []),
        "PC2": ("pc", 1070, 200, "PC2", ["SLAAC (auto)", "GW fe80::2"]),
    },
    links=[("PC1", "", "SW1", "Fa0/1", "eth"),
           ("SW1", "Fa0/24", "R1", "G0/0/0", "eth", "2001:db8:acad:1::/64"),
           ("R1", "G0/0/2 ::1", "R2", "G0/0/2 ::2", "eth", "2001:db8:acad:12::/64"),
           ("R2", "G0/0/0 EUI-64", "SW2", "Fa0/24", "eth", "2001:db8:acad:2::/64"),
           ("SW2", "Fa0/1", "PC2", "", "eth")])]

T["phase-1-fondamentaux/lab-1.5-arp-mac-tcp-simulation"] = [dict(
    title="Lab 1.5 — ARP, MAC, TCP/UDP", w=1100, h=520,
    nodes={
        "PC1": ("pc", 110, 100, "PC1", ["192.168.0.11/24"]),
        "PC2": ("pc", 110, 250, "PC2", ["192.168.0.12/24"]),
        "PC3": ("pc", 110, 400, "PC3", ["192.168.0.13/24"]),
        "SW1": ("switch", 340, 250, "SW1", ["GW .1 · DNS 192.168.1.100"]),
        "R1": ("router", 580, 250, "R1", []),
        "SW2": ("switch", 790, 250, "SW2", []),
        "SRV": ("server", 990, 250, "SRV-WEB", ["192.168.1.100/24", "HTTP + DNS", "www.lab.local"]),
    },
    links=[("PC1", "", "SW1", "Fa0/1", "eth"), ("PC2", "", "SW1", "Fa0/2", "eth"), ("PC3", "", "SW1", "Fa0/3", "eth"),
           ("SW1", "Fa0/24", "R1", "G0/0/0 .1", "eth", "192.168.0.0/24"),
           ("R1", "G0/0/1 .1", "SW2", "Fa0/24", "eth", "192.168.1.0/24"), ("SW2", "Fa0/1", "SRV", "", "eth")])]

# ---------------- PHASE 2 ----------------
T["phase-2-acces-reseau/lab-2.1-vlan"] = [dict(
    title="Lab 2.1 — VLAN", w=1120, h=580,
    nodes={
        "SW1": ("switch", 560, 110, "SW1", ["SVI VLAN 99 192.168.99.254/24", "ports libres → VLAN 666 shutdown"]),
        "PC1": ("pc", 110, 380, "PC1", ["VLAN 10", "192.168.10.11"]),
        "PC2": ("pc", 260, 380, "PC2", ["VLAN 10", "192.168.10.12"]),
        "PC3": ("pc", 410, 380, "PC3", ["VLAN 20", "192.168.20.13"]),
        "PC4": ("pc", 560, 380, "PC4", ["VLAN 20", "192.168.20.14"]),
        "SRV": ("server", 710, 380, "SRV1", ["VLAN 30", "192.168.30.100"]),
        "PH": ("phone", 870, 360, "IP-PHONE1", ["data V10 / voice V50"]),
        "PC5": ("pc", 1020, 470, "PC5", ["VLAN 10", "192.168.10.15"]),
    },
    links=[("SW1", "Fa0/1", "PC1", "", "eth"), ("SW1", "Fa0/2", "PC2", "", "eth"), ("SW1", "Fa0/11", "PC3", "", "eth"),
           ("SW1", "Fa0/12", "PC4", "", "eth"), ("SW1", "Fa0/21", "SRV", "", "eth"), ("SW1", "Fa0/5", "PH", "", "eth"),
           ("PH", "PC port", "PC5", "", "eth")])]

T["phase-2-acces-reseau/lab-2.2-trunk-8021q"] = [dict(
    title="Lab 2.2 — Trunks 802.1Q (natif 999)", w=1100, h=540,
    nodes={
        "SW1": ("switch", 200, 150, "SW1", ["MGMT 192.168.99.251"]),
        "SW2": ("switch", 550, 150, "SW2", ["MGMT 192.168.99.252"]),
        "SW3": ("switch", 900, 150, "SW3", ["MGMT 192.168.99.253"]),
        "PC1": ("pc", 120, 380, "PC1", ["V10 192.168.10.11"]), "PC3": ("pc", 290, 380, "PC3", ["V20 192.168.20.13"]),
        "PC2": ("pc", 470, 380, "PC2", ["V10 192.168.10.12"]), "PC4": ("pc", 640, 380, "PC4", ["V20 192.168.20.14"]),
        "PC5": ("pc", 820, 380, "PC5", ["V10 192.168.10.15"]), "SRV": ("server", 990, 380, "SRV1", ["V30 192.168.30.100"]),
    },
    links=[("SW1", "G0/1", "SW2", "G0/1", "trunk", "allowed 10,20,30,99"),
           ("SW2", "G0/2", "SW3", "G0/1", "trunk", "allowed 10,30,99"),
           ("SW1", "Fa0/1", "PC1", "", "eth"), ("SW1", "Fa0/11", "PC3", "", "eth"),
           ("SW2", "Fa0/1", "PC2", "", "eth"), ("SW2", "Fa0/11", "PC4", "", "eth"),
           ("SW3", "Fa0/1", "PC5", "", "eth"), ("SW3", "Fa0/21", "SRV", "", "eth")])]

T["phase-2-acces-reseau/lab-2.3-inter-vlan"] = [
    dict(title="Lab 2.3 A — Router-on-a-stick", w=1000, h=560,
         nodes={"R1": ("router", 500, 90, "R1", [".10 192.168.10.1 · .20 192.168.20.1", ".30 192.168.30.1 · .99 192.168.99.1"]),
                "SW1": ("switch", 500, 270, "SW1", ["SVI99 192.168.99.254"]),
                "PC1": ("pc", 260, 440, "PC1", ["V10 192.168.10.11"]), "PC2": ("pc", 500, 440, "PC2", ["V20 192.168.20.12"]),
                "SRV": ("server", 740, 440, "SRV1", ["V30 192.168.30.100"])},
         links=[("R1", "G0/0/1 (sous-interfaces)", "SW1", "G0/1", "trunk", "802.1Q natif 999"),
                ("SW1", "Fa0/1", "PC1", "", "eth"), ("SW1", "Fa0/11", "PC2", "", "eth"), ("SW1", "Fa0/21", "SRV", "", "eth")]),
    dict(title="Lab 2.3 B — Switch L3 (SVI)", w=1000, h=680,
         nodes={"R1": ("router", 500, 70, "R1", ["Lo0 1.1.1.1/32 (Internet)"]),
                "DSW1": ("l3switch", 500, 240, "DSW1", ["ip routing · SVI 10/20/30/99 = .1"]),
                "SW1": ("switch", 500, 400, "SW1", []),
                "PC1": ("pc", 260, 560, "PC1", ["V10"]), "PC2": ("pc", 500, 560, "PC2", ["V20"]), "SRV": ("server", 740, 560, "SRV1", ["V30"])},
         links=[("R1", "G0/0/0 .1", "DSW1", "G1/0/24 .2", "routed", "10.255.255.0/30"),
                ("DSW1", "G1/0/1", "SW1", "G0/1", "trunk"),
                ("SW1", "Fa0/1", "PC1", "", "eth"), ("SW1", "Fa0/11", "PC2", "", "eth"), ("SW1", "Fa0/21", "SRV", "", "eth")])]

T["phase-2-acces-reseau/lab-2.4-rapid-pvst"] = [dict(
    title="Lab 2.4 — Rapid PVST+", w=1100, h=720,
    nodes={"DSW1": ("l3switch", 300, 120, "DSW1", ["Root VLAN 10, 99"]),
           "DSW2": ("l3switch", 800, 120, "DSW2", ["Root VLAN 20"]),
           "ASW1": ("switch", 300, 430, "ASW1", ["PortFast + BPDU Guard"]),
           "ASW2": ("switch", 800, 430, "ASW2", ["PortFast + BPDU Guard"]),
           "PC1": ("pc", 190, 590, "PC1", ["V10 192.168.10.11"]), "PC2": ("pc", 410, 590, "PC2", ["V20 192.168.20.12"]),
           "PC3": ("pc", 690, 590, "PC3", ["V10 192.168.10.13"]), "PC4": ("pc", 910, 590, "PC4", ["V20 192.168.20.14"])},
    links=[("DSW1", "G1/0/23", "DSW2", "G1/0/23", "trunk", "L1"),
           ("DSW1", "G1/0/1 (root guard)", "ASW1", "G0/1", "trunk", "L2"),
           ("DSW2", "G1/0/1", "ASW1", "G0/2", "trunk", "L3"),
           ("DSW1", "G1/0/2", "ASW2", "G0/1", "trunk", "L4"),
           ("DSW2", "G1/0/2 (root guard)", "ASW2", "G0/2", "trunk", "L5"),
           ("ASW1", "Fa0/1", "PC1", "", "eth"), ("ASW1", "Fa0/2", "PC2", "", "eth"),
           ("ASW2", "Fa0/1", "PC3", "", "eth"), ("ASW2", "Fa0/2", "PC4", "", "eth")])]

T["phase-2-acces-reseau/lab-2.5-etherchannel"] = [dict(
    title="Lab 2.5 — EtherChannel", w=1100, h=680,
    nodes={"DSW1": ("l3switch", 280, 130, "DSW1", []), "DSW2": ("l3switch", 820, 130, "DSW2", []),
           "ASW1": ("switch", 550, 420, "ASW1", []),
           "PC1": ("pc", 430, 570, "PC1", ["V10"]), "PC2": ("pc", 670, 570, "PC2", ["V20"])},
    links=[("DSW1", "G1/0/23-24", "DSW2", "G1/0/23-24", "ec", "Po1 LACP active/active · trunk"),
           ("DSW1", "G1/0/21-22", "DSW2", "G1/0/21-22", "ec", "Po10 L3 « on » 10.255.255.0/30"),
           ("DSW1", "G1/0/1-2", "ASW1", "Fa0/1-2", "ec", "Po2 LACP active/passive"),
           ("DSW2", "G1/0/1-2", "ASW1", "Fa0/3-4", "ec", "Po3 PAgP desirable/auto"),
           ("ASW1", "Fa0/10", "PC1", "", "eth"), ("ASW1", "Fa0/11", "PC2", "", "eth")])]

T["phase-2-acces-reseau/lab-2.6-cdp-lldp"] = [dict(
    title="Lab 2.6 — CDP / LLDP (base lab 2.5 + R1)", w=1100, h=720,
    nodes={"R1": ("router", 280, 70, "R1", ["G0/0/0 10.255.255.6/30"]),
           "DSW1": ("l3switch", 280, 250, "DSW1", ["G1/0/24 10.255.255.5/30"]), "DSW2": ("l3switch", 820, 250, "DSW2", []),
           "ASW1": ("switch", 550, 500, "ASW1", []),
           "PC1": ("pc", 430, 640, "PC1", []), "PC2": ("pc", 670, 640, "PC2", [])},
    links=[("R1", "G0/0/0", "DSW1", "G1/0/24", "routed"),
           ("DSW1", "G1/0/23-24", "DSW2", "G1/0/23-24", "ec", "Po1"),
           ("DSW1", "G1/0/1-2", "ASW1", "Fa0/1-2", "ec", "Po2"),
           ("DSW2", "G1/0/1-2", "ASW1", "Fa0/3-4", "ec", "Po3"),
           ("ASW1", "Fa0/10", "PC1", "", "eth"), ("ASW1", "Fa0/11", "PC2", "", "eth")])]

WLAN_NODES = {"R1": ("router", 560, 60, "R1", ["Internet (optionnel)"]),
              "DSW1": ("l3switch", 560, 220, "DSW1", ["3650-24PS · PoE · DHCP", "SVI 40/41/99 = .1"]),
              "WLC": ("wlc", 200, 220, "WLC1", ["mgmt 192.168.99.10", "staff V40 · guest V41"]),
              "AP1": ("ap", 400, 420, "LAP1", ["DHCP VLAN 99"]), "AP2": ("ap", 720, 420, "LAP2", ["DHCP VLAN 99"]),
              "ADM": ("pc", 940, 220, "PC-ADMIN", ["192.168.99.20"]),
              "LT": ("laptop", 300, 600, "Laptop1", ["SSID NetCorp-Staff", "192.168.40.x"]),
              "SP": ("phone_m", 820, 600, "Smartphone1", ["SSID NetCorp-Guest", "192.168.41.x"])}
WLAN_LINKS = [("R1", "G0/0/0", "DSW1", "G1/0/24", "routed"),
              ("WLC", "Port 1", "DSW1", "G1/0/1", "trunk", "trunk natif 99 · 40,41,99"),
              ("DSW1", "G1/0/2", "AP1", "", "eth", "CAPWAP"), ("DSW1", "G1/0/3", "AP2", "", "eth", "CAPWAP"),
              ("DSW1", "G1/0/10", "ADM", "", "eth"),
              ("AP1", "", "LT", "", "wifi", "WPA2"), ("AP2", "", "SP", "", "wifi", "WPA2-PSK")]
T["phase-2-acces-reseau/lab-2.7-wlan-wlc"] = [dict(title="Lab 2.7 — WLAN WLC + LAP", w=1120, h=740, nodes=WLAN_NODES, links=WLAN_LINKS)]

# ---------------- PHASE 3 ----------------
def triangle(title, v6=False):
    if v6:
        info = {"ISP": ["Lo0 2001:4860:4860::8888"], "R1": ["Lo1 2001:db8:acad:1::1/64", "LLA fe80::1"],
                "R2": ["LLA fe80::2"], "R3": ["LLA fe80::3"],
                "PC2": ["2001:db8:acad:2::10/64", "GW fe80::2"], "PC3": ["2001:db8:acad:3::10/64", "GW fe80::3"]}
        nets = ["2001:db8:ffff::/64", "2001:db8:acad:12::/64", "2001:db8:acad:13::/64", "2001:db8:acad:23::/64",
                "2001:db8:acad:2::/64", "2001:db8:acad:3::/64"]
        ifs = ["::1", "::2", "::1", "::2", "::1", "::3", "::2", "::3", "::1", "::1"]
    else:
        info = {"ISP": ["Lo0 8.8.8.8/32"], "R1": ["Lo1 10.1.0.1/24 (LAN R1)"], "R2": [], "R3": [],
                "PC2": ["10.2.0.10/24", "GW 10.2.0.1"], "PC3": ["10.3.0.10/24", "GW 10.3.0.1"]}
        nets = ["203.0.113.0/30", "10.255.255.0/30", "10.255.255.4/30", "10.255.255.8/30", "10.2.0.0/24", "10.3.0.0/24"]
        ifs = [".1", ".2", ".1", ".2", ".5", ".6", ".9", ".10", ".1", ".1"]
    return dict(title=title, w=1100, h=820,
                nodes={"ISP": ("cloud", 550, 70, "ISP", info["ISP"]),
                       "R1": ("router", 550, 250, "R1", info["R1"]),
                       "R2": ("router", 280, 450, "R2", info["R2"]), "R3": ("router", 820, 450, "R3", info["R3"]),
                       "SW2": ("switch", 280, 590, "SW2", []), "SW3": ("switch", 820, 590, "SW3", []),
                       "PC2": ("pc", 280, 710, "PC2", info["PC2"]), "PC3": ("pc", 820, 710, "PC3", info["PC3"])},
                links=[("ISP", "G0/0/0 " + ifs[0], "R1", "G0/0/2 " + ifs[1], "eth", nets[0]),
                       ("R1", "G0/0/0 " + ifs[2], "R2", "G0/0/0 " + ifs[3], "eth", nets[1]),
                       ("R1", "G0/0/1 " + ifs[4], "R3", "G0/0/0 " + ifs[5], "eth", nets[2]),
                       ("R2", "G0/0/1 " + ifs[6], "R3", "G0/0/1 " + ifs[7], "eth", nets[3]),
                       ("R2", "G0/0/2 " + ifs[8], "SW2", "Fa0/24", "eth", nets[4]),
                       ("R3", "G0/0/2 " + ifs[9], "SW3", "Fa0/24", "eth", nets[5]),
                       ("SW2", "Fa0/1", "PC2", "", "eth"), ("SW3", "Fa0/1", "PC3", "", "eth")])

T["phase-3-connectivite-ip/lab-3.1-routage-statique-ipv4"] = [triangle("Lab 3.1 — Triangle IPv4 (statique)")]
T["phase-3-connectivite-ip/lab-3.2-routage-statique-ipv6"] = [triangle("Lab 3.2 — Triangle IPv6 (statique)", v6=True)]
T["phase-3-connectivite-ip/lab-3.3-ospf-point-a-point"] = [triangle("Lab 3.3 — OSPFv2 area 0 (P2P) · RID 1.1.1.1 / 2.2.2.2 / 3.3.3.3")]

T["phase-3-connectivite-ip/lab-3.4-ospf-multi-acces-dr-bdr"] = [dict(
    title="Lab 3.4 — OSPF multi-accès DR/BDR", w=1080, h=500,
    zones=[(40, 250, 1000, 200, "Segment broadcast 10.0.123.0/24 — area 0", "#1e6fb8")],
    nodes={"R1": ("router", 150, 120, "R1", ["RID 1.1.1.1 · prio 255 → DR", "Lo0 10.10.1.1/24"]),
           "R2": ("router", 410, 120, "R2", ["RID 2.2.2.2 · prio 100 → BDR", "Lo0 10.10.2.1/24"]),
           "R3": ("router", 670, 120, "R3", ["RID 3.3.3.3 · prio 1 → DROTHER", "Lo0 10.10.3.1/24"]),
           "R4": ("router", 930, 120, "R4", ["RID 4.4.4.4 · prio 0 → DROTHER", "Lo0 10.10.4.1/24"]),
           "SW1": ("switch", 540, 380, "SW1", ["2960"])},
    links=[("R1", "G0/0/0 .1", "SW1", "Fa0/1", "eth"), ("R2", "G0/0/0 .2", "SW1", "Fa0/2", "eth"),
           ("R3", "G0/0/0 .3", "SW1", "Fa0/3", "eth"), ("R4", "G0/0/0 .4", "SW1", "Fa0/4", "eth")])]

T["phase-3-connectivite-ip/lab-3.5-hsrp"] = [dict(
    title="Lab 3.5 — HSRPv2 + OSPF", w=1100, h=780,
    nodes={"R1": ("router", 550, 80, "R1", ["Lo0 8.8.8.8 (Internet)", "RID 1.1.1.1"]),
           "DSW1": ("l3switch", 270, 290, "DSW1", ["Active V10/V99 (prio 150)", "V10 .2 · V20 .2 · V99 .2"]),
           "DSW2": ("l3switch", 830, 290, "DSW2", ["Active V20 (prio 150)", "V10 .3 · V20 .3 · V99 .3"]),
           "ASW1": ("switch", 550, 500, "ASW1", ["10.10.99.251"]),
           "PC1": ("pc", 420, 650, "PC1", ["10.10.10.10/24", "GW VIP 10.10.10.1"]),
           "PC2": ("pc", 680, 650, "PC2", ["10.10.20.10/24", "GW VIP 10.10.20.1"])},
    links=[("R1", "G0/0/0 .1", "DSW1", "G1/0/24 .2", "routed", "10.255.255.0/30"),
           ("R1", "G0/0/1 .5", "DSW2", "G1/0/24 .6", "routed", "10.255.255.4/30"),
           ("DSW1", "G1/0/22-23", "DSW2", "G1/0/22-23", "ec", "Po1 LACP"),
           ("DSW1", "G1/0/1", "ASW1", "G0/1", "trunk"), ("DSW2", "G1/0/1", "ASW1", "G0/2", "trunk"),
           ("ASW1", "Fa0/1", "PC1", "", "eth"), ("ASW1", "Fa0/2", "PC2", "", "eth")])]

T["phase-3-connectivite-ip/lab-3.6-defi-3-sites-dual-stack"] = [dict(
    title="Lab 3.6 — Défi 3 sites dual-stack", w=1160, h=940,
    nodes={"ISP": ("cloud", 550, 60, "ISP", ["8.8.8.8 · 2001:4860:4860::8888"]),
           "HQR": ("router", 550, 200, "HQ-R", ["RID 1.1.1.1"]),
           "CORE": ("l3switch", 550, 360, "HQ-CORE", ["RID 2.2.2.2", "V10 10.10.10.1 · V20 10.10.20.1"]),
           "ASW": ("switch", 950, 360, "ASW-HQ", []),
           "PH1": ("pc", 880, 500, "PC-HQ1", ["V10 10.10.10.10"]), "PH2": ("pc", 1040, 500, "PC-HQ2", ["V20 10.10.20.10"]),
           "BR1": ("router", 290, 580, "BR1-R", ["RID 3.3.3.3", "ROAS V10 10.20.10.1"]),
           "BR2": ("router", 810, 580, "BR2-R", ["RID 4.4.4.4", "ROAS V10 10.30.10.1"]),
           "SB1": ("switch", 290, 730, "SW-BR1", []), "SB2": ("switch", 810, 730, "SW-BR2", []),
           "PB1": ("pc", 290, 850, "PC-BR1", ["10.20.10.10"]), "PB2": ("pc", 810, 850, "PC-BR2", ["10.30.10.10"])},
    links=[("ISP", "G0/0/0 .1", "HQR", "G0/0/1 .2", "eth", "203.0.113.0/30"),
           ("HQR", "G0/0/0 .14", "CORE", "G1/0/24 .13", "routed", "10.255.255.12/30"),
           ("CORE", "G1/0/1 .1", "BR1", "G0/0/0 .2", "routed", "10.255.255.0/30"),
           ("CORE", "G1/0/2 .5", "BR2", "G0/0/0 .6", "routed", "10.255.255.4/30"),
           ("BR1", "S0/1/0 .9 DCE", "BR2", "S0/1/0 .10", "serial", "10.255.255.8/30 (secours)"),
           ("CORE", "G1/0/10", "ASW", "G0/1", "trunk"),
           ("ASW", "Fa0/1", "PH1", "", "eth"), ("ASW", "Fa0/2", "PH2", "", "eth"),
           ("BR1", "G0/0/1", "SB1", "G0/1", "trunk"), ("BR2", "G0/0/1", "SB2", "G0/1", "trunk"),
           ("SB1", "Fa0/1", "PB1", "", "eth"), ("SB2", "Fa0/1", "PB2", "", "eth")])]

# ---------------- PHASE 4 / 5 (topologie Services) ----------------
SERV_NODES = {
    "EXT": ("server", 180, 80, "SRV-EXT", ["8.8.8.8/24 · Web + DNS"]),
    "ISP": ("router", 560, 80, "ISP", []),
    "R1": ("router", 560, 250, "R1-EDGE", ["NAT · ACL · DHCP"]),
    "SWD": ("switch", 900, 250, "SW-DMZ", ["DMZ 172.16.0.0/24"]),
    "DMZ": ("server", 1100, 250, "SRV-DMZ", ["172.16.0.10", "NAT ↔ 198.51.100.10"]),
    "DSW1": ("l3switch", 560, 430, "DSW1", ["SVI V10/20/30/99 = .1"]),
    "ASW1": ("switch", 290, 600, "ASW1", ["10.10.99.251"]),
    "PC1": ("pc", 90, 770, "PC1", ["V10 DHCP"]), "PC2": ("pc", 230, 770, "PC2", ["V10 DHCP"]),
    "PC3": ("pc", 370, 770, "PC3", ["V20 DHCP"]), "ADM": ("pc", 510, 770, "PC-ADMIN", ["V99 10.10.99.10"]),
    "S1": ("server", 900, 470, "SRV-DNS", ["10.10.30.10 (DNS, DHCP V20)"]), "S2": ("server", 1080, 560, "SRV-LOG", ["10.10.30.20 (NTP, Syslog)"]),
    "S3": ("server", 900, 680, "SRV-NMS", ["10.10.30.30 (AAA)"]), "S4": ("server", 1080, 770, "SRV-FTP", ["10.10.30.40 (FTP, TFTP)"]),
}
SERV_LINKS = [("EXT", "Fa0", "ISP", "G0/0/1 8.8.8.1", "eth"),
              ("ISP", "G0/0/0 .1", "R1", "G0/0/1 .2 (outside)", "eth", "203.0.113.0/30"),
              ("R1", "G0/0/2 .1", "SWD", "Fa0/24", "eth"), ("SWD", "Fa0/1", "DMZ", "", "eth"),
              ("R1", "G0/0/0 .1 (inside)", "DSW1", "G1/0/24 .2", "routed", "10.255.255.0/30"),
              ("DSW1", "G1/0/1", "ASW1", "G0/1", "trunk"),
              ("ASW1", "Fa0/1", "PC1", "", "eth"), ("ASW1", "Fa0/2", "PC2", "", "eth"),
              ("ASW1", "Fa0/11", "PC3", "", "eth"), ("ASW1", "Fa0/24", "ADM", "", "eth"),
              ("DSW1", "G1/0/2", "S1", "", "eth"), ("DSW1", "G1/0/3", "S2", "", "eth"),
              ("DSW1", "G1/0/4", "S3", "", "eth"), ("DSW1", "G1/0/5", "S4", "", "eth")]
SERV = dict(title="Topologie « Services » (Phases 4 et 5)", w=1220, h=880,
            zones=[(20, 20, 1180, 130, "Internet", "#8aa4bd"), (780, 175, 420, 175, "DMZ", "#d11f1f"),
                   (20, 370, 1180, 490, "Réseau interne 10.10.0.0/16", "#1e6fb8")],
            nodes=SERV_NODES, links=SERV_LINKS)
T["phase-4-services-ip/base"] = [SERV]
for lab in ["lab-4.1-dhcp-relais", "lab-4.2-nat-pat", "lab-4.3-ntp-dns-syslog", "lab-4.4-snmp", "lab-4.5-ssh-tftp-ftp", "lab-4.6-qos"]:
    T["phase-4-services-ip/" + lab] = [SERV]
for lab in ["lab-5.1-hardening", "lab-5.2-acl", "lab-5.3-securite-l2", "lab-5.4-aaa-radius-tacacs"]:
    T["phase-5-securite/" + lab] = [SERV]

T["phase-5-securite/lab-5.3-securite-l2"] = [dict(
    title="Lab 5.3 — Sécurité L2 sur ASW1", w=1100, h=560,
    nodes={"DSW1": ("l3switch", 550, 80, "DSW1", ["relais DHCP → 10.255.255.1"]),
           "ASW1": ("switch", 550, 260, "ASW1", ["DHCP snooping · DAI · port-security"]),
           "PC1": ("pc", 120, 440, "PC1", ["V10 DHCP"]), "PC2": ("pc", 330, 440, "PC2", ["V10 DHCP"]),
           "PIR": ("laptop", 550, 440, "PC-PIRATE", ["V10 · max 1 MAC"]),
           "ROG": ("server", 760, 440, "ROGUE-DHCP", ["10.10.10.200 (malveillant)"]),
           "PC3": ("pc", 970, 440, "PC3", ["V20 DHCP"])},
    links=[("DSW1", "G1/0/1", "ASW1", "G0/1 (trust)", "trunk"),
           ("ASW1", "Fa0/1", "PC1", "", "eth"), ("ASW1", "Fa0/2", "PC2", "", "eth"),
           ("ASW1", "Fa0/3", "PIR", "", "eth"), ("ASW1", "Fa0/4", "ROG", "", "eth"), ("ASW1", "Fa0/11", "PC3", "", "eth")])]

T["phase-5-securite/lab-5.5-vpn-ipsec"] = [dict(
    title="Lab 5.5 — VPN IPsec site-à-site", w=1100, h=660,
    zones=[(40, 170, 330, 450, "Siège 10.10.0.0/16", "#1e6fb8"), (730, 170, 330, 450, "Agence 10.20.0.0/16", "#2e9e6b")],
    nodes={"ISP": ("cloud", 550, 70, "ISP", ["« Internet »"]),
           "R1": ("router", 200, 260, "R1-EDGE", ["203.0.113.2"]), "BR": ("router", 900, 260, "BR-R", ["203.0.113.6"]),
           "DSW1": ("l3switch", 200, 420, "DSW1", []), "PC1": ("pc", 200, 550, "PC1", ["10.10.10.x"]),
           "SWB": ("switch", 900, 420, "SW-BR", []), "PCB": ("pc", 900, 550, "PC-BR", ["10.20.10.10/24"])},
    links=[("ISP", "G0/0/0 .1", "R1", "G0/0/1", "eth", "203.0.113.0/30"),
           ("ISP", "G0/0/2 .5", "BR", "G0/0/1", "eth", "203.0.113.4/30"),
           ("R1", "", "BR", "", "vpn", "IPsec AES-256 · ESP"),
           ("R1", "G0/0/0", "DSW1", "G1/0/24", "routed"), ("DSW1", "", "PC1", "", "eth"),
           ("BR", "G0/0/0 10.20.10.1", "SWB", "Fa0/24", "eth"), ("SWB", "Fa0/1", "PCB", "", "eth")])]

T["phase-5-securite/lab-5.6-wlan-wpa2-enterprise"] = [dict(
    title="Lab 5.6 — WPA2-Enterprise (802.1X + RADIUS)", w=1120, h=740,
    nodes=dict(WLAN_NODES, RAD=("server", 940, 400, "SRV-RADIUS", ["192.168.99.50", "AAA RADIUS"]),
               LT=("laptop", 300, 600, "Laptop1", ["NetCorp-Staff", "802.1X alice"])),
    links=WLAN_LINKS + [("DSW1", "G1/0/11", "RAD", "", "eth")])]

# ---------------- PHASE 6 ----------------
SDN = dict(title="Labs 6.2 / 6.3 — Contrôleur SDN", w=1100, h=640,
           nodes={"R1": ("router", 550, 80, "R1-EDGE", ["10.255.255.1"]),
                  "DSW1": ("l3switch", 550, 250, "DSW1", ["10.10.99.1"]),
                  "ASW1": ("switch", 300, 420, "ASW1", ["10.10.99.251"]),
                  "ADM": ("pc", 300, 570, "PC-ADMIN", ["10.10.99.10", "Programming (Python)"]),
                  "CTRL": ("controller", 820, 420, "NET-CTRL", ["10.10.99.254", "API REST /api/v1"]),
                  "REAL": ("laptop", 1000, 570, "Votre PC réel", ["localhost:58000", "pt_controller_client.py"])},
           links=[("R1", "G0/0/0", "DSW1", "G1/0/24", "routed"), ("DSW1", "G1/0/1", "ASW1", "G0/1", "trunk"),
                  ("ASW1", "Fa0/24", "ADM", "", "eth"), ("DSW1", "G1/0/12", "CTRL", "Gig0", "eth"),
                  ("CTRL", "", "REAL", "", "console", "accès externe REST")])
T["phase-6-automatisation/lab-6.2-controleur-sdn"] = [SDN]
T["phase-6-automatisation/lab-6.3-python-packet-tracer"] = [SDN]

# ---------------- CAPSTONE ----------------
T["capstone-entreprise"] = [dict(
    title="Capstone NetCorp — HQ + Agence + DMZ", w=1600, h=1210,
    zones=[(20, 20, 1560, 135, "Internet", "#8aa4bd"), (20, 175, 330, 290, "DMZ 172.16.0.0/24", "#d11f1f"),
           (1230, 175, 350, 530, "Agence BR — 10.20.0.0/16", "#2e9e6b"),
           (20, 480, 1190, 700, "Siège HQ — 10.10.0.0/16", "#1e6fb8")],
    nodes={
        "INT": ("server", 1120, 85, "SRV-INTERNET", ["8.8.8.8"]),
        "ISP": ("router", 800, 85, "ISP", []),
        "HQR": ("router", 560, 260, "HQ-R1", ["NAT · ACL · DHCP · IPsec", "OSPF DR 1.1.1.1"]),
        "SWD": ("switch", 180, 250, "SW-DMZ", []),
        "WEB": ("server", 180, 380, "SRV-WEB", ["172.16.0.10 ↔ 198.51.100.10"]),
        "BRR": ("router", 1400, 260, "BR-R1", ["ROAS · DHCP · PAT"]),
        "BRA": ("switch", 1400, 450, "BR-ASW1", ["V110 USERS · V199 MGMT"]),
        "PB1": ("pc", 1320, 600, "PC-BR1", ["10.20.10.x"]), "PB2": ("pc", 1480, 600, "PC-BR2", ["10.20.10.x"]),
        "D1": ("l3switch", 560, 590, "HQ-DSW1", ["actif V10/30/99"]),
        "D2": ("l3switch", 900, 590, "HQ-DSW2", ["actif V20/40/41"]),
        "A1": ("switch", 560, 900, "HQ-ASW1", ["port-sec · snooping · DAI"]),
        "A2": ("switch", 900, 900, "HQ-ASW2", ["port-sec · snooping · DAI"]),
        "PC1": ("pc", 470, 1070, "PC1", ["V10 DHCP"]), "PH": ("phone", 650, 1070, "IP-PHONE+PC2", ["V10 / voice V20"]),
        "PC3": ("pc", 810, 1070, "PC3", ["V10 DHCP"]), "ADM": ("pc", 990, 1070, "PC-ADMIN", ["V99 10.10.99.20"]),
        "DNS": ("server", 120, 570, "SRV-DNS", ["10.10.30.10"]),
        "SYS": ("server", 120, 730, "SRV-SYS", ["10.10.30.20"]),
        "AP1": ("ap", 120, 890, "LAP1", ["V99"]), "LT": ("laptop", 140, 1070, "Laptop-STAFF", ["WPA2-Ent · V40"]),
        "AAA": ("server", 1120, 550, "SRV-AAA", ["10.10.30.30"]),
        "FTP": ("server", 1120, 660, "SRV-FTP", ["10.10.30.40"]),
        "WLC": ("wlc", 1120, 770, "WLC1", ["10.10.99.10"]),
        "CTRL": ("controller", 1120, 870, "NET-CTRL", ["10.10.99.254"]),
        "AP2": ("ap", 1120, 990, "LAP2", ["V99"]), "SP": ("phone_m", 1330, 1060, "Smartphone", ["GUEST · V41"]),
    },
    links=[("ISP", "G0/0/2", "INT", "", "eth", "8.8.8.0/24"),
           ("ISP", "G0/0/0 .1", "HQR", "G0/0/0 .2", "eth", "203.0.113.0/30"),
           ("ISP", "G0/0/1 .5", "BRR", "G0/0/0 .6", "eth", "203.0.113.4/30"),
           ("HQR", "", "BRR", "", "vpn", "VPN IPsec 10.10/16 ⇄ 10.20/16"),
           ("HQR", "G0/0/2 .1", "SWD", "", "eth"), ("SWD", "", "WEB", "", "eth"),
           ("BRR", "G0/0/1", "BRA", "G0/1", "trunk"), ("BRA", "Fa0/1", "PB1", "", "eth"), ("BRA", "Fa0/2", "PB2", "", "eth"),
           ("HQR", "G0/0/1 .1", "D1", "G1/0/24", "eth", "TRANSIT V900 10.255.255.0/29"),
           ("D1", "G1/0/22-23", "D2", "G1/0/22-23", "ec", "Po1 LACP"),
           ("D1", "G1/0/1", "A1", "G0/1", "trunk"), ("D2", "G1/0/1", "A1", "G0/2", "trunk"),
           ("D1", "G1/0/2", "A2", "G0/1", "trunk"), ("D2", "G1/0/2", "A2", "G0/2", "trunk"),
           ("A1", "Fa0/1", "PC1", "", "eth"), ("A1", "Fa0/2", "PH", "", "eth"),
           ("A2", "Fa0/1", "PC3", "", "eth"), ("A2", "Fa0/24", "ADM", "", "eth"),
           ("D1", "G1/0/5", "DNS", "", "eth"), ("D1", "G1/0/6", "SYS", "", "eth"), ("D1", "G1/0/11", "AP1", "", "eth"),
           ("D2", "G1/0/5", "AAA", "", "eth"), ("D2", "G1/0/6", "FTP", "", "eth"),
           ("D2", "G1/0/10", "WLC", "", "trunk"), ("D2", "G1/0/12", "CTRL", "", "eth"), ("D2", "G1/0/11", "AP2", "", "eth"),
           ("AP1", "", "LT", "", "wifi"), ("AP2", "", "SP", "", "wifi")])]

# ---------------- PHASE 7 (réutilise les topologies de base) ----------------
T["phase-7-troubleshooting/lab-7.1-pannes-couches-1-2"] = T["phase-2-acces-reseau/lab-2.4-rapid-pvst"] + T["phase-2-acces-reseau/lab-2.5-etherchannel"]
T["phase-7-troubleshooting/lab-7.2-pannes-couche-3"] = T["phase-3-connectivite-ip/lab-3.3-ospf-point-a-point"] + T["phase-3-connectivite-ip/lab-3.5-hsrp"]
T["phase-7-troubleshooting/lab-7.3-pannes-services-securite"] = [SERV]
