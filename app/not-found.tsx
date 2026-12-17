export const metadata = {
  title: "Page not found — Bank Statement Converter",
  robots: { index: false, follow: true },
};
export default function NotFound() {
  return (
    <main className="container prose-section">
      <h1>Page not found</h1>
      <a href="/">Return to converter</a>
    </main>
  );
}
