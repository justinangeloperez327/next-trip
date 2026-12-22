import type { FormState } from "@/app/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CURRENCIES } from "@/lib/costs";
import { FieldError } from "./field-error";

/** Number of people and budget, shared by the new trip and edit trip forms. */
export function TripBudgetFields({
  travelers,
  budget,
  budgetCurrency,
  errors,
}: {
  travelers?: string;
  budget?: string;
  budgetCurrency?: string;
  errors?: FormState["fieldErrors"];
}) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="trip-travelers">Number of people (optional)</Label>
        <Input
          id="trip-travelers"
          name="travelers"
          type="number"
          inputMode="numeric"
          min={1}
          max={100}
          step={1}
          defaultValue={travelers}
          className="sm:max-w-32"
          aria-invalid={!!errors?.travelers}
          aria-describedby="trip-travelers-error"
        />
        <FieldError id="trip-travelers-error" errors={errors?.travelers} />
      </div>
      <div className="grid grid-cols-[1fr_7rem] gap-3">
        <div className="space-y-2">
          <Label htmlFor="trip-budget">Total budget (optional)</Label>
          <Input
            id="trip-budget"
            name="budget"
            inputMode="numeric"
            autoComplete="off"
            maxLength={20}
            placeholder="e.g. 3000"
            defaultValue={budget}
            aria-invalid={!!errors?.budget}
            aria-describedby="trip-budget-error"
          />
          <FieldError id="trip-budget-error" errors={errors?.budget} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="trip-budget-currency">Currency</Label>
          <select
            // React resets the form after a save but not a select's default, so remount it.
            key={budgetCurrency}
            id="trip-budget-currency"
            name="budgetCurrency"
            defaultValue={budgetCurrency ?? ""}
            className="border-input h-9 w-full rounded-md border bg-transparent px-2 text-sm"
            aria-invalid={!!errors?.budgetCurrency}
            aria-describedby="trip-budget-currency-error"
          >
            <option value="">Pick one</option>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <FieldError id="trip-budget-currency-error" errors={errors?.budgetCurrency} />
        </div>
      </div>
    </>
  );
}
