# Guide d’installation et d’exécution (end-to-end)

Ce document décrit comment **construire**, **lancer** et **vérifier** la stack `wm-observability` sur une machine de développement (Windows ou Linux).

## 1. Prérequis

| Outil | Version indicative |
|-------|-------------------|
| Java | **17** (compatible avec les POM Spring Boot) |
| Maven | **3.8+** |
| Docker Desktop (ou Docker Engine + Compose plugin) | Récent |

Vérifications :

```bash
java -version
mvn -version
docker version
docker compose version
```

## 2. Cloner / se placer dans le projet

```bash
cd /chemin/vers/wm-observability
```

Sous Windows PowerShell :

```powershell
cd c:\Users\<user>\...\wm-observability
```

## 3. Build Maven (tous les modules)

À la **racine** du dépôt (là où se trouve le `pom.xml` parent) :

```bash
mvn clean package -DskipTests
```

Sous Windows :

```powershell
mvn -B clean package -DskipTests
```

Les JARs attendus par les Dockerfiles :

- `wm-is-simulator/target/wm-is-simulator-1.0.0.jar`
- `wm-um-simulator/target/wm-um-simulator-1.0.0.jar`
- `wm-tc-simulator/target/wm-tc-simulator-1.0.0.jar`
- `wm-agent/target/wm-agent-1.0.0.jar`
- `wm-backend/target/wm-backend-1.0.0.jar`

## 4. Construire et démarrer les conteneurs

```bash
cd docker
docker compose build
docker compose up -d
```

Premier démarrage : **1 à 3 minutes** (téléchargement des images + healthchecks).

### Vérifier l’état

```bash
docker compose ps
```

Attendre que les services applicatifs affichent **healthy** (surtout `wm-backend`, simulateurs, `wm-agent`).

## 5. URLs utiles (hôte local)

| Service | URL |
|---------|-----|
| Grafana | http://localhost:3000 — utilisateur `admin`, mot de passe `admin` (défini dans `docker-compose.yml`) |
| Prometheus | http://localhost:9090 |
| Alertmanager | http://localhost:9093 |
| wm-backend | http://localhost:8090 |
| wm-agent | http://localhost:8085 |
| IS simulateur | http://localhost:8081 |
| UM simulateur | http://localhost:8082 |
| TC simulateur | http://localhost:8083 |
| Loki (API) | http://localhost:3100 |
| Tempo | http://localhost:3200 |

## 6. Générer du trafic (recommandé pour la démo)

Pour faire varier métriques et logs :

**PowerShell** (à la racine du projet) :

```powershell
.\traffic-generator.ps1
```

**Bash** (Git Bash / Linux / WSL) :

```bash
chmod +x traffic-generator.sh
./traffic-generator.sh
```

Laissez tourner **plusieurs minutes** dans un terminal séparé pendant que vous ouvrez Grafana.

## 7. Contrôles rapides « santé »

### Docker

```bash
docker compose ps
```

### Cibles Prometheus

Ouvrir : http://localhost:9090/targets — toutes les cibles **wm-*** doivent être **UP**.

### Backend — métriques agrégées

```bash
curl -s http://localhost:8090/actuator/prometheus | findstr wm_
```

(Linux : `grep wm_` à la place de `findstr`.)

### Agent — logs de collecte JMX

```bash
docker logs wm-agent --tail 50
```

Rechercher des lignes du type : `JMX IS collecte avec succes` (et UM, TC).

### Grafana — dashboard

1. Connexion http://localhost:3000  
2. **Dashboards** → dossier **webMethods** → **webMethods Observability Overview**  
3. **Explore** → **Loki** → requête `{app="wm-observability"}`

## 8. Arrêter la stack

```bash
cd docker
docker compose down
```

Pour supprimer aussi les volumes (données Prometheus / Loki / Grafana locales) :

```bash
docker compose down -v
```

## 9. Dépannage courant

| Symptôme | Piste |
|----------|--------|
| Build Docker : `COPY target/...jar` introuvable | Relancer `mvn package` à la racine avant `docker compose build`. |
| `wm-agent` unhealthy au démarrage | Attendre le **start_period** (90 s) ; vérifier que les trois simulateurs sont **healthy**. |
| Pas de logs dans Grafana | Vérifier le trafic + plage horaire **Last 6 hours** ; voir `resultats_final.md` pour le panneau Loki. |
| JMX « connection refused » | Vérifier `JAVA_TOOL_OPTIONS` et noms d’hôte Docker dans `docker-compose.yml` pour les simulateurs. |

## 10. Mise à jour après modification du code

```bash
mvn clean package -DskipTests
cd docker
docker compose up -d --build
```

---

Pour le détail des **résultats attendus à l’écran**, voir **[resultats_final.md](resultats_final.md)**.
