import { getShowcaseMarkdown, markdownResponse } from "@/lib/site-origin";

export function GET() {
  return markdownResponse(getShowcaseMarkdown());
}
