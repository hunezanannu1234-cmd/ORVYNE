import "./globals.css";
import "../css/vendor/bootstrap.min.css";
import "../css/style.css";
import "./orvyne-colors.css";

export const metadata = {
  title: "ORVYNE | Jewellery",
  description: "ORVYNE jewellery.",
  openGraph: {
    type: "website",
    title: "ORVYNE | Jewellery",
    description: "ORVYNE jewellery.",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,400;1,9..144,500&family=Hanken+Grotesk:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
