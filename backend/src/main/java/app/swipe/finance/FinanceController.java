package app.swipe.finance;

import app.swipe.security.Me;
import java.math.BigDecimal;
import java.util.Map;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/finance")
public class FinanceController {
  private final Finance finance;

  public FinanceController(Finance finance) { this.finance = finance; }

  public record Verify(String nationalId) {}
  public record Transfer(String toName, String iban, BigDecimal amount, String note) {}
  public record TopUp(String number, int amount) {}
  public record Qr(String merchant, BigDecimal amount) {}
  public record Amount(BigDecimal amount) {}
  public record Fx(String from, String to, BigDecimal amount) {}
  public record VaultMove(String dir, BigDecimal amount) {}

  @PostMapping("/verify")
  public Map<String, Object> verify(@RequestBody Verify v) { return finance.verify(Me.id(), v.nationalId()); }

  @PostMapping("/transfers")
  public Map<String, Object> transfer(@RequestBody Transfer t) { return finance.transfer(Me.id(), t.toName(), t.iban(), t.amount(), t.note()); }

  @PostMapping("/bills/{id}/pay")
  public Map<String, Object> bill(@PathVariable String id) { return finance.payBill(Me.id(), id); }

  @PostMapping("/topups")
  public Map<String, Object> topUp(@RequestBody TopUp t) { return finance.mobileTopUp(Me.id(), t.number(), t.amount()); }

  @PostMapping("/qr")
  public Map<String, Object> qr(@RequestBody Qr q) { return finance.qr(Me.id(), q.merchant(), q.amount()); }

  @PostMapping("/add-money")
  public Map<String, Object> addMoney(@RequestBody Amount a) { return finance.addMoney(Me.id(), a.amount()); }

  @PostMapping("/exchange")
  public Map<String, Object> exchange(@RequestBody Fx f) { return finance.exchange(Me.id(), f.from(), f.to(), f.amount()); }

  @PostMapping("/vaults/{id}/move")
  public Map<String, Object> vault(@PathVariable String id, @RequestBody VaultMove m) { return finance.vault(Me.id(), id, m.dir(), m.amount()); }
}
