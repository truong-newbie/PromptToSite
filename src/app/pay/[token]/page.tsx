import React from "react";
import { notFound } from "next/navigation";
import { getLeadPaymentByToken } from "@/lib/store";
import { PublicPayClient } from "@/components/pay/PublicPayClient";

export const dynamic = "force-dynamic";

export default async function PublicPayPage({ params }: { params: { token: string } }) {
  const data = await getLeadPaymentByToken(params.token);
  if (!data) notFound();

  return (
    <PublicPayClient
      brandName={data.brandName}
      customerDisplayName={data.customerDisplayName}
      amount={data.amount}
      memo={data.memo}
      status={data.status}
      paidAt={data.paidAt}
      bankId={data.bankId}
      accountNo={data.accountNo}
      accountName={data.accountName}
    />
  );
}
