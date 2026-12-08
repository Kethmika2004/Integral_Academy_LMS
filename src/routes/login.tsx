import { createFileRoute } from "@tanstack/react-router";
import { AccountScreen } from "@/components/ia/AccountScreen";
export const Route = createFileRoute("/login")({
  ssr: false,
  component: () => <AccountScreen mode="login" />,
});
