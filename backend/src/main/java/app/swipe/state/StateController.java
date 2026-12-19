package app.swipe.state;

import app.swipe.common.ApiException;
import app.swipe.security.Me;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Each app keeps one document per user (settings, baskets, watchlists, inbox ...). Revisions are
 * set by the client and only move forward, so a stale write can not overwrite a newer one.
 */
@RestController
@RequestMapping("/api/state")
public class StateController {
  private static final Set<String> APPS = Set.of("svc", "fin", "inv", "home");
  private static final int MAX_BYTES = 512 * 1024;
  private final JdbcClient db;
  private final ObjectMapper json;
  private final ProtectedFields protectedFields;

  public StateController(JdbcClient db, ObjectMapper json, ProtectedFields protectedFields) {
    this.db = db;
    this.json = json;
    this.protectedFields = protectedFields;
  }

  public record Put(ObjectNode doc, long rev) {}

  @GetMapping("/{app}")
  public ObjectNode get(@PathVariable String app) {
    check(app);
    UUID me = Me.id();
    var row = db.sql("select doc::text, rev from app_state where user_id = ? and app = ?").params(me, app)
        .query((rs, i) -> new Object[] {rs.getString(1), rs.getLong(2)}).optional();
    ObjectNode out = json.createObjectNode();
    ObjectNode overlay = protectedFields.overlay(me);
    if (row.isPresent()) {
      ObjectNode doc = (ObjectNode) json.readTree((String) row.get()[0]);
      protectedFields.apply(app, doc, overlay);
      out.set("doc", doc);
      out.put("rev", (long) row.get()[1]);
    } else {
      out.putNull("doc");
      out.put("rev", 0);
    }
    out.setAll(overlay);
    return out;
  }

  @PutMapping("/{app}")
  @Transactional
  public ObjectNode put(@PathVariable String app, @RequestBody Put body) {
    check(app);
    if (body.doc() == null) throw ApiException.invalid("doc", "Missing document.");
    UUID me = Me.id();
    ObjectNode overlay = protectedFields.overlay(me);
    protectedFields.apply(app, body.doc(), overlay);
    String text = json.writeValueAsString(body.doc());
    if (text.length() > MAX_BYTES) throw ApiException.invalid("doc", "This document is too large.");
    int n = db.sql("""
        insert into app_state (user_id, app, doc, rev, updated_at) values (?, ?, ?::jsonb, ?, now())
        on conflict (user_id, app) do update set doc = excluded.doc, rev = excluded.rev, updated_at = now()
        where app_state.rev < excluded.rev""").params(me, app, text, body.rev()).update();
    ObjectNode out = json.createObjectNode();
    out.put("stored", n > 0);
    out.setAll(overlay);
    return out;
  }

  private static void check(String app) {
    if (!APPS.contains(app)) throw ApiException.notFound("App " + app);
  }

}
