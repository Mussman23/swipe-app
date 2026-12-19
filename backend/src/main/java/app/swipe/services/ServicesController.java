package app.swipe.services;

import app.swipe.security.Me;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ServicesController {
  private final ServiceOrders orders;
  private final Catalog catalog;

  public ServicesController(ServiceOrders orders, Catalog catalog) {
    this.orders = orders;
    this.catalog = catalog;
  }

  public record Refund(String kind, List<String> lines) {}

  public record RideChange(BigDecimal fare, BigDecimal tip) {}

  @GetMapping("/api/catalog/services")
  public Map<String, Object> catalog() { return catalog.all(); }

  @GetMapping("/api/services/orders")
  public Object list() { return orders.list(Me.id()); }

  @PostMapping("/api/services/orders")
  public Map<String, Object> place(@RequestBody ServiceOrders.Place p) { return orders.place(Me.id(), p); }

  @PostMapping("/api/services/rides")
  public Map<String, Object> ride(@RequestBody ServiceOrders.Ride r) { return orders.ride(Me.id(), r); }

  @PostMapping("/api/services/orders/{id}/cancel")
  public Map<String, Object> cancel(@PathVariable String id) { return orders.cancel(Me.id(), id); }

  @PostMapping("/api/services/orders/{id}/refund")
  public Map<String, Object> refund(@PathVariable String id, @RequestBody Refund r) { return orders.refund(Me.id(), id, r.kind(), r.lines()); }

  @PostMapping("/api/services/rides/{id}/change")
  public Map<String, Object> rideChange(@PathVariable String id, @RequestBody RideChange c) { return orders.rideChange(Me.id(), id, c.fare(), c.tip()); }
}
