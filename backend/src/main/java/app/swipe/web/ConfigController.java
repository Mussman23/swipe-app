package app.swipe.web;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ConfigController {
  private final boolean devWrites;

  public ConfigController(@Value("${swipe.dev.client-money-writes:false}") boolean devWrites) { this.devWrites = devWrites; }

  /** What the web client needs to know before it starts. */
  @GetMapping("/api/config")
  public Map<String, Object> config() { return Map.of("devMoneyWrites", devWrites, "version", "0.1.0"); }
}
