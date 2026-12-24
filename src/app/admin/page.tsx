import { requireAdminPage } from "@/lib/auth";
import { getTodayIST, isValidDateString } from "@/lib/dates";
import { getAdminDayData } from "@/lib/queries";
import { AdminDayView } from "@/components/AdminDayView";

export const dynamic = "force-dynamic";

export default async function AdminDayPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  await requireAdminPage();

  const todayIST = getTodayIST();
  const params = await searchParams;
  const date =
    params.date && isValidDateString(params.date) ? params.date : todayIST;

  const data = await getAdminDayData(date);

  return (
    <AdminDayView
      todayIST={todayIST}
      date={data.date}
      rows={data.rows}
      summary={data.summary}
      uniqueFilledCount={data.uniqueFilledCount}
      extraEntriesCount={data.extraEntriesCount}
      pendingRemarksTotal={data.pendingRemarksTotal}
    />
  );
}
