package app.swipe.state;

import app.swipe.ledger.Ledger;
import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

/**
 * The money fields inside each app's document. Whatever a client sends, these are rewritten from the
 * ledger and the positions table before the document is stored or returned.
 */
@Component
public class ProtectedFields {
  private static final JsonNodeFactory F = JsonNodeFactory.instance;
  private final Ledger ledger;
  private final JdbcClient db;

  public ProtectedFields(Ledger ledger, JdbcClient db) {
    this.ledger = ledger;
    this.db = db;
  }

  /** The values the client must overlay on its state: balances (+ positions for invest). */
  public ObjectNode overlay(UUID user) {
    Map<String, Object> b = ledger.balances(user);
    ObjectNode o = F.objectNode();
    o.set("balances", toNode(b));
    ObjectNode pos = F.objectNode();
    db.sql("select symbol, qty, avg_cost from positions where user_id = ? and qty > 0 order by symbol").param(user)
        .query((rs, i) -> pos.set(rs.getString(1), F.objectNode().put("q", rs.getBigDecimal(2).stripTrailingZeros().doubleValue())
            .put("c", rs.getBigDecimal(3).doubleValue()))).list();
    o.set("positions", pos);
    o.put("plus", db.sql("select plus from users where id = ?").param(user).query(Boolean.class).optional().orElse(false));
    return o;
  }

  /** Writes the overlay into a document of the given app (in place). */
  public void apply(String app, ObjectNode doc, ObjectNode overlay) {
    JsonNode main = overlay.path("balances").path("main"), inv = overlay.path("balances").path("invest");
    switch (app) {
      case "svc" -> { doc.put("balance", main.path("TRY").asDouble()); doc.put("plus", overlay.path("plus").asBoolean()); }
      case "fin" -> {
        ObjectNode bal = F.objectNode();
        for (String c : new String[] {"TRY", "USD", "EUR", "XAU"}) bal.put(c, main.path(c).asDouble());
        doc.set("bal", bal);
        JsonNode vaults = overlay.path("balances").path("vaults");
        if (doc.get("vaults") instanceof ArrayNode arr) {
          for (JsonNode v : arr) {
            if (v instanceof ObjectNode vo && vaults.has(v.path("id").asString())) vo.put("have", vaults.path(v.path("id").asString()).asDouble());
          }
        }
      }
      case "inv" -> {
        doc.put("cashTRY", inv.path("TRY").asDouble());
        doc.put("cashUSD", inv.path("USD").asDouble());
        doc.put("cashEUR", inv.path("EUR").asDouble());
        doc.set("pos", overlay.path("positions").deepCopy());
      }
      default -> { }
    }
  }

  private static JsonNode toNode(Object v) {
    if (v instanceof Map<?, ?> m) {
      ObjectNode o = F.objectNode();
      m.forEach((k, x) -> o.set(String.valueOf(k), toNode(x)));
      return o;
    }
    if (v instanceof Number n) return F.numberNode(new BigDecimal(n.toString()));
    return v == null ? F.nullNode() : F.stringNode(v.toString());
  }
}
