package trip

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type postgresRepository struct {
	db *pgxpool.Pool
}

func NewPostgresRepository(db *pgxpool.Pool) Repository {
	return &postgresRepository{db: db}
}

func encodeBudgetCategories(categories map[string]float64) []byte {
	if categories == nil {
		return []byte(`{}`)
	}
	b, err := json.Marshal(categories)
	if err != nil {
		return []byte(`{}`)
	}
	return b
}

func decodeBudgetCategories(raw []byte) map[string]float64 {
	categories := map[string]float64{}
	if len(raw) == 0 {
		return categories
	}
	if err := json.Unmarshal(raw, &categories); err != nil || categories == nil {
		return map[string]float64{}
	}
	return categories
}

var _ Repository = (*postgresRepository)(nil)

func (r *postgresRepository) BeginTx(ctx context.Context) (pgx.Tx, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("trip.BeginTx: %w", err)
	}
	return tx, nil
}

func (r *postgresRepository) Commit(ctx context.Context, tx pgx.Tx) error {
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("trip.Commit: %w", err)
	}
	return nil
}

func (r *postgresRepository) Rollback(ctx context.Context, tx pgx.Tx) error {
	if err := tx.Rollback(ctx); err != nil && !errors.Is(err, pgx.ErrTxClosed) {
		return fmt.Errorf("trip.Rollback: %w", err)
	}
	return nil
}

// List returns trips for a user with cursor pagination.
// Order: start_date DESC, id DESC. Cursor encodes the last item from the previous page.
// Fetches limit+1 rows to detect whether a next page exists.
func (r *postgresRepository) List(ctx context.Context, userID, cursor string, limit int) (ListResult, error) {
	cursorDate, cursorID, hasCursor, err := decodeCursor(cursor)
	if err != nil {
		return ListResult{}, err
	}

	var (
		rows pgx.Rows
		qErr error
	)
	if hasCursor {
		rows, qErr = r.db.Query(ctx,
			`SELECT id, user_id, title, description, start_date, end_date,
			        base_currency, budget, budget_categories, cover_image_url, notes, created_at, updated_at
			 FROM trips
			 WHERE user_id = $1 AND (start_date, id) < ($2, $3)
			 ORDER BY start_date DESC, id DESC
			 LIMIT $4`,
			userID, cursorDate, cursorID, limit+1)
	} else {
		rows, qErr = r.db.Query(ctx,
			`SELECT id, user_id, title, description, start_date, end_date,
			        base_currency, budget, budget_categories, cover_image_url, notes, created_at, updated_at
			 FROM trips
			 WHERE user_id = $1
			 ORDER BY start_date DESC, id DESC
			 LIMIT $2`,
			userID, limit+1)
	}
	if qErr != nil {
		return ListResult{}, fmt.Errorf("trip.List: %w", qErr)
	}
	defer rows.Close()

	trips := []Trip{}
	for rows.Next() {
		var t Trip
		var budgetCategories []byte
		if err := rows.Scan(&t.ID, &t.UserID, &t.Title, &t.Description,
			&t.StartDate, &t.EndDate, &t.BaseCurrency, &t.Budget, &budgetCategories, &t.CoverImageURL,
			&t.Notes, &t.CreatedAt, &t.UpdatedAt); err != nil {
			return ListResult{}, fmt.Errorf("trip.List scan: %w", err)
		}
		t.BudgetCategories = decodeBudgetCategories(budgetCategories)
		trips = append(trips, t)
	}

	out := ListResult{Trips: trips}
	if len(trips) > limit {
		last := trips[limit-1]
		out.Trips = trips[:limit]
		out.NextCursor = encodeCursor(last.StartDate, last.ID)
	}
	return out, nil
}

func (r *postgresRepository) ListFiltered(ctx context.Context, userID, cursor string, limit int, from, to string) (ListResult, error) {
	cursorDate, cursorID, hasCursor, err := decodeCursor(cursor)
	if err != nil {
		return ListResult{}, err
	}

	// Build optional date conditions
	var extraWhere string
	var args []any
	args = append(args, userID)
	if from != "" {
		args = append(args, from)
		extraWhere += fmt.Sprintf(" AND start_date >= $%d", len(args))
	}
	if to != "" {
		args = append(args, to)
		extraWhere += fmt.Sprintf(" AND end_date <= $%d", len(args))
	}

	var rows pgx.Rows
	var qErr error
	if hasCursor {
		args = append(args, cursorDate, cursorID, limit+1)
		rows, qErr = r.db.Query(ctx,
			fmt.Sprintf(
				`SELECT id, user_id, title, description, start_date, end_date,
					 base_currency, budget, budget_categories, cover_image_url, notes, created_at, updated_at
				 FROM trips
				 WHERE user_id = $1%s AND (start_date, id) < ($%d, $%d)
				 ORDER BY start_date DESC, id DESC
				 LIMIT $%d`,
				extraWhere, len(args)-2, len(args)-1, len(args),
			),
			args...)
	} else {
		args = append(args, limit+1)
		rows, qErr = r.db.Query(ctx,
			fmt.Sprintf(
				`SELECT id, user_id, title, description, start_date, end_date,
					 base_currency, budget, budget_categories, cover_image_url, notes, created_at, updated_at
				 FROM trips
				 WHERE user_id = $1%s
				 ORDER BY start_date DESC, id DESC
				 LIMIT $%d`,
				extraWhere, len(args),
			),
			args...)
	}
	if qErr != nil {
		return ListResult{}, fmt.Errorf("trip.ListFiltered: %w", qErr)
	}
	defer rows.Close()

	trips := []Trip{}
	for rows.Next() {
		var t Trip
		var budgetCategories []byte
		if err := rows.Scan(&t.ID, &t.UserID, &t.Title, &t.Description,
			&t.StartDate, &t.EndDate, &t.BaseCurrency, &t.Budget, &budgetCategories, &t.CoverImageURL,
			&t.Notes, &t.CreatedAt, &t.UpdatedAt); err != nil {
			return ListResult{}, fmt.Errorf("trip.ListFiltered scan: %w", err)
		}
		t.BudgetCategories = decodeBudgetCategories(budgetCategories)
		trips = append(trips, t)
	}

	out := ListResult{Trips: trips}
	if len(trips) > limit {
		last := trips[limit-1]
		out.Trips = trips[:limit]
		out.NextCursor = encodeCursor(last.StartDate, last.ID)
	}
	return out, nil
}

func (r *postgresRepository) ListUpcoming(ctx context.Context, userID string, limit int) ([]Trip, error) {
	rows, err := r.db.Query(ctx,
		`SELECT id, user_id, title, description, start_date, end_date,
		        base_currency, budget, budget_categories, cover_image_url, notes, created_at, updated_at
		 FROM trips
		 WHERE user_id = $1 AND end_date >= CURRENT_DATE
		 ORDER BY start_date ASC
		 LIMIT $2`,
		userID, limit)
	if err != nil {
		return nil, fmt.Errorf("trip.ListUpcoming: %w", err)
	}
	defer rows.Close()

	trips := []Trip{}
	for rows.Next() {
		var t Trip
		var budgetCategories []byte
		if err := rows.Scan(&t.ID, &t.UserID, &t.Title, &t.Description,
			&t.StartDate, &t.EndDate, &t.BaseCurrency, &t.Budget, &budgetCategories, &t.CoverImageURL,
			&t.Notes, &t.CreatedAt, &t.UpdatedAt); err != nil {
			return nil, fmt.Errorf("trip.ListUpcoming scan: %w", err)
		}
		t.BudgetCategories = decodeBudgetCategories(budgetCategories)
		trips = append(trips, t)
	}
	return trips, nil
}

const tripColumns = `id, user_id, title, description, start_date, end_date,
	base_currency, budget, budget_categories, cover_image_url, notes, created_at, updated_at`

// scanTrip reads one row selected with tripColumns.
func scanTrip(row pgx.Row) (*Trip, error) {
	t := &Trip{}
	var budgetCategories []byte
	err := row.Scan(&t.ID, &t.UserID, &t.Title, &t.Description, &t.StartDate, &t.EndDate,
		&t.BaseCurrency, &t.Budget, &budgetCategories, &t.CoverImageURL, &t.Notes, &t.CreatedAt, &t.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	t.BudgetCategories = decodeBudgetCategories(budgetCategories)
	return t, nil
}

func (r *postgresRepository) FindByID(ctx context.Context, id string) (*Trip, error) {
	t, err := scanTrip(r.db.QueryRow(ctx, `SELECT `+tripColumns+` FROM trips WHERE id = $1`, id))
	if err != nil && !errors.Is(err, ErrNotFound) {
		return nil, fmt.Errorf("trip.FindByID: %w", err)
	}
	return t, err
}

// LockForUpdateTx takes every row a trip save may write, before its first write.
// Each write's trigger locks the trips row at the end of the statement, and the
// other paths lock day → activities/booking → expense → trip; taking the rows in
// that order, trip row last, keeps a multi-statement save from deadlocking with
// them. The advisory lock queues trip saves, so each later statement sees the
// days an earlier save added. One statement per step: each sees rows committed
// by the previous lock holder. Sent as one batch (one round trip).
func (r *postgresRepository) LockForUpdateTx(ctx context.Context, tx pgx.Tx, tripID string) (*Trip, error) {
	var t *Trip
	b := &pgx.Batch{}
	b.Queue(`SELECT pg_advisory_xact_lock(hashtextextended('trip:' || $1::text, 0))`, tripID)
	b.Queue(`SELECT 1 FROM days WHERE trip_id = $1 ORDER BY id FOR UPDATE`, tripID)
	b.Queue(`SELECT 1 FROM transportations WHERE trip_id = $1 ORDER BY id FOR UPDATE`, tripID)
	b.Queue(`SELECT 1 FROM accommodations WHERE trip_id = $1 ORDER BY id FOR UPDATE`, tripID)
	b.Queue(`SELECT 1 FROM expenses WHERE trip_id = $1 ORDER BY id FOR UPDATE`, tripID)
	// NO KEY UPDATE: booking and expense inserts only hold KEY SHARE on the trip.
	b.Queue(`SELECT `+tripColumns+` FROM trips WHERE id = $1 FOR NO KEY UPDATE`, tripID).
		QueryRow(func(row pgx.Row) error {
			var err error
			t, err = scanTrip(row)
			return err
		})
	if err := tx.SendBatch(ctx, b).Close(); err != nil {
		if errors.Is(err, ErrNotFound) {
			return nil, err
		}
		return nil, fmt.Errorf("trip.LockForUpdateTx: %w", err)
	}
	return t, nil
}

func (r *postgresRepository) InsertTrip(ctx context.Context, tx pgx.Tx, t *Trip) (*Trip, error) {
	out := &Trip{}
	var budgetCategories []byte
	err := tx.QueryRow(ctx,
		`INSERT INTO trips (user_id, title, description, start_date, end_date,
		                    base_currency, budget, budget_categories, cover_image_url, notes)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
		 RETURNING id, user_id, title, description, start_date, end_date,
		           base_currency, budget, budget_categories, cover_image_url, notes, created_at, updated_at`,
		t.UserID, t.Title, t.Description, t.StartDate, t.EndDate,
		t.BaseCurrency, t.Budget, encodeBudgetCategories(t.BudgetCategories), t.CoverImageURL, t.Notes).
		Scan(&out.ID, &out.UserID, &out.Title, &out.Description, &out.StartDate, &out.EndDate,
			&out.BaseCurrency, &out.Budget, &budgetCategories, &out.CoverImageURL, &out.Notes, &out.CreatedAt, &out.UpdatedAt)
	if err != nil {
		return nil, fmt.Errorf("trip.InsertTrip: %w", err)
	}
	out.BudgetCategories = decodeBudgetCategories(budgetCategories)
	return out, nil
}

// InsertDays inserts all days for a trip in a single multi-row INSERT.
// Phase 3D / Iter 9: batch insert via unnest instead of per-row loop.
func (r *postgresRepository) InsertDays(ctx context.Context, tx pgx.Tx, days []Day) error {
	if len(days) == 0 {
		return nil
	}
	tripIDs := make([]string, len(days))
	dates := make([]time.Time, len(days))
	dayNums := make([]int, len(days))
	notes := make([]string, len(days))
	titles := make([]string, len(days))
	for i, d := range days {
		tripIDs[i] = d.TripID
		dates[i] = d.Date
		dayNums[i] = d.DayNumber
		notes[i] = d.Notes
		titles[i] = d.Title
	}
	_, err := tx.Exec(ctx,
		`INSERT INTO days (trip_id, date, day_number, notes, title)
		 SELECT * FROM unnest($1::uuid[], $2::date[], $3::int[], $4::text[], $5::text[])`,
		tripIDs, dates, dayNums, notes, titles)
	if err != nil {
		return fmt.Errorf("trip.InsertDays: %w", err)
	}
	return nil
}

func (r *postgresRepository) ResizeDaysTx(ctx context.Context, tx pgx.Tx, tripID string, start, end time.Time) error {
	from, to := start.Format("2006-01-02"), end.Format("2006-01-02")

	// Lock the days that drop out before checking them: an activity insert on one
	// of them (its FK takes a key-share lock) then waits for this transaction and
	// fails, instead of slipping in after the check and being cascaded away.
	rows, err := tx.Query(ctx,
		`SELECT id FROM days WHERE trip_id = $1 AND (date < $2::date OR date > $3::date) FOR UPDATE`,
		tripID, from, to)
	if err != nil {
		return fmt.Errorf("trip.ResizeDaysTx lock: %w", err)
	}
	dropped, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return fmt.Errorf("trip.ResizeDaysTx lock: %w", err)
	}
	if len(dropped) > 0 {
		var busy bool
		if err := tx.QueryRow(ctx,
			`SELECT EXISTS (SELECT 1 FROM activities WHERE day_id = ANY($1::uuid[]))`, dropped).Scan(&busy); err != nil {
			return fmt.Errorf("trip.ResizeDaysTx check: %w", err)
		}
		if busy {
			return ErrDaysHaveActivities
		}
		if _, err := tx.Exec(ctx, `DELETE FROM days WHERE id = ANY($1::uuid[])`, dropped); err != nil {
			return fmt.Errorf("trip.ResizeDaysTx delete: %w", err)
		}
	}

	if _, err := tx.Exec(ctx,
		`INSERT INTO days (trip_id, date, day_number)
		 SELECT $1, g::date, 0 FROM generate_series($2::date, $3::date, interval '1 day') AS g
		 ON CONFLICT (trip_id, date) DO NOTHING`,
		tripID, from, to); err != nil {
		return fmt.Errorf("trip.ResizeDaysTx insert: %w", err)
	}
	if _, err := tx.Exec(ctx,
		`UPDATE days d SET day_number = n.rn
		   FROM (SELECT id, row_number() OVER (ORDER BY date) AS rn FROM days WHERE trip_id = $1) n
		  WHERE d.id = n.id AND d.day_number <> n.rn`,
		tripID); err != nil {
		return fmt.Errorf("trip.ResizeDaysTx renumber: %w", err)
	}
	return nil
}

// ShiftPlansTx moves a trip's days, bookings and unpaid expenses by days. The
// caller holds LockForUpdateTx. Days move in two steps because UNIQUE (trip_id,
// date) is checked per row; bookings move by 24-hour steps so the wall-clock
// time stays whatever the session time zone. An expense moves when it is unpaid
// (after today) and belongs to the old dates or to a booking.
func (r *postgresRepository) ShiftPlansTx(ctx context.Context, tx pgx.Tx, tripID string, days int, oldStart, oldEnd time.Time) error {
	const far = 1000000 // days: past any real date, so step one never collides
	b := &pgx.Batch{}
	b.Queue(`UPDATE days SET date = date + $2::int WHERE trip_id = $1`, tripID, far)
	b.Queue(`UPDATE days SET date = date + $2::int WHERE trip_id = $1`, tripID, days-far)
	b.Queue(`UPDATE transportations
	            SET departure_datetime = departure_datetime + interval '24 hours' * $2::int,
	                arrival_datetime = arrival_datetime + interval '24 hours' * $2::int, updated_at = NOW()
	          WHERE trip_id = $1`, tripID, days)
	b.Queue(`UPDATE accommodations
	            SET check_in = check_in + $2::int, check_out = check_out + $2::int, updated_at = NOW()
	          WHERE trip_id = $1`, tripID, days)
	b.Queue(`UPDATE expenses SET expense_date = expense_date + $2::int, updated_at = NOW()
	          WHERE trip_id = $1 AND expense_date > CURRENT_DATE
	            AND (expense_date BETWEEN $3::date AND $4::date
	                 OR transportation_id IS NOT NULL OR accommodation_id IS NOT NULL)`,
		tripID, days, oldStart.Format("2006-01-02"), oldEnd.Format("2006-01-02"))
	if err := tx.SendBatch(ctx, b).Close(); err != nil {
		return fmt.Errorf("trip.ShiftPlansTx: %w", err)
	}
	return nil
}

// UpdateTx updates a trip row within an existing transaction.
// Phase 3D / Iter 8: enables atomic trip+days updates.
func (r *postgresRepository) UpdateTx(ctx context.Context, tx pgx.Tx, t *Trip) (*Trip, error) {
	out := &Trip{}
	var budgetCategories []byte
	err := tx.QueryRow(ctx,
		`UPDATE trips
		    SET title = $2, description = $3, start_date = $4, end_date = $5,
		        base_currency = $6, budget = $7, budget_categories = $8, cover_image_url = $9, notes = $10, updated_at = NOW()
		  WHERE id = $1
		  RETURNING id, user_id, title, description, start_date, end_date,
		            base_currency, budget, budget_categories, cover_image_url, notes, created_at, updated_at`,
		t.ID, t.Title, t.Description, t.StartDate, t.EndDate,
		t.BaseCurrency, t.Budget, encodeBudgetCategories(t.BudgetCategories), t.CoverImageURL, t.Notes).
		Scan(&out.ID, &out.UserID, &out.Title, &out.Description, &out.StartDate, &out.EndDate,
			&out.BaseCurrency, &out.Budget, &budgetCategories, &out.CoverImageURL, &out.Notes, &out.CreatedAt, &out.UpdatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, fmt.Errorf("trip.UpdateTx: %w", err)
	}
	out.BudgetCategories = decodeBudgetCategories(budgetCategories)
	return out, nil
}

func (r *postgresRepository) Delete(ctx context.Context, id string) error {
	cmd, err := r.db.Exec(ctx,
		`DELETE FROM trips WHERE id = $1`, id)
	if err != nil {
		return fmt.Errorf("trip.Delete: %w", err)
	}
	if cmd.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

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
		return "", fmt.Errorf("trip.FindDayOwner: %w", err)
	}
	return userID, nil
}

func (r *postgresRepository) UpdateDayNotes(ctx context.Context, dayID, notes string) (*Day, error) {
	d := &Day{}
	err := r.db.QueryRow(ctx,
		`UPDATE days SET notes = $2 WHERE id = $1
		 RETURNING id, trip_id, date, day_number, title, notes`, dayID, notes).
		Scan(&d.ID, &d.TripID, &d.Date, &d.DayNumber, &d.Title, &d.Notes)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrDayNotFound
		}
		return nil, fmt.Errorf("trip.UpdateDayNotes: %w", err)
	}
	return d, nil
}

func (r *postgresRepository) UpdateDayTitle(ctx context.Context, dayID, title string) (*Day, error) {
	d := &Day{}
	err := r.db.QueryRow(ctx,
		`UPDATE days SET title = $2 WHERE id = $1
		 RETURNING id, trip_id, date, day_number, title, notes`, dayID, title).
		Scan(&d.ID, &d.TripID, &d.Date, &d.DayNumber, &d.Title, &d.Notes)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrDayNotFound
		}
		return nil, fmt.Errorf("trip.UpdateDayTitle: %w", err)
	}
	return d, nil
}

func (r *postgresRepository) ListDays(ctx context.Context, tripID string) ([]Day, error) {
	rows, err := r.db.Query(ctx,
		`SELECT id, trip_id, date, day_number, title, notes
		 FROM days WHERE trip_id = $1 ORDER BY day_number ASC`, tripID)
	if err != nil {
		return nil, fmt.Errorf("trip.ListDays: %w", err)
	}
	defer rows.Close()

	days := []Day{}
	for rows.Next() {
		var d Day
		if err := rows.Scan(&d.ID, &d.TripID, &d.Date, &d.DayNumber, &d.Title, &d.Notes); err != nil {
			return nil, fmt.Errorf("trip.ListDays scan: %w", err)
		}
		days = append(days, d)
	}
	return days, nil
}

// Cursor format: base64("<RFC3339 start_date>|<uuid id>"). Empty string = first page.

func encodeCursor(startDate time.Time, id string) string {
	raw := startDate.Format(time.RFC3339) + "|" + id
	return base64.URLEncoding.EncodeToString([]byte(raw))
}

func decodeCursor(cursor string) (time.Time, string, bool, error) {
	if cursor == "" {
		return time.Time{}, "", false, nil
	}
	raw, err := base64.URLEncoding.DecodeString(cursor)
	if err != nil {
		return time.Time{}, "", false, ErrInvalidCursor
	}
	parts := strings.SplitN(string(raw), "|", 2)
	if len(parts) != 2 {
		return time.Time{}, "", false, ErrInvalidCursor
	}
	t, err := time.Parse(time.RFC3339, parts[0])
	if err != nil {
		return time.Time{}, "", false, ErrInvalidCursor
	}
	return t, parts[1], true, nil
}
