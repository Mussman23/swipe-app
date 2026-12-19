package app.swipe.security;

import java.util.UUID;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;

/** The signed-in user's id, from the bearer token. */
public final class Me {
  private Me() {}

  public static UUID id() {
    Jwt jwt = (Jwt) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
    return UUID.fromString(jwt.getSubject());
  }
}
