import type { Metadata } from "next";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/noto-sans-sinhala/sinhala-400.css";
import "katex/dist/katex.min.css";
import "./style.css";
import { Shell } from "../components/shell";
export const metadata: Metadata = {
  title: "Integral Academy",
  description: "Learn Maths with Passion. Explore A/L Combined Mathematics.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
