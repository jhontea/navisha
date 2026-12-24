package activity

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/jhontea/navisha/backend/internal/apperr"
	"github.com/jhontea/navisha/backend/internal/middleware"
	"github.com/jhontea/navisha/backend/pkg/sanitize"
	"github.com/labstack/echo/v4"
)

type Handler struct {
	usecase UsecaseInterface
}

func NewHandler(usecase UsecaseInterface) *Handler {
	return &Handler{usecase: usecase}
}

func (h *Handler) RegisterRoutes(g *echo.Group, authMiddleware echo.MiddlewareFunc) {
	g.GET("/days/:day_id/activities", middleware.WithUser(h.List), authMiddleware)
	g.POST("/days/:day_id/activities", middleware.WithUser(h.Create), authMiddleware)
	g.POST("/days/:day_id/activities/batch", middleware.WithUser(h.CreateBatch), authMiddleware)
	g.POST("/days/:day_id/activities/move", middleware.WithUser(h.Move), authMiddleware)
	g.PUT("/days/:day_id/activities/reorder", middleware.WithUser(h.Reorder), authMiddleware)
	g.PUT("/activities/:id", middleware.WithUser(h.Update), authMiddleware)
	g.DELETE("/activities/:id", middleware.WithUser(h.Delete), authMiddleware)
}

type createRequest struct {
	Type      Type            `json:"type"`
	Title     string          `json:"title"`
	StartTime string          `json:"start_time"`
	EndTime   string          `json:"end_time"`
	Payload   json.RawMessage `json:"payload"`
}

type batchCreateRequest struct {
	Items []createRequest `json:"items"`
}

// maxBatchItems caps one batch create (AI "Add N to day" sends a handful).
const maxBatchItems = 20

type updateRequest struct {
	Title     string          `json:"title"`
	StartTime string          `json:"start_time"`
	EndTime   string          `json:"end_time"`
	Payload   json.RawMessage `json:"payload"`
}

type reorderRequest struct {
	IDs []string `json:"ids"`
}

// maxMoveItems caps one move (a whole selected day fits easily).
const maxMoveItems = 100

func (h *Handler) List(c echo.Context, userID string) error {
	dayID := c.Param("day_id")
	out, err := h.usecase.List(c.Request().Context(), userID, dayID)
	if err != nil {
		return mapErr(err)
	}
	resp := make([]map[string]any, 0, len(out))
	for _, a := range out {
		resp = append(resp, toResponse(&a))
	}
	return c.JSON(http.StatusOK, map[string]any{"items": resp})
}

// validateCreateRequest applies the early checks shared by Create and
// CreateBatch (user-friendly 400s), then sanitizes the title in place.
func validateCreateRequest(req *createRequest) error {
	if strings.TrimSpace(req.Title) == "" {
		return echo.NewHTTPError(http.StatusBadRequest, "title is required")
	}
	if sanitize.TooLong(req.Title, 200) {
		return echo.NewHTTPError(http.StatusBadRequest, "title must be 200 characters or less")
	}
	// Loop 48: reject oversized payloads (> 64KB).
	if len(req.Payload) > 65536 {
		return echo.NewHTTPError(http.StatusBadRequest, "payload is too large")
	}
	if !Type(req.Type).Valid() {
		return echo.NewHTTPError(http.StatusBadRequest, "invalid activity type")
	}
	req.Title = sanitize.Text(req.Title)
	return nil
}

func (h *Handler) Create(c echo.Context, userID string) error {
	dayID := c.Param("day_id")
	var req createRequest
	if err := c.Bind(&req); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "invalid body")
	}
	if err := validateCreateRequest(&req); err != nil {
		return err
	}
	a, err := h.usecase.Create(c.Request().Context(), userID, dayID, CreateInput(req))
	if err != nil {
		return mapErr(err)
	}
	return c.JSON(http.StatusCreated, toResponse(a))
}

func (h *Handler) CreateBatch(c echo.Context, userID string) error {
	dayID := c.Param("day_id")
	var req batchCreateRequest
	if err := c.Bind(&req); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "invalid body")
	}
	if len(req.Items) == 0 {
		return echo.NewHTTPError(http.StatusBadRequest, "items is required")
	}
	if len(req.Items) > maxBatchItems {
		return echo.NewHTTPError(http.StatusBadRequest, "too many items (max 20)")
	}
	inputs := make([]CreateInput, len(req.Items))
	for i, item := range req.Items {
		if err := validateCreateRequest(&item); err != nil {
			return err
		}
		inputs[i] = CreateInput(item)
	}
	out, err := h.usecase.CreateBatch(c.Request().Context(), userID, dayID, inputs)
	if err != nil {
		return mapErr(err)
	}
	resp := make([]map[string]any, 0, len(out))
	for _, a := range out {
		resp = append(resp, toResponse(&a))
	}
	return c.JSON(http.StatusCreated, map[string]any{"items": resp})
}

// Move moves activities of the same trip onto the day in the path and
// returns that day's full list in its final order.
func (h *Handler) Move(c echo.Context, userID string) error {
	dayID := c.Param("day_id")
	var req reorderRequest
	if err := c.Bind(&req); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "invalid body")
	}
	if len(req.IDs) == 0 {
		return echo.NewHTTPError(http.StatusBadRequest, "ids is required")
	}
	if len(req.IDs) > maxMoveItems {
		return echo.NewHTTPError(http.StatusBadRequest, "too many ids (max 100)")
	}
	out, err := h.usecase.MoveToDay(c.Request().Context(), userID, dayID, req.IDs)
	if err != nil {
		return mapErr(err)
	}
	resp := make([]map[string]any, 0, len(out))
	for _, a := range out {
		resp = append(resp, toResponse(&a))
	}
	return c.JSON(http.StatusOK, map[string]any{"items": resp})
}

func (h *Handler) Update(c echo.Context, userID string) error {
	id := c.Param("id")
	var req updateRequest
	if err := c.Bind(&req); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "invalid body")
	}
	if sanitize.TooLong(req.Title, 200) {
		return echo.NewHTTPError(http.StatusBadRequest, "title must be 200 characters or less")
	}
	if len(req.Payload) > 65536 {
		return echo.NewHTTPError(http.StatusBadRequest, "payload is too large")
	}
	req.Title = sanitize.Text(req.Title)
	a, err := h.usecase.Update(c.Request().Context(), userID, id, UpdateInput(req))
	if err != nil {
		return mapErr(err)
	}
	return c.JSON(http.StatusOK, toResponse(a))
}

func (h *Handler) Delete(c echo.Context, userID string) error {
	id := c.Param("id")
	if err := h.usecase.Delete(c.Request().Context(), userID, id); err != nil {
		return mapErr(err)
	}
	return c.NoContent(http.StatusNoContent)
}

func (h *Handler) Reorder(c echo.Context, userID string) error {
	dayID := c.Param("day_id")
	var req reorderRequest
	if err := c.Bind(&req); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "invalid body")
	}
	if err := h.usecase.Reorder(c.Request().Context(), userID, dayID, req.IDs); err != nil {
		return mapErr(err)
	}
	return c.NoContent(http.StatusNoContent)
}

func toResponse(a *Activity) map[string]any {
	// Pass payload through as raw JSON so per-type shape is preserved.
	var payload any
	if len(a.Payload) > 0 {
		_ = json.Unmarshal(a.Payload, &payload)
	}
	return map[string]any{
		"id":          a.ID,
		"day_id":      a.DayID,
		"type":        string(a.Type),
		"title":       a.Title,
		"start_time":  a.StartTime,
		"end_time":    a.EndTime,
		"order_index": a.OrderIndex,
		"payload":     payload,
		"created_at":  a.CreatedAt,
		"updated_at":  a.UpdatedAt,
	}
}

func mapErr(err error) error {
	return apperr.MapHTTP(err,
		apperr.HTTPMapping{Err: ErrNotFound, Code: http.StatusNotFound, Message: "activity not found"},
		apperr.HTTPMapping{Err: ErrDayNotFound, Code: http.StatusNotFound, Message: "day not found"},
		apperr.HTTPMapping{Err: ErrInvalidType, Code: http.StatusBadRequest, Message: "invalid activity type (expect location|note|todo)"},
		apperr.HTTPMapping{Err: ErrInvalidPayload, Code: http.StatusBadRequest, Message: "invalid activity payload"},
		apperr.HTTPMapping{Err: ErrReorderMismatch, Code: http.StatusBadRequest, Message: "reorder list does not match day activities"},
		apperr.HTTPMapping{Err: apperr.ErrForbidden, Code: http.StatusForbidden, Message: "forbidden"},
	)
}
