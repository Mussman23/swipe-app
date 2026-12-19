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
  static final Set<String> CASH_KINDS = Set.of("future", "ipo");
  static final BigDecimal OPTION_FEE = new BigDecimal("0.65");
  static final Set<String> CREDIT_STRATS = Set.of("cc", "csp", "pcs");
  /** Network fees per coin and network (same as the app), with the address pattern each network uses. */
  static final Map<String, Map<String, Object[]>> NETS = Map.of(
      "BTC", Map.of("Bitcoin", new Object[] {"0.00002", "^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$"}),
      "ETH", Map.of("Ethereum (ERC-20)", new Object[] {"0.0012", "^0x[a-fA-F0-9]{40}$"}),
      "SOL", Map.of("Solana", new Object[] {"0.000005", "^[1-9A-HJ-NP-Za-km-z]{32,44}$"}),
      "AVAX", Map.of("Avalanche C-Chain", new Object[] {"0.01", "^0x[a-fA-F0-9]{40}$"}),
      "USDT", Map.of("Tron (TRC-20)", new Object[] {"1", "^T[1-9A-HJ-NP-Za-km-z]{33}$"}, "Ethereum (ERC-20)", new Object[] {"3.5", "^0x[a-fA-F0-9]{40}$"}));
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
      if ("USD".equals(a.currency())) mustKeepCollateral(user, tot, "q");
      ledger.post(user, cash, tot.negate(), "Investments", "Buy " + a.name(), "invest_order", o.id(), "q", "That is more than your buying power.");
      addPosition(user, a.symbol(), q, a.price());
    } else {
      BigDecimal covered = sharesCovering(user, a.symbol());
      if (covered.signum() > 0) {
        BigDecimal have = db.sql("select coalesce((select qty from positions where user_id = ? and symbol = ? for update), 0)").params(user, a.symbol()).query(BigDecimal.class).single();
        if (q.compareTo(have.subtract(covered)) > 0) throw ApiException.invalid("q", Money.fmt(covered) + " of your shares cover calls you sold. Close those first.");
      }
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
  public Map<String, Object> sendCrypto(UUID user, String symbol, BigDecimal qty, String network, String address) {
    Instrument a = instrument(symbol);
    Object[] net = network == null ? null : NETS.getOrDefault(symbol, Map.of()).get(network);
    if (!"crypto".equals(a.kind()) || net == null) throw ApiException.invalid("sdAmt", "Choose a network.");
    if (!Money.positive(qty)) throw ApiException.invalid("sdAmt", "Enter an amount.");
    if (address == null || !address.trim().matches((String) net[1])) throw ApiException.invalid("sdTo", "This address is not valid for this network.");
    BigDecimal fee = new BigDecimal((String) net[0]);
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
    mustKeepCollateral(user, amount, "dpAmt");
    ledger.post(user, Posting.invest("USD"), amount.negate(), "Investments", "Dollars to lira", "fx", null, "dpAmt", "More than your dollar cash.");
    ledger.post(user, Posting.invest("TRY"), got, "Investments", "Dollars to lira", "fx", null, null, null);
    return Map.of("received", got, "balances", ledger.balances(user));
  }

  /**
   * Options: the server keeps the holdings. A premium can not be above the most an option can be worth
   * (the underlying price, or the strike for a put), closes need contracts you hold, and writing a put needs
   * the cash to buy the shares; a covered call needs the shares.
   */
  @Transactional
  public Map<String, Object> option(UUID user, String key, int qty, BigDecimal price, boolean close) {
    String[] k = key == null ? new String[0] : key.split("\\|");
    if (k.length != 4 || !Set.of("lc", "lp", "cc", "csp", "cds", "pcs").contains(k[2])) throw ApiException.invalid("cLim", "Unknown contract.");
    Instrument a = instrument(k[0]);
    if (!k[3].matches("\\d{1,6}(\\.\\d{1,2})?")) throw ApiException.invalid("cLim", "Unknown contract.");
    BigDecimal strike = new BigDecimal(k[3]);
    if (qty < 1 || qty > 100) throw ApiException.invalid("cLim", "Between 1 and 100 contracts.");
    if (!"stock".equals(a.kind()) && !"etf".equals(a.kind())) throw ApiException.invalid("cLim", "Options are for US stocks and ETFs.");
    int expiry;
    try { expiry = Integer.parseInt(k[1]); } catch (NumberFormatException e) { throw ApiException.invalid("cLim", "Unknown contract."); }
    if (expiry < 0 || expiry >= OptionPricer.EXPIRIES.size()) throw ApiException.invalid("cLim", "Unknown contract.");
    double spot = a.price().doubleValue(), st = OptionPricer.step(spot);
    if (strike.signum() <= 0 || Math.abs(strike.doubleValue() - spot) > 6 * st || Math.abs(strike.doubleValue() / st - Math.round(strike.doubleValue() / st)) > 1e-6) {
      throw ApiException.invalid("cLim", "That strike is not listed.");
    }
    boolean credit = CREDIT_STRATS.contains(k[2]);
    // The fill is the server's price. The page's limit only guards the user: buying above it or selling below it is refused.
    BigDecimal fill = OptionPricer.price(a.symbol(), spot, expiry, k[2], strike.doubleValue());
    boolean paying = close == credit; // buying an option back or opening a debit position
    if (price == null || price.signum() <= 0) throw ApiException.invalid("cLim", "Enter a limit price.");
    {
      BigDecimal band = price.multiply(new BigDecimal("0.25")).max(new BigDecimal("0.10"));
      if (paying ? fill.compareTo(price.add(band)) > 0 : fill.compareTo(price.subtract(band)) < 0) {
        throw new ApiException(org.springframework.http.HttpStatus.CONFLICT, "price_changed", "cLim", "The price is now $" + Money.fmt(fill) + ". Check it and try again.");
      }
    }
    price = fill;
    int legs = Set.of("cds", "pcs").contains(k[2]) ? 2 : 1;
    BigDecimal cash = price.multiply(BigDecimal.valueOf(100L * qty)), fees = OPTION_FEE.multiply(BigDecimal.valueOf((long) legs * qty));
    int held = db.sql("select coalesce((select qty from option_positions where user_id = ? and key = ? for update), 0)").params(user, key).query(Integer.class).single();
    BigDecimal delta;
    if (close) {
      if (qty > held) throw ApiException.invalid("cLim", "You hold " + held + " of these contracts.");
      db.sql("update option_positions set qty = qty - ? where user_id = ? and key = ?").params(qty, user, key).update();
      delta = credit ? cash.negate().subtract(fees) : cash.subtract(fees);
    } else {
      BigDecimal usd = ledger.balance(user, Posting.invest("USD"));
      BigDecimal need = collateral(k[0], k[2], strike, qty);
      if (need.signum() > 0 && usd.subtract(cashSecuring(user)).compareTo(need) < 0) {
        throw ApiException.invalid("cLim", "This needs $" + Money.fmt(need) + " of free cash set aside.");
      }
      if ("cc".equals(k[2])) {
        BigDecimal shares = db.sql("select coalesce((select qty from positions where user_id = ? and symbol = ?), 0)").params(user, k[0]).query(BigDecimal.class).single();
        if (shares.subtract(sharesCovering(user, k[0])).compareTo(BigDecimal.valueOf(100L * qty)) < 0) throw ApiException.invalid("cLim", "A covered call needs 100 free shares for each contract.");
      }
      db.sql("""
          insert into option_positions (user_id, key, qty, avg_cost) values (?, ?, ?, ?)
          on conflict (user_id, key) do update set avg_cost = (option_positions.avg_cost * option_positions.qty + excluded.avg_cost * excluded.qty) / (option_positions.qty + excluded.qty),
            qty = option_positions.qty + excluded.qty""").params(user, key, qty, price).update();
      delta = credit ? cash.subtract(fees) : cash.negate().subtract(fees);
    }
    if (delta.signum() < 0) mustKeepCollateral(user, delta.negate(), "cLim");
    ledger.post(user, Posting.invest("USD"), delta, "Investments", "Options · " + key, "option", key, "cLim", "That is more than your buying power.");
    return Map.of("cash", delta, "price", fill, "balances", ledger.balances(user));
  }

  /** Shares under covered calls and cash under cash-secured puts or put spreads can't be spent. */
  BigDecimal sharesCovering(UUID user, String symbol) {
    Long n = db.sql("select coalesce(sum(qty), 0) from option_positions where user_id = ? and key like ? and split_part(key, '|', 3) = 'cc'")
        .params(user, symbol + "|%").query(Long.class).single();
    return BigDecimal.valueOf(n * 100);
  }

  BigDecimal cashSecuring(UUID user) {
    BigDecimal sum = BigDecimal.ZERO;
    for (var r : db.sql("select key, qty from option_positions where user_id = ? and qty > 0").param(user)
        .query((rs, i) -> new Object[] {rs.getString(1), rs.getInt(2)}).list()) {
      String[] k = ((String) r[0]).split("\\|");
      if (k.length == 4) sum = sum.add(collateral(k[0], k[2], new BigDecimal(k[3]), (int) r[1]));
    }
    return sum;
  }

  /** Cash a short put position must keep aside: the strike for a cash-secured put, the width for a put credit spread. */
  private BigDecimal collateral(String symbol, String strat, BigDecimal strike, int qty) {
    if ("csp".equals(strat)) return strike.multiply(BigDecimal.valueOf(100L * qty));
    if ("pcs".equals(strat)) return BigDecimal.valueOf(OptionPricer.step(instrument(symbol).price().doubleValue()) * 100 * qty);
    return BigDecimal.ZERO;
  }

  /** Refuses spending dollars that secure open short puts. */
  void mustKeepCollateral(UUID user, BigDecimal spend, String field) {
    BigDecimal free = ledger.balance(user, Posting.invest("USD")).subtract(cashSecuring(user));
    if (spend.compareTo(free) > 0) throw ApiException.invalid(field, "That is more than your buying power. $" + Money.fmt(free.max(BigDecimal.ZERO)) + " is free; the rest secures your short puts.");
  }

  /**
   * Cash for products still priced in the app (futures margin, IPO hold). Only takes money out;
   * the server checks the kind, the size and that the cash is there.
   */
  @Transactional
  public Map<String, Object> cash(UUID user, String kind, String currency, BigDecimal amount, String ref) {
    if (!CASH_KINDS.contains(kind)) throw ApiException.invalid("cash", "Unknown movement.");
    if (!Set.of("TRY", "USD", "EUR").contains(currency)) throw ApiException.invalid("cash", "Unknown currency.");
    if (amount == null || amount.signum() == 0 || amount.abs().compareTo(new BigDecimal("5000000")) > 0) throw ApiException.invalid("cash", "The amount is not valid.");
    if (amount.signum() > 0) throw ApiException.invalid("cash", "This movement can only take money out.");
    String what = "future".equals(kind) ? "Futures margin" : "Public offering hold";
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
