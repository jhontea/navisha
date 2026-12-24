package activity

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type postgresRepository struct {
	db *pgxpool.Pool
}

func NewPostgresRepository(db *pgxpool.Pool) Repository {
	return &postgresRepository{db: db}
}

var _ Repository = (*postgresRepository)(nil)

func (r *postgresRepository) BeginTx(ctx context.Context) (pgx.Tx, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("activity.BeginTx: %w", err)
	}
	return tx, nil
}

func (r *postgresRepository) Commit(ctx context.Context, tx pgx.Tx) error {
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("activity.Commit: %w", err)
	}
	return nil
}

func (r *postgresRepository) Rollback(ctx context.Context, tx pgx.Tx) error {
	if err := tx.Rollback(ctx); err != nil && !errors.Is(err, pgx.ErrTxClosed) {
		return fmt.Errorf("activity.Rollback: %w", err)
	}
	return nil
}

// FindDayOwner resolves the owning user_id of a day via the day → trip → user chain.
func (r *postgresRepository) FindDayOwner(ctx context.Context, dayID string) (string, error) {
	var userID string
	err := r.db.QueryRow(ctx,
		`SELECT t.user_id
		 FROM days d
		 JOIN trips t ON t.id = d.trip_id
		 WHERE d.id = $1`, dayID).Scan(&userID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return "", ErrDayNotFound
		}
		return "", fmt.Errorf("activity.FindDayOwner: %w", err)
	}
	return userID, nil
}

// FindActivityOwner resolves (user_id, day_id) for an activity via JOIN.
func (r *postgresRepository) FindActivityOwner(ctx context.Context, activityID string) (string, string, error) {
	var userID, dayID string
	err := r.db.QueryRow(ctx,
		`SELECT t.user_id, a.day_id
		 FROM activities a
		 JOIN days d ON d.id = a.day_id
		 JOIN trips t ON t.id = d.trip_id
		 WHERE a.id = $1`, activityID).Scan(&userID, &dayID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return "", "", ErrNotFound
		}
		return "", "", fmt.Errorf("activity.FindActivityOwner: %w", err)
	}
	return userID, dayID, nil
}

func (r *postgresRepository) ListByDay(ctx context.Context, dayID string) ([]Activity, error) {
	return listByDay(ctx, r.db, dayID)
}

// ListByDayTx reads a day's activities inside tx so it sees rows inserted earlier in the same tx.
func (r *postgresRepository) ListByDayTx(ctx context.Context, tx pgx.Tx, dayID string) ([]Activity, error) {
	return listByDay(ctx, tx, dayID)
}

func listByDay(ctx context.Context, q interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}, dayID string) ([]Activity, error) {
	rows, err := q.Query(ctx,
		`SELECT id, day_id, type, title, start_time, end_time, order_index, payload, created_at, updated_at
		 FROM activities
		 WHERE day_id = $1
		 ORDER BY order_index ASC, created_at ASC`, dayID)
	if err != nil {
		return nil, fmt.Errorf("activity.ListByDay: %w", err)
	}
	defer rows.Close()

	out := []Activity{}
	for rows.Next() {
		var a Activity
		var typ string
		if err := rows.Scan(&a.ID, &a.DayID, &typ, &a.Title, &a.StartTime, &a.EndTime,
			&a.OrderIndex, &a.Payload, &a.CreatedAt, &a.UpdatedAt); err != nil {
			return nil, fmt.Errorf("activity.ListByDay scan: %w", err)
		}
		a.Type = Type(typ)
		out = append(out, a)
	}
	return out, nil
}

func (r *postgresRepository) FindByID(ctx context.Context, id string) (*Activity, error) {
	a := &Activity{}
	var typ string
	err := r.db.QueryRow(ctx,
		`SELECT id, day_id, type, title, start_time, end_time, order_index, payload, created_at, updated_at
		 FROM activities WHERE id = $1`, id).
		Scan(&a.ID, &a.DayID, &typ, &a.Title, &a.StartTime, &a.EndTime,
			&a.OrderIndex, &a.Payload, &a.CreatedAt, &a.UpdatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, fmt.Errorf("activity.FindByID: %w", err)
	}
	a.Type = Type(typ)
	return a, nil
}

func (r *postgresRepository) LockDayTx(ctx context.Context, tx pgx.Tx, dayID string) error {
	if _, err := tx.Exec(ctx, `SELECT 1 FROM days WHERE id = $1 FOR UPDATE`, dayID); err != nil {
		return fmt.Errorf("activity.LockDayTx: %w", err)
	}
	// Also hold the day's activity rows before any write: a write's trigger locks
	// the trips row, and a single-row save waiting on that lock while holding a
	// row this tx renumbers later is a deadlock. A separate statement, so it sees
	// rows the previous day-lock holder committed.
	if _, err := tx.Exec(ctx, `SELECT 1 FROM activities WHERE day_id = $1 FOR UPDATE`, dayID); err != nil {
		return fmt.Errorf("activity.LockDayTx activities: %w", err)
	}
	return nil
}

// LockTripDaysTx uses NO KEY UPDATE: it still serializes with other day locks
// but not with foreign-key checks of activity inserts on those days.
func (r *postgresRepository) LockTripDaysTx(ctx context.Context, tx pgx.Tx, dayID string) error {
	_, err := tx.Exec(ctx,
		`SELECT 1 FROM days
		 WHERE trip_id = (SELECT trip_id FROM days WHERE id = $1)
		 ORDER BY id FOR NO KEY UPDATE`, dayID)
	if err != nil {
		return fmt.Errorf("activity.LockTripDaysTx: %w", err)
	}
	return nil
}

// ListTripActivitiesByIDsTx compares ids as text so a malformed id is simply
// not found instead of failing the uuid cast.
func (r *postgresRepository) ListTripActivitiesByIDsTx(ctx context.Context, tx pgx.Tx, dayID string, ids []string) ([]Activity, error) {
	rows, err := tx.Query(ctx,
		`SELECT a.id, a.day_id, a.type, a.title, a.start_time, a.end_time, a.order_index, a.payload, a.created_at, a.updated_at
		 FROM activities a
		 JOIN days d ON d.id = a.day_id
		 WHERE d.trip_id = (SELECT trip_id FROM days WHERE id = $1)
		   AND a.id::text = ANY($2::text[])
		 ORDER BY d.date, a.order_index, a.created_at
		 FOR UPDATE OF a`, dayID, ids)
	if err != nil {
		return nil, fmt.Errorf("activity.ListTripActivitiesByIDsTx: %w", err)
	}
	defer rows.Close()

	out := []Activity{}
	for rows.Next() {
		var a Activity
		var typ string
		if err := rows.Scan(&a.ID, &a.DayID, &typ, &a.Title, &a.StartTime, &a.EndTime,
			&a.OrderIndex, &a.Payload, &a.CreatedAt, &a.UpdatedAt); err != nil {
			return nil, fmt.Errorf("activity.ListTripActivitiesByIDsTx scan: %w", err)
		}
		a.Type = Type(typ)
		out = append(out, a)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("activity.ListTripActivitiesByIDsTx rows: %w", err)
	}
	return out, nil
}

// MoveTx is one statement on purpose: the activity trigger locks the trips row
// at the end of each write, so a second statement could deadlock with a
// single-row save (todo tick) waiting on trips.
func (r *postgresRepository) MoveTx(ctx context.Context, tx pgx.Tx, dayID string, orderMap map[string]int) error {
	ids := make([]string, 0, len(orderMap))
	indexes := make([]int, 0, len(orderMap))
	for id, idx := range orderMap {
		ids = append(ids, id)
		indexes = append(indexes, idx)
	}
	_, err := tx.Exec(ctx,
		`UPDATE activities AS activity
		 SET day_id = $1, order_index = moved.order_index, updated_at = NOW()
		 FROM unnest($2::uuid[], $3::int[]) AS moved(id, order_index)
		 WHERE activity.id = moved.id`,
		dayID, ids, indexes)
	if err != nil {
		return fmt.Errorf("activity.MoveTx: %w", err)
	}
	return nil
}

func (r *postgresRepository) InsertTx(ctx context.Context, tx pgx.Tx, a *Activity) (*Activity, error) {
	out := &Activity{}
	var typ string
	err := tx.QueryRow(ctx,
		`INSERT INTO activities (day_id, type, title, start_time, end_time, order_index, payload)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)
		 RETURNING id, day_id, type, title, start_time, end_time, order_index, payload, created_at, updated_at`,
		a.DayID, string(a.Type), a.Title, a.StartTime, a.EndTime, a.OrderIndex, a.Payload).
		Scan(&out.ID, &out.DayID, &typ, &out.Title, &out.StartTime, &out.EndTime,
			&out.OrderIndex, &out.Payload, &out.CreatedAt, &out.UpdatedAt)
	if err != nil {
		return nil, fmt.Errorf("activity.InsertTx: %w", err)
	}
	out.Type = Type(typ)
	return out, nil
}

func (r *postgresRepository) CountOwnedDaysTx(ctx context.Context, tx pgx.Tx, userID string, dayIDs []string) (int, error) {
	var count int
	err := tx.QueryRow(ctx,
		`SELECT COUNT(*)
		 FROM days d
		 JOIN trips t ON t.id = d.trip_id
		 WHERE d.id = ANY($1::uuid[]) AND t.user_id = $2`,
		dayIDs, userID).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("activity.CountOwnedDaysTx: %w", err)
	}
	return count, nil
}

func (r *postgresRepository) BatchInsertTx(ctx context.Context, tx pgx.Tx, activities []Activity) error {
	if len(activities) == 0 {
		return nil
	}
	dayIDs := make([]string, len(activities))
	types := make([]string, len(activities))
	titles := make([]string, len(activities))
	startTimes := make([]string, len(activities))
	endTimes := make([]string, len(activities))
	payloads := make([]string, len(activities))
	relativeOrders := make([]int, len(activities))
	for i, item := range activities {
		dayIDs[i] = item.DayID
		types[i] = string(item.Type)
		titles[i] = item.Title
		startTimes[i] = item.StartTime
		endTimes[i] = item.EndTime
		payloads[i] = string(item.Payload)
		if payloads[i] == "" {
			payloads[i] = "{}"
		}
		relativeOrders[i] = item.OrderIndex
	}

	command, err := tx.Exec(ctx,
		`WITH input AS (
			SELECT * FROM unnest(
				$1::uuid[], $2::text[], $3::text[], $4::text[],
				$5::text[], $6::text[], $7::int[]
			) AS value(day_id, type, title, start_time, end_time, payload_text, relative_order)
		), bases AS (
			SELECT day_id, COALESCE(MAX(order_index) + 1, 0) AS base_order
			FROM activities WHERE day_id = ANY($1::uuid[]) GROUP BY day_id
		)
		INSERT INTO activities (day_id, type, title, start_time, end_time, payload, order_index)
		SELECT input.day_id, input.type, input.title, input.start_time, input.end_time,
		       input.payload_text::jsonb, COALESCE(bases.base_order, 0) + input.relative_order
		FROM input LEFT JOIN bases ON bases.day_id = input.day_id`,
		dayIDs, types, titles, startTimes, endTimes, payloads, relativeOrders)
	if err != nil {
		return fmt.Errorf("activity.BatchInsertTx: %w", err)
	}
	if command.RowsAffected() != int64(len(activities)) {
		return fmt.Errorf("activity.BatchInsertTx: inserted %d of %d rows", command.RowsAffected(), len(activities))
	}
	return nil
}

func (r *postgresRepository) Update(ctx context.Context, a *Activity) (*Activity, error) {
	return update(ctx, r.db, a)
}

func (r *postgresRepository) UpdateTx(ctx context.Context, tx pgx.Tx, a *Activity) (*Activity, error) {
	return update(ctx, tx, a)
}

func update(ctx context.Context, q interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}, a *Activity) (*Activity, error) {
	out := &Activity{}
	var typ string
	err := q.QueryRow(ctx,
		`UPDATE activities
		    SET title = $2, start_time = $3, end_time = $4, payload = $5, updated_at = NOW()
		  WHERE id = $1
		  RETURNING id, day_id, type, title, start_time, end_time, order_index, payload, created_at, updated_at`,
		a.ID, a.Title, a.StartTime, a.EndTime, a.Payload).
		Scan(&out.ID, &out.DayID, &typ, &out.Title, &out.StartTime, &out.EndTime,
			&out.OrderIndex, &out.Payload, &out.CreatedAt, &out.UpdatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, fmt.Errorf("activity.Update: %w", err)
	}
	out.Type = Type(typ)
	return out, nil
}

func (r *postgresRepository) Delete(ctx context.Context, id string) error {
	cmd, err := r.db.Exec(ctx,
		`DELETE FROM activities WHERE id = $1`, id)
	if err != nil {
		return fmt.Errorf("activity.Delete: %w", err)
	}
	if cmd.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *postgresRepository) UpdateOrderTx(ctx context.Context, tx pgx.Tx, activityID string, orderIndex int) error {
	_, err := tx.Exec(ctx,
		`UPDATE activities SET order_index = $2, updated_at = NOW() WHERE id = $1`,
		activityID, orderIndex)
	if err != nil {
		return fmt.Errorf("activity.UpdateOrderTx: %w", err)
	}
	return nil
}

// ListByTrip fetches every activity of a trip in a single query, grouped by
// day ID. The JOIN on trips.user_id makes ownership part of the query, so a
// caller can never read another user's activities.
func (r *postgresRepository) ListByTrip(ctx context.Context, userID, tripID string) (map[string][]Activity, error) {
	rows, err := r.db.Query(ctx,
		`SELECT a.id, a.day_id, a.type, a.title, a.start_time, a.end_time,
		        a.order_index, a.payload, a.created_at, a.updated_at
		 FROM activities a
		 JOIN days d ON d.id = a.day_id
		 JOIN trips t ON t.id = d.trip_id
		 WHERE d.trip_id = $1 AND t.user_id = $2
		 ORDER BY a.day_id, a.order_index ASC, a.created_at ASC`, tripID, userID)
	if err != nil {
		return nil, fmt.Errorf("activity.ListByTrip: %w", err)
	}
	defer rows.Close()

	out := make(map[string][]Activity)
	for rows.Next() {
		var a Activity
		var typ string
		if err := rows.Scan(&a.ID, &a.DayID, &typ, &a.Title, &a.StartTime, &a.EndTime,
			&a.OrderIndex, &a.Payload, &a.CreatedAt, &a.UpdatedAt); err != nil {
			return nil, fmt.Errorf("activity.ListByTrip scan: %w", err)
		}
		a.Type = Type(typ)
		out[a.DayID] = append(out[a.DayID], a)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("activity.ListByTrip rows: %w", err)
	}
	return out, nil
}

// BatchUpdateOrderTx updates all order indexes in a single UPDATE statement
// using unnest with parallel arrays. Phase 3D: replaces N individual UPDATEs.
func (r *postgresRepository) BatchUpdateOrderTx(ctx context.Context, tx pgx.Tx, orderMap map[string]int) error {
	if len(orderMap) == 0 {
		return nil
	}
	ids := make([]string, 0, len(orderMap))
	indexes := make([]int, 0, len(orderMap))
	for id, idx := range orderMap {
		ids = append(ids, id)
		indexes = append(indexes, idx)
	}
	_, err := tx.Exec(ctx,
		`UPDATE activities AS activity
		 SET order_index = reordered.order_index, updated_at = NOW()
		 FROM unnest($1::uuid[], $2::int[]) AS reordered(id, order_index)
		 WHERE activity.id = reordered.id`,
		ids, indexes)
	if err != nil {
		return fmt.Errorf("activity.BatchUpdateOrderTx: %w", err)
	}
	return nil
}
