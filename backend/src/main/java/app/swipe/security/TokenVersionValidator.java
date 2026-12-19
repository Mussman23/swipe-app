package app.swipe.security;

import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * A token is only good while its "tv" claim matches users.token_version. Signing out (or a password change)
 * bumps the version, which revokes every token issued before it.
 */
class TokenVersionValidator implements OAuth2TokenValidator<Jwt> {
  private static final OAuth2Error REVOKED = new OAuth2Error("invalid_token", "This session has ended. Sign in again.", null);
  private final JdbcClient db;

  TokenVersionValidator(JdbcClient db) { this.db = db; }

  @Override
  public OAuth2TokenValidatorResult validate(Jwt jwt) {
    Object tv = jwt.getClaims().get("tv");
    if (!(tv instanceof Number n)) return OAuth2TokenValidatorResult.failure(REVOKED);
    UUID id;
    try { id = UUID.fromString(jwt.getSubject()); } catch (RuntimeException e) { return OAuth2TokenValidatorResult.failure(REVOKED); }
    Integer current = db.sql("select token_version from users where id = ?").param(id).query(Integer.class).optional().orElse(null);
    return current != null && current == n.intValue() ? OAuth2TokenValidatorResult.success() : OAuth2TokenValidatorResult.failure(REVOKED);
  }
}
