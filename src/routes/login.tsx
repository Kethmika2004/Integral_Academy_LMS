import { createFileRoute, Link } from "@tanstack/react-router";
import { GraduationCap, ClipboardList, ArrowRight } from "lucide-react";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { useAcademy } from "@/lib/demo";

export const Route = createFileRoute("/login")({ component: Entry });
function Entry() {
  const { t } = useAcademy();
  return (
    <DemoLayout>
      <div className="eyebrow">{t("sample")}</div>
      <h1>{t("entry")}</h1>
      <p>{t("entryIntro")}</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {(
          [
            [GraduationCap, "student", "problem", "/student"],
            [ClipboardList, "admin", "review", "/admin"],
          ] as const
        ).map(([Icon, label, detail, path]) => (
          <Link
            key={path}
            to={path}
            className="glass group rounded-3xl p-7 transition hover:-translate-y-1 hover:shadow-glow"
          >
            <Icon className="mb-5 text-primary" />
            <h2>{t(label)}</h2>
            <span className="flex items-center justify-between text-muted-foreground">
              {t(detail)}
              <ArrowRight className="size-5 text-primary" />
            </span>
          </Link>
        ))}
      </div>
    </DemoLayout>
  );
}
