import * as oidc from "openid-client";
import { NextResponse } from "next/server";
import { config, callback, localCookie, origin } from "../../identity";
export async function GET(request: Request) {
  const admin = new URL(request.url).searchParams.get("portal") === "admin";
  try {
    const provider = await config(admin);
    const verifier = oidc.randomPKCECodeVerifier(),
      state = oidc.randomState(),
      nonce = oidc.randomNonce();
    const url = oidc.buildAuthorizationUrl(provider, {
      scope: "openid profile email",
      redirect_uri: callback,
      response_type: "code",
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: "S256",
      state,
      nonce,
      prompt: "login",
    });
    const response = NextResponse.redirect(url);
    response.cookies.set(
      "voyara-flow",
      JSON.stringify({ admin, state, nonce, verifier }),
      { ...localCookie, maxAge: 600 },
    );
    return response;
  } catch {
    return NextResponse.redirect(
      origin + (admin ? "/admin" : "") + "/login?error=offline",
    );
  }
}
