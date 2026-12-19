import { requireAdminApi } from "../../../server/auth/admin-access";
import { AmplitudeApiError } from "../amplitude-client";
import { getKeyMetricsStatus, KeyMetricsCooldownError, requestKeyMetricsSync } from "./key-metrics-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

const failure = (error: unknown) => {
  if (error instanceof KeyMetricsCooldownError) {
    return Response.json({ code: "key_metrics_cooldown", message: error.message, retryAfter: error.retryAfter }, {
      status: 429, headers: { ...NO_STORE, "Retry-After": String(error.retryAfter) },
    });
  }
  if (error instanceof AmplitudeApiError) return Response.json({ code: error.code, message: error.message }, { status: error.status, headers: NO_STORE });
  return Response.json({ code: "key_metrics_failed", message: "핵심 지표를 불러오지 못했습니다." }, { status: 502, headers: NO_STORE });
};

export async function GET(request: Request) {
  const denied = await requireAdminApi(request);
  if (denied) return denied;
  try {
    return Response.json(await getKeyMetricsStatus(), { headers: NO_STORE });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  const denied = await requireAdminApi(request);
  if (denied) return denied;
  try {
    return Response.json(await requestKeyMetricsSync(), { status: 202, headers: NO_STORE });
  } catch (error) {
    return failure(error);
  }
}
