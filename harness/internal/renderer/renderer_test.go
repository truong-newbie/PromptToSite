package renderer

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestGoldenParityWithTypeScript(t *testing.T) {
	fixturesDir := filepath.Join("..", "..", "..", "shared", "blocks", "fixtures")
	cases := []string{"spa-minimal", "xss-security"}

	for _, name := range cases {
		t.Run(name, func(t *testing.T) {
			inBytes, err := os.ReadFile(filepath.Join(fixturesDir, name+".json"))
			if err != nil {
				t.Fatalf("read fixture json: %v", err)
			}
			expBytes, err := os.ReadFile(filepath.Join(fixturesDir, name+".expected.html"))
			if err != nil {
				t.Fatalf("read expected html: %v", err)
			}

			var doc BlockDocumentV2
			if err := json.Unmarshal(inBytes, &doc); err != nil {
				t.Fatalf("unmarshal json: %v", err)
			}

			actual := strings.ReplaceAll(RenderBlockDocumentHTML(doc, RenderOptions{}), "\r\n", "\n")
			expected := strings.ReplaceAll(string(expBytes), "\r\n", "\n")

			if actual != expected {
				t.Fatalf("Go renderer output drifted from TypeScript fixture %s (len actual=%d, expected=%d)", name, len(actual), len(expected))
			}
		})
	}
}
