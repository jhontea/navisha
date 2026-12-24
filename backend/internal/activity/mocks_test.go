package activity

import (
	"context"
	"sort"

	"github.com/jackc/pgx/v5"
)

// mockRepo records calls + returns canned values. Mirrors trip/mocks_test.go.
type mockRepo struct {
	activities map[string]*Activity
	dayOwners  map[string]string // dayID → userID

	beginTxCalls  int
	commitCalls   int
	rollbackCalls int

	insertResult *Activity
	insertErr    error
	updateResult *Activity
	updateErr    error
	deleteErr    error
	orderUpdates []orderUpdate

	listByDayResult []Activity
	listByDayErr    error
	findDayErr      error
	findActErr      error
	updateOrderErr  error

	listByDayIDsResult map[string][]Activity
	listByDayIDsErr    error
	listByTripCalls    []string
	batchUpdateErr     error
	batchInsertErr     error
	batchInserted      []Activity

	tripActs  []Activity // the trip's activities in trip order, for ListTripActivitiesByIDsTx
	moveCalls int
	movedIn   []Activity // tripActs rows MoveTx put on the day
}

type orderUpdate struct {
	id    string
	order int
}

func newMockRepo() *mockRepo {
	return &mockRepo{
		activities: map[string]*Activity{},
		dayOwners:  map[string]string{},
	}
}

func (m *mockRepo) BeginTx(_ context.Context) (pgx.Tx, error) {
	m.beginTxCalls++
	return nil, nil
}
func (m *mockRepo) Commit(_ context.Context, _ pgx.Tx) error {
	m.commitCalls++
	return nil
}
func (m *mockRepo) Rollback(_ context.Context, _ pgx.Tx) error {
	m.rollbackCalls++
	return nil
}

func (m *mockRepo) FindDayOwner(_ context.Context, dayID string) (string, error) {
	if m.findDayErr != nil {
		return "", m.findDayErr
	}
	if owner, ok := m.dayOwners[dayID]; ok {
		return owner, nil
	}
	return "", ErrDayNotFound
}

func (m *mockRepo) FindActivityOwner(_ context.Context, activityID string) (string, string, error) {
	if m.findActErr != nil {
		return "", "", m.findActErr
	}
	a, ok := m.activities[activityID]
	if !ok {
		return "", "", ErrNotFound
	}
	owner, ok := m.dayOwners[a.DayID]
	if !ok {
		return "", "", ErrDayNotFound
	}
	return owner, a.DayID, nil
}

func (m *mockRepo) ListByDay(_ context.Context, dayID string) ([]Activity, error) {
	return m.listByDayResult, m.listByDayErr
}

func (m *mockRepo) FindByID(_ context.Context, id string) (*Activity, error) {
	if a, ok := m.activities[id]; ok {
		return a, nil
	}
	return nil, ErrNotFound
}

func (m *mockRepo) LockDayTx(_ context.Context, _ pgx.Tx, _ string) error { return nil }

func (m *mockRepo) InsertTx(_ context.Context, _ pgx.Tx, a *Activity) (*Activity, error) {
	if m.insertErr != nil {
		return nil, m.insertErr
	}
	if m.insertResult != nil {
		return m.insertResult, nil
	}
	out := *a
	out.ID = "new-act-id"
	m.activities[out.ID] = &out
	return &out, nil
}

func (m *mockRepo) Update(_ context.Context, a *Activity) (*Activity, error) {
	if m.updateErr != nil {
		return nil, m.updateErr
	}
	if m.updateResult != nil {
		return m.updateResult, nil
	}
	m.activities[a.ID] = a
	return a, nil
}

func (m *mockRepo) UpdateTx(ctx context.Context, _ pgx.Tx, a *Activity) (*Activity, error) {
	return m.Update(ctx, a)
}

func (m *mockRepo) Delete(_ context.Context, id string) error {
	if m.deleteErr != nil {
		return m.deleteErr
	}
	delete(m.activities, id)
	return nil
}

func (m *mockRepo) UpdateOrderTx(_ context.Context, _ pgx.Tx, id string, order int) error {
	if m.updateOrderErr != nil {
		return m.updateOrderErr
	}
	m.orderUpdates = append(m.orderUpdates, orderUpdate{id, order})
	return nil
}

func (m *mockRepo) ListByTrip(_ context.Context, userID, tripID string) (map[string][]Activity, error) {
	m.listByTripCalls = append(m.listByTripCalls, userID+"/"+tripID)
	if m.listByDayIDsErr != nil {
		return nil, m.listByDayIDsErr
	}
	if m.listByDayIDsResult != nil {
		return m.listByDayIDsResult, nil
	}
	return map[string][]Activity{}, nil
}

func (m *mockRepo) BatchUpdateOrderTx(_ context.Context, _ pgx.Tx, orderMap map[string]int) error {
	if m.batchUpdateErr != nil {
		return m.batchUpdateErr
	}
	for id, order := range orderMap {
		m.orderUpdates = append(m.orderUpdates, orderUpdate{id, order})
	}
	return nil
}

func (m *mockRepo) CountOwnedDaysTx(_ context.Context, _ pgx.Tx, userID string, dayIDs []string) (int, error) {
	count := 0
	for _, dayID := range dayIDs {
		if m.dayOwners[dayID] == userID {
			count++
		}
	}
	return count, nil
}

func (m *mockRepo) BatchInsertTx(_ context.Context, _ pgx.Tx, activities []Activity) error {
	if m.batchInsertErr != nil {
		return m.batchInsertErr
	}
	m.batchInserted = append(m.batchInserted, activities...)
	return nil
}

// ListByDayTx mimics the DB after BatchInsertTx: existing rows, then the
// batch-inserted ones (ID "new-<title>") appended after the max order_index.
func (m *mockRepo) ListByDayTx(_ context.Context, _ pgx.Tx, _ string) ([]Activity, error) {
	out := append([]Activity(nil), m.listByDayResult...)
	base := len(out)
	for _, a := range m.batchInserted {
		a.ID = "new-" + a.Title
		a.OrderIndex = base + a.OrderIndex
		out = append(out, a)
	}
	return out, m.listByDayErr
}

func (m *mockRepo) LockTripDaysTx(_ context.Context, _ pgx.Tx, _ string) error { return nil }

func (m *mockRepo) ListTripActivitiesByIDsTx(_ context.Context, _ pgx.Tx, _ string, ids []string) ([]Activity, error) {
	out := []Activity{}
	for _, a := range m.tripActs {
		for _, id := range ids {
			if a.ID == id {
				out = append(out, a)
			}
		}
	}
	return out, nil
}

func (m *mockRepo) MoveTx(_ context.Context, _ pgx.Tx, dayID string, orderMap map[string]int) error {
	m.moveCalls++
	for _, a := range m.tripActs {
		if _, ok := orderMap[a.ID]; ok && a.DayID != dayID {
			m.movedIn = append(m.movedIn, a)
		}
	}
	for id, order := range orderMap {
		m.orderUpdates = append(m.orderUpdates, orderUpdate{id, order})
	}
	return nil
}

// actsWithIDs returns bare activities with the given IDs, in order.
func actsWithIDs(ids ...string) []Activity {
	out := make([]Activity, len(ids))
	for i, id := range ids {
		out[i] = Activity{ID: id, OrderIndex: i}
	}
	return out
}

// dayTitles is the day as ListByDay would return it after the call under
// test: listByDayResult plus any InsertTx row, with order updates applied,
// sorted by order_index (stable, like ORDER BY order_index, created_at).
func (m *mockRepo) dayTitles() []string {
	rows := append([]Activity(nil), m.listByDayResult...)
	if a, ok := m.activities["new-act-id"]; ok {
		rows = append(rows, *a)
	}
	rows = append(rows, m.movedIn...)
	for i := range rows {
		if a, ok := m.activities[rows[i].ID]; ok {
			rows[i].StartTime = a.StartTime
		}
		for _, u := range m.orderUpdates {
			if u.id == rows[i].ID {
				rows[i].OrderIndex = u.order
			}
		}
	}
	sort.SliceStable(rows, func(i, j int) bool { return rows[i].OrderIndex < rows[j].OrderIndex })
	out := make([]string, len(rows))
	for i, a := range rows {
		out[i] = a.Title
	}
	return out
}
