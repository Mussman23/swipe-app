package app.swipe.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingResponseWrapper;

/**
 * A POST with an Idempotency-Key header runs once per user and key. A repeat gets the stored answer
 * (same status and body); a repeat while the first is still running gets 409. Keys live for 24 hours.
 * Runs after Spring Security, so the user is known.
 */
@Component
public class IdempotencyFilter extends OncePerRequestFilter {
  private final JdbcClient db;

  public IdempotencyFilter(JdbcClient db) { this.db = db; }

  @Override
  protected boolean shouldNotFilter(HttpServletRequest req) {
    return !"POST".equals(req.getMethod()) || !req.getRequestURI().startsWith("/api/") || req.getHeader("Idempotency-Key") == null;
  }

  @Override
  protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    String key = req.getHeader("Idempotency-Key").trim();
    if (!(auth instanceof JwtAuthenticationToken jwt) || key.isEmpty() || key.length() > 100) {
      chain.doFilter(req, res);
      return;
    }
    UUID user = UUID.fromString(jwt.getToken().getSubject());
    String request = "POST " + req.getRequestURI();
    if (ThreadLocalRandom.current().nextInt(200) == 0) {
      db.sql("delete from idempotency_keys where created_at < now() - interval '24 hours'").update();
    }
    int fresh = db.sql("insert into idempotency_keys (user_id, key, request) values (?, ?, ?) on conflict do nothing")
        .params(user, key, request).update();
    if (fresh == 0) {
      replay(user, key, request, res);
      return;
    }
    ContentCachingResponseWrapper wrapped = new ContentCachingResponseWrapper(res);
    boolean stored = false;
    try {
      chain.doFilter(req, wrapped);
      if (wrapped.getStatus() < 500) {
        db.sql("update idempotency_keys set status = ?, body = ? where user_id = ? and key = ?")
            .params(wrapped.getStatus(), new String(wrapped.getContentAsByteArray(), StandardCharsets.UTF_8), user, key).update();
        stored = true;
      }
    } finally {
      // a crash or a 5xx leaves nothing behind, so the client may retry with the same key
      if (!stored) db.sql("delete from idempotency_keys where user_id = ? and key = ?").params(user, key).update();
      wrapped.copyBodyToResponse();
    }
  }

  private void replay(UUID user, String key, String request, HttpServletResponse res) throws IOException {
    record Row(String request, Integer status, String body) {}
    Row r = db.sql("select request, status, body from idempotency_keys where user_id = ? and key = ?").params(user, key)
        .query((rs, i) -> new Row(rs.getString(1), (Integer) rs.getObject(2), rs.getString(3))).optional().orElse(null);
    if (r == null || !r.request().equals(request)) {
      problem(res, 422, "idempotency_key_reused", "This request key was already used for another action.");
    } else if (r.status() == null) {
      problem(res, 409, "in_progress", "This request is still being processed.");
    } else {
      res.setStatus(r.status());
      res.setContentType(r.status() >= 400 ? "application/problem+json" : "application/json");
      res.setHeader("Idempotent-Replayed", "true");
      res.setCharacterEncoding("UTF-8");
      res.getWriter().write(r.body() == null ? "" : r.body());
    }
  }

  private static void problem(HttpServletResponse res, int status, String code, String detail) throws IOException {
    res.setStatus(status);
    res.setContentType("application/problem+json");
    res.setCharacterEncoding("UTF-8");
    res.getWriter().write("{\"status\":" + status + ",\"code\":\"" + code + "\",\"detail\":\"" + detail + "\"}");
  }
}
