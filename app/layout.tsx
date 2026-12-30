import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/navbar";
import { ToastProvider } from "@/components/ui/toast";
import { AIAssistantProvider } from "@/components/ai-assistant";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Job Tracker — Track your job applications",
  description:
    "Capture, organize, and manage your job search in one Kanban board.",
  other: {
    "text-scale": "scale",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
  interactiveWidget: "resizes-content",
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} antialiased`}
      >
        <ToastProvider>
          <AIAssistantProvider>
            <Navbar />
            {children}
          </AIAssistantProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
