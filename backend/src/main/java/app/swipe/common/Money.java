package app.swipe.common;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;

public final class Money {
  private Money() {}

  public static BigDecimal of(double v) { return BigDecimal.valueOf(v); }

  public static BigDecimal r2(BigDecimal v) { return v.setScale(2, RoundingMode.HALF_UP); }

  public static boolean positive(BigDecimal v) { return v != null && v.signum() > 0; }

  /** ₺1,234.50, the way the apps write lira. */
  public static String tl(BigDecimal v) {
    DecimalFormat f = new DecimalFormat("#,##0.00", DecimalFormatSymbols.getInstance(Locale.US));
    return (v.signum() < 0 ? "−" : "") + "₺" + f.format(v.abs());
  }

  public static String fmt(BigDecimal v) {
    return new DecimalFormat("#,##0.00", DecimalFormatSymbols.getInstance(Locale.US)).format(v.abs());
  }
}
