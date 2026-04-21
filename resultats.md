# Résultats produits par les simulateurs — équivalence avec webMethods

Ce document sert d’**argumentaire client** : il explique **ce que le lab livre comme signaux** et pourquoi une plateforme **webMethods réelle** peut alimenter la **même chaîne d’observabilité** (avec adaptation de configuration, pas de refonte complète).

## 1. Principe

Les simulateurs **ne remplacent pas** la logique métier webMethods. Ils reproduisent **les types de données** qu’une équipe exploitation / monitoring exploite habituellement :

- **Métriques d’exploitation** (charge, files, cache, erreurs, latence) via **JMX** et agrégation côté backend.
- **Logs** applicatifs (invocations, files, cache) dans des **fichiers** ou équivalents, **centralisés** dans Loki.
- **Scrape Prometheus** sur chaque composant JVM (Spring Boot Actuator), comme on le ferait sur des JVM instrumentées.

## 2. Ce que chaque simulateur « envoie » au monitoring

### Integration Server (wm-is-simulator)

| Type de résultat | Exemple dans le lab | Équivalent webMethods (conceptuel) |
|------------------|---------------------|-----------------------------------|
| Métriques JMX | Sessions actives, invocations, erreurs, profondeur de file IS, latence moyenne | Indicateurs IS exposés par JMX / métriques support (selon version et packs) |
| Logs | Invocation de services, corrélation, durées | Fichiers `server.log` / journaux audit (chemins et format à mapper) |
| HTTP | API REST pour déclencher des invocations (démo) | Appels HTTP/S vers l’IS en production |

**Message clé pour le client** : la **forme** du signal (séries temporelles + lignes de log) est la même que celle qu’on veut **corréler** dans Grafana ; seuls les **noms d’attributs JMX** et le **format de log** exacts changent selon l’installation.

### Universal Messaging (wm-um-simulator)

| Type de résultat | Exemple dans le lab | Équivalent webMethods |
|------------------|---------------------|------------------------|
| Métriques JMX | Profondeur de file, messages produits/consommés, lag consommateur | Métriques broker / channels / consumers (UM) |
| Logs | Production / consommation sur une file nommée | Logs UM / diagnostic côté realm |

### Terracotta / cache (wm-tc-simulator)

| Type de résultat | Exemple dans le lab | Équivalent webMethods |
|------------------|---------------------|------------------------|
| Métriques JMX | Hit ratio cache, mémoire, latence de réplication | Indicateurs cluster / cache selon déploiement |
| Logs | HIT/MISS de cache sur une clé de démo | Logs applicatifs ou TC selon contexte |

## 3. Chaîne technique identique prod / lab

| Étape | Lab (simulateurs) | Production webMethods |
|-------|-------------------|------------------------|
| Exposition JMX | Ports **9010 / 9011 / 9012** dans Docker | Ports JMX ouverts + `java.rmi.server.hostname` correct |
| Collecte | **wm-agent** lit JMX et envoie au **wm-backend** | Même agent (ou autre collecteur) pointant vers **hôtes réels** |
| Agrégation métrique | Backend expose **`wm_*`** pour Grafana / Prometheus | Même schéma de noms si vous gardez le backend ; sinon adapter dashboards |
| Logs | Fichiers sous `/var/log/wm-*` partagés avec l’agent | **Montage** des vrais chemins de log ou collecte agent sur les serveurs |
| Visualisation | **Grafana** (Prometheus + Loki) | Identique |

## 4. Ce que vous pouvez dire au client

1. **« Les métriques et logs affichés dans Grafana sont du même ordre que ceux d’une plateforme webMethods : séries temporelles corrélables et logs centralisés. »**
2. **« Le lab utilise des simulateurs pour ne pas dépendre d’un environnement IS/UM/TC réel en salle de réunion ; le passage à la prod consiste à brancher les bons hôtes JMX et les bons chemins de logs. »**
3. **« Les alertes Prometheus (latence, erreurs, files, cache) s’appuient sur les mêmes familles d’indicateurs qu’une exploitation supervise en continu. »**

## 5. Limites honnêtes (à mentionner si on vous pose la question)

- Les **ObjectName JMX** et **noms d’attributs** des MBeans **Software AG** réels peuvent différer ; ils sont **configurables** dans `wm-agent` (`application.yml` : `is-object-name`, etc.).
- Les **traces distribuées** complètes (OpenTelemetry → Tempo) ne sont pas le cœur du lab actuel : **Tempo** est prêt côté infra ; l’instrumentation OTLP des applis est un **chantier séparé**.
- Les chiffres absolus (latence ms, taille mémoire) sont **représentatifs de démo**, pas des SLA de production.

---

Pour le **détail écran par écran dans Grafana**, voir **[resultats_final.md](resultats_final.md)**.
