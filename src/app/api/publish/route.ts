import { NextResponse } from "next/server";
import {
  INDUSTRY_PRESETS,
  generateLandingPageHtml,
  isBlockDocumentV2,
  migrateConfigV1ToV2,
  normalizeBlockDocument,
  normalizeConfig,
} from "@/lib/blocks/template-engine";
import { deletePublished, getSite, isSlugTakenByAnotherProject, logModerationFlag, resolvePublishSlug, savePublished } from "@/lib/store";
import { hasDatabaseUrl } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { shouldHidePlatformBadge } from "@/lib/quota";
import { moderateLandingPage } from "@/lib/moderation";
import { buildWorkspaceViaHarness, syncWorkspaceToHarness } from "@/lib/harness-client";
import { isR2Configured, uploadAssetObject } from "@/lib/storage";

export const dynamic = "force-dynamic";

// Xuất bản: kiểm duyệt chống giả mạo (C1), dựng HTML tĩnh, lưu lại và phục vụ tại /s/{slug}.
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    const body = await req.json();
    if (!body.projectId || (hasDatabaseUrl() && body.projectId === "proj_default")) {
      return NextResponse.json({ error: "Dự án chưa sẵn sàng. Vui lòng đợi Studio khởi tạo dự án." }, { status: 400 });
    }
    const currentSite = await getSite(body.projectId, user.id);
    if (body.projectId && !currentSite) {
      return NextResponse.json({ error: "Không tìm thấy dự án." }, { status: 404 });
    }
    const industry = currentSite?.industry || "general";
    const base = INDUSTRY_PRESETS[industry] || INDUSTRY_PRESETS.general;
    const blockDoc = isBlockDocumentV2(body.blockDoc)
      ? normalizeBlockDocument(body.blockDoc, base, industry)
      : currentSite?.blockDoc && !body.config
      ? currentSite.blockDoc
      : migrateConfigV1ToV2(normalizeConfig(body.config, base), industry);

    const projectId = currentSite?.projectId || body.projectId || "proj_default";

    // Kiểm duyệt nội dung toàn bộ 9 block trước khi cho phép xuất bản (C1)
    const mod = await moderateLandingPage(blockDoc);
    if (!mod.allowed) {
      await logModerationFlag({
        projectId,
        userId: user.id,
        reason: mod.reason || "Vi phạm tiêu chuẩn nội dung",
        matched: mod.matched,
        snapshot: blockDoc as unknown as Record<string, any>,
      });
      return NextResponse.json(
        {
          error: `Từ chối xuất bản: ${mod.reason}`,
          flagged: true,
        },
        { status: 422 }
      );
    }

    const requestedCustomSlug =
      typeof body.customSlug === "string" ? body.customSlug : blockDoc.marketing?.customSlug;
    let resolved: { slug: string; updatedExisting: boolean };
    try {
      resolved = resolvePublishSlug(currentSite?.publishedSlug, body.createNewUrl === true, requestedCustomSlug);
    } catch (slugErr: any) {
      return NextResponse.json({ error: slugErr?.message || "Đường dẫn tùy chỉnh không hợp lệ." }, { status: 400 });
    }
    const slug = resolved.slug;
    const updatedExisting = resolved.updatedExisting;
    if (await isSlugTakenByAnotherProject(slug, projectId)) {
      return NextResponse.json(
        { error: `Đường dẫn "/s/${slug}" đã được dự án khác sử dụng. Vui lòng chọn tên khác.` },
        { status: 409 }
      );
    }
    if ((body.createNewUrl === true || requestedCustomSlug) && currentSite?.publishedSlug && currentSite.publishedSlug !== slug) {
      await deletePublished(currentSite.publishedSlug, body.projectId);
    }
    const fwdHost = req.headers.get("x-vercel-forwarded-host") || req.headers.get("x-forwarded-host") || req.headers.get("host");
    const fwdProto = req.headers.get("x-forwarded-proto") || "https";
    const isLocalHost = (val: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(val) || /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(val);
    const reqOrigin = fwdHost ? `${isLocalHost(fwdHost) ? "http" : fwdProto}://${fwdHost}` : new URL(req.url).origin;
    const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
    const origin = (envUrl && !isLocalHost(envUrl) ? envUrl : !isLocalHost(reqOrigin) ? reqOrigin : envUrl || reqOrigin).replace(/\/$/, "");

    const hasActiveCustomDomain = Boolean(
      currentSite?.customDomain && (currentSite.domainStatus === "verified" || currentSite.domainStatus === "active")
    );
    const activeCustomDomain = hasActiveCustomDomain ? currentSite!.customDomain! : undefined;
    const fallbackUrl = `${origin}/s/${slug}`;
    const primaryUrl = activeCustomDomain ? `https://${activeCustomDomain}` : fallbackUrl;
    const canonicalUrl = primaryUrl;
    const leadEndpoint = `/api/leads?site=${slug}`;
    const privacyUrl = activeCustomDomain ? `/chinh-sach` : `/s/${slug}/chinh-sach`;
    const hidePlatformBadge = await shouldHidePlatformBadge(user.id);

    // Thử dựng bản tĩnh qua Go Native Harness (nếu đã cấu hình HARNESS_URL); fallback sang TS renderer
    let html = "";
    let staticUrl: string | undefined;
    if (projectId !== "proj_default") {
      await syncWorkspaceToHarness(user.id, projectId, blockDoc);
      const harnessBuilt = await buildWorkspaceViaHarness(user.id, projectId, {
        slug,
        leadEndpoint,
        privacyUrl,
        hidePlatformBadge,
      });
      if (harnessBuilt) {
        html = harnessBuilt.html;
        staticUrl = harnessBuilt.publicUrl;
      }
    }

    if (!html) {
      html = generateLandingPageHtml(blockDoc, { leadEndpoint, privacyUrl, hidePlatformBadge, canonicalUrl });
      if (isR2Configured()) {
        const uploaded = await uploadAssetObject(
          `sites/${slug}/index.html`,
          Buffer.from(html, "utf-8"),
          "text/html; charset=utf-8",
          { cacheControl: "no-cache, must-revalidate" }
        );
        staticUrl = uploaded.url;
      }
    }

    await savePublished({
      slug,
      projectId,
      userId: user.id,
      html,
      brandName: blockDoc.theme.brandName,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      slug,
      projectId,
      url: primaryUrl,
      fallbackUrl: activeCustomDomain ? fallbackUrl : undefined,
      customDomain: activeCustomDomain,
      staticUrl,
      updatedExisting,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Xuất bản thất bại" }, { status: 500 });
  }
}
