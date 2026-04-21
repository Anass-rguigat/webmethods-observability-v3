export const environment = {
  production: false,
  /** Relative prefix so `ng serve` hits `proxy.conf.json` → wm-backend */
  apiBaseUrl: '/api',
  prometheusUrl: '/prom',
  lokiUrl: '/loki',
  tempoUrl: '/tempo',
  alertmanagerUrl: '/am',
  jwtSecret: 'dev-jwt-secret-change-me',
  tokenExpirationMs: 3600000,
  enableRateLimitUI: true,
};
