/**
 * Adds a created row to a cached `{ items }` list. A list that never loaded stays
 * undefined (setQueryData then changes nothing), so it is not shown as complete.
 */
export function addToLoadedList<L extends { items: unknown[] }>(
  current: L | undefined,
  insert: (items: L["items"]) => L["items"],
): L | undefined {
  return current && { ...current, items: insert(current.items) }
}
