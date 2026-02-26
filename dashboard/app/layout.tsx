import type { Metadata } from "next";
import "./globals.css";
import Sidebar from "./components/Sidebar";

export const metadata: Metadata = {
  title: "Proof of Reserves — Exchange Dashboard",
  description: "Zero-Knowledge Proof of Reserves Exchange Dashboard. Generate snapshots, verify solvency, and browse audit history.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div style={{ display: "flex", minHeight: "100vh" }}>
          <Sidebar />
          <main style={{ flex: 1, position: "relative", zIndex: 1 }}>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
