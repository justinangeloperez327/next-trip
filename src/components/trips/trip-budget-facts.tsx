import { Users, Wallet } from "lucide-react";

import type { Trip } from "@/generated/prisma/client";
import { formatBudget } from "@/lib/costs";
import { cn } from "@/lib/utils";

/** How many people are going and the budget, for the ones that are set. */
export function TripBudgetFacts({
  trip: { travelers, budget, budgetCurrency },
  iconClassName,
}: {
  trip: Partial<Pick<Trip, "travelers" | "budget" | "budgetCurrency">>;
  iconClassName?: string;
}) {
  const icon = cn("size-4 shrink-0", iconClassName);
  return (
    <>
      {travelers != null && (
        <span className="flex items-center gap-1.5">
          <Users className={icon} aria-hidden />
          {travelers === 1 ? "1 person" : `${travelers} people`}
        </span>
      )}
      {budget != null && budgetCurrency && (
        <span className="flex items-center gap-1.5">
          <Wallet className={icon} aria-hidden />
          <span>
            {formatBudget(budget, budgetCurrency)} budget
            {travelers != null &&
              travelers > 1 &&
              ` · about ${formatBudget(budget / travelers, budgetCurrency)} each`}
          </span>
        </span>
      )}
    </>
  );
}
