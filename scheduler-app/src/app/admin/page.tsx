import { redirect } from "next/navigation";

// Keep existing bookmarks working after removal of the overview screen.
export default function AdminRedirect() {
  redirect("/admin/rota");
}
