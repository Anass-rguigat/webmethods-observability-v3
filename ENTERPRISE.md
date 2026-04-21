# Exigences « grande entreprise » — ce que ce projet couvre et ce qu’il faut ajouter

Tu veux : **tester sans webMethods** (simulateurs) ; chez le client **ne changer que la configuration** pour un monitoring **digne d’une prod sérieuse**. Ce document fixe le cadre **honnête** et **actionnable**.

## 1. Ce que le dépôt fournit déjà (socle produit)

| Domaine | Contenu |
|--------|---------|
| Métriques | JMX → agent → backend → **Prometheus** (`wm_*` + scrape Actuator) |
| Logs | Fichiers → agent → backend → **Loki** → Grafana |
| Dashboards / alertes | **Grafana**, règles **Prometheus**, **Alertmanager** |
| Bascule lab → client | **`docker/.env.example`** + variables dans **`application.yml`** (sans rebuild si tu changes surtout via `.env` / montages) |

**Configuration sans recompiler** : place un fichier **`docker/.env`** (copie de **`.env.example`**) avec `WM_AGENT_JMX_*`, `WM_AGENT_LOG_PATH_*`, etc. Docker Compose injecte ces valeurs dans **`wm-agent`** / **`wm-backend`**.

## 2. « Comme les grandes entreprises » — réaliste

Les grands comptes exigent souvent **en plus** du cœur métier :

| Exigence enterprise | Dans ce repo | Piste habituelle |
|---------------------|--------------|------------------|
| **Sécurité** (TLS, secrets, RBAC) | Grafana mot de passe par défaut ; pas de TLS interne | Reverse proxy (Traefik / NGINX), **Vault** / secrets orchestrateur, SSO Grafana |
| **Haute disponibilité** | Compose single-node | **Kubernetes**, Loki/Prometheus **clusterisés**, stockage répliqué |
| **Rétention / conformité** | Rétention Prometheus / Loki basique | Politique **RGPD**, durées légales, **anonymisation** des logs |
| **SOC / ticketing** | Alertmanager sans webhook métier | **PagerDuty**, **ServiceNow**, webhooks dédiés |
| **Traces** | Tempo prêt ; peu d’instrumentation OTLP | **OpenTelemetry** sur les applications client |
| **Métriques 100 % identiques à Software AG** | Simulateurs **≠** produit sous licence | **Mapper** les vrais MBeans / logs sur site (atelier avec le client) |

**Conclusion** : le projet est un **socle d’observabilité** sérieux ; « tout ce qu’une fortune 500 exige » inclut souvent **processus et outils** hors code (réseau, IAM, exploitation 24/7) — à cadrer en **projet d’implémentation** avec le client.

## 3. Simulateurs vs webMethods réel (encore une fois)

- **Simulateurs** : jamais une copie **exacte** du binaire / des MBeans Software AG ; ils servent à **valider la chaîne** sans licence.
- **Client avec licence** : **même** agent, **même** backend, **même** Grafana — **paramètres** pointant vers **ses** serveurs → monitoring **réel** de **son** installation (dans la limite des MBeans et logs exposés).

## 4. Check-list avant mise en prod client

1. Remplir **`docker/.env`** (hôtes JMX, ports, chemins de log ; tester depuis le conteneur `wm-agent` : `telnet` / `nc` vers ports JMX).
2. Monter les **volumes** ou chemins pour que l’agent **lise** les fichiers de log réels.
3. Vérifier **Prometheus → Targets** et **Grafana → Explore → Loki**.
4. Renforcer **Grafana** (comptes, HTTPS), **secrets** (ne pas committer `.env`).
5. Définir **rétention** Loki/Prometheus et **sauvegardes** selon le client.

## 5. Fichiers utiles

- **`CLIENT_WEBMETHODS.md`** — argumentaire client et paramètres JMX / logs.
- **`docker/.env.example`** — modèle de variables pour **un seul endroit** à éditer entre lab et prod.

## 6. Angular Frontend Security Controls (wm-portal)

Contrôles côté portail Angular / Nginx alignés avec une posture « prod » raisonnable :

- **JWT en mémoire uniquement** — pas de `localStorage` / `sessionStorage` pour le jeton ; il disparaît au rechargement de page.
- **RBAC** — rôles (`VIEWER`, `OPERATOR`, `ADMIN`) vérifiés dans le garde de route (`authGuard`) selon `route.data['roles']`.
- **Rate-limit guard** — garde côté client pour limiter la fréquence des appels sensibles (complément au rate limiting serveur / Nginx).
- **Sanitisation des entrées** — normalisation / filtrage des champs texte avant envoi (ex. login).
- **En-têtes CSP** — politique de contenu configurée côté application (Nginx peut renforcer en prod).
- **Rate limit Nginx** — zone `limit_req` sur les appels API proxifiés (voir `wm-portal/nginx/nginx.conf`).
- **CORS restreint** — le portail en dev utilise le proxy Angular ; en prod, restreindre les origines au domaine du portail / de l’API.
- **Conteneur non-root** — image Nginx avec utilisateur non privilégié (UID 101) pour servir les fichiers statiques.

### Accessibilité et qualité front

Depuis le répertoire **`wm-portal`** : exécuter `ng lint` pour vérifier **0 erreur** ESLint sur les sources du portail.

### Dépendances npm (`npm audit`)

- Des **`overrides`** dans `wm-portal/package.json` remontent des versions corrigées pour des paquets **transitifs** (`tmp`, `tar`, `picomatch`, `serialize-javascript`, `webpack`) afin de réduire les alertes **HIGH** liées à la chaîne d’outillage.
- Les avis **HIGH** restants portent surtout sur **`@angular/*` ≤ 19.2.15** (XSRF / XSS signalés par GitHub Advisory) et sur la chaîne **dev** (`vite` / `esbuild` / `webpack-dev-server`) tant que le workspace reste en **Angular 17**. La voie supportée est une migration **majeure par étapes** : `ng update @angular/core@18` puis `ng update @angular/core@19` jusqu’à **≥ 19.2.16** (voir [Angular Update Guide](https://update.angular.dev/?v=17.0-18.0)).
- Commande de contrôle : `npm audit --audit-level=high` (dans **`wm-portal`**).

### Analyse des bundles

Le builder **application** d’Angular 17 produit un `stats.json` au format **esbuild** (`dist/wm-portal/stats.json`), pas un rapport Webpack classique. Après `npm run build:stats`, lancer **`npm run analyze`** pour générer un rapport HTML (`dist/wm-portal/bundle-report.html`) via **esbuild-visualizer**. Le script **`npm run check:main-gzip`** vérifie que le fichier **`main-*.js`** gzip reste **sous 500 Ko** (objectif perf).

### Image Docker (scan)

Sur une machine avec **Docker**, construire l’image puis lancer par exemple **`docker scout cves wm-portal`** (ou **`docker scan wm-portal`** selon la version) pour un contrôle CVE sur l’image Nginx finale — non exécuté dans tous les environnements de développement.

---

*Objectif du dépôt : **un seul produit d’observabilité**, démo sur simulateurs, industrialisation chez le client par **configuration** et **pratiques** d’exploitation — pas la promesse que le simulateur **remplace** Software AG ligne pour ligne.*
