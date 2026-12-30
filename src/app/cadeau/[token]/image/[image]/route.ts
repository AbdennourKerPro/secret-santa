import { fromLink } from "@/lib/account/event-access";
import { imageResponse } from "../../image";

export function GET(_request: Request, { params }: { params: Promise<{ token: string; image: string }> }) {
  return imageResponse(fromLink(params), params);
}
