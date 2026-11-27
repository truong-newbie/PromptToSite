import React from "react";
import { PricingClient } from "@/components/pricing/PricingClient";
import { getCurrentUser } from "@/lib/auth";
import { isPayosConfigured } from "@/lib/payos";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const user = await getCurrentUser();
  return (
    <PricingClient
      initialAuthenticated={Boolean(user)}
      initialPayosConfigured={isPayosConfigured()}
      isProduction={process.env.NODE_ENV === "production"}
    />
  );
}
