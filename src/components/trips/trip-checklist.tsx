"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { Pencil, Plus, Trash2, Undo2, UserRound } from "lucide-react";

import {
  addTripItem,
  deleteTripItem,
  restoreTripItem,
  setTripItemAssignee,
  setTripItemDone,
  updateTripItem,
  type FormState,
} from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TripItem } from "@/generated/prisma/client";
import type { TripItemList } from "@/generated/prisma/enums";
import { SAVE_FAILED, trySave } from "@/lib/save";
import { FieldError } from "./field-error";
import { useCanEdit } from "./trip-access";
import { useSaveForm } from "./use-save-form";

const UNDO_MS = 8000;

const COPY: Record<
  TripItemList,
  { heading: string; done: string; empty: string; add: string; example: string; detail: string }
> = {
  BOOKING: {
    heading: "Bookings",
    done: "booked",
    empty: "Nothing to book yet. Add flights, hotels, drivers or insurance.",
    add: "Add booking",
    example: "e.g. Hotel in Bakuriani",
    detail: "e.g. Jan 25 to 28",
  },
  PACKING: {
    heading: "Packing",
    done: "packed",
    empty: "Nothing to pack yet.",
    add: "Add item",
    example: "e.g. Ski gloves",
    detail: "e.g. 2 pairs",
  },
};

type Person = { id: string; name: string };

/** One list of things to tick off before the trip: bookings, or packing. */
export function TripChecklist({
  tripId,
  list,
  items,
  people = [],
  viewerId,
}: {
  tripId: string;
  list: TripItemList;
  items: TripItem[];
  /** Everyone on the trip. Empty while the site has no accounts. */
  people?: Person[];
  viewerId?: string | null;
}) {
  const copy = COPY[list];
  const canEdit = useCanEdit();
  const [visible, update] = useOptimistic(
    items,
    (all, change: { remove: string } | ({ id: string } & Partial<Pick<TripItem, "done" | "assigneeId">>)) =>
      "remove" in change
        ? all.filter((i) => i.id !== change.remove)
        : all.map((i) => (i.id === change.id ? { ...i, ...change } : i))
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [removed, setRemoved] = useState<TripItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (!removed) return;
    const t = setTimeout(() => setRemoved(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [removed]);

  function run(change: Parameters<typeof update>[0] | null, save: () => Promise<string | null>) {
    setError(null);
    startTransition(async () => {
      if (change) update(change);
      setError(await trySave(save, SAVE_FAILED));
    });
  }

  const doneCount = visible.filter((i) => i.done).length;

  return (
    <Card>
      <CardHeader className="flex flex-row items-baseline justify-between gap-2">
        <CardTitle className="text-ink text-lg">
          <h3>{copy.heading}</h3>
        </CardTitle>
        {visible.length > 0 && (
          <span className="text-muted-foreground text-sm tabular-nums">
            {doneCount} of {visible.length} {copy.done}
          </span>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {visible.length === 0 && !adding && (
          <p className="text-muted-foreground text-sm">{copy.empty}</p>
        )}
        <ul className="divide-y">
          {visible.map((item) =>
            editing === item.id ? (
              <li key={item.id} className="py-3">
                <ItemForm
                  idPrefix={item.id}
                  copy={copy}
                  item={item}
                  submitLabel="Save changes"
                  save={(formData) => updateTripItem(tripId, item.id, formData)}
                  onSaved={() => setEditing(null)}
                  onCancel={() => setEditing(null)}
                />
              </li>
            ) : (
              <li key={item.id} className="flex items-start gap-1 py-1">
                <div className="min-w-0 flex-1">
                  <label
                    className={`flex items-start gap-3 py-1.5 ${canEdit ? "cursor-pointer" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={item.done}
                      disabled={!canEdit}
                      onChange={(e) => {
                        const done = e.target.checked;
                        run({ id: item.id, done }, () => setTripItemDone(tripId, item.id, done));
                      }}
                      className="accent-ink mt-0.5 size-4 shrink-0"
                    />
                    <span className="min-w-0 text-sm">
                      <span
                        className={
                          item.done ? "text-muted-foreground line-through" : "font-medium"
                        }
                      >
                        {item.title}
                      </span>
                      {item.details && (
                        <span className="text-muted-foreground block">{item.details}</span>
                      )}
                    </span>
                  </label>
                  {/* Nobody to share the list with until a second person joins. */}
                  {((canEdit && people.length > 1) || item.assigneeId) && (
                    <Assignee
                      item={item}
                      people={people}
                      viewerId={viewerId}
                      canEdit={canEdit}
                      onChange={(assigneeId) =>
                        run({ id: item.id, assigneeId }, () =>
                          setTripItemAssignee(tripId, item.id, assigneeId)
                        )
                      }
                    />
                  )}
                </div>
                {canEdit && (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${item.title}`}
                      title="Edit"
                      onClick={() => setEditing(item.id)}
                    >
                      <Pencil aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${item.title}`}
                      title="Remove"
                      onClick={() =>
                        run({ remove: item.id }, async () => {
                          const err = await deleteTripItem(tripId, item.id);
                          if (!err) setRemoved(item);
                          return err;
                        })
                      }
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </>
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
                onClick={() => {
                  const { id, title, details, done, position, assigneeId } = removed;
                  run(null, async () => {
                    const err = await restoreTripItem(tripId, {
                      id,
                      list,
                      title,
                      details,
                      done,
                      position,
                      assigneeId,
                    });
                    setRemoved(null);
                    return err;
                  });
                }}
              >
                <Undo2 aria-hidden />
                Undo
              </Button>
            </div>
          )}
          {error && <p className="text-destructive text-sm">{error}</p>}
        </div>
        {!canEdit ? null : adding ? (
          <ItemForm
            idPrefix={`add-${list}`}
            copy={copy}
            submitLabel={copy.add}
            save={(formData) => addTripItem(tripId, list, formData)}
            onSaved={() => {}}
            onCancel={() => setAdding(false)}
          />
        ) : (
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            <Plus aria-hidden />
            {copy.add}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

/** Who takes care of an item. The whole pill opens the list of people. */
function Assignee({
  item,
  people,
  viewerId,
  canEdit,
  onChange,
}: {
  item: TripItem;
  people: Person[];
  viewerId?: string | null;
  canEdit: boolean;
  onChange: (userId: string | null) => void;
}) {
  const person = people.find((p) => p.id === item.assigneeId);
  const label = (
    <>
      <UserRound className="size-3.5 shrink-0" aria-hidden />
      <span className={person ? "text-foreground truncate font-medium" : ""}>
        {person ? (person.id === viewerId ? "You" : person.name) : "Assign"}
      </span>
    </>
  );
  const box = "text-muted-foreground mb-1 ml-5 flex h-7 w-fit max-w-full items-center gap-1 px-2 text-sm";
  if (!canEdit) return person ? <span className={box}>{label}</span> : null;
  return (
    <label
      className={`hover:bg-muted has-focus-visible:ring-ring/50 relative cursor-pointer rounded-md has-focus-visible:ring-[3px] ${box}`}
    >
      {label}
      <span className="sr-only">Who takes care of {item.title}</span>
      <select
        className="absolute inset-0 cursor-pointer opacity-0"
        value={person?.id ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
      >
        <option value="">Nobody yet</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.id === viewerId ? `${p.name} (you)` : p.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function ItemForm({
  idPrefix,
  copy,
  item,
  submitLabel,
  save,
  onSaved,
  onCancel,
}: {
  idPrefix: string;
  copy: (typeof COPY)[TripItemList];
  item?: TripItem;
  submitLabel: string;
  save: (formData: FormData) => Promise<FormState>;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { state, pending, onSubmit } = useSaveForm(save, onSaved);
  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {/* A save clears the fields, ready for the next item. */}
      <div key={state.savedAt ?? 0} className="space-y-3">
        <div className="space-y-2">
          <Label htmlFor={id("title")}>Name</Label>
          <Input
            id={id("title")}
            name="title"
            required
            maxLength={200}
            autoFocus
            defaultValue={item?.title}
            placeholder={copy.example}
            aria-describedby={id("title-error")}
          />
          <FieldError id={id("title-error")} errors={state.fieldErrors?.title} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("details")}>Details (optional)</Label>
          <Input
            id={id("details")}
            name="details"
            maxLength={2000}
            defaultValue={item?.details ?? ""}
            placeholder={copy.detail}
          />
        </div>
      </div>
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
          {item ? "Cancel" : "Close"}
        </Button>
      </div>
    </form>
  );
}
