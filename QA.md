# webmethods-observability-v2 — Questions & answers (QA)

Short answers for common questions. For architecture and runbooks see **[README.md](README.md)** and **[COMPATIBILITY.md](COMPATIBILITY.md)**.

---

## Getting started

**Q: What is this project in one sentence?**  
A: A **demo + blueprint** for monitoring webMethods-style components (IS, UM, TC) using **simulators**, an **agent**, a **backend**, **Angular**, and **Grafana / Prometheus / Loki / Tempo / Alertmanager**.

**Q: Do I need a webMethods license to try it?**  
A: **No** for the lab: the **three Java simulators** replace real servers.

**Q: What must I install on my laptop?**  
A: **JDK 17**, **Maven**, **Docker** (with Compose), and a **bash** shell (Git Bash or WSL on Windows) for the provided scripts.

**Q: Fastest way to run everything?**  
A: From repo root: `./run-all.sh` (after optional `cp docker/.env.example docker/.env`).

**Q: The smoke test fails on `wm_is_active_sessions` — why?**  
A: That series appears after **wm-agent** runs JMX collection (~35s+) and **Prometheus** scrapes **wm-backend**. Wait and re-run `./scripts/smoke-test.sh`, or extend the retry window in the script.

**Q: Smoke test fails on the portal URL — why?**  
A: Check **`ANGULAR_PORT`** in `docker/.env` and that **wm-portal** is healthy (`docker compose ps`). Default is **4200** mapped to nginx **8080** inside the container.

**Q: How do I open the API documentation?**  
A: http://localhost:8090/swagger-ui.html (when backend is up).

---

## Architecture & roles

**Q: What does wm-agent do?**  
A: Polls **JMX** on IS/UM/TC targets, **tails log files**, sends **metrics / logs / traces** to wm-backend over HTTP.

**Q: What does wm-backend do?**  
A: **Ingests** data from the agent, registers **Micrometer** metrics, **pushes logs to Loki**, runs **analytics**, **correlation**, **insights**, and **alert** integrations.

**Q: Why is wm-portal not in the root `pom.xml`?**  
A: The portal is an **npm/Angular** app; Docker **multi-stage build** compiles it when building the `wm-portal` image.

**Q: What is the “single browser origin” trick?**  
A: **Nginx** in wm-portal proxies `/api`, `/prom`, `/loki`, `/am`, `/tempo` so the SPA does not need CORS for those paths.

**Q: Who talks to whom on the Docker network?**  
A: Agent → backend; Prometheus → agent, backend, simulators, loki, tempo, self, alertmanager; Backend → Loki (and optionally Alertmanager API); Browser → portal (and optionally Grafana on :3000).

---

## Simulators vs production

**Q: What do simulators simulate?**  
A: **Integration Server** (IS), **Universal Messaging** (UM), **Terracotta/cache** (TC): HTTP health, **JMX MBeans**, **log lines** with ISS/UME/TCS prefixes, and **Prometheus** metrics similar to what you want in prod dashboards.

**Q: Are log lines identical to real webMethods?**  
A: They follow the **same family** of patterns (codes, timestamps, correlation IDs). Real lines may vary; the **parser** has fallbacks — see COMPATIBILITY.md.

**Q: How do I point the agent at real servers?**  
A: Set **`WM_*_JMX_*`** and **`WM_*_LOG_PATH`** in `docker/.env`, mount log files into the agent container, ensure network reachability to JMX ports. No code change.

**Q: Can I remove simulators from Docker Compose in production?**  
A: **Yes** — keep **wm-agent**, **wm-backend**, observability stack, and optionally **wm-portal**; point the agent at real hosts/paths.

---

## Metrics & Prometheus

**Q: Where do `wm_is_*` metrics come from?**  
A: **Simulators** expose many on their `/actuator/prometheus`. **Agent-pushed JMX** metrics appear on **wm-backend**’s scrape target after ingest.

**Q: Which Prometheus job scrapes wm-backend?**  
A: `wm-backend` in `docker/prometheus/prometheus.yml`, path `/actuator/prometheus`.

**Q: Can I add my own alert rules?**  
A: Edit **`docker/prometheus/alert-rules.yml`** and reload Prometheus (lifecycle API enabled) or restart the container.

**Q: What is `wm_observability_log_lines_ingested_total`?**  
A: A **counter** on the backend incremented when log lines are processed (observability of the pipeline itself).

---

## Logs & Loki

**Q: What labels do logs have in Loki?**  
A: Typically **`app=wm-observability`**, **`source`** (IS/UM/TC), **`level`**, **`host`**, **`status`** — see `LogService` in wm-backend.

**Q: How do I query IS errors in LogQL?**  
A: Example: `{app="wm-observability",source="IS"} |= "ERROR"` (exact syntax depends on line content).

**Q: Logs do not appear in Loki — checklist?**  
A: Simulators writing to volume? Agent tailing same path? Backend `WM_BACKEND_LOKI_URL` correct? Loki healthy? Network `wm-net`?

---

## Traces & Tempo

**Q: Are traces fully implemented end-to-end?**  
A: **Tempo** is running and OTLP ports are open; **full** trace graphs require **instrumenting** applications to send OTLP to Tempo (or forwarding from existing tracers).

**Q: What does `POST /api/traces` do?**  
A: Accepts trace payloads in the backend’s expected format (`TraceService`) — use for custom ingestion or bridges.

---

## Grafana

**Q: How do I log into Grafana?**  
A: http://localhost:3000 — user **`admin`**, password from **`GRAFANA_ADMIN_PASSWORD`** (default often `admin` in local compose).

**Q: Where are dashboards defined?**  
A: `docker/grafana/provisioning/dashboards/*.json` plus `dashboards.yaml`.

**Q: Does Grafana show the same data as Angular?**  
A: **Similar underlying data** (Prometheus/Loki), different UX: Grafana is operator-focused; Angular is product UI with auth and workflows.

---

## Angular portal

**Q: Default demo credentials?**  
A: Lab-only **`admin` / `admin123`** unless you changed the backend seed — verify in your environment before sharing.

**Q: What routes exist?**  
A: `/auth`, `/dashboard`, `/logs`, `/alerts`, `/health` (see `wm-portal/src/app/app.routes.ts`).

**Q: Why do I get 401 on some APIs?**  
A: Protected routes need a **JWT** from login; some GET APIs are public for demos (see `JwtAuthFilter`).

---

## Docker & operations

**Q: How do I rebuild only one service?**  
A: `cd docker && docker compose build wm-backend && docker compose up -d wm-backend` (example).

**Q: How do I see container health?**  
A: `docker compose ps` — most services define **healthchecks**.

**Q: Where is compose file?**  
A: **`docker/docker-compose.yml`**.

**Q: What is `wm-net`?**  
A: The **bridge network** shared by all stack containers.

---

## Security & enterprise

**Q: Is this production-hardened out of the box?**  
A: It is a **reference lab**. Read **[ENTERPRISE.md](ENTERPRISE.md)** for TLS, secrets, network isolation, and RBAC expectations.

**Q: Minimum JWT secret length?**  
A: Backend expects a strong **`JWT_SECRET`** (HS256); use a long random string in any shared env.

---

## Troubleshooting

**Q: `docker compose up` fails on portal build — why?**  
A: Usually **Node/npm** issues inside Docker (network, registry). Retry with clean build: `docker compose build --no-cache wm-portal`.

**Q: JMX connection refused from agent?**  
A: Check **`WM_IS_JMX_HOST`** resolves inside Docker, **port** matches simulator (9010 etc.), and **RMI hostname** (`JAVA_TOOL_OPTIONS`) on simulators matches the service name.

**Q: Backend cannot reach Loki?**  
A: Verify **`WM_BACKEND_LOKI_URL`** and that **loki** service is healthy before backend starts (`depends_on` in compose).

**Q: Alertmanager unhealthy?**  
A: Check **`docker/alertmanager/alertmanager.yml`** syntax for your Alertmanager version (e.g. email `headers.Subject`).

---

## Development

**Q: How do I run only unit tests for the agent parser?**  
A: `mvn test -pl wm-agent -Dtest=ParserRobustnessTest`

**Q: How do I run wm-backend tests?**  
A: `mvn test -pl wm-backend`

**Q: Where is agent configuration documented?**  
A: **`wm-agent/src/main/resources/application.yml`** + **`docker/.env.example`**.

---

## Value proposition

**Q: Why would a customer care?**  
A: It shows a **complete observability loop** (metrics, logs, alerts, UI) aligned with webMethods concepts, and a **clear path** to attach to their real environment **without rewriting** the monitoring app.

**Q: What is NOT claimed?**  
A: It is not a **licensed webMethods product**, not a **certified** SAP/Software AG connector, and not a **full APM** replacement until you add instrumentation for traces.

---

## Misc

**Q: Is there a French version of the docs?**  
A: Older fragments may exist in legacy files; **README.md** and **QA.md** are maintained in English for broader audience.

**Q: Where is the compatibility matrix for log formats?**  
A: **[COMPATIBILITY.md](COMPATIBILITY.md)**.

**Q: Where is the full list of Prometheus metrics and which Grafana / Angular views use them?**  
A: **[README.md §9](README.md#9-metrics-logs-traces--full-reference-grafana--angular)** — tables for `wm_is_*`, `wm_um_*`, `wm_tc_*`, Loki labels, traces vs Tempo, each Grafana JSON dashboard, and each Angular route (`dashboard-data.service.ts`, `health-page.component.ts`, logs, alerts).

**Q: Can I use Kubernetes instead of Compose?**  
A: Not provided in-repo; you would translate services, env, volumes, and probes from `docker-compose.yml`.

**Q: What license is this project?**  
A: Check **`LICENSE`** file at repo root if present; otherwise treat as internal / add a license.

**Q: Who maintains alert rules?**  
A: Your team — files under **`docker/prometheus/`** and Grafana **`provisioning/alerting/`**.

**Q: How do I change Grafana admin password after first login?**  
A: Grafana UI **Profile / Server admin** or set `GF_SECURITY_ADMIN_PASSWORD` before first start (data volume may keep old admin if already initialized).

**Q: Can two agents push to one backend?**  
A: **Yes**, if network and auth allow; label metrics/logs by host so series do not collide confusingly.

**Q: Does the project support LDAP login?**  
A: Not by default; backend uses **JWT** from its own login — extend `SecurityConfig` / auth service for enterprise IdP.

**Q: What port is JMX on IS simulator?**  
A: **9010** (see README stack table and simulator Dockerfile).

**Q: What is the role of H2 in wm-backend?**  
A: In-memory **alert history** storage (dev-friendly); replace with a real DB for durable production history.

**Q: How do alerts reach the Angular UI?**  
A: Via **REST** (`/api/alerts/*`) and **STOMP** WebSocket topics (see backend WebSocket config and portal alert services).

**Q: What is `CLIENT_WEBMETHODS.md` referenced in old README?**  
A: If the file is missing, use **[COMPATIBILITY.md](COMPATIBILITY.md)** and **README §14** for client onboarding.

**Q: Can I run Prometheus outside Docker?**  
A: Yes, but you must point scrape targets to reachable addresses for backend/agent/simulators.

**Q: Why Tempo if traces are minimal?**  
A: So the **stack is ready** when you add OTLP exporters; Grafana datasource can be wired to Tempo for traceQL later.

**Q: How do I reduce log volume in Loki?**  
A: Lower simulator log rate, filter at agent (future), or reduce retention in **`docker/loki/loki-config.yaml`**.

**Q: Where is nginx config for the portal?**  
A: **`wm-portal/nginx/nginx.conf`**.

**Q: Can Angular talk directly to wm-backend:8090 from the browser?**  
A: Not from arbitrary origins without CORS; the **designed path** is via **wm-portal** proxy on the same host.

**Q: What Java version?**  
A: **17** (see root `pom.xml`).

**Q: Is ARM64 (Apple Silicon) supported?**  
A: Images used are generally multi-arch or amd64; if a pull fails, use **Rosetta/x86** or pin platform in compose.

**Q: How do I stop everything?**  
A: `cd docker && docker compose down` (add `-v` to drop volumes — destructive).

**Q: Where do I report bugs?**  
A: Your internal issue tracker / team process (not defined in-repo).

---

*Add new Q&A rows here as the project evolves.*
