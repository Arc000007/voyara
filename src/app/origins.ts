export function serviceOrigins(
  app = "http://127.0.0.1:3000",
  issuer = "http://127.0.0.1:8080",
) {
  const urls = [app, issuer].map((value) => {
    const parsed = new URL(value);
    if (
      parsed.origin !== value ||
      !(
        parsed.protocol === "https:" ||
        (parsed.protocol === "http:" && parsed.hostname === "127.0.0.1")
      )
    )
      throw Error("Expected a canonical HTTPS or loopback origin");
    return parsed;
  });
  if (urls[0].protocol !== urls[1].protocol)
    throw Error("Use HTTPS for both services");
  return { origin: app, issuer, secure: urls[0].protocol === "https:" };
}
