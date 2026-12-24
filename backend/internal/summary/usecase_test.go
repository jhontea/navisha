package summary

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/jhontea/navisha/backend/pkg/llm"
)

// --- fakes ---

type fakeRepo struct {
	saved          *Summary
	stored         *Summary
	getErr         error
	saveErr        error
	delErr         error
	verifyOwnerErr error
}

func (f *fakeRepo) Save(_ context.Context, tripID, content, model string, sourceUpdatedAt time.Time) (*Summary, error) {
	if f.saveErr != nil {
		return nil, f.saveErr
	}
	f.saved = &Summary{
		ID:              "s1",
		TripID:          tripID,
		Content:         content,
		Model:           model,
		SourceUpdatedAt: sourceUpdatedAt,
		UpdatedAt:       time.Now(),
	}
	return f.saved, nil
}

func (f *fakeRepo) GetByTripID(_ context.Context, tripID string) (*Summary, error) {
	if f.getErr != nil {
		return nil, f.getErr
	}
	return f.stored, nil
}

func (f *fakeRepo) Delete(_ context.Context, tripID string) error { return f.delErr }

func (f *fakeRepo) VerifyTripOwner(ctx context.Context, userID, tripID string) error {
	return f.verifyOwnerErr
}

type fakeLLM struct {
	resp       string
	err        error
	called     bool
	lastSystem string
}

func (f *fakeLLM) ChatCompletion(ctx context.Context, req llm.ChatRequest) (string, error) {
	f.called = true
	if len(req.Messages) > 0 {
		f.lastSystem = req.Messages[0].Content
	}
	return f.resp, f.err
}

type fakeProvider struct {
	ctx *TripContext
	err error
}

func (f *fakeProvider) GetTripContext(ctx context.Context, userID, tripID string) (*TripContext, error) {
	if f.err != nil {
		return nil, f.err
	}
	return f.ctx, nil
}

func newTripContext() *TripContext {
	return &TripContext{
		Title:         "Bali Trip",
		Destination:   "Bali, Indonesia",
		StartDate:     time.Date(2026, 7, 1, 0, 0, 0, 0, time.UTC),
		EndDate:       time.Date(2026, 7, 5, 0, 0, 0, 0, time.UTC),
		TotalDays:     5,
		BaseCurrency:  "IDR",
		TripUpdatedAt: time.Date(2026, 6, 30, 12, 0, 0, 0, time.UTC),
	}
}

// testWindow is the soft rate-limit window used by tests.
// --- tests ---

func TestGenerate_NewSummary(t *testing.T) {
	repo := &fakeRepo{getErr: ErrNotFound}
	llm := &fakeLLM{resp: "Your Bali adventure awaits!"}
	provider := &fakeProvider{ctx: newTripContext()}
	uc := NewUsecase(repo, llm, provider, "test-model")

	s, err := uc.Generate(context.Background(), "user1", "trip1", LanguageIndonesian)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !llm.called {
		t.Error("expected LLM to be called")
	}
	if s.Content != "Your Bali adventure awaits!" {
		t.Errorf("unexpected content: %q", s.Content)
	}
	if s.Model != "test-model" {
		t.Errorf("unexpected model: %q", s.Model)
	}
	if !s.SourceUpdatedAt.Equal(provider.ctx.TripUpdatedAt) {
		t.Errorf("source timestamp = %s, want %s", s.SourceUpdatedAt, provider.ctx.TripUpdatedAt)
	}
}

func TestToResponseIncludesFreshness(t *testing.T) {
	sourceTime := time.Date(2026, 7, 1, 10, 0, 0, 0, time.UTC)
	response := toResponse(&Summary{SourceUpdatedAt: sourceTime, IsOutdated: true})
	if response["is_outdated"] != true {
		t.Fatalf("is_outdated = %#v, want true", response["is_outdated"])
	}
	if response["source_updated_at"] != sourceTime {
		t.Fatalf("source_updated_at = %#v, want %s", response["source_updated_at"], sourceTime)
	}
}

func TestGenerate_AlwaysRegenerates(t *testing.T) {
	// A recent summary exists — without the old rate-limit, it should always
	// regenerate when requested (daily quota enforced at handler level).
	repo := &fakeRepo{stored: &Summary{
		ID:        "s1",
		TripID:    "trip1",
		Content:   "old",
		UpdatedAt: time.Now().Add(-1 * time.Second),
	}}
	llm := &fakeLLM{resp: "fresh"}
	provider := &fakeProvider{ctx: newTripContext()}
	uc := NewUsecase(repo, llm, provider, "test-model")

	s, err := uc.Generate(context.Background(), "user1", "trip1", LanguageIndonesian)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !llm.called {
		t.Error("expected LLM to be called")
	}
	if s.Content != "fresh" {
		t.Errorf("expected regenerated content, got %q", s.Content)
	}
}

func TestGenerate_RegenerateAfterWindow(t *testing.T) {
	repo := &fakeRepo{stored: &Summary{
		ID:        "s1",
		TripID:    "trip1",
		Content:   "old",
		UpdatedAt: time.Now().Add(-10 * time.Minute), // past the window
	}}
	llm := &fakeLLM{resp: "fresh summary"}
	provider := &fakeProvider{ctx: newTripContext()}
	uc := NewUsecase(repo, llm, provider, "test-model")

	s, err := uc.Generate(context.Background(), "user1", "trip1", LanguageIndonesian)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if s.Content != "fresh summary" {
		t.Errorf("expected regenerated content, got %q", s.Content)
	}
}

func TestGenerate_ForbiddenPropagates(t *testing.T) {
	repo := &fakeRepo{getErr: ErrNotFound}
	llm := &fakeLLM{resp: "x"}
	provider := &fakeProvider{err: ErrForbidden}
	uc := NewUsecase(repo, llm, provider, "test-model")

	_, err := uc.Generate(context.Background(), "user1", "trip1", LanguageIndonesian)
	if !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden, got %v", err)
	}
	if llm.called {
		t.Error("LLM should not be called when not the owner")
	}
}

func TestGet_NoSummaryYet(t *testing.T) {
	repo := &fakeRepo{getErr: ErrNotFound}
	provider := &fakeProvider{ctx: newTripContext()}
	uc := NewUsecase(repo, &fakeLLM{}, provider, "test-model")

	s, err := uc.Get(context.Background(), "user1", "trip1")
	if err != nil || s != nil {
		t.Fatalf("got (%v, %v), want (nil, nil) for a trip without a summary", s, err)
	}
}

func TestBuildPrompt_IncludesKeyFields(t *testing.T) {
	ctx := newTripContext()
	ctx.Budget = 1000
	ctx.Expenses = []ExpenseContext{{Title: "Villa", Amount: 1200, Date: ctx.StartDate}} // over budget
	ctx.Accommodations = []AccommodationContext{
		{Name: "Hotel A", Type: "hotel", LocationName: "Kuta", CheckIn: ctx.StartDate, CheckOut: ctx.EndDate},
	}
	system, user := BuildPrompt(*ctx)

	if system == "" {
		t.Error("system prompt should not be empty")
	}
	for _, want := range []string{"Bali Trip", "Bali, Indonesia", "IDR", "Hotel A", "Over budget", "Accommodations recorded: 1"} {
		if !contains(user, want) {
			t.Errorf("user prompt missing %q\n---\n%s", want, user)
		}
	}
}

func TestBuildPrompt_ExplicitlyMarksMissingOptionalData(t *testing.T) {
	ctx := newTripContext()
	setNow(t, ctx.StartDate)
	system, user := BuildPrompt(*ctx)

	for _, want := range []string{
		"Accommodations recorded: 0 (none added)",
		"Transportation records: 0 (none added)",
		"Budget configured: no",
		"Expenses recorded: no",
	} {
		if !contains(user, want) {
			t.Errorf("user prompt missing authoritative marker %q\n---\n%s", want, user)
		}
	}
	for _, want := range []string{
		"Jangan menganggap judul aktivitas",
		"Jika Accommodations = 0",
		"WAJIB beri 1-2 **Saran akomodasi:**",
		"Jika Transportation = 0",
		"WAJIB beri 1-2 **Saran transportasi:**",
	} {
		if !contains(system, want) {
			t.Errorf("system prompt missing anti-hallucination rule %q", want)
		}
	}
	for _, want := range []string{
		"Required: provide 1-2 clearly labeled accommodation suggestions",
		"Required: provide 1-2 clearly labeled transportation suggestions",
	} {
		if !contains(user, want) {
			t.Errorf("user prompt missing required recommendation %q", want)
		}
	}
}

func TestBuildPrompt_RecommendsWhenNoActivities(t *testing.T) {
	ctx := newTripContext()
	// No days/activities at all.
	_, user := BuildPrompt(*ctx)
	if !contains(user, "no activities yet") {
		t.Errorf("expected no-activities recommendation signal\n---\n%s", user)
	}
}

func TestBuildPrompt_FlagsEmptyDays(t *testing.T) {
	ctx := newTripContext()
	ctx.TotalDays = 2
	ctx.Days = []DayContext{
		{DayNumber: 1, Date: ctx.StartDate, Activities: []ActivityContext{
			{Type: "location", Title: "Beach", LocationName: "Kuta"},
		}},
		{DayNumber: 2, Date: ctx.EndDate}, // empty
	}
	_, user := BuildPrompt(*ctx)
	if !contains(user, "Itinerary Density: 1/2") {
		t.Errorf("expected density 1/2\n---\n%s", user)
	}
	if !contains(user, "empty days: [2]") {
		t.Errorf("expected empty days signal\n---\n%s", user)
	}
}

func contains(s, sub string) bool {
	return len(s) >= len(sub) && (indexOf(s, sub) >= 0)
}

func indexOf(s, sub string) int {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return i
		}
	}
	return -1
}
