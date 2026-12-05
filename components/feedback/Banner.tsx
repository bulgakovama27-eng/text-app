import type { ReactNode } from "react";

interface BannerProps {
  tone: "warn" | "error" | "info";
  icon?: ReactNode;
  title?: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function Banner({ tone, icon, title, children, actions, className }: BannerProps) {
  return (
    <div className={`banner banner--${tone}${className ? ` ${className}` : ""}`} role="status">
      {icon ? <span className="banner__icon">{icon}</span> : null}
      <div className="banner__text">
        {title ? <p className="banner__title">{title}</p> : null}
        <div>{children}</div>
        {actions ? <div className="banner__actions">{actions}</div> : null}
      </div>
    </div>
  );
}
