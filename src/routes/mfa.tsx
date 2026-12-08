import { createFileRoute } from "@tanstack/react-router";
import { protectMfa } from "@/lib/access";
import { AccountScreen } from "@/components/ia/AccountScreen";
export const Route = createFileRoute("/mfa")({
  beforeLoad: protectMfa(),
  component: () => <AccountScreen mode="mfa" />,
});
