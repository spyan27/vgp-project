import { AppShell } from "@/components/AppShell";
import { StoreView } from "@/components/store/StoreView";
import { logEvent } from "@/lib/events";
import { requireStage } from "@/lib/session";
import { topBar } from "@/lib/services/home";
import { getStore } from "@/lib/services/store";

export const dynamic = "force-dynamic";

export default async function StorePage() {
  const u = await requireStage("done");
  const [bar, data] = await Promise.all([topBar(u.id), getStore(u.id)]);
  await logEvent({ userId: u.id, step: "store", tag: "OUTPUT", payload: { viewed: true, balance: data.balance, owned: data.items.filter((i) => i.owned).length } });
  return (
    <AppShell active="/store" bar={bar}>
      <StoreView data={data} />
    </AppShell>
  );
}
