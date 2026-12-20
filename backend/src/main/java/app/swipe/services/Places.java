package app.swipe.services;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** The ride sample map (same grid as ride.js); unknown places get a default spot. Distances in km. */
public final class Places {
  private Places() {}

  private static final Map<String, int[]> AT = Map.ofEntries(
      Map.entry("Current location", new int[] {0, 0}), Map.entry("Home", new int[] {0, 0}), Map.entry("Moda, Kadıköy", new int[] {0, 0}),
      Map.entry("Work", new int[] {9, 14}), Map.entry("Levent, Beşiktaş", new int[] {9, 14}), Map.entry("Sabiha Gökçen Airport", new int[] {22, 38}),
      Map.entry("Pendik, İstanbul", new int[] {22, 38}), Map.entry("Taksim Square", new int[] {7, 12}), Map.entry("Bağdat Caddesi", new int[] {4, 6}),
      Map.entry("Üsküdar ferry pier", new int[] {5, 9}));

  static double km(String a, String b) {
    int[] p = AT.getOrDefault(a, new int[] {3, 5}), q = AT.getOrDefault(b, new int[] {6, 10});
    return Math.max(2.5, Math.hypot(p[0] - q[0], p[1] - q[1]) * 0.9 + 1.5);
  }

  public static double route(String from, List<String> stops, String to) {
    List<String> pts = new ArrayList<>();
    pts.add(from);
    pts.addAll(stops);
    pts.add(to);
    double d = 0;
    for (int i = 1; i < pts.size(); i++) d += km(pts.get(i - 1), pts.get(i));
    return d;
  }
}
