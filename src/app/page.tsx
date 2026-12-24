import { redirect } from "next/navigation";
import { requireUserPage } from "@/lib/auth";
import {
  getTodayIST,
  getYesterdayIST,
  isAfterMidnightWindowIST,
  isValidDateString,
} from "@/lib/dates";
import { getUserDayData } from "@/lib/queries";
import { UserDashboard } from "@/components/UserDashboard";
import { InactivityGuard } from "@/components/InactivityGuard";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const user = await requireUserPage();
  if (user.role === "ADMIN") {
    redirect("/admin");
  }

  const todayIST = getTodayIST();
  const yesterdayIST = getYesterdayIST();
  const afterMidnight = isAfterMidnightWindowIST();

  const params = await searchParams;
  const requestedDate = params.date;
  const initialDate =
    requestedDate && isValidDateString(requestedDate) && requestedDate <= todayIST
      ? requestedDate
      : todayIST;

  const initialLobbies = await getUserDayData(initialDate);

  return (
    <>
      <InactivityGuard />
      <UserDashboard
        username={user.username}
        todayIST={todayIST}
        yesterdayIST={yesterdayIST}
        showAfterMidnightHint={afterMidnight}
        initialDate={initialDate}
        initialLobbies={initialLobbies}
      />
    </>
  );
}
