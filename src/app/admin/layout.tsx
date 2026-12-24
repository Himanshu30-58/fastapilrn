import { requireAdminPage } from "@/lib/auth";
import { getPendingRemarksCount } from "@/lib/queries";
import { AdminNav } from "@/components/AdminNav";
import { InactivityGuard } from "@/components/InactivityGuard";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdminPage();
  const pendingCount = await getPendingRemarksCount();

  return (
    <div className="min-h-screen pb-24 md:pb-12">
      <InactivityGuard />
      <AdminNav username={admin.username} pendingRemarksCount={pendingCount} />
      <main className="mx-auto max-w-6xl px-4 pt-5">{children}</main>
    </div>
  );
}
