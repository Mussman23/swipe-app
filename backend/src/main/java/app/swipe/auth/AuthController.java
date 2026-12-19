package app.swipe.auth;

import app.swipe.common.ApiException;
import app.swipe.security.Me;
import app.swipe.security.TokenService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Accounts. Every visitor gets a guest account at once (so the apps work before sign-up);
 * registering turns that guest into a named account and keeps all of its data.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {
  private final JdbcClient db;
  private final PasswordEncoder passwords;
  private final TokenService tokens;
  private final Onboarding onboarding;

  public AuthController(JdbcClient db, PasswordEncoder passwords, TokenService tokens, Onboarding onboarding) {
    this.db = db;
    this.passwords = passwords;
    this.tokens = tokens;
    this.onboarding = onboarding;
  }

  public record Register(@NotBlank(message = "Enter your name.") @Size(max = 80) String name,
                         @NotBlank(message = "Enter a username.")
                         @Pattern(regexp = "\\s*([A-Za-z0-9._]{3,30})?\\s*", message = "Use 3 to 30 letters (a-z), numbers, dots or underscores.") String username,
                         @Size(min = 8, max = 72, message = "Use at least 8 characters.") String password) {}

  public record Login(@NotBlank(message = "Enter your username.") String username, @NotBlank(message = "Enter your password.") String password) {}

  @PostMapping("/guest")
  @Transactional
  public Map<String, Object> guest() {
    UUID id = UUID.randomUUID();
    db.sql("insert into users (id) values (?)").param(id).update();
    onboarding.open(id);
    return Map.of("token", tokens.issue(id, true), "user", me(id));
  }

  /** Called with the guest's token: names the account and sets a password. Without a token, creates a new one. */
  @PostMapping("/register")
  @Transactional
  public Map<String, Object> register(@Valid @RequestBody Register r, @org.springframework.web.bind.annotation.RequestHeader(value = "Authorization", required = false) String auth) {
    String username = normal(r.username());
    if (db.sql("select count(*) from users where username = ?").param(username).query(Long.class).single() > 0) {
      throw taken();
    }
    UUID id = auth != null && auth.startsWith("Bearer ") ? currentGuestOrNull() : null;
    if (id == null) {
      id = UUID.randomUUID();
      db.sql("insert into users (id) values (?)").param(id).update();
      onboarding.open(id);
    }
    try {
      db.sql("update users set username = ?, password_hash = ?, display_name = ?, guest = false where id = ?")
          .params(username, passwords.encode(r.password()), r.name().trim(), id).update();
    } catch (DuplicateKeyException e) { // someone took the name between the check and the save
      throw taken();
    }
    return Map.of("token", tokens.issue(id, false), "user", me(id));
  }

  @PostMapping("/login")
  public Map<String, Object> login(@Valid @RequestBody Login l) {
    var row = db.sql("select id, password_hash from users where username = ?").param(normal(l.username()))
        .query((rs, i) -> new String[] {rs.getString(1), rs.getString(2)}).optional();
    if (row.isEmpty() || row.get()[1] == null || !passwords.matches(l.password(), row.get()[1])) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, "bad_credentials", "password", "Username or password is wrong.");
    }
    UUID id = UUID.fromString(row.get()[0]);
    return Map.of("token", tokens.issue(id, false), "user", me(id));
  }

  @GetMapping("/me")
  public Map<String, Object> current() { return me(Me.id()); }

  /** Locale.ROOT: on a Turkish server the default lower case of "I" is a dotless i, which would break names. */
  private static String normal(String username) { return username.trim().toLowerCase(Locale.ROOT); }

  private static ApiException taken() {
    return ApiException.invalid("username", "This username is taken. Choose another, or sign in if it is yours.");
  }

  private UUID currentGuestOrNull() {
    try {
      UUID id = Me.id();
      Boolean guest = db.sql("select guest from users where id = ?").param(id).query(Boolean.class).optional().orElse(false);
      return guest ? id : null;
    } catch (RuntimeException e) {
      return null;
    }
  }

  private Map<String, Object> me(UUID id) {
    return db.sql("select id, username, display_name, guest, national_id_verified from users where id = ?").param(id)
        .query((rs, i) -> {
          Map<String, Object> m = new LinkedHashMap<>();
          m.put("id", rs.getString(1)); m.put("username", rs.getString(2)); m.put("name", rs.getString(3));
          m.put("guest", rs.getBoolean(4)); m.put("verified", rs.getBoolean(5));
          return m;
        }).single();
  }
}
