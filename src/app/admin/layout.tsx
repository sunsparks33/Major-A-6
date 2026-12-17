import type { Metadata } from "next";
import AdminAuthShell from "@/components/AdminAuthShell";

export const metadata: Metadata = {
  title: "Administration | Club Major A-6",
  description: "Organizer workspace for Club Major A-6, Casablanca.",
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <AdminAuthShell>{children}</AdminAuthShell>;
}
