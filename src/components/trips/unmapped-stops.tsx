/** Says why some of a day's stops aren't on its map. */
export function UnmappedStops({ count, canEdit }: { count: number; canEdit: boolean }) {
  if (count === 0) return null;
  return (
    <p className="text-muted-foreground text-sm">
      {count === 1 ? "1 stop has" : `${count} stops have`} no map pin.
      {canEdit && " Edit a stop and pick its location from the search to put it on the map."}
    </p>
  );
}
