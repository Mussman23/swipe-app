package app.swipe.common;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Every error is an RFC 9457 problem with {@code code}, {@code field} and a message a person can read. */
@RestControllerAdvice
public class ApiErrors {
  @ExceptionHandler(ApiException.class)
  ProblemDetail api(ApiException e) {
    ProblemDetail p = ProblemDetail.forStatusAndDetail(e.status(), e.getMessage());
    p.setProperty("code", e.code());
    if (e.field() != null) p.setProperty("field", e.field());
    return p;
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  ProblemDetail validation(MethodArgumentNotValidException e) {
    var fe = e.getBindingResult().getFieldErrors().stream().findFirst();
    ProblemDetail p = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT,
        fe.map(f -> f.getDefaultMessage()).orElse("The request is not valid."));
    p.setProperty("code", "invalid");
    fe.ifPresent(f -> p.setProperty("field", f.getField()));
    return p;
  }
}
