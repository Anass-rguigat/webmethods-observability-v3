# webMethods réel vs simulateurs — même projet, deux modes d’usage

## Idée à vendre au client

| Qui | Rôle | Licence webMethods |
|-----|------|--------------------|
| **Toi (intégrateur / démo)** | Tu **testes** toute la stack (Grafana, Loki, Prometheus, agent, backend) avec les **simulateurs** Docker, **sans** licence Software AG. | Non requise pour le lab. |
| **Le client** | Il **garde** la même architecture (agent + backend + observabilité) et ne fait qu’**brancher** ses **vrais** serveurs IS / UM / TC (JMX + chemins de logs). | Il utilise **sa** licence / **son** contrat. |

Le code du projet **ne change pas** entre les deux cas : seuls les **paramètres de connexion** (hôtes, ports JMX, noms de MBeans, fichiers de log) sont adaptés au **monde réel** du client.

## Ce qui reste identique (simulateur ou prod)

- **wm-agent** : collecte JMX + envoi au backend + lecture des logs.
- **wm-backend** : agrégation des métriques `wm_*`, push vers Loki.
- **Docker** : Prometheus, Loki, Grafana, Alertmanager, Tempo (ou équivalent managé chez le client).
- **Grafana** : mêmes dashboards (à ajuster les requêtes PromQL si les noms de métriques changent).

## Ce que le client configure (à la place des simulateurs)

Tout se pilote depuis **`wm-agent`** :

- **Sans rebuild** : fichier **`docker/.env`** (copier **`docker/.env.example`**) — variables `WM_AGENT_*` injectées par Docker Compose ;
- ou fichier **`wm-agent/src/main/resources/application.yml`** / montage externe.

Les valeurs par défaut du YAML restent celles du **lab simulateurs** ; la prod client **surcharge** via l’environnement.

### 1. Connexion JMX vers **ses** serveurs

Remplacer les noms d’hôte Docker par les **FQDN / IP** des machines webMethods (ou `host.docker.internal` + port si l’agent tourne en conteneur sur la même machine que l’IS).

```yaml
wm:
  agent:
    jmx:
      is-host: <hôte Integration Server réel>
      is-port: <port JMX IS>
      um-host: <hôte UM réel>
      um-port: <port JMX UM>
      tc-host: <hôte Terracotta / cluster réel>
      tc-port: <port JMX TC>
```

Sur les JVM **Software AG**, il faut en général :

- exposer le **port JMX** ;
- définir **`java.rmi.server.hostname`** sur une adresse joignable depuis l’agent (souvent déjà fait par les scripts d’admin).

### 2. Noms d’objets JMX (MBeans) réels

Les simulateurs utilisent des `ObjectName` de type `com.wm:type=IntegrationServer`, etc.  
En production, les noms **peuvent différer** selon version et produit. Le client les retrouve avec **JConsole**, **VisualVM** ou la doc Software AG.

```yaml
      is-object-name: "com.wm:type=IntegrationServer"
      um-object-name: "com.wm:type=Broker"
      tc-object-name: "com.wm:type=TerracottaCluster"
```

À ajuster **ligne par ligne** si les MBeans réels ont d’autres domaines / propriétés.

### 3. Chemins des **fichiers de log** sur les serveurs

Remplacer les chemins du lab par les **vrais chemins** (souvent sous le répertoire d’installation webMethods) :

```yaml
    logs:
      paths:
        - /chemin/reel/server.log
        - /chemin/reel/um.log
        # etc.
```

L’agent doit **voir** ces fichiers (montage volume, agent installé sur la même machine, ou partage réseau selon politique de sécurité).

### 4. URL du backend

Si le backend n’est pas nommé `wm-backend` dans l’environnement du client :

```yaml
    backend-url: http://<hôte>:8090
```

## Déploiement côté client (résumé)

1. Déployer la **stack d’observabilité** (au minimum : backend, agent, Loki, Prometheus, Grafana — comme dans `docker-compose.yml`).
2. Construire l’image **wm-agent** avec une **`application.yml`** adaptée **ou** monter ce fichier au runtime.
3. Vérifier **connectivité réseau** : agent → ports JMX IS/UM/TC, agent → backend, backend → Loki.
4. Ouvrir Grafana et valider les **targets Prometheus** et les **logs** Loki.

## Phrase type pour proposition commerciale

> *« La solution d’observabilité est **la même** en démonstration (simulateurs) et en production : votre équipe ne repart pas d’un autre produit. Vous ne faites qu’**indiquer vos hôtes webMethods, vos ports JMX et vos chemins de logs** ; le reste (tableaux de bord, alertes, corrélation) est déjà en place. Les simulateurs nous permettent de valider l’intégration **sans consommer votre licence** pendant les ateliers techniques. »*

---

Voir aussi **[resultats.md](resultats.md)** (équivalence fonctionnelle) et **[run.md](run.md)** (lancement du lab simulateurs).
