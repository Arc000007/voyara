import "./globals.css";

export const metadata = {
  title: "Voyara • Explore destinations",
  description:
    "Discover travel ideas and save your favourite places with Voyara.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
