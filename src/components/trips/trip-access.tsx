"use client";

import { createContext, useContext, type ReactNode } from "react";

const CanEdit = createContext(false);

/** Tells the trip's controls whether this person can change it. The server checks again. */
export function TripAccessProvider({
  canEdit,
  children,
}: {
  canEdit: boolean;
  children: ReactNode;
}) {
  return <CanEdit value={canEdit}>{children}</CanEdit>;
}

export function useCanEdit(): boolean {
  return useContext(CanEdit);
}
