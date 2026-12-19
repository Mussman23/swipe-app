package app.swipe.finance;

import java.math.BigInteger;

/** Turkish identity number and IBAN checks, same rules as the app's inline validation. */
public final class Checks {
  private Checks() {}

  /** T.C. kimlik no: 11 digits, no leading zero, two check digits. */
  public static boolean nationalId(String s) {
    if (s == null || !s.matches("[1-9]\\d{10}")) return false;
    int[] d = s.chars().map(c -> c - '0').toArray();
    int odd = d[0] + d[2] + d[4] + d[6] + d[8], even = d[1] + d[3] + d[5] + d[7];
    int sum10 = 0;
    for (int i = 0; i < 10; i++) sum10 += d[i];
    return Math.floorMod(odd * 7 - even, 10) == d[9] && sum10 % 10 == d[10];
  }

  /** TR IBAN: TR + 24 digits, ISO 13616 mod-97 check. */
  public static boolean iban(String s) {
    if (s == null) return false;
    String v = s.replaceAll("\\s+", "").toUpperCase();
    if (!v.matches("TR\\d{24}")) return false;
    String r = v.substring(4) + v.substring(0, 4);
    StringBuilder n = new StringBuilder();
    for (char c : r.toCharArray()) n.append(Character.isLetter(c) ? String.valueOf(c - 55) : String.valueOf(c));
    return new BigInteger(n.toString()).mod(BigInteger.valueOf(97)).intValue() == 1;
  }
}
