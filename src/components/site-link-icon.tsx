import React from "react";
import { LuLink2 } from "react-icons/lu";
import { cn } from "@heroui/react";

interface SiteLinkIconProps {
  icon: string;
  className?: string;
}

export const SiteLinkIcon: React.FC<SiteLinkIconProps> = ({
  icon,
  className = "size-4",
}) => {
  const trimmed = icon?.trim() ?? "";

  if (trimmed.startsWith("<svg")) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex items-center justify-center shrink-0 [&>svg]:w-full [&>svg]:h-full",
          className,
        )}
        dangerouslySetInnerHTML={{ __html: trimmed }}
      />
    );
  }

  return <LuLink2 className={cn("shrink-0", className)} aria-hidden="true" />;
};
