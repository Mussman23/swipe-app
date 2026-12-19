package app.swipe.auth;

import app.swipe.ledger.Ledger;
import app.swipe.ledger.Ledger.Posting;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Opens the accounts every new user gets, with the same sample money the prototypes start with. */
@Service
public class Onboarding {
  private static final String SAMPLE = "Sample opening balance";
  private final Ledger ledger;
  private final JdbcClient db;

  public Onboarding(Ledger ledger, JdbcClient db) {
    this.ledger = ledger;
    this.db = db;
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void open(UUID user) {
    ledger.open(user, Posting.main("TRY"), new BigDecimal("12480.50"), SAMPLE);
    ledger.open(user, Posting.main("USD"), new BigDecimal("310.25"), SAMPLE);
    ledger.open(user, Posting.main("EUR"), BigDecimal.ZERO, SAMPLE);
    ledger.open(user, Posting.main("XAU"), new BigDecimal("2.35"), SAMPLE);
    ledger.open(user, Posting.invest("TRY"), new BigDecimal("8420.50"), SAMPLE);
    ledger.open(user, Posting.invest("USD"), new BigDecimal("1248.30"), SAMPLE);
    ledger.open(user, Posting.invest("EUR"), BigDecimal.ZERO, SAMPLE);
    ledger.open(user, Posting.vault("v1"), new BigDecimal("11250"), SAMPLE);
    ledger.open(user, Posting.vault("v2"), new BigDecimal("20400"), SAMPLE);
    String[][] bills = {{"elec", "Electricity", "Enerjisa", "684.20"}, {"gas", "Natural gas", "İGDAŞ", "1240.75"},
        {"water", "Water", "İSKİ", "312.40"}, {"net", "Internet", "Türk Telekom", "499.00"}};
    for (String[] b : bills) {
      db.sql("insert into bills (user_id, id, name, company, due) values (?, ?, ?, ?, ?)")
          .params(user, b[0], b[1], b[2], new BigDecimal(b[3])).update();
    }
    Object[][] pos = {{"NVDA", 12.5, 98.40}, {"AAPL", 4.2, 182.10}, {"SPY", 3, 512.40}, {"THYAO", 150, 268.20},
        {"BTC", 0.0125, 61200}, {"ETH", 0.4, 2480}, {"SWL", 5000, 1.71}};
    for (Object[] p : pos) {
      db.sql("insert into positions (user_id, symbol, qty, avg_cost) values (?, ?, ?, ?)")
          .params(user, p[0], new BigDecimal(p[1].toString()), new BigDecimal(p[2].toString())).update();
    }
    db.sql("insert into option_positions (user_id, key, qty, avg_cost) values (?, 'NVDA|1|lc|150', 1, 3.20)").param(user).update();
    // The sample order history the invest app starts with; O-30418 is still open so it can be cancelled.
    Object[][] orders = {{"O-30418", "AAPL", "buy", "limit", "2", "235.00", null, "open"},
        {"O-30392", "THYAO", "buy", "market", "50", null, "291.40", "filled"},
        {"O-30355", "NVDA", "buy", "market", "1.81", null, "138.12", "filled"},
        {"O-30311", "BTC", "buy", "market", "0.001012", null, "98820", "filled"}};
    for (Object[] o : orders) {
      db.sql("insert into invest_orders (user_id, id, symbol, side, type, qty, limit_price, fill_price, status) values (?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .params(user, o[0], o[1], o[2], o[3], new BigDecimal((String) o[4]), o[5] == null ? null : new BigDecimal((String) o[5]),
              o[6] == null ? null : new BigDecimal((String) o[6]), o[7]).update();
    }
  }
}
