import { createFileRoute } from "@tanstack/react-router";
import { AccountScreen } from "@/components/ia/AccountScreen";
export const Route = createFileRoute("/recover")({
  ssr: false,
  component: () => <AccountScreen mode="recover" />,
});
