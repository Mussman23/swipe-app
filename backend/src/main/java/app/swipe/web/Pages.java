package app.swipe.web;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** /services/, /finance/, /invest/ and /account/ serve their index.html. */
@Configuration
public class Pages implements WebMvcConfigurer {
  @Override
  public void addViewControllers(ViewControllerRegistry r) {
    for (String app : new String[] {"services", "finance", "invest", "account"}) {
      r.addRedirectViewController("/" + app, "/" + app + "/");
      r.addViewController("/" + app + "/").setViewName("forward:/" + app + "/index.html");
    }
  }
}
