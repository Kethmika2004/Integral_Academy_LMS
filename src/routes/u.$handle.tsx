import { createFileRoute } from "@tanstack/react-router";
import { protect } from "@/lib/access";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { StudentProfileView } from "@/components/ia/StudentProfileView";

export const Route = createFileRoute("/u/$handle")({
  beforeLoad: protect("student"),
  component: PublicStudentProfilePage,
});

function PublicStudentProfilePage() {
  const { handle } = Route.useParams();
  return (
    <DemoLayout area="student">
      <StudentProfileView handle={handle} />
    </DemoLayout>
  );
}
