package user

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/jhontea/navisha/backend/internal/middleware"
	"github.com/labstack/echo/v4"
	gooauth2 "golang.org/x/oauth2"
)

type Handler struct {
	usecase      UsecaseInterface
	frontendURL  string // redirect destination after successful OAuth callback
	cookieDomain string // cookie domain for cross-subdomain auth (.navisha.cloud)
	accessTTL    int    // JWT access token TTL in seconds (for cookie MaxAge)
	refreshTTL   int    // JWT refresh token TTL in seconds (for cookie MaxAge)
}

func NewHandler(usecase UsecaseInterface, frontendURL, cookieDomain string, accessTTL, refreshTTL int) *Handler {
	return &Handler{usecase: usecase, frontendURL: frontendURL, cookieDomain: cookieDomain, accessTTL: accessTTL, refreshTTL: refreshTTL}
}

func (h *Handler) RegisterRoutes(g *echo.Group, authMiddleware echo.MiddlewareFunc) {
	// Auth routes group with no-cache to prevent credential caching.
	auth := g.Group("/auth", middleware.NoCache())
	auth.GET("/google", h.GoogleRedirect)
	auth.GET("/google/callback", h.GoogleCallback)
	auth.POST("/logout", h.Logout, authMiddleware)
	auth.POST("/refresh", h.Refresh)
	auth.GET("/me", middleware.WithUser(h.Me), authMiddleware)
}

// TestLoginer is implemented by *Usecase; kept out of UsecaseInterface so the
// production handler contract does not include a test-only capability.
type TestLoginer interface {
	TestLogin(ctx context.Context, email, name string) (*User, *Tokens, error)
}

// RegisterTestLogin adds POST /auth/test-login for the end-to-end suite.
// cmd/server only calls it when APP_ENV=test and E2E_AUTH=true.
func (h *Handler) RegisterTestLogin(g *echo.Group, uc TestLoginer) {
	g.POST("/auth/test-login", func(c echo.Context) error {
		var body struct {
			Email string `json:"email"`
			Name  string `json:"name"`
		}
		if err := c.Bind(&body); err != nil || !strings.HasSuffix(strings.ToLower(body.Email), "@e2e.test") {
			return echo.NewHTTPError(http.StatusBadRequest, "email must end with @e2e.test")
		}
		if body.Name == "" {
			body.Name = "E2E Tester"
		}
		usr, tokens, err := uc.TestLogin(c.Request().Context(), body.Email, body.Name)
		if err != nil {
			return err
		}
		h.setTokenCookies(c, tokens.AccessToken, tokens.RefreshToken)
		return c.JSON(http.StatusOK, usr)
	}, middleware.NoCache())
}

// oauthVerifierCookie holds the PKCE verifier between the redirect to Google
// and the callback.
const oauthVerifierCookie = "oauth_verifier"

// oauthCookieMaxAge is how long, in seconds, the user may spend on Google's
// pages (a verification code can take a while) before the sign-in expires.
const oauthCookieMaxAge = 600

// oauthNextCookie holds the in-site page to return to after signing in. It
// outlives the state cookie, so a user who took too long on Google still gets
// back to that page after trying again.
const oauthNextCookie = "oauth_next"
const oauthNextMaxAge = 3600

// safeNext returns raw when it is an in-site path worth returning to, else "".
// It is appended to the frontend URL, so it must start with one slash; the
// frontend always sends it percent-encoded, so anything outside printable
// ASCII (control characters, spaces) or a backslash is refused.
func safeNext(raw string) string {
	if len(raw) > 512 || !strings.HasPrefix(raw, "/") || strings.HasPrefix(raw, "//") || strings.Contains(raw, `\`) {
		return ""
	}
	for i := 0; i < len(raw); i++ {
		if raw[i] <= ' ' || raw[i] >= 0x7f {
			return ""
		}
	}
	p, _, _ := strings.Cut(raw, "#")
	p, _, _ = strings.Cut(p, "?")
	if p == "/login" || p == "/auth/callback" || raw == "/" || raw == "/trips" {
		return ""
	}
	return raw
}

// nextFromCookie reads the page saved by GoogleRedirect, checked again.
func nextFromCookie(c echo.Context) string {
	cookie, err := c.Cookie(oauthNextCookie)
	if err != nil {
		return ""
	}
	next, err := url.QueryUnescape(cookie.Value)
	if err != nil {
		return ""
	}
	return safeNext(next)
}

// loginURL is the Sign in page with a fixed reason code and the checked page
// to return to; nothing else from the request is copied into the address.
func loginURL(frontendURL, reason, next string) string {
	q := url.Values{"error": {reason}}
	if next != "" {
		q.Set("next", next)
	}
	return frontendURL + "/login?" + q.Encode()
}

// GoogleRedirect generates a random CSRF state and a PKCE verifier, stores both
// in short-lived cookies, and redirects the user to Google's consent screen.
// The page to return to (?next=) is saved too, and an old one is always
// cleared: a sign-in after Sign out must land on Trips, not on a page left
// behind by an abandoned sign-in.
func (h *Handler) GoogleRedirect(c echo.Context) error {
	if next := safeNext(c.QueryParam("next")); next != "" {
		setOAuthCookie(c, oauthNextCookie, url.QueryEscape(next), oauthNextMaxAge)
	} else {
		setOAuthCookie(c, oauthNextCookie, "", -1)
	}
	state := randomState()
	// PKCE: Google only sees the S256 challenge, so an intercepted code cannot
	// be exchanged without this verifier.
	verifier := gooauth2.GenerateVerifier()
	setOAuthCookie(c, "oauth_state", state, oauthCookieMaxAge)
	setOAuthCookie(c, oauthVerifierCookie, verifier, oauthCookieMaxAge)
	return c.Redirect(http.StatusTemporaryRedirect, h.usecase.GoogleAuthURL(state, verifier))
}

// setOAuthCookie sets (or clears, with maxAge -1) a login-flow cookie. Lax:
// Google sends the user back with a top-level GET navigation, and Lax cookies
// are sent on those. navisha.cloud and api.navisha.cloud are the same site.
func setOAuthCookie(c echo.Context, name, value string, maxAge int) {
	c.SetCookie(&http.Cookie{
		Name:     name,
		Value:    value,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   true,
		SameSite: http.SameSiteLaxMode,
	})
}

// GoogleCallback validates the OAuth state, exchanges the code for user info,
// upserts the user, issues JWT cookies, then redirects back to the frontend.
// Every expected failure sends the user to /login?error=<reason>: a missing or
// mismatched state, or no code, is "expired"; Cancel on Google is "cancelled";
// any other Google error is "failed". A server failure is returned as a 500 with
// its cause attached, and LoginErrorHandler turns it into "failed" after Sentry
// has seen it. The state is checked first, so a bad state never reaches
// GoogleLogin, and the oauth cookies are kept then (another tab may be signing
// in); once the state matches they are cleared on every outcome. The page
// saved in oauth_next is where a successful sign-in lands, and every failure
// carries it back to the Sign in page.
func (h *Handler) GoogleCallback(c echo.Context) error {
	next := nextFromCookie(c)
	stateCookie, err := c.Cookie("oauth_state")
	if err != nil || stateCookie.Value == "" || stateCookie.Value != c.QueryParam("state") {
		return h.loginError(c, "expired", next)
	}
	verifierCookie, err := c.Cookie(oauthVerifierCookie)
	if err != nil || verifierCookie.Value == "" {
		return h.loginError(c, "expired", next)
	}
	setOAuthCookie(c, "oauth_state", "", -1)
	setOAuthCookie(c, oauthVerifierCookie, "", -1)
	setOAuthCookie(c, oauthNextCookie, "", -1)

	if googleErr := c.QueryParam("error"); googleErr != "" {
		if googleErr == "access_denied" {
			return h.loginError(c, "cancelled", next)
		}
		slog.Warn("google sign-in returned an error", "google_error", truncate(googleErr, 64))
		return h.loginError(c, "failed", next)
	}
	code := c.QueryParam("code")
	if code == "" {
		return h.loginError(c, "expired", next)
	}

	_, tokens, err := h.usecase.GoogleLogin(c.Request().Context(), code, verifierCookie.Value)
	if err != nil {
		if errors.Is(err, ErrNotAllowed) {
			return h.loginError(c, "not_allowed", next)
		}
		if errors.Is(err, ErrEmailUnverified) {
			return h.loginError(c, "email_unverified", next)
		}
		return echo.NewHTTPError(http.StatusInternalServerError, "login failed").SetInternal(err)
	}

	h.setTokenCookies(c, tokens.AccessToken, tokens.RefreshToken)
	if next != "" {
		return c.Redirect(http.StatusTemporaryRedirect, h.frontendURL+next)
	}
	return c.Redirect(http.StatusTemporaryRedirect, h.frontendURL+"/auth/callback")
}

// loginError sends the browser back to the Sign in page with a fixed reason
// code and the page the sign-in was headed for.
func (h *Handler) loginError(c echo.Context, reason, next string) error {
	return c.Redirect(http.StatusTemporaryRedirect, loginURL(h.frontendURL, reason, next))
}

// LoginErrorHandler wraps the Echo error handler so any error left on the two
// Google sign-in routes (rate limit, timeout, panic, failed login) redirects
// to /login?error=failed instead of answering JSON to a browser navigation.
// Install it before Sentry's handler so Sentry, the outer layer, still sees
// the 5xx and its cause first. Every other route keeps the JSON answer.
func LoginErrorHandler(next echo.HTTPErrorHandler, frontendURL string) echo.HTTPErrorHandler {
	return func(err error, c echo.Context) {
		path := c.Path()
		isLogin := strings.HasSuffix(path, "/auth/google") || strings.HasSuffix(path, "/auth/google/callback")
		// Only a browser navigation (GET) is redirected; a 405 on POST stays as it is.
		if !isLogin || c.Request().Method != http.MethodGet || c.Response().Committed {
			next(err, c)
			return
		}
		code, cause := http.StatusInternalServerError, err
		var he *echo.HTTPError
		if errors.As(err, &he) {
			code = he.Code
			if he.Internal != nil {
				cause = he.Internal
			}
		}
		level := slog.LevelWarn
		if code >= http.StatusInternalServerError {
			level = slog.LevelError
		}
		slog.Log(c.Request().Context(), level, "google sign-in failed", "route", path, "status", code, "error", cause)
		// Keep the page to return to: still in the query on /auth/google (a 429
		// can come before the handler saves it), in the cookie on the callback.
		// The cookie is only read here; the Sign in page carries the page on.
		back := safeNext(c.QueryParam("next"))
		if strings.HasSuffix(path, "/callback") {
			back = nextFromCookie(c)
		}
		if rerr := c.Redirect(http.StatusTemporaryRedirect, loginURL(frontendURL, "failed", back)); rerr != nil {
			next(err, c)
		}
	}
}

func truncate(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}

// Logout clears auth cookies.
func (h *Handler) Logout(c echo.Context) error {
	if cookie, err := c.Cookie("refresh_token"); err == nil {
		if err := h.usecase.Logout(c.Request().Context(), cookie.Value); err != nil {
			c.Logger().Errorf("logout session revoke failed: %v", err)
		}
	}
	h.clearTokenCookies(c)
	return c.JSON(http.StatusOK, map[string]string{"message": "logged out"})
}

// Refresh validates the refresh token cookie and issues a new token pair.
func (h *Handler) Refresh(c echo.Context) error {
	cookie, err := c.Cookie("refresh_token")
	if err != nil || cookie.Value == "" {
		return echo.NewHTTPError(http.StatusUnauthorized, "missing refresh token")
	}

	tokens, err := h.usecase.RefreshTokens(c.Request().Context(), cookie.Value)
	if errors.Is(err, ErrRefreshRaced) {
		// Another tab refreshed with the same cookie a moment ago and its new
		// cookies are already set in this browser: keep them, don't log out.
		return c.JSON(http.StatusConflict, map[string]string{"message": "session already refreshed"})
	}
	if err != nil {
		h.clearTokenCookies(c)
		return echo.NewHTTPError(http.StatusUnauthorized, "invalid refresh token")
	}

	h.setTokenCookies(c, tokens.AccessToken, tokens.RefreshToken)
	return c.JSON(http.StatusOK, map[string]string{"message": "refreshed"})
}

// Me returns the authenticated user's profile.
func (h *Handler) Me(c echo.Context, userID string) error {

	usr, err := h.usecase.Me(c.Request().Context(), userID)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			return echo.NewHTTPError(http.StatusNotFound, "user not found")
		}
		return echo.NewHTTPError(http.StatusInternalServerError, "internal error")
	}

	return c.JSON(http.StatusOK, map[string]any{
		"id":         usr.ID,
		"email":      usr.Email,
		"name":       usr.Name,
		"avatar_url": usr.AvatarURL,
	})
}

func (h *Handler) setTokenCookies(c echo.Context, accessToken, refreshToken string) {
	// navisha.cloud and api.navisha.cloud (and localhost:3000/:8090) are the same
	// site, so SameSite=None is not needed. access_token is Lax: the frontend
	// proxy must still see it when a user opens a Navisha link from another site.
	// refresh_token is Strict: only our own fetch to /auth/refresh needs it.
	// Secure works on localhost over HTTP (browser exception).
	c.SetCookie(&http.Cookie{
		Name:     "access_token",
		Value:    accessToken,
		Path:     "/",
		Domain:   h.cookieDomain,
		MaxAge:   h.accessTTL,
		HttpOnly: true,
		Secure:   true,
		SameSite: tokenCookieSameSite["access_token"],
	})
	c.SetCookie(&http.Cookie{
		Name:     "refresh_token",
		Value:    refreshToken,
		Path:     "/",
		Domain:   h.cookieDomain,
		MaxAge:   h.refreshTTL,
		HttpOnly: true,
		Secure:   true,
		SameSite: tokenCookieSameSite["refresh_token"],
	})
}

// SameSite per auth cookie; see setTokenCookies.
var tokenCookieSameSite = map[string]http.SameSite{
	"access_token":  http.SameSiteLaxMode,
	"refresh_token": http.SameSiteStrictMode,
}

func (h *Handler) clearTokenCookies(c echo.Context) {
	for _, name := range []string{"access_token", "refresh_token"} {
		c.SetCookie(&http.Cookie{
			Name:     name,
			Value:    "",
			Path:     "/",
			Domain:   h.cookieDomain,
			Expires:  time.Unix(0, 0),
			MaxAge:   -1,
			HttpOnly: true,
			Secure:   true,
			SameSite: tokenCookieSameSite[name],
		})
	}
}

func randomState() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		// crypto/rand failure is extremely unlikely but if it occurs we must
		// not silently produce a weak state value — fail loudly instead.
		panic("randomState: crypto/rand unavailable: " + err.Error())
	}
	return base64.URLEncoding.EncodeToString(b)
}
