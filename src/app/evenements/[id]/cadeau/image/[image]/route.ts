import { imageResponse } from "@/app/cadeau/[token]/image";
import { fromAccount } from "@/lib/account/event-access";

export function GET(_request: Request, { params }: { params: Promise<{ id: string; image: string }> }) {
  return imageResponse(fromAccount(params), params);
}
