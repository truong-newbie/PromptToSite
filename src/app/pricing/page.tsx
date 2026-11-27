import React from "react";
import { PricingClient } from "@/components/pricing/PricingClient";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const user = await getCurrentUser();
  return <PricingClient initialAuthenticated={Boolean(user)} />;
}
