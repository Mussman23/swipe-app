package app.swipe.finance;

import app.swipe.common.ApiException;
import app.swipe.common.Money;
import app.swipe.ledger.Ledger;
import app.swipe.ledger.Ledger.Posting;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** SwipeFinance current account: account opening check, transfers, bills, top-ups, QR, card top-up, exchange, savings goals. */
@Service
public class Finance {
  /** ₺ per unit. Sample rates, the same as the app shows. */
  static final Map<String, BigDecimal> RATE = Map.of("TRY", BigDecimal.ONE, "USD", new BigDecimal("42.85"),
      "EUR", new BigDecimal("50.10"), "XAU", new BigDecimal("3720"));
  static final BigDecimal FAST_LIMIT = new BigDecimal("100000");
  static final BigDecimal CARD_TOPUP_LIMIT = new BigDecimal("50000");
  static final BigDecimal QR_LIMIT = new BigDecimal("5000");
  static final Set<Integer> MOBILE_TOPUPS = Set.of(100, 250, 500);

  private final Ledger ledger;
  private final JdbcClient db;
  private final boolean requireVerified;

  public Finance(Ledger ledger, JdbcClient db,
                 @org.springframework.beans.factory.annotation.Value("${swipe.rules.require-verified-identity:true}") boolean requireVerified) {
    this.ledger = ledger;
    this.db = db;
    this.requireVerified = requireVerified;
  }

  /** Money can only leave the account (transfers, QR, top-ups) after the identity check. */
  private void mustBeVerified(UUID user, String field) {
    if (!requireVerified) return;
    boolean ok = db.sql("select national_id_verified from users where id = ?").param(user).query(Boolean.class).single();
    if (!ok) throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN, "verify_first", field, "Confirm your identity first to send money.");
  }

  @Transactional
  public Map<String, Object> verify(UUID user, String nationalId) {
    if (!Checks.nationalId(nationalId == null ? "" : nationalId.trim())) {
      throw ApiException.invalid("tc", "This identity number is not valid. Check the 11 digits.");
    }
    db.sql("update users set national_id_verified = true where id = ?").param(user).update();
    return Map.of("verified", true);
  }

  @Transactional
  public Map<String, Object> transfer(UUID user, String toName, String iban, BigDecimal amount, String note) {
    if (!Money.positive(amount)) throw ApiException.invalid("tAmt", "Enter an amount.");
    mustBeVerified(user, "tAmt");
    if (toName == null || toName.isBlank()) throw ApiException.invalid("nName", "Enter the full name on the account.");
    if (iban != null && !iban.isBlank() && !Checks.iban(iban)) throw ApiException.invalid("nIban", "This IBAN is not valid. Check the 26 characters.");
    if (amount.compareTo(FAST_LIMIT) > 0) throw ApiException.invalid("tAmt", "FAST transfers are limited to ₺100,000. Split it or use EFT.");
    BigDecimal bal = ledger.balance(user, Posting.main("TRY"));
    if (amount.compareTo(bal) > 0) throw ApiException.invalid("tAmt", "More than your balance of ₺" + Money.fmt(bal) + ".");
    long id = db.sql("insert into transfers (user_id, to_name, to_iban, amount, note) values (?, ?, ?, ?, ?) returning id")
        .params(user, toName.trim(), iban == null ? null : iban.replaceAll("\\s+", "").toUpperCase(), Money.r2(amount), note).query(Long.class).single();
    ledger.post(user, Posting.main("TRY"), amount.negate(), "Transfers", toName.trim(), "transfer", String.valueOf(id), "tAmt", "More than your balance.");
    return Map.of("reference", "FST" + String.format("%08d", id), "balances", ledger.balances(user));
  }

  @Transactional
  public Map<String, Object> payBill(UUID user, String billId) {
    var b = db.sql("select company, due from bills where user_id = ? and id = ? for update").params(user, billId)
        .query((rs, i) -> new Object[] {rs.getString(1), rs.getBigDecimal(2)}).optional()
        .orElseThrow(() -> ApiException.notFound("Bill " + billId));
    BigDecimal due = (BigDecimal) b[1];
    if (due.signum() == 0) throw ApiException.conflict("paid", "This bill is already paid.");
    ledger.post(user, Posting.main("TRY"), due.negate(), "Bills", (String) b[0], "bill", billId, "bill", "Not enough balance");
    db.sql("update bills set due = 0, paid_at = now() where user_id = ? and id = ?").params(user, billId).update();
    return Map.of("paid", due, "balances", ledger.balances(user));
  }

  @Transactional
  public Map<String, Object> mobileTopUp(UUID user, String number, int amount) {
    String n = number == null ? "" : number.replaceAll("\\s", "");
    if (!n.matches("05\\d{9}")) throw ApiException.invalid("tuNo", "Enter a mobile number like 0532 123 45 67.");
    if (!MOBILE_TOPUPS.contains(amount)) throw ApiException.invalid("tuNo", "Choose ₺100, ₺250 or ₺500.");
    mustBeVerified(user, "tuNo");
    ledger.post(user, Posting.main("TRY"), BigDecimal.valueOf(-amount), "Bills", "Mobile top-up", "topup", n, "tuNo", "Not enough balance");
    return Map.of("balances", ledger.balances(user));
  }

  @Transactional
  public Map<String, Object> qr(UUID user, String merchant, BigDecimal amount) {
    if (!Money.positive(amount) || amount.compareTo(QR_LIMIT) > 0) throw ApiException.invalid("qr", "QR payments are up to ₺5,000.");
    mustBeVerified(user, "qr");
    ledger.post(user, Posting.main("TRY"), amount.negate(), "Eating out", merchant == null ? "QR payment" : merchant, "qr", null, "qr", "Not enough balance");
    return Map.of("balances", ledger.balances(user));
  }

  @Transactional
  public Map<String, Object> addMoney(UUID user, BigDecimal amount) {
    if (!Money.positive(amount)) throw ApiException.invalid("amC", "Enter an amount.");
    if (amount.compareTo(CARD_TOPUP_LIMIT) > 0) throw ApiException.invalid("amC", "Up to ₺50,000 a day by card.");
    BigDecimal today = db.sql("""
        select coalesce(sum(e.amount), 0) from ledger_entries e join accounts a on a.id = e.account_id
        where a.user_id = ? and e.ref_type = 'card_topup' and e.created_at > now() - interval '1 day'""").param(user).query(BigDecimal.class).single();
    if (today.add(amount).compareTo(CARD_TOPUP_LIMIT) > 0) throw ApiException.invalid("amC", "Up to ₺50,000 a day by card.");
    ledger.post(user, Posting.main("TRY"), amount, "Transfers", "Top-up from card", "card_topup", null, null, null);
    return Map.of("balances", ledger.balances(user));
  }

  @Transactional
  public Map<String, Object> exchange(UUID user, String from, String to, BigDecimal amount) {
    if (!RATE.containsKey(from) || !RATE.containsKey(to) || from.equals(to)) throw ApiException.invalid("fxTo", "Choose two different accounts.");
    if (!Money.positive(amount)) throw ApiException.invalid("fxAmt", "Enter an amount.");
    BigDecimal spread = "XAU".equals(from) || "XAU".equals(to) ? new BigDecimal("0.01") : new BigDecimal("0.002");
    BigDecimal out = amount.multiply(RATE.get(from)).divide(RATE.get(to), 10, RoundingMode.HALF_UP)
        .multiply(BigDecimal.ONE.subtract(spread)).setScale(4, RoundingMode.DOWN);
    ledger.post(user, Posting.main(from), amount.negate(), "Exchange", from + " to " + to, "fx", null, "fxAmt", "More than you have in this account.");
    ledger.post(user, Posting.main(to), out, "Exchange", from + " to " + to, "fx", null, null, null);
    db.sql("insert into fx_trades (user_id, from_ccy, to_ccy, sold, bought, rate) values (?, ?, ?, ?, ?, ?)")
        .params(user, from, to, amount, out, RATE.get(from).divide(RATE.get(to), 6, RoundingMode.HALF_UP)).update();
    return Map.of("bought", out, "balances", ledger.balances(user));
  }

  @Transactional
  public Map<String, Object> vault(UUID user, String vaultId, String dir, BigDecimal amount) {
    if (vaultId == null || !vaultId.matches("v\\d{1,15}")) throw ApiException.notFound("Savings goal");
    if (!Money.positive(amount)) throw ApiException.invalid("vAmt", "Enter an amount.");
    if ("in".equals(dir)) {
      ledger.post(user, Posting.main("TRY"), amount.negate(), "Savings", "To savings goal", "vault", vaultId, "vAmt", "More than your balance.");
      ledger.post(user, Posting.vault(vaultId), amount, "Savings", "From main account", "vault", vaultId, null, null);
    } else if ("out".equals(dir)) {
      ledger.post(user, Posting.vault(vaultId), amount.negate(), "Savings", "To main account", "vault", vaultId, "vAmt", "More than this goal holds.");
      ledger.post(user, Posting.main("TRY"), amount, "Savings", "From savings goal", "vault", vaultId, null, null);
    } else {
      throw ApiException.invalid("vAmt", "Choose add or withdraw.");
    }
    return Map.of("balances", ledger.balances(user));
  }
}
