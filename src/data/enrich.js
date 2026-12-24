/**
 * Extension point for film details that are not in the export (directors, runtimes).
 * Not used by the app yet; posters and genres have their own path in posters.js,
 * which looks up only the films a story shows. `lookup({ title, year })` should resolve to an
 * object of details, or null. Without a lookup, entries pass through untouched.
 */
export async function enrichEntries(entries, lookup = null) {
  if (!lookup) return entries
  const films = new Map(entries.map((entry) => [entry.filmKey, entry]))
  const details = new Map(
    await Promise.all(
      [...films].map(async ([key, { title, year }]) => [key, await lookup({ title, year })]),
    ),
  )
  return entries.map((entry) => ({ ...entry, details: details.get(entry.filmKey) ?? null }))
}
