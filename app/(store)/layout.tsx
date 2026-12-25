import { StoreShell } from "@/components/storefront/store-shell";
import { defaultMerchant as merchant } from "@/lib/merchants";

// The first demo store lives at the site root. Every other merchant is served by app/store/[merchant].
export default function Layout({ children }: LayoutProps<"/">) {
  return <StoreShell merchant={merchant}>{children}</StoreShell>;
}
