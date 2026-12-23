import { requireAdminPage } from "@/lib/auth";
import { getPendingRemarksCount } from "@/lib/queries";
import { AdminNav } from "@/components/AdminNav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdminPage();
  const pendingCount = await getPendingRemarksCount();

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-12">
      <AdminNav username={admin.username} pendingRemarksCount={pendingCount} />
      <main className="mx-auto max-w-6xl px-4 pt-5">{children}</main>
    </div>
  );
}
