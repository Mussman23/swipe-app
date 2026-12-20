package app.swipe.web;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ConfigController {
  private final boolean devWrites, guests;

  public ConfigController(@Value("${swipe.dev.client-money-writes:false}") boolean devWrites,
                          @Value("${swipe.auth.guests:false}") boolean guests) {
    this.devWrites = devWrites;
    this.guests = guests;
  }

  /** What the web client needs to know before it starts. */
  @GetMapping("/api/config")
  public Map<String, Object> config() { return Map.of("devMoneyWrites", devWrites, "guests", guests, "version", "0.1.0"); }
}
