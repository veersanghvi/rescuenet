import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const MerchInput = z.object({
  merchId: z.string().uuid(),
});

export const getMerchandiseFn = createServerFn({ method: "GET" })
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("merchandise").select("*").filter("stock", "gt", 0);
    if (error) throw error;
    return data;
  });

export const getCoinsBalanceFn = createServerFn({ method: "GET" })
  .handler(async () => {
    // In a real MVP, we'd check session or local device ID.
    // For now, return a placeholder balance.
    return { balance: 0 };
  });

export const redeemMerchFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => MerchInput.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Placeholder for redemption logic:
    // 1. Check user balance
    // 2. Check stock
    // 3. Deduct coins and create transaction
    // 4. Update stock
    return { success: true, message: "Redemption started" };
  });
