import { revalidatePath } from "next/cache";

export function refreshSchedulingViews() {
  for (const path of ["/", "/account", "/account/settings", "/admin/rota", "/admin/calendar", "/admin/servers", "/admin/accounts"]) revalidatePath(path);
  for (const path of ["/admin/rota/[id]", "/admin/services/[id]", "/admin/servers/[id]", "/volunteer/[id]"]) revalidatePath(path, "page");
}
