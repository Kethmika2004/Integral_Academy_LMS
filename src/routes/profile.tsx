import { createFileRoute } from "@tanstack/react-router";
import { protect } from "@/lib/access";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { StudentProfileView } from "@/components/ia/StudentProfileView";

export const Route = createFileRoute("/profile")({
  beforeLoad: protect("student"),
  component: ProfilePage,
});

function ProfilePage() {
  return (
    <DemoLayout area="student">
      <StudentProfileView handle="me" />
    </DemoLayout>
  );
}
