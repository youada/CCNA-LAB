# Base Phase 4 — Construire la topologie "Services"

![Topologie](images/topologie.png)

> Schéma vectoriel : `images/topologie.svg` · Version web : ouvrez `site/index.html`.

1. Placez et câblez les équipements selon le [schéma de la phase](../README.md).
2. Appliquez les configurations de `solution/` (ou mieux : écrivez-les vous-même, c'est une révision des phases 2–3).
3. Serveurs (*Desktop → IP Configuration*) en adressage statique ; **désactivez** tous les services inutiles (*Services*), ils seront activés dans chaque lab.
4. PC1, PC2, PC3 : laissez en **DHCP** (ils n'obtiendront une adresse qu'au lab 4.1).
5. Vérification : PC-ADMIN (statique 10.10.99.10/24 GW .1) → `ping 8.8.8.8` ✅ (pas encore de NAT : l'ISP a une route de retour vers 10.0.0.0/8 — **elle sera supprimée au lab 4.2**).
6. Sauvegardez `services-base.pkt`.
