import type { PartyId } from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function PartyLink({
  partyId,
  className = "",
  children,
}: {
  partyId: PartyId;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      to="/parties/$partyId"
      params={{ partyId }}
      className={`underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800 ${className}`}
    >
      {children}
    </Link>
  );
}
