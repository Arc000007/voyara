import "./globals.css";
import "./design.css";

export const metadata = {
  title: "Voyara • Explore destinations",
  description:
    "Discover travel ideas and save your favourite places with Voyara.",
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
