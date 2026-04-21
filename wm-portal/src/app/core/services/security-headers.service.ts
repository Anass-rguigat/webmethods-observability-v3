import { Injectable } from '@angular/core';

/**
 * Applies defense-in-depth browser hints via meta tags (CSP, MIME sniffing).
 * Framing policy (X-Frame-Options / CSP frame-ancestors) must be set on HTTP responses;
 * meta tags are ignored for those directives.
 */
@Injectable({ providedIn: 'root' })
export class SecurityHeadersService {
  applyClientHints(): void {
    this.setMetaOnce('Content-Security-Policy', this.buildCsp());
    // X-Frame-Options and CSP frame-ancestors are ignored in <meta>; enforce via reverse proxy in production.
    this.setMetaOnce('X-Content-Type-Options', 'nosniff');
  }

  private buildCsp(): string {
    return [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "connect-src 'self' http://localhost:8090 http://127.0.0.1:8090 ws://localhost:4200 ws://localhost:8090 ws://127.0.0.1:8090 wss://localhost:8090 wss://127.0.0.1:8090",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ');
  }

  private setMetaOnce(httpEquiv: string, content: string): void {
    const selector = `meta[http-equiv="${httpEquiv}"]`;
    if (document.head.querySelector(selector)) {
      return;
    }
    const meta = document.createElement('meta');
    meta.setAttribute('http-equiv', httpEquiv);
    meta.setAttribute('content', content);
    document.head.appendChild(meta);
  }
}
