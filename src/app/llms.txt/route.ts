import { getLlmsTxt, markdownResponse } from "@/lib/site-origin";

export function GET() {
  return markdownResponse(getLlmsTxt(), "text/plain; charset=utf-8");
}
