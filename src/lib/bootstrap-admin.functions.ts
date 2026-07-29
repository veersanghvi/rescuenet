import { createServerFn } from "@tanstack/react-start";

export const bootstrapAdmin = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string; password: string }) => d)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Try to create; if exists, look up
    let userId: string | null = null;
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    });
    if (created?.user) {
      userId = created.user.id;
    } else {
      // list & find
      const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
      const found = list?.users?.find((u) => u.email?.toLowerCase() === data.email.toLowerCase());
      if (found) {
        userId = found.id;
        await supabaseAdmin.auth.admin.updateUserById(found.id, { password: data.password, email_confirm: true });
      } else {
        return { ok: false, error: createErr?.message ?? "could not create or find user" };
      }
    }
    // ensure profile
    await supabaseAdmin.from("profiles").upsert({ id: userId!, display_name: "Admin" });
    // ensure admin role
    await supabaseAdmin.from("user_roles").upsert({ user_id: userId!, role: "admin" as const }, { onConflict: "user_id,role" });
    return { ok: true, userId };
  });
