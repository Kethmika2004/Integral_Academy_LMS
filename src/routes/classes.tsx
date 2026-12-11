import { createFileRoute } from "@tanstack/react-router";
import { protect } from "@/lib/access";
import { MyClassesWorkspace } from "@/components/ia/MyClassesWorkspace";

export const Route = createFileRoute("/classes")({
  beforeLoad: protect("student"),
  component: MyClassesWorkspace,
});
