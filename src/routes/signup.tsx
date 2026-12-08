import { createFileRoute } from "@tanstack/react-router";
import { AccountScreen } from "@/components/ia/AccountScreen";
export const Route = createFileRoute("/signup")({
  ssr: false,
  component: () => <AccountScreen mode="signup" />,
});
