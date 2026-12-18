# Lab 5.1 — Concepts de sécurité & durcissement des équipements

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

**Niveau** 🟠 · **Durée** 1 h 30 · **Blueprint** 5.1, 5.2, 5.3, 5.4

## 📖 Partie théorique (à savoir pour l'examen)
| Terme | Définition | Exemple |
|---|---|---|
| Vulnérabilité | Faiblesse exploitable | IOS non patché, Telnet activé |
| Menace (threat) | Danger potentiel qui exploite une vulnérabilité | attaquant, malware |
| Exploit | Moyen/outil utilisé pour exploiter la vulnérabilité | script, code |
| Mitigation | Contre-mesure qui réduit le risque | patch, ACL, SSH |

**Attaques courantes** : DoS/DDoS, spoofing (IP/MAC/ARP), reflection & amplification, man-in-the-middle (ARP poisoning), reconnaissance, buffer overflow, malware (virus, ver, cheval de Troie, ransomware), social engineering (phishing, spear-phishing, whaling, vishing, smishing, pretexting, tailgating), password attacks (dictionnaire, brute-force).

**Programme de sécurité** : sensibilisation des utilisateurs, formation, contrôle d'accès physique (badges, caméras, salle serveur verrouillée).

**Authentification** : quelque chose que l'on **sait** (mot de passe), que l'on **a** (token, smartphone), que l'on **est** (biométrie) → **MFA** = au moins deux catégories différentes. Certificats numériques (PKI, CA). Politique de mots de passe : longueur, complexité, expiration, pas de réutilisation.

## 🎯 Objectifs pratiques
Durcir R1-EDGE, DSW1 et ASW1 selon une **baseline de sécurité** d'entreprise.

## 🛠️ Tâches (baseline à appliquer sur chaque équipement)
1. `security passwords min-length 10`.
2. `enable algorithm-type scrypt secret Class12345!` (type 9). Si PT refuse, `enable secret Class12345!` (type 5).
3. Utilisateurs locaux : `username admin privilege 15 algorithm-type scrypt secret Cisco12345!` (ou `secret`).
4. `service password-encryption`.
5. Protection brute-force : `login block-for 120 attempts 3 within 60`, `login on-failure log`, `login on-success log`.
6. Console et VTY : `login local`, `exec-timeout 5 0`, VTY en `transport input ssh` + `access-class`.
7. Désactiver les services inutiles : `no ip http server`, `no ip http secure-server` (si non utilisés), `no cdp run` sur R1-EDGE vers l'ISP (`no cdp enable` sur G0/0/1).
8. Bannière légale : `banner login` (avertissement juridique, pas de "bienvenue").
9. Switches : tous les ports inutilisés en VLAN 666 + `shutdown` ; `switchport mode access` + `switchport nonegotiate` partout où ce n'est pas un trunk.
10. Test : depuis PC-ADMIN, ratez 3 fois le login SSH sur R1-EDGE → `show login` (Quiet-Mode 120 s).

## ✅ Vérifications
| Commande | Attendu |
|---|---|
| `show running-config \| include secret` | `secret 9 $9$...` (ou 5) |
| `show login` | `Router enabled to watch for login Attacks`, `blocked for 120 seconds` après échecs |
| `show login failures` | liste des échecs |
| `show ip ssh` | SSH v2 |
| `show interfaces status` (switch) | ports inutilisés `disabled` |

## 🧠 Types de mots de passe IOS
| Type | Algorithme | Sécurité |
|---|---|---|
| 0 | clair | ❌ |
| 7 | Vigenère (réversible) | ❌ (déchiffrable en ligne) |
| 5 | MD5 | ⚠️ |
| 8 | PBKDF2-SHA256 | ✅ |
| 9 | scrypt | ✅ recommandé |
