import { getLlmsFullTxt, markdownResponse } from "@/lib/site-origin";

export function GET() {
  return markdownResponse(getLlmsFullTxt());
}
