package activity

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
)

var (
	ErrNotFound        = errors.New("activity not found")
	ErrDayNotFound     = errors.New("day not found")
	ErrInvalidType     = errors.New("invalid activity type")
	ErrInvalidPayload  = errors.New("invalid activity payload")
	ErrReorderMismatch = errors.New("reorder list does not match day activities")
)

type Repository interface {
	// Transaction control (reorder runs N updates atomically).
	BeginTx(ctx context.Context) (pgx.Tx, error)
	Commit(ctx context.Context, tx pgx.Tx) error
	Rollback(ctx context.Context, tx pgx.Tx) error

	// Ownership: returns user_id that owns the day's parent trip, or ErrDayNotFound.
	FindDayOwner(ctx context.Context, dayID string) (userID string, err error)
	// FindActivityOwner returns (userID, dayID) for the activity's parent chain.
	FindActivityOwner(ctx context.Context, activityID string) (userID, dayID string, err error)

	ListByDay(ctx context.Context, dayID string) ([]Activity, error)
	// ListByDayTx is ListByDay inside tx (sees rows inserted earlier in that tx).
	ListByDayTx(ctx context.Context, tx pgx.Tx, dayID string) ([]Activity, error)
	// ListByTrip fetches all activities of a trip in one query, grouped by
	// day ID. Ownership is enforced in SQL: a trip not owned by userID yields
	// an empty map, never another user's rows.
	ListByTrip(ctx context.Context, userID, tripID string) (map[string][]Activity, error)
	FindByID(ctx context.Context, id string) (*Activity, error)
	InsertTx(ctx context.Context, tx pgx.Tx, a *Activity) (*Activity, error)
	// LockDayTx row-locks the day so concurrent writes to its order run one at a time.
	LockDayTx(ctx context.Context, tx pgx.Tx, dayID string) error
	// LockTripDaysTx row-locks every day of dayID's trip, in id order.
	LockTripDaysTx(ctx context.Context, tx pgx.Tx, dayID string) error
	// ListTripActivitiesByIDsTx locks and returns the activities among ids that
	// belong to dayID's trip, in trip order (day date, then order_index).
	ListTripActivitiesByIDsTx(ctx context.Context, tx pgx.Tx, dayID string, ids []string) ([]Activity, error)
	// MoveTx sets day_id to dayID and order_index from orderMap for every listed activity.
	MoveTx(ctx context.Context, tx pgx.Tx, dayID string, orderMap map[string]int) error
	CountOwnedDaysTx(ctx context.Context, tx pgx.Tx, userID string, dayIDs []string) (int, error)
	BatchInsertTx(ctx context.Context, tx pgx.Tx, activities []Activity) error
	Update(ctx context.Context, a *Activity) (*Activity, error)
	UpdateTx(ctx context.Context, tx pgx.Tx, a *Activity) (*Activity, error)
	Delete(ctx context.Context, id string) error

	// UpdateOrderTx runs in a tx so reorder is atomic.
	UpdateOrderTx(ctx context.Context, tx pgx.Tx, activityID string, orderIndex int) error
	// BatchUpdateOrderTx updates all order indexes in a single statement (Phase 3D).
	BatchUpdateOrderTx(ctx context.Context, tx pgx.Tx, orderMap map[string]int) error
}
