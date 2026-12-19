package app.swipe;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import app.swipe.finance.Checks;
import org.junit.jupiter.api.Test;

class ChecksTest {
  @Test
  void nationalId() {
    assertTrue(Checks.nationalId("10000000146"));
    assertFalse(Checks.nationalId("12345678901"));
    assertFalse(Checks.nationalId("01234567890"));
    assertFalse(Checks.nationalId("1000000014"));
  }

  @Test
  void iban() {
    assertTrue(Checks.iban("TR330006100519786457841326"));
    assertTrue(Checks.iban("TR33 0006 1005 1978 6457 8413 26"));
    assertFalse(Checks.iban("TR330006100519786457841327"));
    assertFalse(Checks.iban("TR12 3456"));
  }
}
