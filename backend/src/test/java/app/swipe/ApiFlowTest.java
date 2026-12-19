package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** End-to-end over HTTP against a real Postgres (swipe_test). Each test works as a fresh guest. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ApiFlowTest {
  @LocalServerPort int port;
  @Autowired ObjectMapper json;
  final HttpClient http = HttpClient.newHttpClient();
  String token;

  record Res(int status, JsonNode body) {}

  @BeforeAll
  static void cleanDb(@Autowired Flyway flyway) {
    flyway.clean();
    flyway.migrate();
  }

  @BeforeEach
  void guest() throws Exception {
    token = call("POST", "/api/auth/guest", null).body().path("token").asString();
  }

  Res call(String method, String path, Object body) throws Exception {
    var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).header("Content-Type", "application/json");
    if (token != null) b.header("Authorization", "Bearer " + token);
    b.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
    HttpResponse<String> r = http.send(b.build(), HttpResponse.BodyHandlers.ofString());
    return new Res(r.statusCode(), r.body().isEmpty() ? json.createObjectNode() : json.readTree(r.body()));
  }

  double mainTry(Res r) { return r.body().path("balances").path("main").path("TRY").asDouble(); }

  @Test
  void guestStartsWithSampleMoney() throws Exception {
    Res w = call("GET", "/api/wallet", null);
    assertEquals(12480.50, w.body().path("main").path("TRY").asDouble(), 0.001);
    assertEquals(1248.30, w.body().path("invest").path("USD").asDouble(), 0.001);
  }

  @Test
  void apiNeedsAToken() throws Exception {
    token = null;
    assertEquals(401, call("GET", "/api/wallet", null).status());
  }

  @Test
  void foodOrderIsPricedOnTheServerAndCanBeCancelled() throws Exception {
    var order = java.util.Map.of("id", "F-000101", "store", "b-burger", "mode", "delivery", "tip", 40, "pay", "balance", "plus", false,
        "lines", java.util.List.of(java.util.Map.of("k", "a", "item", "f1", "q", 1, "opts", java.util.Map.of("Side", "Fries"))));
    // 385 + 65 fries + 29 delivery + 2% service (9.00) + 40 tip = 528.00
    var wrong = new java.util.HashMap<String, Object>(order); wrong.put("total", 500);
    Res bad = call("POST", "/api/services/orders", wrong);
    assertEquals(409, bad.status());
    assertTrue(bad.body().path("detail").asString().contains("₺528.00"));
    var right = new java.util.HashMap<String, Object>(order); right.put("total", 528);
    Res ok = call("POST", "/api/services/orders", right);
    assertEquals(200, ok.status(), ok.body().toString());
    assertEquals(12480.50 - 528, mainTry(ok), 0.001);
    Res c = call("POST", "/api/services/orders/F-000101/cancel", null);
    assertEquals(12480.50, mainTry(c), 0.001);
    assertEquals(409, call("POST", "/api/services/orders/F-000101/cancel", null).status());
  }

  @Test
  void promoCodeOnlyOncePerService() throws Exception {
    var o = new java.util.HashMap<String, Object>(java.util.Map.of("store", "b-doner", "mode", "delivery", "tip", 0, "pay", "card", "plus", false,
        "promoCode", "SWIPE50", "lines", java.util.List.of(java.util.Map.of("k", "a", "item", "f13", "q", 2))));
    o.put("id", "F-000201");
    assertEquals(200, call("POST", "/api/services/orders", o).status());
    o.put("id", "F-000202");
    Res again = call("POST", "/api/services/orders", o);
    assertEquals(422, again.status());
    assertEquals("promo", again.body().path("field").asString());
  }

  @Test
  void transferRulesAreEnforced() throws Exception {
    Res big = call("POST", "/api/finance/transfers", java.util.Map.of("toName", "Deniz Yılmaz", "amount", 150000));
    assertEquals(422, big.status());
    assertTrue(big.body().path("detail").asString().contains("limited to ₺100,000"));
    Res over = call("POST", "/api/finance/transfers", java.util.Map.of("toName", "Deniz Yılmaz", "amount", 20000));
    assertTrue(over.body().path("detail").asString().startsWith("More than your balance"));
    Res iban = call("POST", "/api/finance/transfers", java.util.Map.of("toName", "Ayşe Demir", "iban", "TR12 3456", "amount", 10));
    assertEquals("nIban", iban.body().path("field").asString());
    Res ok = call("POST", "/api/finance/transfers", java.util.Map.of("toName", "Ayşe Demir", "iban", "TR330006100519786457841326", "amount", 500));
    assertEquals(11980.50, mainTry(ok), 0.001);
  }

  @Test
  void billPaysOnce() throws Exception {
    Res ok = call("POST", "/api/finance/bills/elec/pay", null);
    assertEquals(12480.50 - 684.20, mainTry(ok), 0.001);
    assertEquals(409, call("POST", "/api/finance/bills/elec/pay", null).status());
  }

  @Test
  void exchangeAndVaults() throws Exception {
    Res fx = call("POST", "/api/finance/exchange", java.util.Map.of("from", "TRY", "to", "USD", "amount", 1000));
    assertTrue(fx.body().path("balances").path("main").path("USD").asDouble() > 310.25 + 23);
    Res out = call("POST", "/api/finance/vaults/v1/move", java.util.Map.of("dir", "out", "amount", 999999));
    assertEquals("More than this goal holds.", out.body().path("detail").asString());
  }

  @Test
  void investBuyAndSellAtServerPrice() throws Exception {
    // NVDA 142.30, US: no commission. Buy 2 = 284.60 dollars.
    Res buy = call("POST", "/api/invest/orders", java.util.Map.of("id", "O-50001", "symbol", "NVDA", "side", "buy", "type", "market", "q", 2, "fill", true, "total", 284.60));
    assertEquals(200, buy.status(), buy.body().toString());
    assertEquals(1248.30 - 284.60, buy.body().path("balances").path("invest").path("USD").asDouble(), 0.001);
    assertEquals(14.5, buy.body().path("positions").path("NVDA").path("q").asDouble(), 0.0001);
    Res tooMany = call("POST", "/api/invest/orders", java.util.Map.of("id", "O-50002", "symbol", "AAPL", "side", "sell", "type", "market", "q", 100, "fill", true));
    assertEquals(422, tooMany.status());
    Res cancel = call("POST", "/api/invest/orders/O-30418/cancel", null);
    assertEquals(200, cancel.status());
  }

  @Test
  void stateCanNotRaiseTheBalance() throws Exception {
    Res put = call("PUT", "/api/state/svc", java.util.Map.of("rev", 1, "doc", java.util.Map.of("balance", 999999, "theme", "dark")));
    assertEquals(200, put.status());
    Res get = call("GET", "/api/state/svc", null);
    assertEquals(12480.50, get.body().path("doc").path("balance").asDouble(), 0.001);
    assertEquals("dark", get.body().path("doc").path("theme").asString());
    // an older revision does not overwrite a newer one
    call("PUT", "/api/state/svc", java.util.Map.of("rev", 0, "doc", java.util.Map.of("theme", "light")));
    assertEquals("dark", call("GET", "/api/state/svc", null).body().path("doc").path("theme").asString());
  }

  @Test
  void registerKeepsGuestDataAndLoginWorks() throws Exception {
    call("POST", "/api/finance/bills/gas/pay", null);
    String username = "user" + System.nanoTime();
    Res reg = call("POST", "/api/auth/register", java.util.Map.of("name", "Samet Test", "username", username, "password", "correct horse"));
    assertEquals(200, reg.status(), reg.body().toString());
    token = null;
    assertEquals(401, call("POST", "/api/auth/login", java.util.Map.of("username", username, "password", "wrong pass")).status());
    Res login = call("POST", "/api/auth/login", java.util.Map.of("username", username.toUpperCase(java.util.Locale.ROOT), "password", "correct horse"));
    token = login.body().path("token").asString();
    assertEquals(12480.50 - 1240.75, call("GET", "/api/wallet", null).body().path("main").path("TRY").asDouble(), 0.001);
  }
}
