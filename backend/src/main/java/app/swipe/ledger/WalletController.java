package app.swipe.ledger;

import app.swipe.security.Me;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/wallet")
public class WalletController {
  private final Ledger ledger;

  public WalletController(Ledger ledger) { this.ledger = ledger; }

  @GetMapping
  public Map<String, Object> balances() { return ledger.balances(Me.id()); }

  @GetMapping("/entries")
  public Object entries(@RequestParam(defaultValue = "50") int limit) {
    return ledger.entries(Me.id(), Math.min(Math.max(limit, 1), 500));
  }
}
