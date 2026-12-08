import { createFileRoute } from "@tanstack/react-router";
import { protect } from "@/lib/access";
import { Learning } from "@/components/ia/Learning";
export const Route = createFileRoute("/classes")({
  beforeLoad: protect("student"),
  component: () => <Learning classes={true} />,
});
