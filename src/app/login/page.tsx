import React from "react";
import { redirect } from "next/navigation";
import { LoginClient } from "@/components/auth/LoginClient";
import { getCurrentUser, isDemoModeEnabled, isGoogleOAuthConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }
  return (
    <LoginClient
      initialDemoMode={isDemoModeEnabled()}
      initialGoogleEnabled={isGoogleOAuthConfigured()}
    />
  );
}
