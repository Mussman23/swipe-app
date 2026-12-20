package app.swipe.ledger;

import app.swipe.common.ApiException;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Double-checked money movements. Every change locks the account row, refuses to go below zero
 * and writes a ledger entry with the balance after it. Callers run inside their own transaction.
 */
@Service
public class Ledger {
  private final JdbcClient db;

  public Ledger(JdbcClient db) { this.db = db; }

  public record Posting(String kind, String ref, String currency) {
    public static Posting main(String ccy) { return new Posting("MAIN", "", ccy); }
    public static Posting invest(String ccy) { return new Posting("INVEST", "", ccy); }
    public static Posting vault(String id) { return new Posting("VAULT", id, "TRY"); }
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public long open(UUID user, Posting p, BigDecimal opening, String note) {
    long id = db.sql("""
        insert into accounts (user_id, kind, ref, currency, balance) values (?, ?, ?, ?, 0)
        on conflict (user_id, kind, ref, currency) do update set kind = excluded.kind returning id""")
        .params(user, p.kind(), p.ref(), p.currency()).query(Long.class).single();
    if (opening != null && opening.signum() != 0) post(user, p, opening, "Opening balance", note, "opening", null, null, null);
    return id;
  }

  /**
   * Adds {@code amount} (negative = debit). Throws a 422 with {@code field}/{@code shortMsg} when the
   * account would go below zero.
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public BigDecimal post(UUID user, Posting p, BigDecimal amount, String category, String merchant,
                         String refType, String refId, String field, String shortMsg) {
    // The columns keep 4 decimals. Round once, so the balance and its entries can never drift apart.
    amount = amount.setScale(4, java.math.RoundingMode.HALF_UP);
    var row = db.sql("select id, balance from accounts where user_id = ? and kind = ? and ref = ? and currency = ? for update")
        .params(user, p.kind(), p.ref(), p.currency())
        .query((rs, i) -> new Object[] {rs.getLong(1), rs.getBigDecimal(2)}).optional();
    long id = row.isPresent() ? (long) row.get()[0] : open(user, p, null, null);
    BigDecimal bal = row.isPresent() ? (BigDecimal) row.get()[1] : BigDecimal.ZERO;
    BigDecimal after = bal.add(amount);
    if (after.signum() < 0) {
      throw ApiException.invalid(field, shortMsg != null ? shortMsg : "Not enough money in this account.");
    }
    db.sql("update accounts set balance = ? where id = ?").params(after, id).update();
    db.sql("insert into ledger_entries (account_id, amount, balance_after, category, merchant, ref_type, ref_id) values (?, ?, ?, ?, ?, ?, ?)")
        .params(id, amount, after, category, merchant, refType, refId).update();
    return after;
  }

  public BigDecimal balance(UUID user, Posting p) {
    return db.sql("select balance from accounts where user_id = ? and kind = ? and ref = ? and currency = ?")
        .params(user, p.kind(), p.ref(), p.currency()).query(BigDecimal.class).optional().orElse(BigDecimal.ZERO);
  }

  /** {main:{TRY:..}, invest:{TRY:..}, vaults:{v1:..}} as plain numbers for the apps. */
  public Map<String, Object> balances(UUID user) {
    Map<String, Object> main = new LinkedHashMap<>(), invest = new LinkedHashMap<>(), vaults = new LinkedHashMap<>();
    db.sql("select kind, ref, currency, balance from accounts where user_id = ? order by id").param(user)
        .query((rs, i) -> {
          double v = rs.getBigDecimal(4).doubleValue();
          switch (rs.getString(1)) {
            case "MAIN" -> main.put(rs.getString(3), v);
            case "INVEST" -> invest.put(rs.getString(3), v);
            default -> vaults.put(rs.getString(2), v);
          }
          return 0;
        }).list();
    return Map.of("main", main, "invest", invest, "vaults", vaults);
  }

  public List<Map<String, Object>> entries(UUID user, int limit) {
    return db.sql("""
        select e.id, a.kind, a.ref, a.currency, e.amount, e.balance_after, e.category, e.merchant, e.ref_type, e.ref_id, e.created_at
        from ledger_entries e join accounts a on a.id = e.account_id
        where a.user_id = ? order by e.id desc limit ?""").params(user, limit)
        .query((rs, i) -> {
          Map<String, Object> m = new LinkedHashMap<>();
          m.put("id", rs.getLong(1)); m.put("account", rs.getString(2)); m.put("ref", rs.getString(3));
          m.put("currency", rs.getString(4)); m.put("amount", rs.getBigDecimal(5)); m.put("balanceAfter", rs.getBigDecimal(6));
          m.put("category", rs.getString(7)); m.put("merchant", rs.getString(8)); m.put("refType", rs.getString(9));
          m.put("refId", rs.getString(10)); m.put("at", rs.getTimestamp(11).toInstant());
          return m;
        }).list();
  }
}
