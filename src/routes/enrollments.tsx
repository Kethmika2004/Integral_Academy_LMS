import { createFileRoute } from "@tanstack/react-router";
import { protect } from "@/lib/access";
import { EnrollmentsWorkspace } from "@/components/ia/EnrollmentsWorkspace";

export const Route = createFileRoute("/enrollments")({
  beforeLoad: protect("student"),
  component: EnrollmentsWorkspace,
});
