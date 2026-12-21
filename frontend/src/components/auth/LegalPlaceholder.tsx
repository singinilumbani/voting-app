"use client";

import { useT } from "@/lib/i18n";
import { Icon } from "@/components/ui/Icon";
import {
  M3Card,
  M3LinkButton,
  PageHeader,
} from "@/components/ui/primitives";

export function LegalPlaceholder({
  page,
}: Readonly<{ page: "terms" | "privacy" }>) {
  const t = useT();
  const title = page === "terms" ? t("home.terms") : t("home.privacy");

  return (
    <main className="auth-page">
      <M3Card className="auth-page-card">
        <PageHeader title={title} description={t("legal.placeholder")} />
        <M3LinkButton
          variant="outlined"
          leadingIcon={<Icon name="arrow_back" />}
          href="/?auth=signin"
        >
          {t("auth.backToSignIn")}
        </M3LinkButton>
      </M3Card>
    </main>
  );
}
