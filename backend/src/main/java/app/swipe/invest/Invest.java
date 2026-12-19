package app.swipe.invest;

import app.swipe.common.ApiException;
import app.swipe.common.Money;
import app.swipe.ledger.Ledger;
import app.swipe.ledger.Ledger.Posting;
import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Investment account: equity, ETF, fund and crypto orders filled at the server's price, open orders,
 * crypto convert and send, lira/dollar conversion and cash for options, futures and IPO requests.
 */
@Service
public class Invest {
  static final BigDecimal USD = new BigDecimal("42.85");
  static final BigDecimal SPREAD = new BigDecimal("0.002");
  static final BigDecimal EPS = new BigDecimal("0.000001");
  static final Set<String> CASH_KINDS = Set.of("option", "future", "ipo", "roundup");
  private final JdbcClient db;
  private final Ledger ledger;

  public Invest(JdbcClient db, Ledger ledger) {
    this.db = db;
    this.ledger = ledger;
  }

  public record Instrument(String symbol, String name, String kind, String market, String currency, BigDecimal price) {}

  public record Order(String id, String symbol, String side, String type, BigDecimal q, BigDecimal amount, BigDecimal limit,
                      boolean fill, BigDecimal total) {}

  public Instrument instrument(String s) {
    return db.sql("select symbol, name, kind, market, currency, price from instruments where symbol = ?").param(s)
        .query((rs, i) -> new Instrument(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5), rs.getBigDecimal(6)))
        .optional().orElseThrow(() -> ApiException.notFound("Instrument " + s));
  }

  @Transactional
  public Map<String, Object> order(UUID user, Order o) {
    if (o.id() == null || !o.id().matches("O-\\d{1,9}")) throw ApiException.invalid("q", "Order number is not valid.");
    if (db.sql("select count(*) from invest_orders where user_id = ? and id = ?").params(user, o.id()).query(Long.class).single() > 0) {
      throw ApiException.conflict("duplicate", "This order was already sent.");
    }
    Instrument a = instrument(o.symbol());
    if ("future".equals(a.kind())) throw ApiException.invalid("q", "Futures use the futures ticket.");
    if (!"buy".equals(o.side()) && !"sell".equals(o.side())) throw ApiException.invalid("q", "Choose buy or sell.");
    boolean fractional = Set.of("US", "EU").contains(a.market()) || Set.of("crypto", "fund").contains(a.kind());
    BigDecimal ref = o.limit() != null && !"market".equals(o.type()) ? o.limit() : a.price();
    BigDecimal q, amt;
    if (o.amount() != null && "market".equals(o.type()) && fractional) {
      amt = o.amount();
      q = amt.divide(ref, MathContext.DECIMAL64);
    } else {
      q = o.q();
      amt = q == null ? null : q.multiply(ref);
    }
    if (q == null || q.signum() <= 0) throw ApiException.invalid("q", "Enter how many.");
    if (!fractional && q.stripTrailingZeros().scale() > 0) throw ApiException.invalid("q", "Whole shares only on this market.");
    if ("limit".equals(o.type()) && o.limit() != null) {
      boolean far = "buy".equals(o.side()) ? o.limit().compareTo(a.price().multiply(new BigDecimal("1.1"))) > 0
          : o.limit().compareTo(a.price().multiply(new BigDecimal("0.9"))) < 0;
      if (far) {
        insert(user, o.id(), a, o, q, null, BigDecimal.ZERO, "cancelled");
        return Map.of("status", "rejected", "reason", "Price more than 10% away from the market", "balances", ledger.balances(user));
      }
    }
    BigDecimal fee = "crypto".equals(a.kind()) ? amt.multiply(new BigDecimal("0.005"))
        : "BIST".equals(a.market()) ? amt.multiply(new BigDecimal("0.0004")) : "EU".equals(a.market()) ? BigDecimal.ONE : BigDecimal.ZERO;
    BigDecimal tot = "buy".equals(o.side()) ? amt.add(fee) : amt.subtract(fee);
    boolean fill = o.fill() && "market".equals(o.type());
    if (!fill) {
      insert(user, o.id(), a, o, q, null, fee, "open");
      return Map.of("status", "open", "balances", ledger.balances(user));
    }
    if (o.total() != null && tot.subtract(o.total()).abs().compareTo(new BigDecimal("0.01")) > 0) {
      throw new ApiException(HttpStatus.CONFLICT, "price_changed", "q", "The price moved. Check the new estimate and review again.");
    }
    Posting cash = Posting.invest(a.currency());
    if ("buy".equals(o.side())) {
      ledger.post(user, cash, tot.negate(), "Investments", "Buy " + a.name(), "invest_order", o.id(), "q", "That is more than your buying power.");
      addPosition(user, a.symbol(), q, a.price());
    } else {
      removePosition(user, a.symbol(), q, "q");
      ledger.post(user, cash, tot, "Investments", "Sell " + a.name(), "invest_order", o.id(), null, null);
    }
    insert(user, o.id(), a, o, q, a.price(), fee, "filled");
    return Map.of("status", "filled", "price", a.price(), "q", q, "total", Money.r2(tot), "balances", ledger.balances(user));
  }

  @Transactional
  public Map<String, Object> cancel(UUID user, String id) {
    int n = db.sql("update invest_orders set status = 'cancelled' where user_id = ? and id = ? and status = 'open'").params(user, id).update();
    if (n == 0) throw ApiException.conflict("not_open", "This order is no longer open.");
    return Map.of("status", "cancelled", "balances", ledger.balances(user));
  }

  @Transactional
  public Map<String, Object> convertCrypto(UUID user, String from, String to, BigDecimal qty) {
    Instrument f = instrument(from), t = instrument(to);
    if (!"crypto".equals(f.kind()) || !"crypto".equals(t.kind()) || from.equals(to)) throw ApiException.invalid("cvAmt", "Choose two different coins.");
    if (!Money.positive(qty)) throw ApiException.invalid("cvAmt", "Enter an amount.");
    BigDecimal out = qty.multiply(f.price()).multiply(new BigDecimal("0.995")).divide(t.price(), 8, RoundingMode.DOWN);
    removePosition(user, from, qty, "cvAmt");
    addPosition(user, to, out, qty.multiply(f.price()).divide(out, 6, RoundingMode.HALF_UP));
    return Map.of("received", out, "balances", ledger.balances(user));
  }

  @Transactional
  public Map<String, Object> sendCrypto(UUID user, String symbol, BigDecimal qty, BigDecimal networkFee, String address) {
    Instrument a = instrument(symbol);
    if (!"crypto".equals(a.kind())) throw ApiException.invalid("sdAmt", "Only coins can be sent.");
    if (!Money.positive(qty)) throw ApiException.invalid("sdAmt", "Enter an amount.");
    if (address == null || address.length() < 20 || address.length() > 100) throw ApiException.invalid("sdTo", "This address is not valid for this network.");
    BigDecimal fee = networkFee == null ? BigDecimal.ZERO : networkFee;
    if (fee.signum() < 0 || fee.compareTo(qty) > 0) throw ApiException.invalid("sdAmt", "The network fee is not valid.");
    removePosition(user, symbol, qty.add(fee), "sdAmt");
    return Map.of("balances", ledger.balances(user));
  }

  /** Lira ↔ dollar inside the investment account, 0.2% spread. */
  @Transactional
  public Map<String, Object> convertCash(UUID user, String dir, BigDecimal amount) {
    if (!Money.positive(amount)) throw ApiException.invalid("dpAmt", "Enter an amount.");
    if ("in".equals(dir)) {
      BigDecimal got = amount.divide(USD.multiply(BigDecimal.ONE.add(SPREAD)), 4, RoundingMode.DOWN);
      ledger.post(user, Posting.invest("TRY"), amount.negate(), "Investments", "Lira to dollars", "fx", null, "dpAmt", "More than your lira cash.");
      ledger.post(user, Posting.invest("USD"), got, "Investments", "Lira to dollars", "fx", null, null, null);
      return Map.of("received", got, "balances", ledger.balances(user));
    }
    BigDecimal got = amount.multiply(USD).multiply(BigDecimal.ONE.subtract(SPREAD)).setScale(4, RoundingMode.DOWN);
    ledger.post(user, Posting.invest("USD"), amount.negate(), "Investments", "Dollars to lira", "fx", null, "dpAmt", "More than your dollar cash.");
    ledger.post(user, Posting.invest("TRY"), got, "Investments", "Dollars to lira", "fx", null, null, null);
    return Map.of("received", got, "balances", ledger.balances(user));
  }

  /**
   * Cash for products priced in the app (options premium, futures margin, IPO hold, round-ups). The server
   * checks the kind, the size and that the cash is there; contract pricing is simulated in the client.
   */
  @Transactional
  public Map<String, Object> cash(UUID user, String kind, String currency, BigDecimal amount, String ref) {
    if (!CASH_KINDS.contains(kind)) throw ApiException.invalid("cash", "Unknown movement.");
    if (!Set.of("TRY", "USD", "EUR").contains(currency)) throw ApiException.invalid("cash", "Unknown currency.");
    if (amount == null || amount.signum() == 0 || amount.abs().compareTo(new BigDecimal("5000000")) > 0) throw ApiException.invalid("cash", "The amount is not valid.");
    if (amount.signum() > 0 && !"option".equals(kind) && !"future".equals(kind)) throw ApiException.invalid("cash", "Only option and futures closes can add cash.");
    String what = switch (kind) { case "option" -> "Options"; case "future" -> "Futures margin"; case "ipo" -> "Public offering hold"; default -> "Round-ups"; };
    ledger.post(user, Posting.invest(currency), amount, "Investments", what + (ref == null ? "" : " · " + ref), kind, ref, "cash",
        "That is more than your " + ("USD".equals(currency) ? "dollar" : "EUR".equals(currency) ? "euro" : "lira") + " cash.");
    return Map.of("balances", ledger.balances(user));
  }

  private void insert(UUID user, String id, Instrument a, Order o, BigDecimal q, BigDecimal px, BigDecimal fee, String status) {
    db.sql("insert into invest_orders (user_id, id, symbol, side, type, qty, limit_price, fill_price, fees, status) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .params(user, id, a.symbol(), o.side(), o.type() == null ? "market" : o.type(), q.setScale(8, RoundingMode.HALF_UP), o.limit(), px, fee, status).update();
  }

  private void addPosition(UUID user, String s, BigDecimal q, BigDecimal price) {
    db.sql("""
        insert into positions (user_id, symbol, qty, avg_cost) values (?, ?, ?, ?)
        on conflict (user_id, symbol) do update set
          avg_cost = (positions.avg_cost * positions.qty + excluded.avg_cost * excluded.qty) / (positions.qty + excluded.qty),
          qty = positions.qty + excluded.qty""").params(user, s, q.setScale(8, RoundingMode.HALF_UP), price).update();
  }

  private void removePosition(UUID user, String s, BigDecimal q, String field) {
    BigDecimal have = db.sql("select qty from positions where user_id = ? and symbol = ? for update").params(user, s)
        .query(BigDecimal.class).optional().orElse(BigDecimal.ZERO);
    if (q.compareTo(have.add(EPS)) > 0) throw ApiException.invalid(field, "You have " + have.stripTrailingZeros().toPlainString() + " " + s + ".");
    BigDecimal left = have.subtract(q);
    if (left.compareTo(EPS) <= 0) db.sql("delete from positions where user_id = ? and symbol = ?").params(user, s).update();
    else db.sql("update positions set qty = ? where user_id = ? and symbol = ?").params(left.setScale(8, RoundingMode.HALF_UP), user, s).update();
  }
}
