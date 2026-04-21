package com.wm.backend.security;

import com.wm.backend.auth.JwtTokenService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.core.Ordered;
import org.springframework.web.filter.OncePerRequestFilter;

@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter implements Ordered {

  private final JwtTokenService jwtTokenService;

  @Override
  public int getOrder() {
    return Ordered.HIGHEST_PRECEDENCE + 100;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request,
      HttpServletResponse response,
      FilterChain filterChain)
      throws ServletException, IOException {
    if (isPublicPath(request)) {
      filterChain.doFilter(request, response);
      return;
    }

    String header = request.getHeader(HttpHeaders.AUTHORIZATION);
    if (header == null || !header.startsWith("Bearer ")) {
      filterChain.doFilter(request, response);
      return;
    }

    String token = header.substring(7).trim();
    if (token.isEmpty()) {
      filterChain.doFilter(request, response);
      return;
    }

    try {
      Claims claims = jwtTokenService.parseAndValidate(token);
      List<String> roles = jwtTokenService.rolesFromClaims(claims);
      var authorities = roles.stream().map(SimpleGrantedAuthority::new).toList();
      var auth =
          new UsernamePasswordAuthenticationToken(claims.getSubject(), null, authorities);
      SecurityContextHolder.getContext().setAuthentication(auth);
    } catch (JwtException e) {
      SecurityContextHolder.clearContext();
      response.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Invalid or expired token");
      return;
    }

    filterChain.doFilter(request, response);
  }

  private boolean isPublicPath(HttpServletRequest request) {
    String uri = request.getRequestURI();
    String method = request.getMethod();
    if (uri.startsWith("/actuator/health")
        || "/actuator/health".equals(uri)
        || uri.startsWith("/actuator/prometheus")
        || "/actuator/prometheus".equals(uri)) {
      return true;
    }
    if ("POST".equals(method) && "/api/auth/login".equals(uri)) {
      return true;
    }
    if ("POST".equals(method) && "/api/alerts/webhook".equals(uri)) {
      return true;
    }
    if ("POST".equals(method)
        && ("/api/metrics".equals(uri)
            || "/api/logs".equals(uri)
            || "/api/logs/batch".equals(uri)
            || "/api/traces".equals(uri))) {
      return true;
    }
    if (uri.startsWith("/ws")) {
      return true;
    }
    if ("GET".equals(method) && uri.startsWith("/api/correlation/")) {
      return true;
    }
    if ("GET".equals(method) && "/api/correlation".equals(uri)) {
      return true;
    }
    if ("GET".equals(method) && uri.startsWith("/api/analytics/")) {
      return true;
    }
    if ("GET".equals(method) && uri.startsWith("/api/insights/")) {
      return true;
    }
    if ("GET".equals(method) && "/api/insights".equals(uri)) {
      return true;
    }
    return "GET".equals(method) && "/api/health".equals(uri);
  }
}
