package app.swipe.invest;

import app.swipe.security.Me;
import app.swipe.state.ProtectedFields;
import java.math.BigDecimal;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/invest")
public class InvestController {
  private final Invest invest;
  private final JdbcClient db;
  private final ProtectedFields fields;

  public InvestController(Invest invest, JdbcClient db, ProtectedFields fields) {
    this.invest = invest;
    this.db = db;
    this.fields = fields;
  }

  /** Every invest answer carries the holdings too, so the app can overwrite its copy. */
  private Map<String, Object> withPositions(Map<String, Object> r) {
    var out = new java.util.LinkedHashMap<>(r);
    out.put("positions", fields.overlay(Me.id()).get("positions"));
    return out;
  }

  public record CryptoConvert(String from, String to, BigDecimal qty) {}
  public record CryptoSend(String symbol, BigDecimal qty, String network, String address) {}
  public record Option(String key, int qty, BigDecimal price, boolean close) {}
  public record CashConvert(String dir, BigDecimal amount) {}
  public record Cash(String kind, String currency, BigDecimal amount, String ref) {}

  @GetMapping("/instruments")
  public Object instruments() {
    return db.sql("select symbol, name, kind, market, currency, price from instruments order by symbol")
        .query((rs, i) -> Map.of("symbol", rs.getString(1), "name", rs.getString(2), "kind", rs.getString(3), "market", rs.getString(4),
            "currency", rs.getString(5), "price", rs.getBigDecimal(6))).list();
  }

  @GetMapping("/orders")
  public Object orders() {
    return db.sql("select id, symbol, side, type, qty, limit_price, fill_price, fees, status, created_at from invest_orders where user_id = ? order by created_at desc limit 200")
        .param(Me.id()).query((rs, i) -> {
          var m = new java.util.LinkedHashMap<String, Object>();
          m.put("id", rs.getString(1)); m.put("symbol", rs.getString(2)); m.put("side", rs.getString(3)); m.put("type", rs.getString(4));
          m.put("qty", rs.getBigDecimal(5)); m.put("limit", rs.getBigDecimal(6)); m.put("price", rs.getBigDecimal(7));
          m.put("fees", rs.getBigDecimal(8)); m.put("status", rs.getString(9)); m.put("at", rs.getTimestamp(10).toInstant());
          return m;
        }).list();
  }

  @PostMapping("/orders")
  public Map<String, Object> order(@RequestBody Invest.Order o) { return withPositions(invest.order(Me.id(), o)); }

  @PostMapping("/orders/{id}/cancel")
  public Map<String, Object> cancel(@PathVariable String id) { return withPositions(invest.cancel(Me.id(), id)); }

  @PostMapping("/crypto/convert")
  public Map<String, Object> convert(@RequestBody CryptoConvert c) { return withPositions(invest.convertCrypto(Me.id(), c.from(), c.to(), c.qty())); }

  @PostMapping("/crypto/send")
  public Map<String, Object> send(@RequestBody CryptoSend s) { return withPositions(invest.sendCrypto(Me.id(), s.symbol(), s.qty(), s.network(), s.address())); }

  @PostMapping("/options")
  public Map<String, Object> option(@RequestBody Option o) { return withPositions(invest.option(Me.id(), o.key(), o.qty(), o.price(), o.close())); }

  @PostMapping("/cash/convert")
  public Map<String, Object> convertCash(@RequestBody CashConvert c) { return withPositions(invest.convertCash(Me.id(), c.dir(), c.amount())); }

  @PostMapping("/cash")
  public Map<String, Object> cash(@RequestBody Cash c) { return withPositions(invest.cash(Me.id(), c.kind(), c.currency(), c.amount(), c.ref())); }
}
