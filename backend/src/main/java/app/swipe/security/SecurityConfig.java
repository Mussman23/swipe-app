package app.swipe.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.web.SecurityFilterChain;

/** Stateless API: a signed bearer token (HS256) on every /api call; pages and assets are public. */
@Configuration
public class SecurityConfig {
  private final SecretKey key;
  private final boolean guests;

  public SecurityConfig(@Value("${swipe.jwt.secret}") String secret, @Value("${swipe.auth.guests:false}") boolean guests) {
    this.key = TokenService.key(secret);
    this.guests = guests;
  }

  @Bean
  SecurityFilterChain api(HttpSecurity http) throws Exception {
    http.csrf(c -> c.disable())
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(a -> a
            .requestMatchers("/api/auth/guest", "/api/auth/login", "/api/auth/register", "/api/config").permitAll()
            .requestMatchers("/api/docs", "/api/docs/**", "/api/swagger-ui/**", "/api/openapi.json", "/api/openapi.json/**").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/catalog/**", "/api/invest/instruments/**").permitAll()
            .requestMatchers("/api/auth/**").authenticated()
            // Without guest access a token from an earlier guest visit is only good for creating the account.
            .requestMatchers("/api/**").access((who, ctx) -> new AuthorizationDecision(who.get() instanceof JwtAuthenticationToken t
                && t.isAuthenticated() && (guests || !Boolean.TRUE.equals(t.getToken().getClaim("guest")))))
            .anyRequest().permitAll())
        .oauth2ResourceServer(o -> o.jwt(j -> {}));
    return http.build();
  }

  @Bean
  JwtDecoder jwtDecoder(org.springframework.jdbc.core.simple.JdbcClient db) {
    NimbusJwtDecoder d = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
    d.setJwtValidator(new org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator<>(
        org.springframework.security.oauth2.jwt.JwtValidators.createDefault(), new TokenVersionValidator(db)));
    return d;
  }

  @Bean
  JwtEncoder jwtEncoder() {
    return new NimbusJwtEncoder(new ImmutableSecret<>(key));
  }

  @Bean
  PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
  }
}
