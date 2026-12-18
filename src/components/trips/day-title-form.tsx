import { renameDay } from "@/app/actions";

export function DayTitleForm({
  tripId,
  dayId,
  title,
}: {
  tripId: string;
  dayId: string;
  title: string | null;
}) {
  return (
    <form action={renameDay.bind(null, tripId, dayId)}>
      <label htmlFor={`day-title-${dayId}`} className="sr-only">
        Day title
      </label>
      <input
        id={`day-title-${dayId}`}
        name="title"
        defaultValue={title ?? ""}
        placeholder="Name this day, e.g. Old Tbilisi"
        className="placeholder:text-muted-foreground/70 focus-visible:ring-ring/50 -mx-1 w-full rounded-md bg-transparent px-1 outline-none focus-visible:ring-[3px]"
      />
    </form>
  );
}
