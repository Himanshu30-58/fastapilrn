import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SettingsManager } from "@/components/SettingsManager";

export const dynamic = "force-dynamic";

const ORDER: Record<string, number> = {
  NORMAL: 1,
  "1K": 2,
  "2K": 3,
};

export default async function AdminSettingsPage() {
  await requireAdminPage();

  const [lobbyTypes, singleUser] = await Promise.all([
    prisma.lobbyType.findMany(),
    prisma.user.findFirst({
      where: { role: "USER" },
      select: { username: true },
    }),
  ]);

  const sortedTypes = lobbyTypes
    .sort((a, b) => (ORDER[a.code] ?? 99) - (ORDER[b.code] ?? 99))
    .map((t) => ({
      id: t.id,
      code: t.code,
      name: t.name,
      defaultPrice: t.defaultPrice,
      ppCost: t.ppCost,
      maintenanceCost: t.maintenanceCost,
    }));

  return (
    <SettingsManager
      lobbyTypes={sortedTypes}
      userUsername={singleUser?.username ?? null}
    />
  );
}
