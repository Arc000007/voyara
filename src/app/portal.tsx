import Theme from "./board-theme";
import Passport from "./passport";
import "./welcome.css";
import Link from "next/link";
import { account } from "./identity";
import { redirect } from "next/navigation";
import { ArrowRight, Navigation, ShieldCheck, UserRound } from "lucide-react";
export type Params = {
  searchParams: Promise<{ error?: string; deletion?: string }>;
};
export async function Portal({
  admin,
  requested,
  error,
}: {
  admin: boolean;
  requested?: boolean;
  error?: string;
}) {
  const user = await account();
  if (user?.role === (admin ? "ADMIN" : "USER") && !error)
    redirect(admin ? "/admin/dashboard" : "/dashboard");
  return (
    <main className="portal">
      <header>
        <Link href="/" className="brand">
          <Navigation fill="currentColor" />
          Voyara
        </Link>
        <Theme />
      </header>
      <section className="v-panel">
        <div className="access-art">
          {admin ? <ShieldCheck size={148} strokeWidth={1.2} /> : <Passport />}
        </div>
        <div className="access-copy">
          {admin ? <ShieldCheck size={36} /> : <UserRound size={36} />}
          <small>{admin ? "Operations" : "Traveller"}</small>
          <h1>{admin ? "Admin sign in" : "Welcome back"}</h1>
          <p>
            {admin
              ? "Use your administrator account and authenticator app to access Voyara operations."
              : "Sign in to Voyara or create a traveller account with your email."}
          </p>
          {requested && (
            <p role="status">
              Deletion requested. App access is paused pending review.
            </p>
          )}
          {error && (
            <p role="alert">
              {error === "offline"
                ? "The sign-in service is unavailable. Try again shortly."
                : "We couldn’t complete sign-in. Restart here or contact your administrator."}
            </p>
          )}
          <a
            className="v-button"
            href={"/auth/start" + (admin ? "?portal=admin" : "")}
          >
            {admin ? "Continue as admin" : "Continue with email"}
            <ArrowRight />
          </a>
          <a href={admin ? "/login" : "/admin/login"}>
            {admin ? "Traveller sign in" : "Administrator sign in"}
          </a>
        </div>
      </section>
      <Link href="/">← Back to discover</Link>
    </main>
  );
}
