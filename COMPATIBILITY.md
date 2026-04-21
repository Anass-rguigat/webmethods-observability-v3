# webmethods-observability-v2 — Simulator vs real webMethods

The same **wm-agent** and **wm-backend** binaries run in **dev** (Docker simulators) and **production** (real Software AG stacks). Switching is **environment variables and log volume mounts only** — see `docker/.env.example` and `wm-agent/src/main/resources/application.yml`.

## Format compatibility

| Field | Simulator | Real webMethods | Compatible? |
|-------|-----------|-----------------|---------------|
| Log format | `[ISS.0100.9001I]` timestamp | `[ISS.XXXX.XXXXL]` timestamp | YES — regex flexible |
| Timestamp | yyyy-MM-dd HH:mm:ss.SSS | Same format | YES |
| CorrelationId | WM-8chars | WM-UUID (36 chars) | YES — `WM-[A-Za-z0-9-]+` |
| Service format | Package:Operation | com.company.pkg:Operation | YES |
| Queue names | orders.in | client-specific names | YES — any quoted string |
| Cache names | sessionCache | client-specific names | YES — any quoted string |
| JMX ObjectName | com.wm:type=IS | Same or similar | CONFIGURABLE via env |

## Onboard a real webMethods client (5 steps)

1. Copy `docker/.env.example` to `docker/.env`.
2. Set real log paths for IS/UM/TC (`WM_IS_LOG_PATH`, `WM_UM_LOG_PATH`, `WM_TC_LOG_PATH`).
3. Set real JMX hosts and ports (`WM_IS_JMX_HOST`, `WM_UM_JMX_HOST`, `WM_TC_JMX_HOST`, ports). Set `WM_*_JMX_OBJECT_NAME` only if ObjectNames differ.
4. Mount real log directories as volumes on `wm-agent` at the paths from step 2 (read-only recommended).
5. Run `./run-all.sh` (or `docker compose up -d` with your CI-built images and the same `.env`).

## Parser (wm-agent)

- Null/empty input → `ParseResult.failure`, no exception.
- Truncated / partial IS lines → structured **IS-prefix** fallback, then **generic** line pattern where applicable (see `WebMethodsLogParser`).
- Long IS error text → truncated to **500** characters; parse still succeeds.

```bash
mvn test -pl wm-agent -Dtest=ParserRobustnessTest
```
