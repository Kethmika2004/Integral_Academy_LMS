import { protect } from "@/lib/access";
import { createFileRoute } from "@tanstack/react-router";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { useAcademy } from "@/lib/demo";
import { TopThreeStrip } from "@/components/ia/TopThreeStrip";
import { DailyChallengeWorkspace } from "@/components/ia/DailyChallengeWorkspace";
import { StudyToolsWidget } from "@/components/ia/StudyToolsWidget";
import { CommunityFeed } from "@/components/ia/CommunityFeed";
import { MathsTutor } from "@/components/ia/MathsTutor";
import { useWords } from "@/components/ia/Forms";

export const Route = createFileRoute("/student")({
  component: Student,
  beforeLoad: protect("student"),
});

function Student() {
  const { t } = useAcademy();
  const w = useWords();

  return (
    <DemoLayout area="student">
      {/* Row 1: Refined Student Feed Heading (left) + Top 3 Academic Performers (right) */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="!mb-1 !mt-0 !text-[clamp(1.75rem,3.2vw,2.5rem)] tracking-tight text-foreground">
            {t("feed")}
          </h1>
          <p className="!m-0 text-sm text-muted-foreground">
            {w(
              "Daily challenge, study tools, and your Combined Mathematics community.",
              "අද දවසේ ගැටලුව, අධ්‍යයන මෙවලම් සහ ඔබේ සංයුක්ත ගණිත ප්‍රජාව.",
            )}
          </p>
        </div>

        <div className="w-full shrink-0 lg:w-auto lg:min-w-[340px] lg:max-w-[440px]">
          <TopThreeStrip />
        </div>
      </div>

      {/* Row 2: Question of the Day (left) + Daily Calendar & Study Tools stacked beneath it (right) */}
      <DailyChallengeWorkspace rightColumnFooter={<StudyToolsWidget />} />

      {/* Row 3: Social Community Feed directly below (Problem of the Week removed) */}
      <div id="community-feed" className="scroll-mt-24">
        <CommunityFeed />
      </div>

      {/* Floating Maths Tutor positioned safely without blocking Study Tools or form inputs */}
      <MathsTutor />
    </DemoLayout>
  );
}
