package renderer

import (
	"encoding/json"
	"fmt"
	"math"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"
)

type BlockItem struct {
	ID      string         `json:"id"`
	Type    string         `json:"type"`
	Variant string         `json:"variant"`
	Visible bool           `json:"visible"`
	Props   map[string]any `json:"props"`
}

type BlockTheme struct {
	BrandName         string `json:"brandName"`
	PrimaryColorHex   string `json:"primaryColorHex"`
	AccentColorHex    string `json:"accentColorHex"`
	FontFamily        string `json:"fontFamily,omitempty"`
	HidePlatformBadge bool   `json:"hidePlatformBadge,omitempty"`
}

type BlockDocumentV2 struct {
	SchemaVersion int         `json:"schemaVersion"`
	Theme         BlockTheme  `json:"theme"`
	Blocks        []BlockItem `json:"blocks"`
}

type RenderOptions struct {
	EditMode          bool
	LeadEndpoint      string
	PrivacyURL        string
	HidePlatformBadge *bool
}

var (
	shellTemplate  = loadShellTemplate()
	blockTemplates = loadBlockTemplates()

	eachRe   = regexp.MustCompile(`\{\{#each\s+([\w.]+)\}\}([\s\S]*?)\{\{\/each\}\}`)
	ifOpenRe = regexp.MustCompile(`\{\{#if\s+([\w.]+)\}\}`)
	rawRe    = regexp.MustCompile(`\{\{\{([\w.]+)\}\}\}`)
	varRe    = regexp.MustCompile(`\{\{((?:tel|url|stars|initial):)?([\w.@]+)\}\}`)
	safeAnchorRe = regexp.MustCompile(`^#[a-zA-Z0-9_-]*$`)
	safeDataImgRe = regexp.MustCompile(`(?i)^data:image\/(jpeg|png|webp);base64,`)
	nonTelRe      = regexp.MustCompile(`[^\d+]`)
)

func EscapeHTML(value any) string {
	s := toString(value)
	s = strings.ReplaceAll(s, "&", "&amp;")
	s = strings.ReplaceAll(s, "<", "&lt;")
	s = strings.ReplaceAll(s, ">", "&gt;")
	s = strings.ReplaceAll(s, `"`, "&quot;")
	s = strings.ReplaceAll(s, "'", "&#39;")
	return s
}

func toString(v any) string {
	if v == nil {
		return ""
	}
	switch x := v.(type) {
	case string:
		return x
	case float64:
		if x == math.Trunc(x) {
			return strconv.FormatInt(int64(x), 10)
		}
		return strconv.FormatFloat(x, 'f', -1, 64)
	case int:
		return strconv.Itoa(x)
	case int64:
		return strconv.FormatInt(x, 10)
	case bool:
		if x {
			return "true"
		}
		return "false"
	default:
		return fmt.Sprintf("%v", v)
	}
}

func telHref(v any) string {
	return nonTelRe.ReplaceAllString(toString(v), "")
}

func safeURL(v any) string {
	s := strings.TrimSpace(toString(v))
	lower := strings.ToLower(s)
	if strings.HasPrefix(lower, "https://") ||
		strings.HasPrefix(lower, "/uploads/") ||
		strings.HasPrefix(lower, "/s/") ||
		safeAnchorRe.MatchString(s) ||
		safeDataImgRe.MatchString(s) {
		return s
	}
	return "#"
}

func starsStr(v any) string {
	n := 5
	switch x := v.(type) {
	case float64:
		n = int(math.Round(x))
	case int:
		n = x
	case string:
		if parsed, err := strconv.ParseFloat(x, 64); err == nil {
			n = int(math.Round(parsed))
		}
	}
	if n < 1 {
		n = 1
	}
	if n > 5 {
		n = 5
	}
	return strings.Repeat("★", n) + strings.Repeat("☆", 5-n)
}

func initialStr(v any) string {
	s := strings.TrimSpace(toString(v))
	if s == "" {
		return "P"
	}
	r, _ := utf8.DecodeRuneInString(s)
	if r == utf8.RuneError {
		return "P"
	}
	return string(r)
}

func jsLiteral(v any) string {
	b, _ := json.Marshal(v)
	s := string(b)
	s = strings.ReplaceAll(s, "<", `\u003c`)
	s = strings.ReplaceAll(s, "|", "")
	return s
}

func resolvePath(ctx map[string]any, pathStr string) any {
	if pathStr == "@index" {
		return ctx["@index"]
	}
	parts := strings.Split(pathStr, ".")
	var cur any = ctx
	for _, p := range parts {
		if cur == nil {
			return nil
		}
		m, ok := cur.(map[string]any)
		if !ok {
			return nil
		}
		cur = m[p]
	}
	return cur
}

func isTruthy(val any) bool {
	if val == nil {
		return false
	}
	switch x := val.(type) {
	case bool:
		return x
	case string:
		return x != ""
	case float64:
		return x != 0
	case int:
		return x != 0
	case []any:
		return len(x) > 0
	default:
		return true
	}
}

func renderIfBlocks(tpl string, ctx map[string]any) string {
	out := tpl
	for pass := 0; pass < 5; pass++ {
		changed := false
		// Tìm {{#if ...}} ở lớp trong cùng (không chứa {{#if bên trong trước {{/if}})
		var b strings.Builder
		pos := 0
		for {
			loc := ifOpenRe.FindStringSubmatchIndex(out[pos:])
			if loc == nil {
				b.WriteString(out[pos:])
				break
			}
			openStart := pos + loc[0]
			openEnd := pos + loc[1]
			pathStr := out[pos+loc[2] : pos+loc[3]]

			closeIdx := strings.Index(out[openEnd:], "{{/if}}")
			if closeIdx == -1 {
				b.WriteString(out[pos:])
				break
			}
			body := out[openEnd : openEnd+closeIdx]
			if strings.Contains(body, "{{#if ") {
				// Có if lồng bên trong: ghi tới openEnd rồi tiếp tục tìm lớp trong cùng
				b.WriteString(out[pos:openEnd])
				pos = openEnd
				continue
			}

			changed = true
			b.WriteString(out[pos:openStart])
			parts := strings.SplitN(body, "{{else}}", 2)
			thenPart := parts[0]
			elsePart := ""
			if len(parts) == 2 {
				elsePart = parts[1]
			}
			if isTruthy(resolvePath(ctx, pathStr)) {
				b.WriteString(thenPart)
			} else {
				b.WriteString(elsePart)
			}
			pos = openEnd + closeIdx + len("{{/if}}")
		}
		out = b.String()
		if !changed {
			break
		}
	}
	return out
}

func RenderTemplateString(tpl string, ctx map[string]any) string {
	// 1. {{#each path}}...{{/each}}
	out := eachRe.ReplaceAllStringFunc(tpl, func(m string) string {
		sub := eachRe.FindStringSubmatch(m)
		if len(sub) < 3 {
			return ""
		}
		arrRaw := resolvePath(ctx, sub[1])
		arr, ok := arrRaw.([]any)
		if !ok {
			return ""
		}
		var sb strings.Builder
		for idx, item := range arr {
			childCtx := make(map[string]any, len(ctx)+2)
			for k, v := range ctx {
				childCtx[k] = v
			}
			childCtx["item"] = item
			childCtx["@index"] = idx
			sb.WriteString(RenderTemplateString(sub[2], childCtx))
		}
		return sb.String()
	})

	// 2. {{#if path}}...{{else}}...{{/if}}
	out = renderIfBlocks(out, ctx)

	// 3. {{{raw}}}
	out = rawRe.ReplaceAllStringFunc(out, func(m string) string {
		sub := rawRe.FindStringSubmatch(m)
		if len(sub) < 2 {
			return ""
		}
		return toString(resolvePath(ctx, sub[1]))
	})

	// 4. {{helper:path}} & {{path}}
	out = varRe.ReplaceAllStringFunc(out, func(m string) string {
		sub := varRe.FindStringSubmatch(m)
		if len(sub) < 3 {
			return ""
		}
		prefix, pathStr := sub[1], sub[2]
		val := resolvePath(ctx, pathStr)
		switch prefix {
		case "tel:":
			return EscapeHTML(telHref(val))
		case "url:":
			return EscapeHTML(safeURL(val))
		case "stars:":
			return EscapeHTML(starsStr(val))
		case "initial:":
			return EscapeHTML(initialStr(val))
		default:
			return EscapeHTML(val)
		}
	})

	return out
}

func RenderSingleBlockHTML(block BlockItem, doc BlockDocumentV2, opts RenderOptions) string {
	if !block.Visible {
		return ""
	}
	variants, ok := blockTemplates[block.Type]
	if !ok || len(variants) == 0 {
		return ""
	}
	tpl, ok := variants[block.Variant]
	if !ok {
		for _, v := range variants {
			tpl = v
			break
		}
	}
	showPlatformBadge := !doc.Theme.HidePlatformBadge
	if opts.HidePlatformBadge != nil {
		showPlatformBadge = !*opts.HidePlatformBadge
	}
	ce := "false"
	if opts.EditMode {
		ce = "true"
	}
	privacyURL := opts.PrivacyURL
	if privacyURL == "" {
		privacyURL = "#orderSection"
	}

	props := block.Props
	if props == nil {
		props = map[string]any{}
	}

	return RenderTemplateString(tpl, map[string]any{
		"block": map[string]any{"id": block.ID, "type": block.Type, "variant": block.Variant},
		"props": props,
		"theme": map[string]any{
			"brandName":         doc.Theme.BrandName,
			"primaryColorHex":   doc.Theme.PrimaryColorHex,
			"accentColorHex":    doc.Theme.AccentColorHex,
			"brandInitial":      initialStr(doc.Theme.BrandName),
			"showPlatformBadge": showPlatformBadge,
		},
		"runtime": map[string]any{
			"ce":         ce,
			"privacyUrl": privacyURL,
		},
	})
}

func RenderBlockDocumentHTML(doc BlockDocumentV2, opts RenderOptions) string {
	var navProps, heroProps, footerProps map[string]any
	for _, b := range doc.Blocks {
		switch b.Type {
		case "navbar":
			navProps = b.Props
		case "hero":
			heroProps = b.Props
		case "footer":
			footerProps = b.Props
		}
	}

	brandName := toString(navProps["brandName"])
	if brandName == "" {
		brandName = doc.Theme.BrandName
	}
	if brandName == "" {
		brandName = "PromptToSite"
	}
	tagline := toString(navProps["tagline"])
	title := brandName
	if tagline != "" {
		title = brandName + " - " + tagline
	}
	description := toString(heroProps["subheadline"])
	if description == "" {
		description = brandName
	}
	hotline := toString(navProps["hotline"])
	if hotline == "" {
		hotline = toString(footerProps["hotline"])
	}

	var renderedBlocks []string
	for _, b := range doc.Blocks {
		if h := RenderSingleBlockHTML(b, doc, opts); h != "" {
			renderedBlocks = append(renderedBlocks, h)
		}
	}

	bodyEditClass := ""
	if opts.EditMode {
		bodyEditClass = "edit-mode-active"
	}
	leadEndpoint := opts.LeadEndpoint
	if leadEndpoint == "" {
		leadEndpoint = "/api/leads"
	}
	primary := doc.Theme.PrimaryColorHex
	if primary == "" {
		primary = "#1d4ed8"
	}
	accent := doc.Theme.AccentColorHex
	if accent == "" {
		accent = "#0284c7"
	}

	return RenderTemplateString(shellTemplate, map[string]any{
		"meta": map[string]any{
			"title":       title,
			"description": description,
			"hotline":     hotline,
		},
		"theme": map[string]any{
			"brandName":       brandName,
			"primaryColorHex": primary,
			"accentColorHex":  accent,
		},
		"runtime": map[string]any{
			"bodyEditClass":  bodyEditClass,
			"leadEndpointJs": jsLiteral(leadEndpoint),
			"brandNameJs":    jsLiteral(brandName),
		},
		"blocksHtml": strings.Join(renderedBlocks, "\n"),
	})
}
