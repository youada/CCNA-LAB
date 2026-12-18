# Lab 6.1 — JSON & API REST

**Niveau** 🟠 · **Durée** 1 h 30 · **Blueprint** 6.1, 6.2, 6.5, 6.7

## 📖 Pourquoi automatiser ?
| Réseau traditionnel (box-by-box) | Réseau piloté par contrôleur / automatisé |
|---|---|
| Configuration CLI manuelle, équipement par équipement | Intention définie une fois, poussée partout |
| Erreurs humaines, dérive de configuration | Cohérence, idempotence, versioning (Git) |
| Plan de contrôle distribué sur chaque équipement | Plan de contrôle (partiellement) centralisé |
| Lent à déployer | Rapide, reproductible, testable |

**Plans** : *management plane* (SSH, SNMP, API), *control plane* (OSPF, STP, ARP : construit les tables), *data plane* (forwarding des trames/paquets).

**APIs** : *Northbound* (contrôleur ↔ applications, ex. REST) · *Southbound* (contrôleur ↔ équipements : OpenFlow, NETCONF, RESTCONF, SSH/CLI, SNMP, OpFlex).

## 📖 REST
| CRUD | HTTP | Exemple |
|---|---|---|
| Create | **POST** | créer un VLAN |
| Read | **GET** | lister les équipements |
| Update | **PUT** (remplace) / **PATCH** (modifie partiellement) | changer une description |
| Delete | **DELETE** | supprimer un utilisateur |

Contraintes REST : client-serveur, **stateless**, cacheable, interface uniforme, système en couches, (code à la demande).

| Code | Signification |
|---|---|
| 200 OK / 201 Created / 204 No Content | succès |
| 400 Bad Request / 401 Unauthorized / 403 Forbidden / 404 Not Found | erreur client |
| 500 Internal Server Error / 503 Service Unavailable | erreur serveur |

Authentification : Basic, **token** (`X-Auth-Token`), clé d'API, OAuth. Formats de données : **JSON**, XML, YAML.

## 📖 JSON
- Objet `{ "cle": valeur }` ; tableau `[ ... ]` ; types : string `"..."`, number, `true`/`false`, `null`, objet, tableau.
- Clés **toujours** entre guillemets doubles. Pas de virgule après le dernier élément. Pas de commentaires.

## 🛠️ Exercices
### 1. Trouvez les 4 erreurs
```json
{
  'hostname': "R1",
  "interfaces": [
    {"name": "G0/0/0", "ip": "10.0.0.1", "enabled": True},
    {"name": "G0/0/1", "ip": "10.0.1.1", "enabled": false},
  ]
  "vlans": [10, 20, 30]
}
```
### 2. Lecture
Avec le JSON ci-dessous, quelle est la valeur de `devices[1]["interfaces"][0]["status"]` ? Combien d'interfaces "up" au total ?
```json
{
  "devices": [
    {"hostname": "DSW1", "interfaces": [{"name": "Vlan10", "status": "up"}, {"name": "Vlan20", "status": "up"}]},
    {"hostname": "ASW1", "interfaces": [{"name": "Fa0/1", "status": "down"}, {"name": "Fa0/2", "status": "up"}]}
  ]
}
```
### 3. Écriture
Écrivez le JSON représentant votre topologie Services : liste des équipements avec hostname, rôle, IP de management et liste des VLAN.

### 4. Requêtes HTTP
Pour chacune, donnez la méthode et un code de retour attendu :
a) Lister les équipements · b) Ajouter un équipement · c) Remplacer complètement sa config · d) Supprimer un utilisateur inexistant · e) Appeler l'API sans token.

<details><summary>Réponses</summary>

1. Guillemets simples sur `'hostname'` · `True` → `true` · virgule après le dernier objet du tableau · virgule manquante après `]` avant `"vlans"`.
2. `"down"` ; 3 interfaces up.
3. Voir `solution/topologie-services.json`.
4. a) GET 200 · b) POST 201 · c) PUT 200/204 · d) DELETE 404 · e) 401.
</details>
