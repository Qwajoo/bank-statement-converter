import AnalyticsTags from "../components/AnalyticsTags";
import CookieSettings from "../components/CookieSettings";
import "./frozen.css";
import "./p0.css";
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body data-clarity-mask="true">{children}<AnalyticsTags /><CookieSettings /></body>
    </html>
  );
}
