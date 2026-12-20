package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.swipe.auth.AuthController;
import app.swipe.auth.Onboarding;
import app.swipe.security.RateLimiter;
import app.swipe.security.SecurityConfig;
import app.swipe.security.TokenService;
import app.swipe.web.ConfigController;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Answers;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** The normal setting: nobody gets in without an account. Needs no database. */
@WebMvcTest({AuthController.class, ConfigController.class})
@Import({SecurityConfig.class, TokenService.class})
@TestPropertySource(properties = {"swipe.jwt.secret=only-for-this-test-0123456789-0123456789", "swipe.auth.guests=false"})
class GuestsOffTest {
  @org.springframework.boot.test.context.TestConfiguration
  @EnableWebSecurity
  static class Web {}

  @Autowired MockMvc mvc;
  @Autowired TokenService tokens;
  @MockitoBean(answers = Answers.RETURNS_DEEP_STUBS) JdbcClient db;
  @MockitoBean Onboarding onboarding;
  @MockitoBean RateLimiter limits;

  @BeforeEach
  void tokensAreCurrent() {
    Mockito.when(db.sql(anyString()).param(any()).query(Integer.class).optional()).thenReturn(Optional.of(0));
  }

  String bearer(boolean guest) { return "Bearer " + tokens.issue(UUID.randomUUID(), guest, 0); }

  @Test
  void thePagesAreToldThatGuestsAreOff() throws Exception {
    mvc.perform(get("/api/config")).andExpect(status().isOk()).andExpect(jsonPath("$.guests").value(false));
  }

  @Test
  void noGuestAccountIsMade() throws Exception {
    mvc.perform(post("/api/auth/guest")).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("sign_in_first"));
    Mockito.verifyNoInteractions(onboarding);
  }

  @Test
  void aGuestTokenFromBeforeOpensNothing() throws Exception {
    mvc.perform(get("/api/wallet").header("Authorization", bearer(true))).andExpect(status().isForbidden());
    mvc.perform(get("/api/wallet")).andExpect(status().isUnauthorized());
  }

  @Test
  void anAccountTokenPasses() throws Exception {
    // This slice has no wallet endpoint, so getting past the access rule ends in "not found".
    assertEquals(404, mvc.perform(get("/api/wallet").header("Authorization", bearer(false))).andReturn().getResponse().getStatus());
  }

  @Test
  void everyAppHasItsOwnAddress() throws Exception {
    for (String app : new String[] {"services", "finance", "invest", "crypto", "account"})
      assertEquals("/" + app + "/index.html", mvc.perform(get("/" + app + "/")).andExpect(status().isOk()).andReturn().getResponse().getForwardedUrl());
  }
}
