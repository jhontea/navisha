package user

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/jhontea/navisha/backend/internal/middleware"
	"github.com/labstack/echo/v4"
)

const testFrontendURL = "http://localhost:3000"
const testCookieDomain = "" // empty for localhost tests

func newHandler(mu *mockUsecase) *Handler {
	return NewHandler(mu, testFrontendURL, testCookieDomain, 3600, 604800)
}

// ---------- GoogleRedirect ----------

func TestGoogleRedirect_SetsStateCookieAndRedirects(t *testing.T) {
	mu := &mockUsecase{authURL: "https://accounts.google.com/x"}
	h := newHandler(mu)

	req := httptest.NewRequest(http.MethodGet, "/auth/google", nil)
	rec := httptest.NewRecorder()
	c := echo.New().NewContext(req, rec)

	if err := h.GoogleRedirect(c); err != nil {
		t.Fatalf("GoogleRedirect: %v", err)
	}

	if rec.Code != http.StatusTemporaryRedirect {
		t.Errorf("status = %d, want %d", rec.Code, http.StatusTemporaryRedirect)
	}
	loc := rec.Header().Get("Location")
	if !strings.HasPrefix(loc, "https://accounts.google.com/x?state=") {
		t.Errorf("Location = %q, want google URL with state", loc)
	}

	cookie := findCookie(rec.Result().Cookies(), "oauth_state")
	if cookie == nil {
		t.Fatal("oauth_state cookie not set")
	}
	if !cookie.HttpOnly {
		t.Error("oauth_state cookie should be HttpOnly")
	}
	if cookie.MaxAge != 600 {
		t.Errorf("oauth_state MaxAge = %d, want 600", cookie.MaxAge)
	}
	// State value should also appear in redirect URL.
	if !strings.Contains(loc, cookie.Value) {
		t.Error("state cookie value not present in redirect URL")
	}
}

// ---------- GoogleCallback ----------

func TestGoogleCallback_Success(t *testing.T) {
	mu := &mockUsecase{
		loginUser:   &User{ID: "u1"},
		loginTokens: &Tokens{AccessToken: "a", RefreshToken: "r"},
	}
	h := newHandler(mu)

	req := httptest.NewRequest(
		http.MethodGet,
		"/auth/google/callback?state=xyz&code=auth-code",
		nil,
	)
	req.AddCookie(&http.Cookie{Name: "oauth_state", Value: "xyz"})
	req.AddCookie(&http.Cookie{Name: "oauth_verifier", Value: "test-verifier"})
	rec := httptest.NewRecorder()
	c := echo.New().NewContext(req, rec)

	if err := h.GoogleCallback(c); err != nil {
		t.Fatalf("GoogleCallback: %v", err)
	}

	if rec.Code != http.StatusTemporaryRedirect {
		t.Errorf("status = %d, want %d", rec.Code, http.StatusTemporaryRedirect)
	}
	wantLoc := testFrontendURL + "/auth/callback"
	if rec.Header().Get("Location") != wantLoc {
		t.Errorf("Location = %q, want %q", rec.Header().Get("Location"), wantLoc)
	}
	if mu.loginCalls != 1 {
		t.Errorf("loginCalls = %d, want 1", mu.loginCalls)
	}
	if mu.loginCode != "auth-code" {
		t.Errorf("loginCode = %q, want auth-code", mu.loginCode)
	}

	cookies := rec.Result().Cookies()
	if access := findCookie(cookies, "access_token"); access == nil || access.Value != "a" {
		t.Errorf("access_token cookie = %+v, want value 'a'", access)
	}
	if refresh := findCookie(cookies, "refresh_token"); refresh == nil || refresh.Value != "r" {
		t.Errorf("refresh_token cookie = %+v, want value 'r'", refresh)
	}
	// State cookie should be cleared (MaxAge < 0).
	if state := findCookie(cookies, "oauth_state"); state == nil || state.MaxAge >= 0 {
		t.Errorf("oauth_state should be cleared, got %+v", state)
	}
}

func TestGoogleCallback_AuthCookiesUseConfiguredDomain(t *testing.T) {
	mu := &mockUsecase{
		loginUser:   &User{ID: "u1"},
		loginTokens: &Tokens{AccessToken: "a", RefreshToken: "r"},
	}
	h := NewHandler(mu, "https://navisha.cloud", ".navisha.cloud", 3600, 604800)
	req := httptest.NewRequest(http.MethodGet, "/auth/google/callback?state=xyz&code=c", nil)
	req.AddCookie(&http.Cookie{Name: "oauth_state", Value: "xyz"})
	req.AddCookie(&http.Cookie{Name: "oauth_verifier", Value: "test-verifier"})
	rec := httptest.NewRecorder()
	if err := h.GoogleCallback(echo.New().NewContext(req, rec)); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"access_token", "refresh_token"} {
		cookie := findCookie(rec.Result().Cookies(), name)
		if cookie == nil || cookie.Domain != "navisha.cloud" || !cookie.HttpOnly || !cookie.Secure {
			t.Fatalf("%s should use the configured shared domain, got %+v", name, cookie)
		}
	}
}

// callback runs GoogleCallback with the given query and oauth cookies
// (empty values are left out).
func callback(t *testing.T, mu *mockUsecase, query, state, verifier string) (*httptest.ResponseRecorder, error) {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/auth/google/callback?"+query, nil)
	if state != "" {
		req.AddCookie(&http.Cookie{Name: "oauth_state", Value: state})
	}
	if verifier != "" {
		req.AddCookie(&http.Cookie{Name: "oauth_verifier", Value: verifier})
	}
	rec := httptest.NewRecorder()
	return rec, newHandler(mu).GoogleCallback(echo.New().NewContext(req, rec))
}

func assertLoginRedirect(t *testing.T, rec *httptest.ResponseRecorder, err error, reason string) {
	t.Helper()
	if err != nil {
		t.Fatalf("err = %v, want redirect", err)
	}
	want := testFrontendURL + "/login?error=" + reason
	if rec.Code != http.StatusTemporaryRedirect || rec.Header().Get("Location") != want {
		t.Fatalf("got %d %q, want 307 %q", rec.Code, rec.Header().Get("Location"), want)
	}
}

func TestGoogleCallback_InvalidState(t *testing.T) {
	tests := []struct {
		name, query, state, verifier string
	}{
		{"missing cookie", "state=xyz&code=c", "", "v"},
		{"mismatch", "state=xyz&code=c", "abc", "v"},
		{"missing verifier", "state=xyz&code=c", "xyz", ""},
		{"bad state wins over cancel", "state=xyz&error=access_denied", "abc", "v"},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			mu := &mockUsecase{}
			rec, err := callback(t, mu, tc.query, tc.state, tc.verifier)
			assertLoginRedirect(t, rec, err, "expired")
			if mu.loginCalls != 0 {
				t.Errorf("loginCalls = %d, want 0 (state check failed first)", mu.loginCalls)
			}
			// Another tab may be mid sign-in: no cookie is touched or created.
			if cookies := rec.Result().Cookies(); len(cookies) != 0 {
				t.Errorf("cookies = %+v, want none", cookies)
			}
		})
	}
}

func TestGoogleCallback_EmptyStateNeverMatches(t *testing.T) {
	mu := &mockUsecase{}
	req := httptest.NewRequest(http.MethodGet, "/auth/google/callback?state=&code=c", nil)
	req.AddCookie(&http.Cookie{Name: "oauth_state", Value: ""})
	req.AddCookie(&http.Cookie{Name: "oauth_verifier", Value: "v"})
	rec := httptest.NewRecorder()
	err := newHandler(mu).GoogleCallback(echo.New().NewContext(req, rec))
	assertLoginRedirect(t, rec, err, "expired")
	if mu.loginCalls != 0 {
		t.Error("an empty state must not reach GoogleLogin")
	}
}

func assertOAuthCleared(t *testing.T, rec *httptest.ResponseRecorder) {
	t.Helper()
	cookies := rec.Result().Cookies()
	for _, name := range []string{"oauth_state", "oauth_verifier"} {
		if c := findCookie(cookies, name); c == nil || c.MaxAge >= 0 {
			t.Errorf("%s should be cleared, got %+v", name, c)
		}
	}
	for _, name := range []string{"access_token", "refresh_token"} {
		if c := findCookie(cookies, name); c != nil {
			t.Errorf("%s must not be set, got %+v", name, c)
		}
	}
}

func TestGoogleCallback_MissingCode(t *testing.T) {
	mu := &mockUsecase{}
	rec, err := callback(t, mu, "state=xyz", "xyz", "v")
	assertLoginRedirect(t, rec, err, "expired")
	assertOAuthCleared(t, rec)
	if mu.loginCalls != 0 {
		t.Error("loginCalls should be 0 without code")
	}
}

func TestGoogleCallback_Cancelled(t *testing.T) {
	mu := &mockUsecase{}
	rec, err := callback(t, mu, "state=xyz&error=access_denied", "xyz", "v")
	assertLoginRedirect(t, rec, err, "cancelled")
	assertOAuthCleared(t, rec)
	if mu.loginCalls != 0 {
		t.Error("GoogleLogin must not run after Cancel")
	}
}

func TestGoogleCallback_OtherGoogleError(t *testing.T) {
	mu := &mockUsecase{}
	rec, err := callback(t, mu, "state=xyz&error=server_error&error_description=%3Cb%3Eboom%3C%2Fb%3E&code=c", "xyz", "v")
	assertLoginRedirect(t, rec, err, "failed")
	assertOAuthCleared(t, rec)
	if mu.loginCalls != 0 {
		t.Error("GoogleLogin must not run when Google reported an error")
	}
}

func TestGoogleCallback_LoginFails(t *testing.T) {
	mu := &mockUsecase{loginErr: errors.New("oauth boom")}
	rec, err := callback(t, mu, "state=xyz&code=c", "xyz", "v")
	httpErr, ok := err.(*echo.HTTPError)
	if !ok || httpErr.Code != http.StatusInternalServerError {
		t.Fatalf("err = %v, want 500", err)
	}
	if httpErr.Internal == nil || httpErr.Internal.Error() != "oauth boom" {
		t.Errorf("Internal = %v, want the GoogleLogin cause", httpErr.Internal)
	}
	assertOAuthCleared(t, rec)
}

func TestGoogleCallback_NotAllowedAndUnverifiedUnchanged(t *testing.T) {
	for reason, loginErr := range map[string]error{"not_allowed": ErrNotAllowed, "email_unverified": ErrEmailUnverified} {
		rec, err := callback(t, &mockUsecase{loginErr: loginErr}, "state=xyz&code=c", "xyz", "v")
		assertLoginRedirect(t, rec, err, reason)
	}
}

// loginServer mirrors newServer: the login error handler is installed first,
// then a stand-in for Sentry's handler wraps it, and /api/v1 gets a
// group middleware that can answer 429 before any handler runs.
func loginServer(mu *mockUsecase, captured *[]error) *echo.Echo {
	e := echo.New()
	e.HTTPErrorHandler = LoginErrorHandler(e.HTTPErrorHandler, testFrontendURL)
	inner := e.HTTPErrorHandler
	e.HTTPErrorHandler = func(err error, c echo.Context) {
		code := http.StatusInternalServerError
		cause := err
		var he *echo.HTTPError
		if errors.As(err, &he) {
			code = he.Code
			if he.Internal != nil {
				cause = he.Internal
			}
		}
		if code >= http.StatusInternalServerError {
			*captured = append(*captured, cause)
		}
		inner(err, c)
	}
	api := e.Group("/api/v1")
	api.Use(func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c echo.Context) error {
			if c.Request().Header.Get("X-Limit") != "" {
				return echo.NewHTTPError(http.StatusTooManyRequests, "rate limit exceeded")
			}
			return next(c)
		}
	})
	newHandler(mu).RegisterRoutes(api, func(next echo.HandlerFunc) echo.HandlerFunc { return next })
	return e
}

func serve(e *echo.Echo, target string, limited bool, cookies ...*http.Cookie) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodGet, target, nil)
	if limited {
		req.Header.Set("X-Limit", "1")
	}
	for _, c := range cookies {
		req.AddCookie(c)
	}
	rec := httptest.NewRecorder()
	e.ServeHTTP(rec, req)
	return rec
}

func TestLoginErrorHandler_RateLimitedLoginRoutesRedirect(t *testing.T) {
	var captured []error
	e := loginServer(&mockUsecase{}, &captured)
	for _, target := range []string{"/api/v1/auth/google", "/api/v1/auth/google/callback?state=x&code=c"} {
		rec := serve(e, target, true)
		if rec.Code != http.StatusTemporaryRedirect || rec.Header().Get("Location") != testFrontendURL+"/login?error=failed" {
			t.Errorf("%s: got %d %q, want redirect to failed", target, rec.Code, rec.Header().Get("Location"))
		}
	}
	if len(captured) != 0 {
		t.Errorf("429 must not reach Sentry, got %v", captured)
	}
}

func TestLoginErrorHandler_OtherRoutesKeepJSON(t *testing.T) {
	var captured []error
	e := loginServer(&mockUsecase{}, &captured)
	rec := serve(e, "/api/v1/auth/me", true)
	if rec.Code != http.StatusTooManyRequests || !strings.Contains(rec.Body.String(), "rate limit exceeded") {
		t.Errorf("got %d %q, want 429 JSON", rec.Code, rec.Body.String())
	}
	// A non-GET on a login path is not a browser navigation: keep the error.
	req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/google", nil)
	rec = httptest.NewRecorder()
	e.ServeHTTP(rec, req)
	if rec.Code < 400 || rec.Header().Get("Location") != "" {
		t.Errorf("POST got %d %q, want an error without redirect", rec.Code, rec.Header().Get("Location"))
	}
}

func TestLoginErrorHandler_LoginFailureReachesSentryThenRedirects(t *testing.T) {
	var captured []error
	e := loginServer(&mockUsecase{loginErr: errors.New("oauth boom")}, &captured)
	rec := serve(e, "/api/v1/auth/google/callback?state=xyz&code=c", false,
		&http.Cookie{Name: "oauth_state", Value: "xyz"}, &http.Cookie{Name: "oauth_verifier", Value: "v"})
	if rec.Code != http.StatusTemporaryRedirect || rec.Header().Get("Location") != testFrontendURL+"/login?error=failed" {
		t.Fatalf("got %d %q, want redirect to failed", rec.Code, rec.Header().Get("Location"))
	}
	if len(captured) != 1 || captured[0].Error() != "oauth boom" {
		t.Errorf("Sentry captured %v, want the GoogleLogin cause", captured)
	}
	assertOAuthCleared(t, rec)
}

func TestLoginErrorHandler_SuccessUnchanged(t *testing.T) {
	var captured []error
	e := loginServer(&mockUsecase{loginUser: &User{ID: "u1"}, loginTokens: &Tokens{AccessToken: "a", RefreshToken: "r"}}, &captured)
	rec := serve(e, "/api/v1/auth/google/callback?state=xyz&code=c", false,
		&http.Cookie{Name: "oauth_state", Value: "xyz"}, &http.Cookie{Name: "oauth_verifier", Value: "v"})
	if rec.Code != http.StatusTemporaryRedirect || rec.Header().Get("Location") != testFrontendURL+"/auth/callback" {
		t.Fatalf("got %d %q, want redirect to /auth/callback", rec.Code, rec.Header().Get("Location"))
	}
	if findCookie(rec.Result().Cookies(), "access_token") == nil {
		t.Error("access_token should be set")
	}
}

func TestLoginErrorHandler_CommittedResponseUntouched(t *testing.T) {
	var captured []error
	e := loginServer(&mockUsecase{}, &captured)
	// Same path suffix check, but a committed response must not be rewritten.
	e.GET("/x/auth/google", func(c echo.Context) error {
		_ = c.String(http.StatusOK, "partial")
		return errors.New("late failure")
	})
	rec := serve(e, "/x/auth/google", false)
	if rec.Code != http.StatusOK || rec.Body.String() != "partial" || rec.Header().Get("Location") != "" {
		t.Errorf("got %d %q %q, want the committed 200 untouched", rec.Code, rec.Body.String(), rec.Header().Get("Location"))
	}
}

// ---------- Return to the page after signing in (oauth_next) ----------

const budgetAdd = "/trips/1/budget?add&x=1#day-2"

func nextCookie(next string) *http.Cookie {
	return &http.Cookie{Name: oauthNextCookie, Value: url.QueryEscape(next)}
}

func redirectTo(t *testing.T, target string, cookies ...*http.Cookie) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, target, nil)
	for _, c := range cookies {
		req.AddCookie(c)
	}
	rec := httptest.NewRecorder()
	if err := newHandler(&mockUsecase{authURL: "https://accounts.google.com/x"}).GoogleRedirect(echo.New().NewContext(req, rec)); err != nil {
		t.Fatal(err)
	}
	return rec
}

func TestGoogleRedirect_SavesNext(t *testing.T) {
	rec := redirectTo(t, "/auth/google?next="+url.QueryEscape(budgetAdd))
	c := findCookie(rec.Result().Cookies(), oauthNextCookie)
	if c == nil || c.MaxAge != 3600 || !c.HttpOnly {
		t.Fatalf("oauth_next = %+v, want HttpOnly with MaxAge 3600", c)
	}
	if got, _ := url.QueryUnescape(c.Value); got != budgetAdd {
		t.Errorf("oauth_next = %q, want %q", got, budgetAdd)
	}
}

func TestGoogleRedirect_ClearsOldNextWithoutAUsableOne(t *testing.T) {
	// Sign out, then sign in again: the page left by an abandoned sign-in must go.
	for _, target := range []string{"/auth/google", "/auth/google?next=https%3A%2F%2Fevil.com", "/auth/google?next=%2Ftrips"} {
		rec := redirectTo(t, target, nextCookie("/trips/9/map"))
		if c := findCookie(rec.Result().Cookies(), oauthNextCookie); c == nil || c.MaxAge >= 0 {
			t.Errorf("%s: oauth_next should be cleared, got %+v", target, c)
		}
	}
}

func TestSafeNext(t *testing.T) {
	for _, ok := range []string{"/trips/1/budget?add", budgetAdd, "/trips?sort=new", "/trips/1/notes?q=caf%C3%A9"} {
		if safeNext(ok) != ok {
			t.Errorf("safeNext(%q) = %q, want it kept", ok, safeNext(ok))
		}
	}
	for _, bad := range []string{
		"", "trips/1", ".evil.com", "https://evil.com", "//evil.com", `/\evil.com`, `/trips\x`,
		"/\t/evil.com", "/trips\r\nSet-Cookie: x=1", "/trips 1", "/café", "/" + strings.Repeat("a", 512),
		"/", "/trips", "/login", "/login?next=/trips/1", "/auth/callback", "/auth/callback#x",
	} {
		if got := safeNext(bad); got != "" {
			t.Errorf("safeNext(%q) = %q, want empty", bad, got)
		}
	}
}

func callbackWithNext(t *testing.T, mu *mockUsecase, query, state string, next *http.Cookie) (*httptest.ResponseRecorder, error) {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/auth/google/callback?"+query, nil)
	req.AddCookie(&http.Cookie{Name: "oauth_state", Value: state})
	req.AddCookie(&http.Cookie{Name: "oauth_verifier", Value: "v"})
	req.AddCookie(next)
	rec := httptest.NewRecorder()
	return rec, newHandler(mu).GoogleCallback(echo.New().NewContext(req, rec))
}

func TestGoogleCallback_SuccessGoesToNext(t *testing.T) {
	mu := &mockUsecase{loginUser: &User{ID: "u1"}, loginTokens: &Tokens{AccessToken: "a", RefreshToken: "r"}}
	rec, err := callbackWithNext(t, mu, "state=xyz&code=c", "xyz", nextCookie(budgetAdd))
	if err != nil {
		t.Fatal(err)
	}
	if loc := rec.Header().Get("Location"); loc != testFrontendURL+budgetAdd {
		t.Errorf("Location = %q, want %q", loc, testFrontendURL+budgetAdd)
	}
	if c := findCookie(rec.Result().Cookies(), oauthNextCookie); c == nil || c.MaxAge >= 0 {
		t.Errorf("oauth_next should be cleared, got %+v", c)
	}
}

func TestGoogleCallback_UnsafeNextCookieIgnored(t *testing.T) {
	mu := &mockUsecase{loginUser: &User{ID: "u1"}, loginTokens: &Tokens{AccessToken: "a", RefreshToken: "r"}}
	for _, bad := range []*http.Cookie{nextCookie("//evil.com"), nextCookie(".evil.com"), {Name: oauthNextCookie, Value: "%zz"}} {
		rec, err := callbackWithNext(t, mu, "state=xyz&code=c", "xyz", bad)
		if err != nil {
			t.Fatal(err)
		}
		if loc := rec.Header().Get("Location"); loc != testFrontendURL+"/auth/callback" {
			t.Errorf("cookie %q: Location = %q, want /auth/callback", bad.Value, loc)
		}
	}
	// A dot segment only reaches the frontend's own host; the browser stays on the site.
	rec, _ := callbackWithNext(t, mu, "state=xyz&code=c", "xyz", nextCookie("/.//evil.com"))
	if loc := rec.Header().Get("Location"); !strings.HasPrefix(loc, testFrontendURL+"/") {
		t.Errorf("Location = %q, want it under the frontend URL", loc)
	}
}

func TestGoogleCallback_FailuresCarryNext(t *testing.T) {
	want := func(reason string) string {
		return testFrontendURL + "/login?error=" + reason + "&next=" + url.QueryEscape(budgetAdd)
	}
	cases := []struct {
		name, query, state, reason string
		loginErr                   error
		cleared                    bool
	}{
		{"cancelled", "state=xyz&error=access_denied", "xyz", "cancelled", nil, true},
		{"google error", "state=xyz&error=server_error", "xyz", "failed", nil, true},
		{"no code", "state=xyz", "xyz", "expired", nil, true},
		{"not allowed", "state=xyz&code=c", "xyz", "not_allowed", ErrNotAllowed, true},
		{"unverified", "state=xyz&code=c", "xyz", "email_unverified", ErrEmailUnverified, true},
		// Another tab may be signing in: the cookie is left alone.
		{"state mismatch", "state=xyz&code=c", "abc", "expired", nil, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec, err := callbackWithNext(t, &mockUsecase{loginErr: tc.loginErr}, tc.query, tc.state, nextCookie(budgetAdd))
			if err != nil {
				t.Fatal(err)
			}
			if loc := rec.Header().Get("Location"); loc != want(tc.reason) {
				t.Errorf("Location = %q, want %q", loc, want(tc.reason))
			}
			c := findCookie(rec.Result().Cookies(), oauthNextCookie)
			if tc.cleared && (c == nil || c.MaxAge >= 0) {
				t.Errorf("oauth_next should be cleared, got %+v", c)
			}
			if !tc.cleared && c != nil {
				t.Errorf("oauth_next must not be touched, got %+v", c)
			}
		})
	}
}

func TestLoginErrorHandler_CarriesNext(t *testing.T) {
	want := testFrontendURL + "/login?error=failed&next=" + url.QueryEscape(budgetAdd)
	var captured []error
	e := loginServer(&mockUsecase{loginErr: errors.New("oauth boom")}, &captured)
	cases := []struct {
		name string
		rec  *httptest.ResponseRecorder
	}{
		{"429 on /auth/google (next in the query)", serve(e, "/api/v1/auth/google?next="+url.QueryEscape(budgetAdd), true)},
		{"429 on the callback (next in the cookie)", serve(e, "/api/v1/auth/google/callback?state=x&code=c", true, nextCookie(budgetAdd))},
		{"500 on the callback", serve(e, "/api/v1/auth/google/callback?state=xyz&code=c", false,
			&http.Cookie{Name: "oauth_state", Value: "xyz"}, &http.Cookie{Name: "oauth_verifier", Value: "v"}, nextCookie(budgetAdd))},
	}
	for _, tc := range cases {
		if loc := tc.rec.Header().Get("Location"); tc.rec.Code != http.StatusTemporaryRedirect || loc != want {
			t.Errorf("%s: got %d %q, want %q", tc.name, tc.rec.Code, loc, want)
		}
	}
	// A 429 only reads the cookie; it is left for the next attempt.
	if c := findCookie(cases[1].rec.Result().Cookies(), oauthNextCookie); c != nil {
		t.Errorf("429 must not touch oauth_next, got %+v", c)
	}
	// An unsafe next in the query is dropped.
	rec := serve(e, "/api/v1/auth/google?next=%2F%2Fevil.com", true)
	if loc := rec.Header().Get("Location"); loc != testFrontendURL+"/login?error=failed" {
		t.Errorf("Location = %q, want no next", loc)
	}
}

// ---------- Logout ----------

func TestLogout_ClearsCookies(t *testing.T) {
	h := newHandler(&mockUsecase{})

	req := httptest.NewRequest(http.MethodPost, "/auth/logout", nil)
	rec := httptest.NewRecorder()
	c := echo.New().NewContext(req, rec)

	if err := h.Logout(c); err != nil {
		t.Fatalf("Logout: %v", err)
	}
	if rec.Code != http.StatusOK {
		t.Errorf("status = %d, want 200", rec.Code)
	}

	cookies := rec.Result().Cookies()
	for _, name := range []string{"access_token", "refresh_token"} {
		c := findCookie(cookies, name)
		if c == nil {
			t.Errorf("%s cookie not set on logout", name)
			continue
		}
		if c.MaxAge >= 0 {
			t.Errorf("%s cookie MaxAge = %d, want < 0", name, c.MaxAge)
		}
	}
}

// ---------- Refresh ----------

func TestRefresh_Success(t *testing.T) {
	mu := &mockUsecase{refreshResult: &Tokens{AccessToken: "a2", RefreshToken: "r2"}}
	h := newHandler(mu)

	req := httptest.NewRequest(http.MethodPost, "/auth/refresh", nil)
	req.AddCookie(&http.Cookie{Name: "refresh_token", Value: "old-r"})
	rec := httptest.NewRecorder()
	c := echo.New().NewContext(req, rec)

	if err := h.Refresh(c); err != nil {
		t.Fatalf("Refresh: %v", err)
	}
	if rec.Code != http.StatusOK {
		t.Errorf("status = %d, want 200", rec.Code)
	}
	if mu.refreshToken != "old-r" {
		t.Errorf("refreshToken passed = %q, want 'old-r'", mu.refreshToken)
	}
	cookies := rec.Result().Cookies()
	if a := findCookie(cookies, "access_token"); a == nil || a.Value != "a2" {
		t.Errorf("access_token = %+v, want value a2", a)
	}
	if r := findCookie(cookies, "refresh_token"); r == nil || r.Value != "r2" {
		t.Errorf("refresh_token = %+v, want value r2", r)
	}
}

func TestRefresh_MissingCookie(t *testing.T) {
	h := newHandler(&mockUsecase{})

	req := httptest.NewRequest(http.MethodPost, "/auth/refresh", nil)
	rec := httptest.NewRecorder()
	c := echo.New().NewContext(req, rec)

	err := h.Refresh(c)
	httpErr, ok := err.(*echo.HTTPError)
	if !ok || httpErr.Code != http.StatusUnauthorized {
		t.Fatalf("err = %v, want 401", err)
	}
}

func TestRefresh_InvalidToken(t *testing.T) {
	mu := &mockUsecase{refreshErr: errors.New("invalid")}
	h := newHandler(mu)

	req := httptest.NewRequest(http.MethodPost, "/auth/refresh", nil)
	req.AddCookie(&http.Cookie{Name: "refresh_token", Value: "bad"})
	rec := httptest.NewRecorder()
	c := echo.New().NewContext(req, rec)

	err := h.Refresh(c)
	httpErr, ok := err.(*echo.HTTPError)
	if !ok || httpErr.Code != http.StatusUnauthorized {
		t.Fatalf("err = %v, want 401", err)
	}
	// Invalid refresh should clear cookies so client knows to re-login.
	cookies := rec.Result().Cookies()
	for _, name := range []string{"access_token", "refresh_token"} {
		c := findCookie(cookies, name)
		if c == nil || c.MaxAge >= 0 {
			t.Errorf("%s should be cleared, got %+v", name, c)
		}
	}
}

// ---------- Me ----------

func TestMe_Success(t *testing.T) {
	mu := &mockUsecase{
		meUser: &User{ID: "u1", Email: "a@b.com", Name: "Ahmad", AvatarURL: "https://pic"},
	}
	h := newHandler(mu)

	req := httptest.NewRequest(http.MethodGet, "/auth/me", nil)
	rec := httptest.NewRecorder()
	c := echo.New().NewContext(req, rec)
	c.Set(middleware.UserIDKey, "u1")

	if err := middleware.WithUser(h.Me)(c); err != nil {
		t.Fatalf("Me: %v", err)
	}
	if rec.Code != http.StatusOK {
		t.Errorf("status = %d, want 200", rec.Code)
	}
	if mu.meID != "u1" {
		t.Errorf("usecase Me called with %q, want u1", mu.meID)
	}

	var body map[string]any
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if body["id"] != "u1" || body["email"] != "a@b.com" || body["name"] != "Ahmad" {
		t.Errorf("body = %+v", body)
	}
}

func TestMe_NotFound(t *testing.T) {
	mu := &mockUsecase{meErr: ErrNotFound}
	h := newHandler(mu)

	req := httptest.NewRequest(http.MethodGet, "/auth/me", nil)
	rec := httptest.NewRecorder()
	c := echo.New().NewContext(req, rec)
	c.Set(middleware.UserIDKey, "missing")

	err := middleware.WithUser(h.Me)(c)
	httpErr, ok := err.(*echo.HTTPError)
	if !ok || httpErr.Code != http.StatusNotFound {
		t.Fatalf("err = %v, want 404", err)
	}
}

func TestMe_OtherError(t *testing.T) {
	mu := &mockUsecase{meErr: errors.New("db down")}
	h := newHandler(mu)

	req := httptest.NewRequest(http.MethodGet, "/auth/me", nil)
	rec := httptest.NewRecorder()
	c := echo.New().NewContext(req, rec)
	c.Set(middleware.UserIDKey, "u1")

	err := middleware.WithUser(h.Me)(c)
	httpErr, ok := err.(*echo.HTTPError)
	if !ok || httpErr.Code != http.StatusInternalServerError {
		t.Fatalf("err = %v, want 500", err)
	}
}

// ---------- helpers ----------

func findCookie(cookies []*http.Cookie, name string) *http.Cookie {
	for _, c := range cookies {
		if c.Name == name {
			return c
		}
	}
	return nil
}

// Two tabs refreshing with the same cookie: the loser gets 409 and must keep
// the cookies the winner just set, instead of logging the browser out.
func TestRefresh_RacedKeepsCookies(t *testing.T) {
	h := newHandler(&mockUsecase{refreshErr: ErrRefreshRaced})

	req := httptest.NewRequest(http.MethodPost, "/auth/refresh", nil)
	req.AddCookie(&http.Cookie{Name: "refresh_token", Value: "just-rotated"})
	rec := httptest.NewRecorder()

	if err := h.Refresh(echo.New().NewContext(req, rec)); err != nil {
		t.Fatalf("Refresh: %v", err)
	}
	if rec.Code != http.StatusConflict {
		t.Errorf("status = %d, want 409", rec.Code)
	}
	if cookies := rec.Result().Cookies(); len(cookies) != 0 {
		t.Errorf("a raced refresh must not touch cookies, got %+v", cookies)
	}
}

// Same-site cookies: the frontend proxy needs access_token on links opened
// from other sites (Lax); only our own fetch needs refresh_token (Strict);
// Google's redirect back is a top-level GET, so oauth_state can be Lax.
func TestAuthCookies_SameSite(t *testing.T) {
	mu := &mockUsecase{
		loginUser:   &User{ID: "u1"},
		loginTokens: &Tokens{AccessToken: "a", RefreshToken: "r"},
	}
	h := NewHandler(mu, "https://navisha.cloud", ".navisha.cloud", 3600, 604800)

	rec := httptest.NewRecorder()
	if err := h.GoogleRedirect(echo.New().NewContext(httptest.NewRequest(http.MethodGet, "/auth/google", nil), rec)); err != nil {
		t.Fatal(err)
	}
	if state := findCookie(rec.Result().Cookies(), "oauth_state"); state == nil || state.SameSite != http.SameSiteLaxMode || !state.Secure {
		t.Errorf("oauth_state = %+v, want Lax and Secure", state)
	}

	req := httptest.NewRequest(http.MethodGet, "/auth/google/callback?state=xyz&code=c", nil)
	req.AddCookie(&http.Cookie{Name: "oauth_state", Value: "xyz"})
	req.AddCookie(&http.Cookie{Name: "oauth_verifier", Value: "test-verifier"})
	rec = httptest.NewRecorder()
	if err := h.GoogleCallback(echo.New().NewContext(req, rec)); err != nil {
		t.Fatal(err)
	}
	cookies := rec.Result().Cookies()
	want := map[string]http.SameSite{
		"access_token":  http.SameSiteLaxMode,
		"refresh_token": http.SameSiteStrictMode,
		"oauth_state":   http.SameSiteLaxMode,
	}
	for name, sameSite := range want {
		cookie := findCookie(cookies, name)
		if cookie == nil || cookie.SameSite != sameSite || !cookie.Secure {
			t.Errorf("%s = %+v, want SameSite %v and Secure", name, cookie, sameSite)
		}
	}
}

// PKCE: the redirect stores a verifier in an HttpOnly Lax cookie and hands it
// to the usecase; the callback requires it and passes it to the exchange.
func TestGoogleOAuth_PKCE(t *testing.T) {
	mu := &mockUsecase{loginUser: &User{ID: "u1"}, loginTokens: &Tokens{AccessToken: "a", RefreshToken: "r"}}
	h := newHandler(mu)

	rec := httptest.NewRecorder()
	if err := h.GoogleRedirect(echo.New().NewContext(httptest.NewRequest(http.MethodGet, "/auth/google", nil), rec)); err != nil {
		t.Fatal(err)
	}
	verifier := findCookie(rec.Result().Cookies(), "oauth_verifier")
	if verifier == nil || verifier.Value == "" || !verifier.HttpOnly || !verifier.Secure ||
		verifier.SameSite != http.SameSiteLaxMode || verifier.MaxAge != 600 {
		t.Fatalf("oauth_verifier = %+v, want HttpOnly, Secure, Lax, 600s", verifier)
	}
	if mu.authVerifier != verifier.Value {
		t.Errorf("GoogleAuthURL got verifier %q, cookie has %q", mu.authVerifier, verifier.Value)
	}

	req := httptest.NewRequest(http.MethodGet, "/auth/google/callback?state=xyz&code=c", nil)
	req.AddCookie(&http.Cookie{Name: "oauth_state", Value: "xyz"})
	req.AddCookie(&http.Cookie{Name: "oauth_verifier", Value: verifier.Value})
	rec = httptest.NewRecorder()
	if err := h.GoogleCallback(echo.New().NewContext(req, rec)); err != nil {
		t.Fatal(err)
	}
	if mu.loginVerifier != verifier.Value {
		t.Errorf("GoogleLogin got verifier %q, want %q", mu.loginVerifier, verifier.Value)
	}
	if cleared := findCookie(rec.Result().Cookies(), "oauth_verifier"); cleared == nil || cleared.MaxAge >= 0 {
		t.Errorf("oauth_verifier should be cleared after the callback, got %+v", cleared)
	}
}
