import type { ActivityDraft } from "../types"

// Stable identity key for an activity draft. Used to track selection state in
// DayAIPlanner. Unique within one day only: a full draft can repeat an activity
// on several days (see activityKey).
export function suggestionKey(activity: ActivityDraft): string {
  return [activity.title, activity.start_time, activity.end_time, activity.location_name].join("|")
}
