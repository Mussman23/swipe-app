package app.swipe.common;

import org.springframework.http.HttpStatus;

/** A rule the request broke. {@code field} names the input the message belongs under (the UI shows it inline). */
public class ApiException extends RuntimeException {
  private final HttpStatus status;
  private final String field;
  private final String code;

  public ApiException(HttpStatus status, String code, String field, String message) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
  }

  public static ApiException invalid(String field, String message) {
    return new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, "invalid", field, message);
  }

  public static ApiException notFound(String what) {
    return new ApiException(HttpStatus.NOT_FOUND, "not_found", null, what + " was not found.");
  }

  public static ApiException conflict(String code, String message) {
    return new ApiException(HttpStatus.CONFLICT, code, null, message);
  }

  public HttpStatus status() { return status; }
  public String field() { return field; }
  public String code() { return code; }
}
