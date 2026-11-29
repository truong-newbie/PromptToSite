const MULTI_PART_TLDS = new Set([
  "com.vn",
  "net.vn",
  "org.vn",
  "edu.vn",
  "gov.vn",
  "biz.vn",
  "info.vn",
  "name.vn",
  "pro.vn",
  "co.uk",
  "org.uk",
  "com.au",
  "co.jp",
]);

export interface DnsRecordInstruction {
  isApex: boolean;
  recordType: "A" | "CNAME";
  hostLabel: string;
  targetValue: string;
}

export interface VercelVerificationRecord {
  type: string;
  domain: string;
  value: string;
  reason?: string;
}

export interface VercelDomainResult {
  ok: boolean;
  verified: boolean;
  misconfigured?: boolean;
  verification?: VercelVerificationRecord[];
  error?: string;
  status?: number;
}

export function isVercelDomainsConfigured(): boolean {
  return Boolean(process.env.VERCEL_API_TOKEN?.trim() && process.env.VERCEL_PROJECT_ID?.trim());
}

export function isReservedPlatformDomain(domain: string): boolean {
  const host = domain.trim().toLowerCase().replace(/:\d+$/, "");
  if (!host) return true;
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost")) return true;
  if (host === "vercel.app" || host.endsWith(".vercel.app")) return true;
  const appDomain = process.env.APP_DOMAIN?.trim().toLowerCase();
  if (appDomain && (host === appDomain || host === `www.${appDomain}`)) return true;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (appUrl) {
    try {
      const appHost = new URL(appUrl).hostname.toLowerCase();
      if (host === appHost) return true;
    } catch {}
  }
  return false;
}

export function analyzeDomainDnsInstruction(domain: string, cnameTarget?: string): DnsRecordInstruction {
  const clean = domain.trim().toLowerCase().replace(/\.$/, "");
  const parts = clean.split(".").filter(Boolean);
  const lastTwo = parts.slice(-2).join(".");
  const apexPartCount = MULTI_PART_TLDS.has(lastTwo) ? 3 : 2;
  const isApex = parts.length <= apexPartCount;
  const defaultTarget = cnameTarget?.trim() || process.env.CUSTOM_DOMAIN_CNAME_TARGET?.trim() || "cname.vercel-dns.com";

  if (isApex) {
    return {
      isApex: true,
      recordType: "A",
      hostLabel: "@",
      targetValue: "76.76.21.21",
    };
  }

  return {
    isApex: false,
    recordType: "CNAME",
    hostLabel: parts.slice(0, parts.length - apexPartCount).join(".") || "www",
    targetValue: defaultTarget,
  };
}

function getVercelContext() {
  const token = process.env.VERCEL_API_TOKEN?.trim() || "";
  const projectId = process.env.VERCEL_PROJECT_ID?.trim() || "";
  const teamId = process.env.VERCEL_TEAM_ID?.trim() || "";
  const teamQs = teamId ? `?teamId=${encodeURIComponent(teamId)}` : "";
  return { token, projectId, teamQs };
}

function mapVerificationList(raw: unknown): VercelVerificationRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v) => v && typeof v === "object")
    .map((v: any) => ({
      type: String(v.type || "TXT"),
      domain: String(v.domain || ""),
      value: String(v.value || ""),
      ...(v.reason ? { reason: String(v.reason) } : {}),
    }))
    .filter((v) => v.domain && v.value);
}

const VERCEL_TIMEOUT_MS = 15_000;

export async function addDomainToVercel(domain: string): Promise<VercelDomainResult> {
  if (!isVercelDomainsConfigured()) {
    return { ok: true, verified: false };
  }
  const { token, projectId, teamQs } = getVercelContext();
  try {
    const res = await fetch(`https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/domains${teamQs}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: domain.trim().toLowerCase() }),
      signal: AbortSignal.timeout(VERCEL_TIMEOUT_MS),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      // Nếu domain đã nằm sẵn trong chính Vercel Project này thì lấy trạng thái hiện tại thay vì báo lỗi
      if (res.status === 400 || res.status === 409) {
        const existing = await getVercelDomainStatus(domain);
        if (existing.ok) return existing;
      }
      const rawMsg = String(data?.error?.message || "");
      const friendlyMsg = rawMsg.includes("already in use by one of your projects")
        ? `Tên miền ${domain} đang được gắn ở một Project khác trên tài khoản Vercel của bạn. Hãy vào Vercel → Project đó → Settings → Domains để Remove trước rồi bấm Lưu lại.`
        : rawMsg || `Vercel API trả về lỗi ${res.status}`;
      return {
        ok: false,
        verified: false,
        status: res.status,
        error: friendlyMsg,
      };
    }
    return {
      ok: true,
      verified: Boolean(data.verified),
      verification: mapVerificationList(data.verification),
    };
  } catch (err: any) {
    return { ok: false, verified: false, error: err?.message || "Lỗi kết nối Vercel API" };
  }
}

export async function getVercelDomainStatus(domain: string): Promise<VercelDomainResult> {
  if (!isVercelDomainsConfigured()) {
    return { ok: false, verified: false, error: "Chưa cấu hình Vercel API" };
  }
  const { token, projectId, teamQs } = getVercelContext();
  const clean = encodeURIComponent(domain.trim().toLowerCase());
  try {
    const [domRes, cfgRes] = await Promise.all([
      fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${clean}${teamQs}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(VERCEL_TIMEOUT_MS),
      }),
      fetch(`https://api.vercel.com/v6/domains/${clean}/config${teamQs}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(VERCEL_TIMEOUT_MS),
      }),
    ]);
    const domData = await domRes.json().catch(() => ({}));
    const cfgData = await cfgRes.json().catch(() => ({}));
    if (!domRes.ok) {
      return {
        ok: false,
        verified: false,
        status: domRes.status,
        error: domData?.error?.message || `Vercel API trả về lỗi ${domRes.status}`,
      };
    }
    return {
      ok: true,
      verified: Boolean(domData.verified),
      misconfigured: Boolean(cfgData?.misconfigured),
      verification: mapVerificationList(domData.verification),
    };
  } catch (err: any) {
    return { ok: false, verified: false, error: err?.message || "Lỗi kiểm tra trạng thái Vercel" };
  }
}

export async function verifyVercelDomain(domain: string): Promise<VercelDomainResult> {
  if (!isVercelDomainsConfigured()) {
    return { ok: false, verified: false, error: "Chưa cấu hình Vercel API" };
  }
  const { token, projectId, teamQs } = getVercelContext();
  const clean = encodeURIComponent(domain.trim().toLowerCase());
  try {
    let [res, cfgRes] = await Promise.all([
      fetch(
        `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${clean}/verify${teamQs}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(VERCEL_TIMEOUT_MS),
        }
      ),
      fetch(`https://api.vercel.com/v6/domains/${clean}/config${teamQs}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(VERCEL_TIMEOUT_MS),
      }).catch(() => null),
    ]);
    // Nếu domain chưa tồn tại trên Vercel Project (404), tự động đăng ký lại rồi kiểm tra config
    if (res.status === 404) {
      const added = await addDomainToVercel(domain);
      if (!added.ok) return added;
      [res, cfgRes] = await Promise.all([
        fetch(
          `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${clean}/verify${teamQs}`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(VERCEL_TIMEOUT_MS),
          }
        ),
        fetch(`https://api.vercel.com/v6/domains/${clean}/config${teamQs}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(VERCEL_TIMEOUT_MS),
        }).catch(() => null),
      ]);
    }
    const data = await res.json().catch(() => ({}));
    const cfgData = cfgRes ? await cfgRes.json().catch(() => ({})) : {};
    if (!res.ok) {
      return {
        ok: false,
        verified: false,
        status: res.status,
        verification: mapVerificationList(data?.error?.verification),
        error: data?.error?.message || `Xác minh Vercel trả về lỗi ${res.status}`,
      };
    }
    return {
      ok: true,
      verified: Boolean(data.verified),
      misconfigured: Boolean(cfgData?.misconfigured),
      verification: mapVerificationList(data.verification),
    };
  } catch (err: any) {
    const msg = err?.name === "TimeoutError"
      ? "Kết nối kiểm tra DNS tới Vercel bị quá thời gian chờ. Vui lòng thử bấm lại sau vài giây."
      : err?.message || "Lỗi xác minh Vercel";
    return { ok: false, verified: false, error: msg };
  }
}

export async function removeDomainFromVercel(domain: string): Promise<void> {
  if (!isVercelDomainsConfigured() || !domain.trim()) return;
  const { token, projectId, teamQs } = getVercelContext();
  const clean = encodeURIComponent(domain.trim().toLowerCase());
  try {
    await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${clean}${teamQs}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    // Không chặn luồng xóa DB nếu Vercel đã gỡ trước đó
  }
}
