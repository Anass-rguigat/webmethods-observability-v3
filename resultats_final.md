# Résultats affichés dans Grafana — détail pour démo client

Ce document décrit **ce que montre** le tableau de bord provisionné **« webMethods Observability Overview »** (UID `wm-overview`), les **requêtes** sous-jacentes et la **signification** de chaque indicateur.  
Il complète **[resultats.md](resultats.md)** (argumentaire simulateurs vs webMethods réel).

## Accès

- **URL** : http://localhost:3000  
- **Menu** : **Dashboards** → **Browse** → dossier **webMethods** → **webMethods Observability Overview**  
- **Rafraîchissement** : 10 s (configurable en haut du dashboard)  
- **Plage temporelle** : par défaut **6 dernières heures** (modifiable : **Last 15m**, **Last 1h**, etc.)

## Datasources utilisées

| Datasource | UID | Rôle dans ce dashboard |
|------------|-----|-------------------------|
| **Prometheus** | `Prometheus` | Tous les panneaux de métriques (sauf logs) |
| **Loki** | `Loki` | Panneau **Logs webMethods** |

## Panneaux métriques (Prometheus)

Les valeurs proviennent du **scrape** de `wm-backend` (métriques agrégées `wm_*` issues du JMX via l’agent) et sont cohérentes avec **Explore → Prometheus** si vous tapez la même expression.

### Ligne 1 — Integration Server (IS)

| Panneau | Requête PromQL | Définition / interprétation |
|---------|----------------|----------------------------|
| **IS - Active Sessions** | `wm_is_active_sessions` | Nombre de **sessions actives** simulées sur l’IS (charge utilisateur / connexions logiques). |
| **IS - Total Invocations** | `wm_is_total_invocations` | **Nombre cumulé** d’invocations de services traitées (gauge mise à jour par le simulateur / scénarios). Augmente avec le trafic (`traffic-generator`). |
| **IS - Total Errors** | `wm_is_total_errors` | **Erreurs cumulées** côté IS (gauge). Seuil visuel : vert à 0, rouge dès ≥ 1 (selon seuils du panneau). |
| **IS - Average Latency (ms)** | `wm_is_average_latency` | **Latence moyenne** des traitements (ms). Utilisée aussi par l’alerte **ISHighLatency** (> 500 ms pendant 5 min). |

### Ligne 2 — Universal Messaging (UM)

| Panneau | Requête PromQL | Définition / interprétation |
|---------|----------------|----------------------------|
| **UM - Queue Depth** | `wm_um_queue_depth` | **Profondeur** de la file simulée (messages en attente). Alerte **UMQueueOverloaded** si > 1000 pendant 2 min. |
| **UM - Consumer Lag** | `wm_um_consumer_lag` | **Retard** des consommateurs (unité cohérente avec le simulateur). Indicateur de backlog côté messaging. |
| **UM - Messages Produced vs Consumed** | `wm_um_messages_produced`, `wm_um_messages_consumed` | Deux séries : **produits** vs **consommés**. Permet de voir le déséquilibre producteur/consommateur dans le temps. |

### Ligne 3 — Terracotta / cache (TC)

| Panneau | Requête PromQL | Définition / interprétation |
|---------|----------------|----------------------------|
| **TC - Cache Hit Ratio (%)** | `wm_tc_cache_hit_ratio * 100` | **Taux de succès du cache** (0–100 %). Alerte **TCCacheHitRatioLow** si le ratio (0–1 côté métrique brute) < 0.7 pendant 10 min. |
| **TC - Memory Usage (MB)** | `wm_tc_memory_usage / 1048576` | **Mémoire** utilisée par le nœud cache (conversion octets → Mo). |
| **TC - Replication Latency (ms)** | `wm_tc_replication_latency` | **Latence de réplication** simulée entre nœuds (ms), utile pour surveiller la santé du cluster cache. |

## Panneau logs (Loki)

| Panneau | Requête LogQL | Définition / interprétation |
|---------|---------------|----------------------------|
| **Logs webMethods** | `{app="wm-observability"}` | Affiche les lignes **ingérées par Loki** après envoi par **wm-backend** (labels `app`, `source`, `level`). Contenu typique : invocations de service, messages de file, événements cache (**HIT/MISS** — ce ne sont pas des erreurs applicatives). |

### Filtrer pour une démo plus ciblée (Explore)

- Tous les logs applicatifs du pipeline : `{app="wm-observability"}`
- Filtrer par texte : `{app="wm-observability"} |= "ERROR"`
- Par composant (si le label est présent) : `{app="wm-observability", source="IS"}` (adapter selon les labels réellement stockés)

## Alertes Prometheus (liées aux mêmes métriques)

Visibles dans **Prometheus** → **Alerts** (pas toutes sur le dashboard Grafana par défaut) :

| Alerte | Condition (résumé) | Signification |
|--------|---------------------|---------------|
| **ISHighErrorRate** | `delta(wm_is_total_errors[5m]) > 0` pendant 2 min | **Augmentation** du compteur d’erreurs IS sur 5 minutes. |
| **ISHighLatency** | `wm_is_average_latency > 500` pendant 5 min | Latence IS **critique**. |
| **UMQueueOverloaded** | `wm_um_queue_depth > 1000` pendant 2 min | File UM **surchargée**. |
| **TCCacheHitRatioLow** | `wm_tc_cache_hit_ratio < 0.7` pendant 10 min | **Efficacité du cache** insuffisante. |

## Check-list « tout est vert » pour une présentation

1. **Docker** : `docker compose ps` → services principaux **healthy**.  
2. **Prometheus** : http://localhost:9090/targets → jobs **wm-backend**, **wm-agent**, **wm-is/um/tc-simulator** → **UP**.  
3. **Grafana** : dashboard **webMethods Observability Overview** → métriques **non vides** après trafic ; panneau **Logs** avec lignes récentes.  
4. **Cohérence** : lancer **traffic-generator** quelques minutes avant la démo pour des courbes et des logs visibles.

---

*Les libellés des panneaux et les noms de métriques `wm_*` sont stables pour la démo ; en environnement webMethods réel, les attributs JMX peuvent différer — ajuster les requêtes PromQL / provisioning Grafana en conséquence.*
