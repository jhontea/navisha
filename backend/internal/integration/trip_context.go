// Package integration wires cross-domain data assembly without violating the
// per-domain isolation rule: the individual domain packages never import each
// other, but this package may import all of them to build aggregate views.
package integration

import (
	"context"
	"encoding/json"

	"github.com/jhontea/navisha/backend/internal/accommodation"
	"github.com/jhontea/navisha/backend/internal/activity"
	"github.com/jhontea/navisha/backend/internal/expense"
	"github.com/jhontea/navisha/backend/internal/summary"
	"github.com/jhontea/navisha/backend/internal/transportation"
	"github.com/jhontea/navisha/backend/internal/trip"
)

// TripContextProvider implements summary.TripDataProvider by reading from the
// trip, activity, accommodation, transportation, and expense usecases.
type TripContextProvider struct {
	trips           trip.UsecaseInterface
	activities      activity.UsecaseInterface
	accommodations  accommodation.UsecaseInterface
	transportations transportation.UsecaseInterface
	expenses        expense.UsecaseInterface
}

func NewTripContextProvider(
	trips trip.UsecaseInterface,
	activities activity.UsecaseInterface,
	accommodations accommodation.UsecaseInterface,
	transportations transportation.UsecaseInterface,
	expenses expense.UsecaseInterface,
) *TripContextProvider {
	return &TripContextProvider{
		trips:           trips,
		activities:      activities,
		accommodations:  accommodations,
		transportations: transportations,
		expenses:        expenses,
	}
}

var _ summary.TripDataProvider = (*TripContextProvider)(nil)

// GetTripContext assembles the cross-domain snapshot. trip.Usecase.Get enforces
// ownership (returns apperr.ErrForbidden for a non-owner), which propagates up.
func (p *TripContextProvider) GetTripContext(ctx context.Context, userID, tripID string) (*summary.TripContext, error) {
	t, days, err := p.trips.Get(ctx, userID, tripID)
	if err != nil {
		return nil, err
	}

	totalDays := len(days)

	out := &summary.TripContext{
		Title:         t.Title,
		Destination:   t.Description,
		Notes:         t.Notes,
		StartDate:     t.StartDate,
		EndDate:       t.EndDate,
		TotalDays:     totalDays,
		BaseCurrency:  t.BaseCurrency,
		Budget:        t.Budget,
		TripUpdatedAt: t.UpdatedAt,
	}

	// Days + activities — batch-fetch all activities in one query
	// instead of N individual queries (one per day).
	actsByDay, err := p.activities.ListByTrip(ctx, userID, tripID)
	if err != nil {
		return nil, err
	}

	for _, d := range days {
		dc := summary.DayContext{
			DayNumber: d.DayNumber,
			Date:      d.Date,
			Title:     d.Title,
			Notes:     d.Notes,
		}
		for _, a := range actsByDay[d.ID] {
			ac := summary.ActivityContext{
				Type:      string(a.Type),
				Title:     a.Title,
				StartTime: a.StartTime,
				EndTime:   a.EndTime,
			}
			if a.Type == activity.TypeLocation && len(a.Payload) > 0 {
				var lp activity.LocationPayload
				if err := json.Unmarshal(a.Payload, &lp); err == nil {
					ac.LocationName = lp.LocationName
					ac.Notes = lp.Notes
				}
			}
			if a.Type == activity.TypeNote && len(a.Payload) > 0 {
				var np activity.NotePayload
				if err := json.Unmarshal(a.Payload, &np); err == nil {
					ac.Notes = np.Content
				}
			}
			dc.Activities = append(dc.Activities, ac)
		}
		out.Days = append(out.Days, dc)
	}

	// Accommodations
	accs, err := p.accommodations.List(ctx, userID, tripID)
	if err != nil {
		return nil, err
	}
	for _, a := range accs {
		out.Accommodations = append(out.Accommodations, summary.AccommodationContext{
			Name:         a.Name,
			Type:         string(a.AccommodationType),
			LocationName: a.LocationName,
			CheckIn:      a.CheckIn,
			CheckOut:     a.CheckOut,
			CheckInTime:  a.CheckInTime,
			CheckOutTime: a.CheckOutTime,
			Notes:        a.Notes,
		})
	}

	// Transportations
	trans, err := p.transportations.List(ctx, userID, tripID)
	if err != nil {
		return nil, err
	}
	for _, tr := range trans {
		out.Transportations = append(out.Transportations, summary.TransportationContext{
			Type:              string(tr.Type),
			Label:             tr.Label,
			Operator:          tr.Operator,
			FromLocation:      tr.FromLocation,
			ToLocation:        tr.ToLocation,
			DepartureDatetime: tr.DepartureDatetime,
			ArrivalDatetime:   tr.ArrivalDatetime,
			Notes:             tr.Notes,
		})
	}

	exps, err := p.expenses.List(ctx, userID, tripID)
	if err != nil {
		return nil, err
	}
	for _, e := range exps {
		out.Expenses = append(out.Expenses, summary.ExpenseContext{
			Title:  e.Title,
			Amount: e.ConvertedAmount,
			Date:   e.ExpenseDate,
			Note:   e.Note,
		})
	}

	return out, nil
}
