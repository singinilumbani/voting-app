import Link from "next/link";
import { M3Button } from "@/components/ui/primitives";

export type DesktopNavBarProps = Readonly<{
  branding: string;
  profileLabel: string;
  logoutLabel: string;
  profileHref: string;
  onLogout: () => void;
  billingHref?: string;
  billingLabel?: string;
}>;

export function DesktopNavBar({
  branding,
  profileLabel,
  logoutLabel,
  profileHref,
  onLogout,
  billingHref,
  billingLabel,
}: DesktopNavBarProps) {
  return (
    <nav className="app-desktop-nav" aria-label={branding}>
      <Link href="/" className="app-brand">
        {branding}
      </Link>
      <div className="app-desktop-nav__actions">
        {billingHref && billingLabel && (
          <Link className="app-nav-link" href={billingHref}>
            {billingLabel}
          </Link>
        )}
        <Link className="app-nav-link" href={profileHref}>
          {profileLabel}
        </Link>
        <M3Button type="button" variant="outlined" onClick={onLogout}>
          {logoutLabel}
        </M3Button>
      </div>
    </nav>
  );
}
