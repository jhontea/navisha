package activity

import (
	"context"
	"encoding/json"
	"fmt"
	"net/url"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jhontea/navisha/backend/internal/apperr"
	"github.com/jhontea/navisha/backend/pkg/dbtx"
)

type UsecaseInterface interface {
	List(ctx context.Context, userID, dayID string) ([]Activity, error)
	// ListByTrip batch-fetches all activities of a trip owned by userID,
	// grouped by day ID. Days without activities are absent from the map.
	ListByTrip(ctx context.Context, userID, tripID string) (map[string][]Activity, error)
	Create(ctx context.Context, userID, dayID string, in CreateInput) (*Activity, error)
	CreateMany(ctx context.Context, userID string, inputs []CreateManyInput) error
	// CreateBatch saves several activities to one day atomically, placed by
	// start time as if created one by one. Returns the day's full list.
	CreateBatch(ctx context.Context, userID, dayID string, inputs []CreateInput) ([]Activity, error)
	// MoveToDay moves activities of the same trip onto dayID. Returns the day's full list.
	MoveToDay(ctx context.Context, userID, dayID string, ids []string) ([]Activity, error)
	Update(ctx context.Context, userID, activityID string, in UpdateInput) (*Activity, error)
	Delete(ctx context.Context, userID, activityID string) error
	Reorder(ctx context.Context, userID, dayID string, orderedIDs []string) error
}

type CreateInput struct {
	Type      Type
	Title     string
	StartTime string
	EndTime   string
	Payload   json.RawMessage
}

type CreateManyInput struct {
	DayID string
	CreateInput
}

type UpdateInput struct {
	Title     string
	StartTime string
	EndTime   string
	Payload   json.RawMessage
}

type Usecase struct {
	repo Repository
}

func NewUsecase(repo Repository) *Usecase {
	return &Usecase{repo: repo}
}

var _ UsecaseInterface = (*Usecase)(nil)

func (u *Usecase) List(ctx context.Context, userID, dayID string) ([]Activity, error) {
	if err := u.verifyDayOwnership(ctx, userID, dayID); err != nil {
		return nil, err
	}
	return u.repo.ListByDay(ctx, dayID)
}

// ListByTrip batch-fetches all activities of a trip in one query (no N+1).
// Ownership is enforced by the repository query itself, so it holds for
// every day, not only the first.
func (u *Usecase) ListByTrip(ctx context.Context, userID, tripID string) (map[string][]Activity, error) {
	return u.repo.ListByTrip(ctx, userID, tripID)
}

func (u *Usecase) Create(ctx context.Context, userID, dayID string, in CreateInput) (*Activity, error) {
	if err := u.verifyDayOwnership(ctx, userID, dayID); err != nil {
		return nil, err
	}
	if !in.Type.Valid() {
		return nil, ErrInvalidType
	}
	if in.Title == "" {
		return nil, fmt.Errorf("activity.Create: %w: title required", ErrInvalidPayload)
	}
	if err := validatePayload(in.Type, in.Payload); err != nil {
		return nil, err
	}

	// One transaction with the day row locked: a second add to the same day
	// waits and then sees this one, so both get distinct positions, and a
	// failed re-sort cannot leave a stray row behind.
	var created *Activity
	err := dbtx.WithTx(ctx, u.repo, func(tx pgx.Tx) error {
		if err := u.repo.LockDayTx(ctx, tx, dayID); err != nil {
			return err
		}
		existing, err := u.repo.ListByDayTx(ctx, tx, dayID)
		if err != nil {
			return err
		}
		// Insert at the end first, then move it into place by start time so a
		// 11:00 lunch added after a 14:00 meeting lands before it. "End" is the
		// last order_index + 1: deletes leave gaps, so len(existing) can be lower.
		last := 0
		if len(existing) > 0 {
			last = existing[len(existing)-1].OrderIndex + 1
		}
		created, err = u.repo.InsertTx(ctx, tx, &Activity{
			DayID:      dayID,
			Type:       in.Type,
			Title:      in.Title,
			StartTime:  in.StartTime,
			EndTime:    in.EndTime,
			OrderIndex: last,
			Payload:    in.Payload,
		})
		if err != nil {
			return err
		}
		pos := insertPosition(existing, in.StartTime)
		if pos == len(existing) {
			return nil
		}
		orderMap := make(map[string]int, len(existing)+1)
		for i, item := range existing {
			if i < pos {
				orderMap[item.ID] = i
			} else {
				orderMap[item.ID] = i + 1
			}
		}
		orderMap[created.ID] = pos
		if err := u.repo.BatchUpdateOrderTx(ctx, tx, orderMap); err != nil {
			return err
		}
		created.OrderIndex = pos
		return nil
	})
	if err != nil {
		return nil, err
	}
	return created, nil
}

// insertPosition returns where an activity starting at startTime ("HH:MM")
// belongs in a day's ordered activities: before the first timed activity
// that starts later. Untimed activities, and timed ones with no later
// activity, go at the end.
func insertPosition(existing []Activity, startTime string) int {
	if startTime == "" {
		return len(existing)
	}
	for i, item := range existing {
		if item.StartTime != "" && item.StartTime > startTime {
			return i
		}
	}
	return len(existing)
}

// placeByTime inserts incoming into existing one at a time, each where
// insertPosition puts it, and returns the resulting day order.
func placeByTime(existing, incoming []Activity) []Activity {
	final := append([]Activity(nil), existing...)
	for _, a := range incoming {
		pos := insertPosition(final, a.StartTime)
		final = append(final, Activity{})
		copy(final[pos+1:], final[pos:])
		final[pos] = a
	}
	return final
}

// CreateMany validates and inserts activities for multiple days in one
// transaction. Ownership is checked once for the distinct day set and the
// repository assigns order indexes after any existing activities per day.
func (u *Usecase) CreateMany(ctx context.Context, userID string, inputs []CreateManyInput) error {
	if len(inputs) == 0 {
		return nil
	}

	daySet := make(map[string]struct{}, len(inputs))
	relativeOrder := make(map[string]int, len(inputs))
	activities := make([]Activity, 0, len(inputs))
	for _, item := range inputs {
		if item.DayID == "" {
			return ErrDayNotFound
		}
		if !item.Type.Valid() {
			return ErrInvalidType
		}
		if item.Title == "" {
			return fmt.Errorf("activity.CreateMany: %w: title required", ErrInvalidPayload)
		}
		if err := validatePayload(item.Type, item.Payload); err != nil {
			return err
		}
		activities = append(activities, Activity{
			DayID: item.DayID, Type: item.Type, Title: item.Title,
			StartTime: item.StartTime, EndTime: item.EndTime,
			OrderIndex: relativeOrder[item.DayID], Payload: item.Payload,
		})
		relativeOrder[item.DayID]++
		daySet[item.DayID] = struct{}{}
	}

	dayIDs := make([]string, 0, len(daySet))
	for dayID := range daySet {
		dayIDs = append(dayIDs, dayID)
	}

	return dbtx.WithTx(ctx, u.repo, func(tx pgx.Tx) error {
		owned, err := u.repo.CountOwnedDaysTx(ctx, tx, userID, dayIDs)
		if err != nil {
			return err
		}
		if owned != len(dayIDs) {
			return apperr.ErrForbidden
		}
		return u.repo.BatchInsertTx(ctx, tx, activities)
	})
}

// CreateBatch validates every input, then in one tx appends them (as
// CreateMany does) and re-sorts the day so each lands where Create would have
// put it, processing inputs in order. Nothing is written if any input is invalid.
func (u *Usecase) CreateBatch(ctx context.Context, userID, dayID string, inputs []CreateInput) ([]Activity, error) {
	if err := u.verifyDayOwnership(ctx, userID, dayID); err != nil {
		return nil, err
	}
	activities := make([]Activity, len(inputs))
	for i, in := range inputs {
		if !in.Type.Valid() {
			return nil, ErrInvalidType
		}
		if in.Title == "" {
			return nil, fmt.Errorf("activity.CreateBatch: %w: title required", ErrInvalidPayload)
		}
		if err := validatePayload(in.Type, in.Payload); err != nil {
			return nil, err
		}
		activities[i] = Activity{
			DayID: dayID, Type: in.Type, Title: in.Title,
			StartTime: in.StartTime, EndTime: in.EndTime,
			OrderIndex: i, Payload: in.Payload,
		}
	}

	err := dbtx.WithTx(ctx, u.repo, func(tx pgx.Tx) error {
		if err := u.repo.LockDayTx(ctx, tx, dayID); err != nil {
			return err
		}
		if err := u.repo.BatchInsertTx(ctx, tx, activities); err != nil {
			return err
		}
		// BatchInsertTx appends after the day's max order_index and returns no
		// IDs, so the new rows are the last len(inputs) of the re-read list.
		all, err := u.repo.ListByDayTx(ctx, tx, dayID)
		if err != nil {
			return err
		}
		if len(all) < len(inputs) {
			return fmt.Errorf("activity.CreateBatch: read back %d of %d rows", len(all), len(inputs))
		}
		split := len(all) - len(inputs)
		final := placeByTime(all[:split], all[split:])
		orderMap := make(map[string]int, len(final))
		for i, a := range final {
			if a.OrderIndex != i {
				orderMap[a.ID] = i
			}
		}
		if len(orderMap) == 0 {
			return nil
		}
		return u.repo.BatchUpdateOrderTx(ctx, tx, orderMap)
	})
	if err != nil {
		return nil, err
	}
	return u.repo.ListByDay(ctx, dayID)
}

// MoveToDay moves activities of the target day's trip onto that day, each
// placed by start time in their original trip order. Rows already on the day
// are left alone, so a repeat is a no-op. Any id not found in the trip fails
// the whole move.
func (u *Usecase) MoveToDay(ctx context.Context, userID, dayID string, ids []string) ([]Activity, error) {
	if err := u.verifyDayOwnership(ctx, userID, dayID); err != nil {
		return nil, err
	}
	unique := make([]string, 0, len(ids))
	seen := make(map[string]bool, len(ids))
	for _, id := range ids {
		id = strings.ToLower(id) // Postgres prints uuids in lower case
		if !seen[id] {
			seen[id] = true
			unique = append(unique, id)
		}
	}

	err := dbtx.WithTx(ctx, u.repo, func(tx pgx.Tx) error {
		if err := u.repo.LockTripDaysTx(ctx, tx, dayID); err != nil {
			return err
		}
		found, err := u.repo.ListTripActivitiesByIDsTx(ctx, tx, dayID, unique)
		if err != nil {
			return err
		}
		if len(found) != len(unique) {
			return ErrNotFound
		}
		incoming := make([]Activity, 0, len(found))
		for _, a := range found {
			if a.DayID != dayID {
				incoming = append(incoming, a)
			}
		}
		if len(incoming) == 0 {
			return nil
		}
		existing, err := u.repo.ListByDayTx(ctx, tx, dayID)
		if err != nil {
			return err
		}
		final := placeByTime(existing, incoming)
		orderMap := make(map[string]int, len(final))
		for i, a := range final {
			orderMap[a.ID] = i
		}
		return u.repo.MoveTx(ctx, tx, dayID, orderMap)
	})
	if err != nil {
		return nil, err
	}
	return u.repo.ListByDay(ctx, dayID)
}

func (u *Usecase) Update(ctx context.Context, userID, activityID string, in UpdateInput) (*Activity, error) {
	owner, dayID, err := u.repo.FindActivityOwner(ctx, activityID)
	if err != nil {
		return nil, err
	}
	if owner != userID {
		return nil, apperr.ErrForbidden
	}

	existing, err := u.repo.FindByID(ctx, activityID)
	if err != nil {
		return nil, err
	}
	oldStart := existing.StartTime
	if in.Title != "" {
		existing.Title = in.Title
	}
	existing.StartTime = in.StartTime
	existing.EndTime = in.EndTime
	if len(in.Payload) > 0 {
		if err := validatePayload(existing.Type, in.Payload); err != nil {
			return nil, err
		}
		existing.Payload = in.Payload
	}
	if in.StartTime == "" || in.StartTime == oldStart {
		return u.repo.Update(ctx, existing)
	}

	// The start time changed: move the row only if it no longer fits between
	// its timed neighbours, so untimed notes and a hand-made order stay put.
	var updated *Activity
	err = dbtx.WithTx(ctx, u.repo, func(tx pgx.Tx) error {
		if err := u.repo.LockDayTx(ctx, tx, dayID); err != nil {
			return err
		}
		day, err := u.repo.ListByDayTx(ctx, tx, dayID)
		if err != nil {
			return err
		}
		idx := -1
		for i, a := range day {
			if a.ID == activityID {
				idx = i
			}
		}
		if idx < 0 {
			return ErrNotFound
		}
		updated, err = u.repo.UpdateTx(ctx, tx, existing)
		if err != nil {
			return err
		}
		if fitsBetweenNeighbours(day, idx, in.StartTime) {
			return nil
		}
		rest := append(append([]Activity(nil), day[:idx]...), day[idx+1:]...)
		pos := insertPosition(rest, in.StartTime)
		final := append(append(append([]Activity(nil), rest[:pos]...), day[idx]), rest[pos:]...)
		orderMap := make(map[string]int, len(final))
		for i, a := range final {
			if a.OrderIndex != i {
				orderMap[a.ID] = i
			}
		}
		if len(orderMap) > 0 {
			if err := u.repo.BatchUpdateOrderTx(ctx, tx, orderMap); err != nil {
				return err
			}
		}
		updated.OrderIndex = pos
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("activity.Update: %w", err)
	}
	return updated, nil
}

// fitsBetweenNeighbours reports whether day[idx] starting at startTime still
// sits in time order between the nearest timed activities before and after it.
func fitsBetweenNeighbours(day []Activity, idx int, startTime string) bool {
	for i := idx - 1; i >= 0; i-- {
		if day[i].StartTime != "" {
			if day[i].StartTime > startTime {
				return false
			}
			break
		}
	}
	for i := idx + 1; i < len(day); i++ {
		if day[i].StartTime != "" {
			return startTime <= day[i].StartTime
		}
	}
	return true
}

func (u *Usecase) Delete(ctx context.Context, userID, activityID string) error {
	owner, _, err := u.repo.FindActivityOwner(ctx, activityID)
	if err != nil {
		return err
	}
	if owner != userID {
		return apperr.ErrForbidden
	}
	return u.repo.Delete(ctx, activityID)
}

// Reorder accepts the full set of activity IDs for the day in their new order.
// Rejects if the set doesn't match exactly (catches drift between client + server).
// The set is checked after the day lock, so an activity moved to another day
// meanwhile is not renumbered here.
func (u *Usecase) Reorder(ctx context.Context, userID, dayID string, orderedIDs []string) error {
	if err := u.verifyDayOwnership(ctx, userID, dayID); err != nil {
		return err
	}

	orderMap := make(map[string]int, len(orderedIDs))
	for i, id := range orderedIDs {
		orderMap[id] = i
	}
	return dbtx.WithTx(ctx, u.repo, func(tx pgx.Tx) error {
		if err := u.repo.LockDayTx(ctx, tx, dayID); err != nil {
			return err
		}
		existing, err := u.repo.ListByDayTx(ctx, tx, dayID)
		if err != nil {
			return err
		}
		ids := make([]string, len(existing))
		for i, a := range existing {
			ids[i] = a.ID
		}
		if !sameSet(ids, orderedIDs) {
			return ErrReorderMismatch
		}
		return u.repo.BatchUpdateOrderTx(ctx, tx, orderMap)
	})
}

func (u *Usecase) verifyDayOwnership(ctx context.Context, userID, dayID string) error {
	owner, err := u.repo.FindDayOwner(ctx, dayID)
	if err != nil {
		return err
	}
	if owner != userID {
		return apperr.ErrForbidden
	}
	return nil
}

// validatePayload checks shape per activity type. Empty payload allowed
// (some clients may not send one); strict validation only when present.
func validatePayload(t Type, payload json.RawMessage) error {
	if len(payload) == 0 {
		return nil
	}
	switch t {
	case TypeLocation:
		var p LocationPayload
		if err := json.Unmarshal(payload, &p); err != nil {
			return fmt.Errorf("activity.payload location: %w", ErrInvalidPayload)
		}
		if p.LocationName == "" {
			return fmt.Errorf("location_name required: %w", ErrInvalidPayload)
		}
		if p.LocationVerification != "" && p.LocationVerification != "verified" && p.LocationVerification != "needs_review" {
			return fmt.Errorf("location_verification invalid: %w", ErrInvalidPayload)
		}
		if p.PlaceKind != "" && !ValidPlaceKind(p.PlaceKind) {
			return fmt.Errorf("place_kind invalid: %w", ErrInvalidPayload)
		}
		if p.ExternalURL != "" && !validExternalURL(p.ExternalURL) {
			return fmt.Errorf("external_url must use http or https: %w", ErrInvalidPayload)
		}
	case TypeNote:
		var p NotePayload
		if err := json.Unmarshal(payload, &p); err != nil {
			return fmt.Errorf("activity.payload note: %w", ErrInvalidPayload)
		}
	case TypeTodo:
		var p TodoPayload
		if err := json.Unmarshal(payload, &p); err != nil {
			return fmt.Errorf("activity.payload todo: %w", ErrInvalidPayload)
		}
	}
	return nil
}

func validExternalURL(value string) bool {
	if len(value) > 2048 {
		return false
	}
	parsed, err := url.ParseRequestURI(value)
	if err != nil || parsed.Host == "" {
		return false
	}
	return strings.EqualFold(parsed.Scheme, "http") ||
		strings.EqualFold(parsed.Scheme, "https")
}

func sameSet(a, b []string) bool {
	if len(a) != len(b) {
		return false
	}
	seen := map[string]int{}
	for _, x := range a {
		seen[x]++
	}
	for _, x := range b {
		if seen[x] == 0 {
			return false
		}
		seen[x]--
	}
	return true
}
