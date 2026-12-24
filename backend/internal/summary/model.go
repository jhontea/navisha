package summary

import "time"

// Summary is a persisted AI-generated trip summary. One per trip.
type Summary struct {
	ID              string
	TripID          string
	Content         string
	Model           string
	SourceUpdatedAt time.Time
	IsOutdated      bool
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

// TripContext is the cross-domain snapshot fed to the LLM prompt. Assembled
// by an adapter (internal/integration) so the summary package stays decoupled
// from the individual domain packages.
// Language is the language the summary is written in.
type Language string

const (
	LanguageIndonesian Language = "id"
	LanguageEnglish    Language = "en"
)

// ParseLanguage maps a request value to a Language; empty means Indonesian
// (the original behavior). ok is false for any other value.
func ParseLanguage(s string) (lang Language, ok bool) {
	switch Language(s) {
	case "", LanguageIndonesian:
		return LanguageIndonesian, true
	case LanguageEnglish:
		return LanguageEnglish, true
	}
	return "", false
}

type TripContext struct {
	// Language of the summary to write (set by the usecase, not the provider).
	Language      Language
	Title         string
	Destination   string
	Notes         string
	StartDate     time.Time
	EndDate       time.Time
	TotalDays     int
	BaseCurrency  string
	Budget        float64
	TripUpdatedAt time.Time

	Days            []DayContext
	Accommodations  []AccommodationContext
	Transportations []TransportationContext
	Expenses        []ExpenseContext
}

type DayContext struct {
	DayNumber  int
	Date       time.Time
	Title      string
	Notes      string
	Activities []ActivityContext
}

type ActivityContext struct {
	Type         string
	Title        string
	StartTime    string
	EndTime      string
	LocationName string
	// Notes is the activity's note (location notes or note content), shortened
	// when the prompt is built if the trip has a lot of text.
	Notes string
}

type AccommodationContext struct {
	Name         string
	Type         string
	LocationName string
	CheckIn      time.Time
	CheckOut     time.Time
	CheckInTime  string // "HH:MM", "" when not set
	CheckOutTime string // "HH:MM", "" when not set
	Notes        string
}

type TransportationContext struct {
	Type              string
	Label             string
	Operator          string
	FromLocation      string
	ToLocation        string
	DepartureDatetime *time.Time
	ArrivalDatetime   *time.Time
	Notes             string
}

type ExpenseContext struct {
	Title  string
	Amount float64 // in the trip's base currency
	Date   time.Time
	Note   string
}
