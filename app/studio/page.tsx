import { redirect } from "next/navigation";
import { defaultMerchant } from "@/lib/merchants";

export default function Page() {
  redirect(`/studio/${defaultMerchant.id}`);
}
