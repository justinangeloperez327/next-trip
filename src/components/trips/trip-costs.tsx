"use client";

import { useEffect, useState, useTransition } from "react";
import { ArrowRight, Pencil, Plus, Trash2, Undo2 } from "lucide-react";

import type { FormState } from "@/app/actions";
import { addCost, deleteCost, saveCost } from "@/app/cost-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { amountInput, CURRENCIES, formatMoney, settleUp } from "@/lib/costs";
import type { CostPerson, TripCost } from "@/lib/people";
import { SAVE_FAILED, trySave } from "@/lib/save";
import { FieldError } from "./field-error";
import { useCanEdit } from "./trip-access";
import { useSaveForm } from "./use-save-form";

const UNDO_MS = 8000;
const SELECT = "border-input h-9 w-full rounded-md border bg-transparent px-2 text-sm";

/** What people paid for on the trip, and the payments that would make it even. */
export function TripCosts({
  tripId,
  viewerId,
  costs,
  people,
}: {
  tripId: string;
  viewerId: string;
  costs: TripCost[];
  people: CostPerson[];
}) {
  const canEdit = useCanEdit();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [removed, setRemoved] = useState<TripCost | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!removed) return;
    const t = setTimeout(() => setRemoved(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [removed]);

  function run(save: () => Promise<string | null>, onSaved?: () => void) {
    setError(null);
    startTransition(async () => {
      const err = await trySave(save, SAVE_FAILED);
      startTransition(() => {
        setError(err);
        if (!err) onSaved?.();
      });
    });
  }

  const names = new Map(people.map((p) => [p.id, p.id === viewerId ? "You" : p.name]));
  const name = (id: string) => names.get(id) ?? "Someone";
  const onTrip = people.filter((p) => p.onTrip);
  const transfers = settleUp(costs);
  const lastCurrency = costs[0]?.currency;

  const totals = new Map<string, number>();
  for (const c of costs) {
    if (!c.isPayment) totals.set(c.currency, (totals.get(c.currency) ?? 0) + c.amount);
  }

  function describe(cost: TripCost): string {
    const ids = cost.sharedByIds;
    const everyone = ids.length === onTrip.length && onTrip.every((p) => ids.includes(p.id));
    const between =
      ids.length === 1
        ? `for ${name(ids[0]) === "You" ? "you" : name(ids[0])}`
        : everyone
          ? "split between everyone"
          : `split between ${ids.map((id) => (id === viewerId ? "you" : name(id))).join(", ")}`;
    return `${name(cost.paidById)} paid, ${between}`;
  }

  return (
    <section className="space-y-4" aria-labelledby="costs-heading">
      <div>
        <h2 id="costs-heading" className="text-ink text-2xl font-bold tracking-tight">
          Shared costs
        </h2>
        <p className="text-muted-foreground text-sm">
          {onTrip.length === 1
            ? "Invite people to this trip to split costs with them."
            : "Add what each person paid, and see who owes whom."}
        </p>
      </div>
      <div className="grid items-start gap-4 md:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-baseline justify-between gap-2">
            <CardTitle className="text-ink text-lg">
              <h3>Costs</h3>
            </CardTitle>
            {totals.size > 0 && (
              <span className="text-muted-foreground text-sm tabular-nums">
                {[...totals].map(([c, n]) => formatMoney(n, c)).join(" + ")} in total
              </span>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {costs.length === 0 && !adding && (
              <p className="text-muted-foreground text-sm">
                {canEdit ? "No costs yet. Add a dinner, a driver or a hotel." : "No costs yet."}
              </p>
            )}
            {/* First, since new costs also show at the top. */}
            {canEdit &&
              (adding ? (
                <CostForm
                  idPrefix="add-cost"
                  people={onTrip}
                  viewerId={viewerId}
                  currency={lastCurrency}
                  submitLabel="Add cost"
                  save={(formData) => saveCost(tripId, null, formData)}
                  onSaved={() => setAdding(false)}
                  onCancel={() => setAdding(false)}
                />
              ) : (
                <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
                  <Plus aria-hidden />
                  Add cost
                </Button>
              ))}
            <ul className="divide-y">
              {costs.map((cost) =>
                editing === cost.id ? (
                  <li key={cost.id} className="py-3">
                    <CostForm
                      idPrefix={cost.id}
                      cost={cost}
                      people={people.filter(
                        (p) =>
                          p.onTrip || p.id === cost.paidById || cost.sharedByIds.includes(p.id)
                      )}
                      viewerId={viewerId}
                      submitLabel="Save changes"
                      save={(formData) => saveCost(tripId, cost.id, formData)}
                      onSaved={() => setEditing(null)}
                      onCancel={() => setEditing(null)}
                    />
                  </li>
                ) : (
                  <li key={cost.id} className="flex items-start gap-1 py-2">
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-medium wrap-anywhere">
                        {cost.isPayment
                          ? `${name(cost.paidById)} paid ${cost.sharedByIds[0] === viewerId ? "you" : name(cost.sharedByIds[0])} back`
                          : cost.title}
                      </span>
                      {!cost.isPayment && (
                        <span className="text-muted-foreground block">{describe(cost)}</span>
                      )}
                    </span>
                    <span
                      className={`shrink-0 py-0.5 pl-2 text-sm tabular-nums ${cost.isPayment ? "text-muted-foreground" : "font-medium"}`}
                    >
                      {formatMoney(cost.amount, cost.currency)}
                    </span>
                    {canEdit && (
                      <span className="-my-1 flex shrink-0">
                        {!cost.isPayment && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${cost.title}`}
                            title="Edit"
                            onClick={() => setEditing(cost.id)}
                          >
                            <Pencil aria-hidden />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove ${cost.title}`}
                          title="Remove"
                          disabled={pending}
                          onClick={() =>
                            run(
                              () => deleteCost(tripId, cost.id),
                              () => setRemoved(cost)
                            )
                          }
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </span>
                    )}
                  </li>
                )
              )}
            </ul>
            <div aria-live="polite">
              {removed && (
                <div className="bg-muted flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm">
                  <span className="min-w-0 truncate">Removed &ldquo;{removed.title}&rdquo;</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() => {
                      const { title, amount, currency, paidById, sharedByIds, isPayment } = removed;
                      run(
                        () =>
                          addCost(tripId, {
                            title,
                            amount,
                            currency: currency as (typeof CURRENCIES)[number],
                            paidById,
                            sharedByIds,
                            isPayment,
                          }),
                        () => setRemoved(null)
                      );
                    }}
                  >
                    <Undo2 aria-hidden />
                    Undo
                  </Button>
                </div>
              )}
              {error && <p className="text-destructive text-sm">{error}</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-ink text-lg">
              <h3>Who owes whom</h3>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {transfers.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                {costs.length === 0 ? "Nothing to settle yet." : "Everyone is even."}
              </p>
            ) : (
              <ul className="divide-y">
                {transfers.map((t) => (
                  <li
                    key={`${t.currency}-${t.fromId}-${t.toId}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        {name(t.fromId)}
                        <ArrowRight className="text-muted-foreground size-3.5" aria-hidden />
                        <span className="sr-only">to</span>
                        {name(t.toId)}
                      </span>
                      <span className="text-ink block font-semibold tabular-nums">
                        {formatMoney(t.amount, t.currency)}
                      </span>
                    </span>
                    {canEdit && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={pending}
                        onClick={() =>
                          run(() =>
                            addCost(tripId, {
                              title: "Payment",
                              amount: t.amount,
                              currency: t.currency as (typeof CURRENCIES)[number],
                              paidById: t.fromId,
                              sharedByIds: [t.toId],
                              isPayment: true,
                            })
                          )
                        }
                      >
                        Mark as paid
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

function CostForm({
  idPrefix,
  cost,
  people,
  viewerId,
  currency,
  submitLabel,
  save,
  onSaved,
  onCancel,
}: {
  idPrefix: string;
  cost?: TripCost;
  people: CostPerson[];
  viewerId: string;
  /** Preselected for a new cost: the one used last. */
  currency?: string;
  submitLabel: string;
  save: (formData: FormData) => Promise<FormState>;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { state, pending, onSubmit } = useSaveForm(save, onSaved);
  const id = (field: string) => `${idPrefix}-${field}`;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={id("title")}>What was it for?</Label>
        <Input
          id={id("title")}
          name="title"
          required
          maxLength={200}
          autoFocus
          defaultValue={cost?.title}
          placeholder="e.g. Dinner in Tbilisi"
          aria-describedby={id("title-error")}
        />
        <FieldError id={id("title-error")} errors={state.fieldErrors?.title} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor={id("amount")}>Amount</Label>
          <Input
            id={id("amount")}
            name="amount"
            required
            inputMode="decimal"
            autoComplete="off"
            maxLength={20}
            defaultValue={cost && amountInput(cost.amount, cost.currency)}
            aria-describedby={id("amount-error")}
          />
          <FieldError id={id("amount-error")} errors={state.fieldErrors?.amount} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("currency")}>Currency</Label>
          <select
            id={id("currency")}
            name="currency"
            required
            className={SELECT}
            defaultValue={cost?.currency ?? currency ?? ""}
            aria-describedby={id("currency-error")}
          >
            <option value="" disabled>
              Pick one
            </option>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <FieldError id={id("currency-error")} errors={state.fieldErrors?.currency} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={id("paidBy")}>Paid by</Label>
        <select
          id={id("paidBy")}
          name="paidById"
          className={SELECT}
          defaultValue={cost?.paidById ?? viewerId}
        >
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.id === viewerId ? `${p.name} (you)` : p.name}
            </option>
          ))}
        </select>
      </div>
      <fieldset className="space-y-1" aria-describedby={id("shared-error")}>
        <legend className="text-sm font-medium">Split equally between</legend>
        {people.map((p) => (
          <label key={p.id} className="flex cursor-pointer items-center gap-3 py-1.5 text-sm">
            <input
              type="checkbox"
              name="sharedByIds"
              value={p.id}
              defaultChecked={cost ? cost.sharedByIds.includes(p.id) : true}
              className="accent-ink size-4 shrink-0"
            />
            {p.id === viewerId ? `${p.name} (you)` : p.name}
          </label>
        ))}
        <FieldError id={id("shared-error")} errors={state.fieldErrors?.sharedByIds} />
      </fieldset>
      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
