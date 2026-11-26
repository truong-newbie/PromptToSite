package httpapi

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"
)

func SignServicePayload(secret, timestamp, method, path string, body []byte) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(timestamp + "\n" + method + "\n" + path + "\n"))
	mac.Write(body)
	return hex.EncodeToString(mac.Sum(nil))
}

func VerifyServiceRequest(r *http.Request, body []byte, secret string) bool {
	if secret == "" {
		return true
	}
	tsStr := strings.TrimSpace(r.Header.Get("X-P2S-Timestamp"))
	sigHex := strings.TrimSpace(r.Header.Get("X-P2S-Service-Signature"))
	if tsStr == "" || sigHex == "" {
		return false
	}
	ts, err := strconv.ParseInt(tsStr, 10, 64)
	if err != nil {
		return false
	}
	if math.Abs(float64(time.Now().Unix()-ts)) > 60 {
		return false
	}
	expected := SignServicePayload(secret, tsStr, r.Method, r.URL.Path, body)
	sigBytes, err1 := hex.DecodeString(sigHex)
	expBytes, err2 := hex.DecodeString(expected)
	if err1 != nil || err2 != nil || len(sigBytes) != len(expBytes) {
		return false
	}
	return hmac.Equal(sigBytes, expBytes)
}

func VerifyBearerFallback(r *http.Request, secret string) bool {
	if secret == "" {
		return true
	}
	auth := r.Header.Get("Authorization")
	if strings.HasPrefix(auth, "Bearer ") {
		tok := strings.TrimSpace(strings.TrimPrefix(auth, "Bearer "))
		return hmac.Equal([]byte(tok), []byte(secret))
	}
	return false
}

func ServiceAuthError(w http.ResponseWriter) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusUnauthorized)
	_, _ = fmt.Fprint(w, `{"error":"Unauthorized service request"}`)
}
