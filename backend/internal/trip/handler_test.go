package trip

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/jhontea/navisha/backend/internal/apperr"
	"github.com/labstack/echo/v4"
)

func TestMapErr_RatesUnavailableIs503(t *testing.T) {
	wrapped := fmt.Errorf("trip.usecase.Update: rebase expenses: %w: %w", apperr.ErrRatesUnavailable, errors.New("upstream timeout"))

	var he *echo.HTTPError
	if !errors.As(mapErr(wrapped), &he) {
		t.Fatalf("mapErr did not return *echo.HTTPError")
	}
	if he.Code != http.StatusServiceUnavailable {
		t.Errorf("code = %d, want 503", he.Code)
	}
}

// updateRecorder records the input the handler passes to Update.
type updateRecorder struct {
	UsecaseInterface
	got   *UpdateInput
	calls int
}

func (r *updateRecorder) Update(_ context.Context, _, tripID string, in UpdateInput) (*Trip, error) {
	r.calls++
	r.got = &in
	return &Trip{ID: tripID}, nil
}

func putTrip(t *testing.T, body string) (*updateRecorder, error) {
	t.Helper()
	rec := &updateRecorder{}
	e := echo.New()
	req := httptest.NewRequest(http.MethodPut, "/trips/t1", strings.NewReader(body))
	req.Header.Set(echo.HeaderContentType, echo.MIMEApplicationJSON)
	c := e.NewContext(req, httptest.NewRecorder())
	c.SetParamNames("id")
	c.SetParamValues("t1")
	return rec, NewHandler(rec).Update(c, "user-1")
}

func TestHandler_Update_Dates(t *testing.T) {
	rec, err := putTrip(t, `{"title":"x","base_currency":"IDR"}`)
	if err != nil || rec.calls != 1 || !rec.got.StartDate.IsZero() || !rec.got.EndDate.IsZero() {
		t.Errorf("no dates: err %v, calls %d, input %+v; want zero dates passed on", err, rec.calls, rec.got)
	}
	rec, err = putTrip(t, `{"title":"x","base_currency":"IDR","start_date":"2026-07-01","end_date":"2026-07-03","shift_plans":true}`)
	if err != nil || !rec.got.StartDate.Equal(date(2026, 7, 1)) || !rec.got.EndDate.Equal(date(2026, 7, 3)) || !rec.got.ShiftPlans {
		t.Errorf("both dates: err %v, input %+v", err, rec.got)
	}
	for _, body := range []string{
		`{"title":"x","base_currency":"IDR","start_date":"2026-07-01"}`,
		`{"title":"x","base_currency":"IDR","end_date":"2026-07-03"}`,
		`{"title":"x","base_currency":"IDR","start_date":"2026-07-01","end_date":"bad"}`,
	} {
		rec, err := putTrip(t, body)
		var he *echo.HTTPError
		if !errors.As(err, &he) || he.Code != http.StatusBadRequest || rec.calls != 0 {
			t.Errorf("%s: err %v, calls %d; want 400 before the usecase", body, err, rec.calls)
		}
	}
}
