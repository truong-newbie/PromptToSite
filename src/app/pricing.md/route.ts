import { getPricingMarkdown, markdownResponse } from "@/lib/site-origin";

export function GET() {
  return markdownResponse(getPricingMarkdown());
}
