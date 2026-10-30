import type { ReactNode } from "react";
import { getSupabaseServer } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import type { AuthenticatedUser } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadUser(): Promise<AuthenticatedUser | null> {
  const supabase = await getSupabaseServer();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const name =
    typeof user.user_metadata?.full_name === "string"
      ? (user.user_metadata.full_name as string)
      : null;

  return { id: user.id, email: user.email ?? null, name };
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await loadUser();
  return <AppShell user={user}>{children}</AppShell>;
}
