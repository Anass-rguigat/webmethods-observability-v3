# webmethods-observability-v2 (wm-observability)

End-to-end **observability** for workloads inspired by **Software AG webMethods**: **Integration Server (IS)**, **Universal Messaging (UM)**, and **Terracotta / cache (TC)**. This repository gives you a **full lab** (Java simulators + Docker stack + Angular portal) that mirrors how you would monitor **real** webMethods in production—**metrics**, **logs**, **alerts**, **correlation**, **insights**, and hooks for **traces**.

---

## Table of contents

1. [What problem does this solve?](#1-what-problem-does-this-solve)
2. [High-level architecture](#2-high-level-architecture)
3. [Repository map (folders & roles)](#3-repository-map-folders--roles)
4. [Simulators vs real webMethods](#4-simulators-vs-real-webmethods)
5. [wm-agent (collector)](#5-wm-agent-collector)
6. [wm-backend (API & aggregation)](#6-wm-backend-api--aggregation)
7. [wm-portal (Angular UI)](#7-wm-portal-angular-ui)
8. [Docker stack explained](#8-docker-stack-explained)
9. [Metrics, logs, traces — full reference (Grafana & Angular)](#9-metrics-logs-traces--full-reference-grafana--angular)
10. [Prometheus, Loki, Tempo, Grafana, Alertmanager](#10-prometheus-loki-tempo-grafana-alertmanager)
11. [Grafana quick pointer](#11-grafana-quick-pointer)
12. [Angular quick pointer](#12-angular-quick-pointer)
13. [Run from scratch (beginner)](#13-run-from-scratch-beginner)
14. [Replace simulators with real webMethods](#14-replace-simulators-with-real-webmethods)
15. [Scripts & tests](#15-scripts--tests)
16. [Further reading](#16-further-reading)

---

## 1. What problem does this solve?

| Stakeholder | Value |
|-------------|--------|
| **Platform / SRE** | One place to see **health**, **golden signals**, and **alerts** for IS/UM/TC-style components. |
| **Dev / Lab** | No webMethods license required: **simulators** emit realistic **JMX**, **logs**, and **HTTP** behaviour. |
| **Customer with webMethods** | Same **agent** and **backend** design: point **JMX** and **log paths** at real servers via **environment variables** and **volume mounts** ([COMPATIBILITY.md](COMPATIBILITY.md)). |
| **Management** | Demonstrates a **credible monitoring story**: dashboards, log exploration, alert routing, and operational APIs. |

---

## 2. High-level architecture

```
┌──────────────────────┐     JMX + log files      ┌─────────────┐   HTTP ingest    ┌──────────────┐
│ IS / UM / TC         │ ───────────────────────► │  wm-agent   │ ───────────────► │ wm-backend   │
│ (simulators or real) │                          │  (Spring)   │   /api/metrics   │  (Spring)    │
└──────────┬───────────┘                          │  tail +    │   /api/logs      │  aggregation │
           │ write logs to disk                   │  schedule  │   /api/traces    │  Loki push   │
           └──────────────────────────────────────┴─────┬──────┴──────────────────┴───────┬────────┘
                                                        │                                  │
                                                        │ Prometheus scrape                │
┌─────────────┐  scrape  ┌──────────────┐   queries   │         ┌──────────┐   push/read logs
│ Prometheus  │ ◄─────── │ wm-backend   │ ◄───────────┼─────────► │  Loki    │
│ + rules     │          │ wm-agent     │             │         └────┬─────┘
└──────┬──────┘          │ simulators   │             │              │
       │ alerts          └──────────────┘             │              │
       ▼                                               │              ▼
┌─────────────┐                                        │        ┌──────────┐
│Alertmanager │                                        └──────► │ Grafana  │
└─────────────┘                                                 │ Explore  │
                                                                │ dashboards│
┌─────────────┐                                                 └──────────┘
│   Tempo     │  OTLP 4317/4318 — trace backend (ready for real instrumentation)
└─────────────┘
```

**wm-portal** (Angular + Nginx) sits **in front of the user**: it serves the SPA and **reverse-proxies** `/api`, `/prom`, `/loki`, `/am`, `/tempo` to the Docker network so the browser only talks to one origin.

---

## 3. Repository map (folders & roles)

| Path | Purpose |
|------|---------|
| **`pom.xml`** | Parent Maven project; modules: `wm-is-simulator`, `wm-um-simulator`, `wm-tc-simulator`, `wm-agent`, `wm-backend`. **`wm-portal`** is built by Docker (Node stage), not this POM. |
| **`wm-is-simulator/`** | Spring Boot app: **8081** HTTP, **9010** JMX. Writes **IS-shaped logs** to `/var/log/wm-is/server.log`, exposes Micrometer **`wm_is_*`** (and related) on `/actuator/prometheus`. |
| **`wm-um-simulator/`** | Same pattern: **8082**, **9011**, UM logs, **`wm_um_*`** metrics. |
| **`wm-tc-simulator/`** | Same pattern: **8083**, **9012**, TC logs, **`wm_tc_*`** metrics. |
| **`wm-agent/`** | Collects **JMX** from configured hosts, **tails** log files, POSTs **metrics/logs/traces** to `wm-backend`. Config: `src/main/resources/application.yml` (all tunable via **env vars**). |
| **`wm-backend/`** | Ingestion REST (`/api/metrics`, `/api/logs`, `/api/traces`), **Micrometer** gauges from agent events, **Loki** push, **analytics**, **correlation**, **insights**, **alerts** (webhook + Alertmanager client), **JWT** auth, **WebSocket** STOMP. |
| **`wm-portal/`** | **Angular 17** SPA: login, **dashboard**, **logs explorer**, **alerts**, **health**; proxies to backend and observability tools via `nginx/nginx.conf`. |
| **`docker/`** | `docker-compose.yml`, **Prometheus/Loki/Tempo/Grafana/Alertmanager** configs, provisioning. |
| **`docker/grafana/provisioning/`** | Datasources (Prometheus + Loki), dashboards JSON, alerting contact points / policies. |
| **`docker/prometheus/`** | `prometheus.yml` (scrape jobs), `alert-rules.yml` (PromQL alerts). |
| **`docker/loki/`** | `loki-config.yaml` (filesystem retention, limits). |
| **`docker/tempo/`** | `tempo.yml` (trace ingestion / storage). |
| **`docker/alertmanager/`** | Routing (Slack, email, webhook to backend). |
| **`scripts/`** | `run-all.sh` orchestration helper, `smoke-test.sh`, `integration-test.sh`, portal rebuild helpers. |
| **[COMPATIBILITY.md](COMPATIBILITY.md)** | Log/JMX format compatibility + **5-step** onboarding for real webMethods. |
| **[ENTERPRISE.md](ENTERPRISE.md)** | Production-minded notes (secrets, HA, boundaries). |
| **[QA.md](QA.md)** | Frequently asked questions and short answers. |

---

## 4. Simulators vs real webMethods

| Aspect | Simulators (this repo) | Real webMethods |
|--------|-------------------------|-----------------|
| **Purpose** | Deterministic **lab** traffic, demos, CI. | Customer production systems. |
| **JMX** | Exposed on **9010 / 9011 / 9012** with `com.wm:*` style MBeans similar to product patterns. | Same **RMI/JMX** URL pattern; **ObjectNames** may differ per version/customization → set **`WM_*_JMX_OBJECT_NAME`**. |
| **Logs** | Written under **`/var/log/wm-*`** in containers; shared volume with **wm-agent**. | Point **`WM_*_LOG_PATH`** at real files (e.g. under `/opt/softwareag/...`) and **mount** them read-only into `wm-agent`. |
| **Metrics names** | **`wm_is_*`**, **`wm_um_*`**, **`wm_tc_*`** on simulators; **`wm_is_*`** etc. also on backend from **agent JMX** push. | Same metric **names** if MBean attributes align; otherwise extend attribute lists via env (`WM_IS_JMX_ATTRIBUTES`, …). |
| **Code change to switch?** | **No.** Only **`.env`**, **compose mounts**, and optional **attribute/ObjectName** env vars. |

---

## 5. wm-agent (collector)

- **JMX collection** (scheduled): connects to `service:jmx:rmi:///jndi/rmi://<host>:<port>/jmxrmi` for each target (`is`, `um`, `tc` from `wm.agent.jmx.targets`).
- **Log tailing**: `FileWatcher` per `wm.agent.tailer.targets` with configurable **poll interval** (`WM_IS_POLL_MS`, …).
- **Export**: asynchronous HTTP to **`WM_BACKEND_URL`** / `WM_AGENT_BACKEND_URL` → `/api/metrics`, `/api/logs`, `/api/traces`.
- **Parsing**: `WebMethodsLogParser` understands **ISS / UME / TCS** line prefixes and structured IS/UM/TC lines; fallbacks for partial lines ([COMPATIBILITY.md](COMPATIBILITY.md)).
- **Health**: `http://<agent>:8085/actuator/health`; Prometheus can scrape **`/actuator/prometheus`** (mostly JVM/agent metrics; JMX-derived series appear on **wm-backend** after ingest).

---

## 6. wm-backend (API & aggregation)

- **Ingestion**: `POST /api/metrics` → Micrometer **gauges** (e.g. `wm_is_active_sessions`); `POST /api/logs` → enrichment, **correlation**, **analytics**, **Loki** push with labels `app=wm-observability`, `source` (IS/UM/TC), `level`, …
- **Analytics**: `/api/analytics/*` (summary, timeseries, services, …).
- **Correlation**: builds **flows** keyed by `correlationId`; `/api/correlation/*`.
- **Insights**: `/api/insights` (generated insight objects).
- **Alerts**: Prometheus → Alertmanager; backend can receive **webhooks** and expose **active alerts** APIs; STOMP topics for live UI updates.
- **Auth**: JWT filter + `SecurityConfig`; public paths include actuator, login, ingest from agent, selected GET APIs (see `JwtAuthFilter`).
- **Observability**: Spring **Actuator** + **Prometheus** registry for backend’s own metrics (e.g. log lines ingested counter).

---

## 7. wm-portal (Angular UI)

| Route / area | What the user sees |
|--------------|----------------------|
| **`/auth`** | Login (JWT stored client-side after `POST /api/auth/login`). |
| **`/dashboard`** | KPIs, charts, health summaries (data from backend analytics / health APIs). |
| **`/logs`** | **Logs explorer**: Loki-style exploration, histogram, table, detail, live tail patterns (proxied via Nginx to Loki as needed). |
| **`/alerts`** | Alert stats, firing alerts, links toward logs; may use WebSocket for live updates. |
| **`/health`** | Service health views. |

**Nginx** (`wm-portal/nginx/nginx.conf`) maps:

- `/api/` → **wm-backend:8090**
- `/prom/` → **prometheus:9090**
- `/loki/` → **loki:3100**
- `/am/` → **alertmanager:9093**
- `/tempo/` → **tempo:3200**

So the **browser** only hits the portal host/port; credentials for Grafana still go to **:3000** directly unless you add a route.

---

## 8. Docker stack explained

| Compose service | Image / build | Role |
|-----------------|---------------|------|
| **wm-is-simulator** | build `../wm-is-simulator` | Lab IS. |
| **wm-um-simulator** | build `../wm-um-simulator` | Lab UM. |
| **wm-tc-simulator** | build `../wm-tc-simulator` | Lab TC. |
| **wm-agent** | build `../wm-agent` | Collector; **read-only** log volumes + agent data volume. |
| **wm-backend** | build `../wm-backend` | API + aggregation + Loki push. |
| **wm-portal** | build `../wm-portal` | Angular + Nginx (**host `4200` → container `8080`** by default). |
| **prometheus** | `prom/prometheus` | Scrapes backend, agent, simulators, self, Alertmanager, Loki, Tempo metrics endpoints. |
| **loki** | `grafana/loki` | Log storage; backend pushes via HTTP API. |
| **tempo** | `grafana/tempo` | Trace storage; OTLP **4317/4318** for future instrumentation. |
| **grafana** | `grafana/grafana` | Dashboards + Explore (datasources provisioned to Prometheus & Loki). |
| **alertmanager** | `prom/alertmanager` | Alert routing; can POST to backend webhook. |

**Network**: `wm-net` bridge. **Volumes**: log volumes shared simulators→agent, Prometheus/Loki/Grafana data retention.

---

## 9. Metrics, logs, traces — full reference (Grafana & Angular)

### 9.1 Who shows what (summary)

| Signal | Origin | **Grafana** | **Angular (wm-portal)** |
|--------|--------|-------------|-------------------------|
| **Prometheus / PromQL** | Simulators’ `/actuator/prometheus`, **wm-backend** (JMX gauges ingested from agent), **wm-agent** JVM | **Dashboards** in folder *webMethods* (JSON in `docker/grafana/provisioning/dashboards/`) + **Explore → Prometheus** | **`/dashboard`** — `DashboardDataService` + `PrometheusService` (proxied `/prom/api/v1/...`); **`/health`** — infra + service cards; **live log panel** on dashboard uses **Loki** |
| **Loki / LogQL** | Backend push (`LogService`) with labels | **Dashboards** *wm-detection*, *wm-impact*, *wm-analysis*, *wm-comprehension* + **Explore → Loki** | **`/logs`** — `LogsQueryService` / `LogsStreamService` (proxied `/loki/...`); **insights sidebar** calls **`GET /api/insights`** (not raw Loki) |
| **Alert state** | Prometheus rules → Alertmanager | Panels using `ALERTS{...}` where present; **Alerting** UI; **Explore** | **`/alerts`** — backend ` /api/alerts/*` + Alertmanager via proxy + WebSocket |
| **Traces** | Today: `POST /api/traces` → `TraceService` **logs only** (no export to Tempo from app code) | **Tempo** runs in Docker; **Grafana `datasources.yaml` only wires Prometheus + Loki** — no Tempo datasource by default, so **no trace panels** until you add a Tempo datasource + instrument OTLP | **No dedicated trace UI** in the Angular routes (`/dashboard`, `/logs`, `/alerts`, `/health` only) |

---

### 9.2 Prometheus metrics — full catalog (names you will see)

Micrometer names use **snake_case**. **Two paths** exist: (1) **simulators** register a subset directly on their own scrape; (2) **wm-agent** reads JMX attributes (see `wm.agent.jmx.*-attributes` in `wm-agent/.../application.yml`), converts attribute names to **`wm_is_*` / `wm_um_*` / `wm_tc_*`**, POSTs to **wm-backend**, and those series appear on **`wm-backend:8090/actuator/prometheus`**. Many **dashboards and Angular** queries use the **backend** series (especially `wm_is_active_sessions`, UM counters, TC health).

#### Integration Server style (`wm_is_*`)

| Metric | Typical meaning |
|--------|-----------------|
| `wm_is_active_sessions` | Active sessions (JMX via agent → backend) |
| `wm_is_thread_pool_size` | Thread pool size |
| `wm_is_queue_depth` | Queue depth on IS MBean |
| `wm_is_total_invocations` | Total invocations |
| `wm_is_total_errors` | Total errors |
| `wm_is_average_latency` | Average latency (ms) |
| `wm_is_cpu_usage_percent` | CPU usage % |
| `wm_is_memory_usage_mb` | Memory usage (MB) |
| `wm_is_active_services_count` | Active services count |
| `wm_is_thread_pool_active` / `wm_is_thread_pool_max` / `wm_is_thread_pool_queued` | Thread pool pressure |
| `wm_is_service_timeout_count` | Service timeouts |
| `wm_is_p95_latency` / `wm_is_p99_latency` | Percentile latencies |
| `wm_is_flow_service_count` / `wm_is_rest_api_count` / `wm_is_scheduler_jobs_active` | Flow / REST / scheduler |
| `wm_is_jvm_heap_used_bytes` / `wm_is_jvm_gc_pause_ms` / `wm_is_disk_io_bytes` | JVM / IO |

**Extra gauges** scraped from the IS JVM via the same JMX connection (still under IS host label): `wm_webserver_uptime_seconds`, `wm_webserver_cpu_usage_percent`, `wm_webserver_http_avg_response_ms`, `wm_flow_*`, `wm_rest_*`, `wm_scheduler_*` (see `JmxCollector.collectIs()`).

**Simulators** also expose a overlapping subset on **port 8081** (e.g. `wm_is_average_latency`, `wm_is_total_errors`, …) — see `IntegrationServerMBeanImpl` for the exact Micrometer registrations.

#### Universal Messaging style (`wm_um_*`)

| Metric | Typical meaning |
|--------|-----------------|
| `wm_um_queue_depth` | Queue depth |
| `wm_um_messages_pending` | Messages pending (JMX name aligned with attribute list) |
| `wm_um_messages_produced` / `wm_um_messages_consumed` | Throughput counters |
| `wm_um_consumer_lag` | Consumer lag |
| `wm_um_channel_count` / `wm_um_durable_subscriber_count` / `wm_um_connection_count` | Topology |
| `wm_um_message_ttl_expired` / `wm_um_dead_letter_count` | TTL / DLQ |
| `wm_um_throughput_bytes_per_sec` / `wm_um_reconnect_attempts` | Throughput / reconnects |
| `wm_um_jvm_heap_used_bytes` | JVM heap |

Broker MBean on the **simulator** also registers Micrometer gauges for a subset (`wm_um_queue_depth`, …) — see `BrokerMBeanImpl`.

#### Terracotta / cache style (`wm_tc_*`)

| Metric | Typical meaning |
|--------|-----------------|
| `wm_tc_cache_hit_ratio` | Cache hit ratio (0–1) |
| `wm_tc_memory_usage` | Memory usage (bytes) |
| `wm_tc_replication_latency` | Replication latency |
| `wm_tc_node_count` / `wm_tc_cluster_health_percent` | Cluster size / health % |
| `wm_tc_eviction_count` | Evictions |
| `wm_tc_offheap_used_bytes` / `wm_tc_disk_used_bytes` | Storage |
| `wm_tc_client_connection_count` | Client connections |
| `wm_tc_gc_pause_ms` / `wm_tc_write_latency_ms` | GC / write latency |
| `wm_tc_node_failover_count` | Failovers |

**Simulators** register a subset in `ClusterMBeanImpl`; additional attributes arrive via **agent** from the same MBean.

#### Pipeline & meta metrics

| Metric | Where | Role |
|--------|-------|------|
| `wm_observability_log_lines_ingested_total` | **wm-backend** | Counter incremented when log lines are ingested (health of the log pipeline) |
| JVM / Spring Boot defaults | **wm-backend**, **wm-agent**, simulators | Standard `jvm_*`, `process_*`, `http_server_requests_*` on HTTP apps |

**Prometheus alert rules** (`docker/prometheus/alert-rules.yml`) use many of the above (e.g. `wm_is_total_errors`, `wm_is_average_latency`, `wm_um_queue_depth`, `wm_tc_cache_hit_ratio`, …) — open that file for the exact `expr:` lines.

---

### 9.3 Loki logs — labels, content, and where they appear

**Labels** on every line pushed by `wm-backend` (see `LogService`): `app=wm-observability`, **`source`** (`IS` / `UM` / `TC`), **`level`**, **`host`**, **`status`**.

**Log line body** (after parsing) reflects webMethods-style text: prefixes **`[ISS....]`**, **`[UME....]`**, **`[TCS....]`**, timestamps `yyyy-MM-dd HH:mm:ss.SSS`, optional **`correlationId: WM-...`**, service / queue / cache fragments — see `WebMethodsLogParser` and [COMPATIBILITY.md](COMPATIBILITY.md).

**Grafana dashboards using Loki**

| Dashboard file | What it visualizes (LogQL family) |
|----------------|-----------------------------------|
| **wm-detection.json** | Error **rate by source** (IS/UM/TC), error counts, log panel `{app="wm-observability",level="ERROR"}` |
| **wm-impact.json** | Error volume over time, errors by `source`, error log stream |
| **wm-analysis.json** | Errors by `source`, correlation-oriented filter `{...,level="ERROR"} \|~ "correlationId\|WM-"` |
| **wm-comprehension.json** | Log volume/min, level mix (INFO/WARN/ERROR), volume by `source`, live stream `{app="wm-observability"}` |

**Angular**

| Screen | How logs appear |
|--------|-----------------|
| **`/logs`** | User-built **LogQL** (via `LogsQueryService`) → `GET` to **`/loki/loki/api/v1/query_range`** (through Nginx). Histogram + table + detail + live tail. |
| **`/dashboard`** | **Live log panel** (`live-log-panel.component.ts`) — fixed LogQL + `LokiService.queryLogs` / `tail$`. |
| **`/alerts`** | Links / copy actions toward log searches (not a full Loki editor). |

---

### 9.4 Traces — current behaviour vs Tempo

| Step | Today in this repo |
|------|---------------------|
| **Ingest** | `POST /api/traces` is accepted by **wm-backend**. |
| **Processing** | `TraceService.process()` **logs** trace metadata at INFO; it does **not** forward spans to **Tempo**. |
| **Tempo container** | Listens on **OTLP 4317/4318** and **HTTP 3200** for when you add real instrumentation (OpenTelemetry SDK, service mesh, etc.). |
| **Grafana** | Provisioned **`datasources.yaml`** includes **Prometheus** + **Loki only** — add a **Tempo** datasource manually (or extend provisioning) to see trace graphs. |
| **Angular** | **No** `/traces` route; trace-aware UX would be a future feature. |

---

### 9.5 Grafana dashboards (provisioned)

| JSON / title | Datasource | What you see |
|--------------|------------|--------------|
| **wm-performance** — “How fast?” | Prometheus | Gauges: `wm_is_average_latency`, `wm_is_p95_latency`, `wm_tc_cache_hit_ratio` (shown as %), `wm_um_queue_depth`. Timeseries: latency / replication / consumer lag. Tables / bar charts on latencies and cache hit vs miss. |
| **wm-comprehension** — “Big picture” | Loki + Prometheus | Log volume/min; Prom `wm_is_total_errors / wm_is_total_invocations`; `wm_is_active_services_count`; firing alert count `ALERTS{alertstate="firing"}`; level & source breakdowns; log panel `{app="wm-observability"}`. |
| **wm-detection** | Loki | Error **percentage** per source (IS/UM/TC) over sliding windows; error counts; raw error log stream. |
| **wm-impact** | Loki | Error volume trends; errors by `source`; error log stream. |
| **wm-analysis** | Loki | Errors by `source`, time series of errors, correlation-oriented log query. |

**Explore**: use datasource UIDs **`prometheus`** and **`loki`** (from `datasources.yaml`) to run ad-hoc PromQL / LogQL on the same metrics and labels as above.

---

### 9.6 Angular routes and data sources

| Route | Components / services | Data sources |
|-------|-------------------------|--------------|
| **`/dashboard`** | `DashboardDataService`, `PrometheusService`, `TimeRangeService`, `AutoRefreshService`, charts (`ngx-echarts`), **live log panel** | **Prometheus** (many queries: e.g. `wm_is_active_sessions`, `wm_is_total_invocations`, `wm_um_queue_depth`, `wm_um_messages_produced/consumed`, `wm_tc_cache_hit_ratio`, `wm_tc_memory_usage`, `wm_tc_replication_latency`, `wm_tc_node_count`, thread pool, DLQ, eviction rates, … — see `dashboard-data.service.ts`). **Loki** for the embedded live tail. |
| **`/logs`** | `LogsExplorerPageComponent`, `LogsQueryService`, `LogsStreamService`, histogram, insights sidebar | **Loki** via proxy (`query_range`, tail). **`GET /api/insights`** for the sidebar. |
| **`/alerts`** | `AlertsPageComponent`, `AlertWebsocketService`, forkJoin to Alertmanager + backend | **`GET`** Alertmanager (via `/am/`), **`/api/alerts/stats`**, history APIs; **STOMP** WebSocket for live alert events. |
| **`/health`** | `HealthPageComponent`, `InfraProbeService`, `PrometheusService` | **Prometheus** instant/matrix queries for up/down style checks; **RAW_METRICS** per service (`wm_is_active_services_count`, `delta(wm_is_total_errors[5m])`, …, `wm_um_messages_pending`, `sum(wm_um_queue_depth)`, `wm_tc_cluster_health_percent`, `wm_tc_cache_hit_ratio`) — see `health-page.component.ts`. |

**Auth**: all of the above (except `/auth`) use **`authGuard`** + **`rateLimitGuard`** (`app.routes.ts`).

---

## 10. Prometheus, Loki, Tempo, Grafana, Alertmanager

## 10. Prometheus, Loki, Tempo, Grafana, Alertmanager

| Component | Responsibility |
|-----------|------------------|
| **Prometheus** | Pull metrics every **10s** (see `docker/prometheus/prometheus.yml`); evaluates **`alert-rules.yml`**; exposes `/-/healthy`. |
| **Loki** | Index + store log lines; queried with **LogQL** from Grafana or your tools. |
| **Tempo** | Store trace spans; Grafana datasource can query traces when wired. |
| **Grafana** | **Dashboards** (JSON under `docker/grafana/provisioning/dashboards/`): e.g. *wm-detection*, *wm-impact*, *wm-performance*, *wm-analysis*, *wm-comprehension* — each groups panels for IS/UM/TC health, saturation, errors, etc. |
| **Alertmanager** | Deduplicate/route alerts (Slack, email, **webhook** to `wm-backend`). |

---

## 11. Grafana quick pointer

Every provisioned dashboard, panel, PromQL line, and LogQL line is listed under **[§9.5 Grafana dashboards (provisioned)](#95-grafana-dashboards-provisioned)**. **Explore → Prometheus / Loki** uses the same UIDs as in `docker/grafana/provisioning/datasources/datasources.yaml`. **Traces** are not wired in provisioning (add Tempo datasource to unlock trace views).

---

## 12. Angular quick pointer

Each route, service, and which **Prometheus** / **Loki** / **REST** endpoints it calls is documented under **[§9.6 Angular routes and data sources](#96-angular-routes-and-data-sources)**. Guards: `authGuard`, `rateLimitGuard` (`wm-portal/src/app/app.routes.ts`).

---

## 13. Run from scratch (beginner)

### Prerequisites

- **JDK 17**, **Maven 3.8+**
- **Docker Desktop** (or Docker Engine) + **Compose v2**
- **Git Bash** or **WSL** on Windows (for `bash` scripts), or adapt commands manually

### One command (recommended)

From the **repository root**:

```bash
chmod +x ./run-all.sh ./scripts/smoke-test.sh ./scripts/integration-test.sh   # once, on Unix-like shell
cp docker/.env.example docker/.env    # optional: edit JWT_SECRET, GRAFANA_ADMIN_PASSWORD
./run-all.sh
```

This runs:

1. `mvn clean package -DskipTests -q` — builds all Maven modules.  
2. `docker compose up -d --build` inside **`docker/`** — builds **wm-portal** image too.  
3. Short wait + host health curls.  
4. **`scripts/smoke-test.sh`** — eight checks (portal, backend, Prometheus, Loki, PromQL `wm_is_active_sessions`, LogQL, analytics, insights).

### URLs (default ports)

| What | URL |
|------|-----|
| **Portal** | http://localhost:4200 (or `ANGULAR_PORT`) |
| **Backend Swagger** | http://localhost:8090/swagger-ui.html |
| **Grafana** | http://localhost:3000 (`admin` + `GRAFANA_ADMIN_PASSWORD`) |
| **Prometheus** | http://localhost:9090 |
| **Alertmanager** | http://localhost:9093 |
| **Loki API** | http://localhost:3100 |

**Demo login** (portal): configured in backend seeds / docs — commonly **`admin` / `admin123`** for lab only; change for any shared environment.

### After changing Angular only

Rebuild the portal image so Nginx serves the new bundle:

```bash
bash ./scripts/rebuild-wm-portal.sh
# or PowerShell: .\scripts\rebuild-wm-portal.ps1
```

### Longer integration check

```bash
bash ./scripts/integration-test.sh
```

Waits **3 minutes** then asserts Loki IS/UM/TC streams, analytics, insights, correlation stats, and portal HTTP 200.

---

## 14. Replace simulators with real webMethods

1. Copy **`docker/.env.example`** → **`docker/.env`**.  
2. Set **real log paths** (`WM_IS_LOG_PATH`, …) and **JMX hosts/ports** (`WM_IS_JMX_HOST`, …).  
3. Optionally set **`WM_*_JMX_OBJECT_NAME`** and **`WM_*_JMX_ATTRIBUTES`**.  
4. In `docker-compose.yml` (or an override file), **remove simulator services** if not needed and **mount host paths** into `wm-agent` at the configured log paths.  
5. Ensure the agent container **network** can reach JMX ports on the customer network (firewall / routing).  
6. Redeploy **`wm-backend`** and observability stack as today; no Java code change required.

Details: **[COMPATIBILITY.md](COMPATIBILITY.md)**.

---

## 15. Scripts & tests

| Script | Purpose |
|--------|---------|
| **`run-all.sh`** | Build + compose + quick health + `smoke-test.sh`. |
| **`scripts/smoke-test.sh`** | Fast regression against localhost. |
| **`scripts/integration-test.sh`** | Slower E2E after warm-up. |
| **`mvn test -pl wm-agent -Dtest=ParserRobustnessTest`** | Parser edge cases (null, unicode, UUID correlationId, …). |

---

## 16. Further reading

- **[COMPATIBILITY.md](COMPATIBILITY.md)** — formats, correlation IDs, JMX, onboarding steps.  
- **[ENTERPRISE.md](ENTERPRISE.md)** — production posture.  
- **[QA.md](QA.md)** — common questions and answers.  
- **[CLIENT_WEBMETHODS.md](CLIENT_WEBMETHODS.md)** — client-facing argument (simulators vs paid stack).  
- **[run.md](run.md)** — detailed install / compose / verification notes.

---

*This README is the single entry point for architecture and operations. Older French fragments in previous versions are superseded here where they conflict.*
