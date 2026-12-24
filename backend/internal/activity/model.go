package activity

import (
	"encoding/json"
	"time"
)

// Type represents the kind of activity.
type Type string

const (
	TypeLocation Type = "location"
	TypeNote     Type = "note"
	TypeTodo     Type = "todo"
)

func (t Type) Valid() bool {
	switch t {
	case TypeLocation, TypeNote, TypeTodo:
		return true
	}
	return false
}

// Activity represents a polymorphic activity attached to a trip day.
// The Type field determines which Payload shape is used.
type Activity struct {
	ID         string          // Unique activity ID
	DayID      string          // Parent day ID
	Type       Type            // Activity type: location, note, or todo
	Title      string          // Activity title
	StartTime  string          // Start time in HH:MM format (optional)
	EndTime    string          // End time in HH:MM format (optional)
	OrderIndex int             // Display order within the day
	Payload    json.RawMessage // Type-specific payload (JSONB in DB)
	CreatedAt  time.Time       // Record creation timestamp
	UpdatedAt  time.Time       // Last update timestamp
}

// ValidPlaceKind reports whether kind is a known kind of place; clients show it
// as a sticker. Keep in step with frontend/src/features/location/placeKind.ts.
func ValidPlaceKind(kind string) bool {
	switch kind {
	case "temple", "mosque", "food", "cafe", "park", "beach", "tower", "shopping", "ticket", "gift", "pin":
		return true
	}
	return false
}

// Payload shapes per type — validated in usecase layer.

// LocationPayload holds data for location-type activities.
type LocationPayload struct {
	LocationName         string   `json:"location_name"`                   // Human-readable location name
	Lat                  *float64 `json:"lat"`                             // Latitude coordinate; nil until verified
	Lng                  *float64 `json:"lng"`                             // Longitude coordinate; nil until verified
	GooglePlaceID        string   `json:"google_place_id"`                 // Google Places ID for linking
	Address              string   `json:"address"`                         // Full address
	Notes                string   `json:"notes"`                           // Location-specific notes
	LocationVerification string   `json:"location_verification,omitempty"` // verified or needs_review
	LocationConfidence   *float64 `json:"location_confidence,omitempty"`   // resolver confidence, 0-100
	ExternalURL          string   `json:"external_url"`                    // Optional official or booking URL
	ImageURLs            []string `json:"image_urls"`                      // Associated image URLs
	PlaceKind            string   `json:"place_kind,omitempty"`            // Kind of place; empty on older activities
}

// NotePayload holds data for note-type activities.
type NotePayload struct {
	Content string `json:"content"` // Free-form note content
}

// TodoItem represents a single todo checklist item.
type TodoItem struct {
	ID        string `json:"id"`        // Unique item ID
	Text      string `json:"text"`      // Todo text
	Completed bool   `json:"completed"` // Completion status
}

// TodoPayload holds data for todo-type activities.
type TodoPayload struct {
	Items []TodoItem `json:"items"` // Checklist items
}
