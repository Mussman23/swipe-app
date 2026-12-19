package app.swipe.invest;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

/**
 * Server copy of the app's sample option prices (Black-Scholes with fixed sample volatility, rate 4.3%).
 * The server fills at this price, never at a price the page sends.
 */
final class OptionPricer {
  private OptionPricer() {}

  static final LocalDate TODAY = LocalDate.of(2026, 12, 19);
  static final List<LocalDate> EXPIRIES = List.of(LocalDate.of(2027, 1, 8), LocalDate.of(2027, 1, 15), LocalDate.of(2027, 2, 19), LocalDate.of(2027, 3, 19));
  private static final Map<String, Double> IV = Map.of("NVDA", .48, "TSLA", .62, "AAPL", .24, "MSFT", .23, "AMZN", .31, "KO", .15, "SPY", .14, "QQQ", .19);

  static double step(double p) { return p < 30 ? 1 : p < 100 ? 2.5 : p < 300 ? 5 : 10; }

  /** Price per share of the whole strategy (net of the second leg for spreads). */
  static BigDecimal price(String symbol, double spot, int expiry, String strat, double strike) {
    if (expiry < 0 || expiry >= EXPIRIES.size()) throw new IllegalArgumentException("expiry");
    double days = ChronoUnit.DAYS.between(TODAY, EXPIRIES.get(expiry)), iv = IV.getOrDefault(symbol, .3), st = step(spot);
    boolean call = strat.equals("lc") || strat.equals("cc") || strat.equals("cds");
    double mid = bs(spot, strike, days, iv, call);
    if (strat.equals("cds")) mid -= bs(spot, strike + st, days, iv, true);
    if (strat.equals("pcs")) mid -= bs(spot, strike - st, days, iv, false);
    return BigDecimal.valueOf(Math.max(mid, .01)).setScale(2, RoundingMode.HALF_UP);
  }

  static double bs(double s0, double k, double days, double v, boolean call) {
    double t = Math.max(days, .5) / 365, r = .043;
    double d1 = (Math.log(s0 / k) + (r + v * v / 2) * t) / (v * Math.sqrt(t)), d2 = d1 - v * Math.sqrt(t);
    double p = call ? s0 * ncdf(d1) - k * Math.exp(-r * t) * ncdf(d2) : k * Math.exp(-r * t) * ncdf(-d2) - s0 * ncdf(-d1);
    return Math.max(p, .01);
  }

  static double ncdf(double x) {
    double t = 1 / (1 + .2316419 * Math.abs(x)), d = .3989423 * Math.exp(-x * x / 2);
    double p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - p : p;
  }
}
