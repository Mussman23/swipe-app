package app.swipe.web;

import app.swipe.ledger.Ledger;
import app.swipe.ledger.Ledger.Posting;
import app.swipe.security.Me;
import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Development and test only (swipe.dev.client-money-writes=true): lets a test set balances the way it
 * would edit the prototype's local state. Every change is still a ledger entry ("Test adjustment").
 */
@RestController
@ConditionalOnProperty(name = "swipe.dev.client-money-writes", havingValue = "true")
public class DevController {
  private final Ledger ledger;
  private final JdbcClient db;

  public DevController(Ledger ledger, JdbcClient db) {
    this.ledger = ledger;
    this.db = db;
  }

  public record SetBalances(Map<String, BigDecimal> main, Map<String, BigDecimal> invest) {}

  @PostMapping("/api/dev/balances")
  @Transactional
  public Map<String, Object> set(@RequestBody SetBalances b) {
    UUID me = Me.id();
    if (b.main() != null) b.main().forEach((c, v) -> adjust(me, Posting.main(c), v));
    if (b.invest() != null) b.invest().forEach((c, v) -> adjust(me, Posting.invest(c), v));
    return Map.of("balances", ledger.balances(me));
  }

  private void adjust(UUID me, Posting p, BigDecimal target) {
    if (target == null || target.signum() < 0) return;
    BigDecimal d = target.subtract(ledger.balance(me, p));
    if (d.signum() != 0) ledger.post(me, p, d, "Test adjustment", "Test adjustment", "dev", null, null, null);
  }

}
