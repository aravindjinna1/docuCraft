import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopHeader } from "@/components/layout/TopHeader";
import { MobileSidebarProvider } from "@/components/layout/MobileSidebarProvider";
import { AuthProvider } from "@/components/auth/AuthContext";

export const metadata: Metadata = {
  title: "DocuCraft — AI Document Automation",
  description: "Generate professional emails, cover letters, resumes, and more with AI.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen overflow-x-hidden bg-[var(--surface-base)] text-[var(--text-primary)]">
        <AuthProvider>
          <MobileSidebarProvider>
            <div className="flex min-h-screen w-full items-stretch">
              <Sidebar />

              <div className="flex min-w-0 flex-1 flex-col">
                <TopHeader />
                <main
                  className="flex-1"
                  style={{ background: "var(--surface-base)" }}
                >
                  <div className="mx-auto h-full max-w-[1360px] px-5 py-6 sm:px-8 sm:py-8">
                    {children}
                  </div>
                </main>
              </div>
            </div>
          </MobileSidebarProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
