package app.swipe.security;

import app.swipe.common.ApiException;
import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Fixed-window counters in memory (one server). Limits: new guest accounts and sign-ups per IP address,
 * failed sign-ins per email. With several servers this moves to Redis or the database.
 */
@Component
public class RateLimiter {
  private record Window(long start, int count) {}

  private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();
  private final int guestsPerHour;
  private final int failedLoginsPer15Min;

  public RateLimiter(@Value("${swipe.limits.guests-per-hour:30}") int guestsPerHour,
                     @Value("${swipe.limits.failed-logins-per-15min:10}") int failedLoginsPer15Min) {
    this.guestsPerHour = guestsPerHour;
    this.failedLoginsPer15Min = failedLoginsPer15Min;
  }

  /** Counts one new account from this address; refuses past the hourly limit. */
  public void newAccount(String ip) {
    if (hit("acct:" + ip, Duration.ofHours(1), true) > guestsPerHour) {
      throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "rate_limited", null, "Too many new accounts from this network. Try again in an hour.");
    }
  }

  /** Refuses a sign-in while this email has too many recent failures. */
  public void checkLogin(String email) {
    if (hit("login:" + email, Duration.ofMinutes(15), false) >= failedLoginsPer15Min) {
      throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "rate_limited", "password", "Too many wrong passwords. Try again in 15 minutes.");
    }
  }

  public void failedLogin(String email) { hit("login:" + email, Duration.ofMinutes(15), true); }

  public void clearLogin(String email) { windows.remove("login:" + email); }

  private int hit(String key, Duration window, boolean count) {
    long now = System.currentTimeMillis();
    if (windows.size() > 100_000) windows.entrySet().removeIf(e -> now - e.getValue().start() > Duration.ofHours(1).toMillis());
    Window w = windows.compute(key, (k, old) -> {
      Window cur = old == null || now - old.start() > window.toMillis() ? new Window(now, 0) : old;
      return count ? new Window(cur.start(), cur.count() + 1) : cur;
    });
    return w.count();
  }
}
