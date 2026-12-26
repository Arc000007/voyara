import "./globals.css";
import "./design.css";

export const metadata = {
  title: "Voyara — Tourist safety and travel planning",
  description:
    "Plan trips, manage trusted contacts and preview blockchain travel credentials.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('voyara-theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
