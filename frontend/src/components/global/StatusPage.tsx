import { M3Card, M3LinkButton } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import type { ReactNode } from "react";

export type StatusPageProps = Readonly<{
  title: string;
  description: string;
  returnHomeLabel: string;
  icon: string;
  action?: ReactNode;
}>;

export function StatusPage({
  title,
  description,
  returnHomeLabel,
  icon,
  action,
}: StatusPageProps) {
  return (
    <main className="global-status-page">
      <M3Card>
        <Icon name={icon} />
        <h1>{title}</h1>
        <p>{description}</p>
        <M3LinkButton
          leadingIcon={<Icon name="home" />}
          href="/"
        >
          {returnHomeLabel}
        </M3LinkButton>
        {action}
      </M3Card>
    </main>
  );
}
