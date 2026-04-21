package com.wm.backend.controller;

import com.wm.backend.auth.JwtTokenService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class AuthController {
  private final JwtTokenService jwtTokenService;

  @PostMapping("/api/auth/login")
  public ResponseEntity<LoginResponse> login(@RequestBody LoginRequest body) {
    if (body == null || body.username() == null || body.password() == null) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    String role = resolveRole(body.username(), body.password());
    if (role == null) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    String token = jwtTokenService.issueToken(body.username(), role);
    return ResponseEntity.ok(new LoginResponse(token));
  }

  private String resolveRole(String username, String password) {
    if ("admin".equals(username) && "admin123".equals(password)) {
      return "ADMIN";
    }
    if ("viewer".equals(username) && "viewer123".equals(password)) {
      return "VIEWER";
    }
    return null;
  }

  public record LoginRequest(String username, String password) {}

  public record LoginResponse(String token) {}
}
