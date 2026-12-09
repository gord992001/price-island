declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    GUEST_RATE_LIMITER?: RateLimit;
    USER_RATE_LIMITER?: RateLimit;
    QUOTE_LIMITER?: DurableObjectNamespace;
  }
}

