package com.wm.backend.auth;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtTokenService {

  @Value("${jwt.secret}")
  private String secret;

  private SecretKey key;
  private static final long TTL_MS = 8L * 3600_000;

  @PostConstruct
  void initKey() {
    if (secret == null || secret.length() < 32) {
      throw new IllegalStateException(
          "jwt.secret must be at least 32 characters for HS256 (set JWT_SECRET / jwt.secret)");
    }
    this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
  }

  public String issueToken(String subject, String role) {
    long now = System.currentTimeMillis();
    return Jwts.builder()
        .subject(subject)
        .claim("role", role)
        .issuedAt(new Date(now))
        .expiration(new Date(now + TTL_MS))
        .signWith(key)
        .compact();
  }

  /** Validates signature, expiry, and returns claims. */
  public Claims parseAndValidate(String token) {
    return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
  }

  public List<String> rolesFromClaims(Claims claims) {
    String role = claims.get("role", String.class);
    if (role == null || role.isBlank()) {
      return List.of();
    }
    return List.of("ROLE_" + role);
  }
}
