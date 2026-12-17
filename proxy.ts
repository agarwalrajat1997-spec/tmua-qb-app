import { tourEntry } from "@/lib/portal-tour-entry";
import { tourStatus } from "@/lib/server/portal-tour";
import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { isMissingSession, serviceFetch, withServiceTimeout } from "@/lib/auth/service-recovery";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

type ProductGate = {
  prefix: string;
  product: string;
};

const PRODUCT_GATES: ProductGate[] = [
  { prefix: "/tmua-question-bank", product: "tmua-question-bank" },
  { prefix: "/practice-tests", product: "practice-tests" },

  { prefix: "/amc-question-bank", product: "amc-question-bank" },
  { prefix: "/amc-practice-tests", product: "amc-question-bank" },
  { prefix: "/amc-resources", product: "amc-question-bank" },
  { prefix: "/amc-8-question-bank", product: "amc-question-bank" },
  { prefix: "/amc-10-question-bank", product: "amc-question-bank" },
  { prefix: "/amc-12-question-bank", product: "amc-question-bank" },

  { prefix: "/sat-question-bank", product: "sat-question-bank" },
  { prefix: "/sat-question-bank-app.html", product: "sat-question-bank" },
  { prefix: "/sat-practice-tests", product: "sat-practice-tests" },

  { prefix: "/classes", product: "classes" },
  { prefix: "/tmua-classes", product: "tmua-classes" },
  { prefix: "/group-sessions", product: "group-sessions" },

  // ESAT
  { prefix: "/esat-question-bank", product: "esat-question-bank" },
  { prefix: "/esat-practice-tests", product: "esat-practice-tests" },
  { prefix: "/esat-classes", product: "esat-classes" },
];

function matchProductGate(pathname: string) {
  return PRODUCT_GATES.find((gate) => {
    return pathname === gate.prefix || pathname.startsWith(gate.prefix + "/");
  });
}

function loginRedirect(req: NextRequest) {
  const url = req.nextUrl.clone();
  const next = req.nextUrl.pathname + req.nextUrl.search;

  if (
    req.nextUrl.pathname === "/amc" ||
    req.nextUrl.pathname.startsWith("/amc/") ||
    req.nextUrl.pathname.startsWith("/amc-")
  ) {
    url.pathname = "/amc-login";
  } else if (
    req.nextUrl.pathname === "/sat" ||
    req.nextUrl.pathname.startsWith("/sat/") ||
    req.nextUrl.pathname.startsWith("/sat-")
  ) {
    url.pathname = "/sat-login";
  } else if (req.nextUrl.pathname === "/ib" || req.nextUrl.pathname.startsWith("/ib/")) {
    url.pathname = "/ib-login";
  } else {
    url.pathname = "/login";
  }
  url.search = "";
  url.searchParams.set("next", next);

  return NextResponse.redirect(url);
}

function pendingRedirect(req: NextRequest, product: string) {
  const url = req.nextUrl.clone();

  url.pathname = "/pending";
  url.search = "";
  url.searchParams.set("product", product);

  return NextResponse.redirect(url);
}

function unavailableResponse(req: NextRequest) {
  const url = req.nextUrl.clone();
  url.pathname = "/service-unavailable";
  url.search = "";
  url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.rewrite(url, {
    status: 503,
    headers: { "Cache-Control": "no-store", "Retry-After": "30" },
  });
}

function withSessionCookies(response: NextResponse, sessionResponse: NextResponse) {
  // A refresh can succeed before an entitlement lookup fails. Keep its cookies
  // on redirects and 503 rewrites so the browser retains the refreshed session.
  for (const cookie of sessionResponse.cookies.getAll()) response.cookies.set(cookie);
  return response;
}

export async function proxy(req: NextRequest) {
  // Read-only Studio development preview. Production always keeps the normal gate.
  if (process.env.NODE_ENV !== "production" && process.env.DEV_BYPASS_TMUA_ACCESS === "1" &&
      ["localhost", "127.0.0.1"].includes(req.nextUrl.hostname) &&
      (req.nextUrl.pathname === "/tmua-question-bank" || req.nextUrl.pathname === "/tmua-question-bank/studio")) {
    return NextResponse.next();
  }
  // TS_PUBLIC_SAT_TEST_4
  // This standalone test must remain accessible without authentication.
  if (
    req.nextUrl.pathname === "/sat-test-4" ||
    req.nextUrl.pathname.startsWith("/sat-test-4/")
  ) {
    return NextResponse.next();
  }
  let res = NextResponse.next({ request: req });

  // Static diagrams contain no student data. The reports page is an empty
  // client shell; its API verifies administrator identity independently of a
  // paid student entitlement. Question/list/report APIs retain their own gates.
  if (req.nextUrl.pathname === '/esat-question-bank/reports' ||
      /^\/esat-question-bank\/diagrams\/[a-z0-9-]+\.svg$/.test(req.nextUrl.pathname)) {
    return res;
  }

  // Official TMUA solution PDFs are intentionally public.
  // Everything else under /practice-tests remains protected.
  if (
    req.nextUrl.pathname.startsWith("/practice-tests/solutions/") &&
    req.nextUrl.pathname.toLowerCase().endsWith(".pdf")
  ) {
    return res;
  }

  // ESAT solution PDFs are intentionally public; tests remain entitlement-protected.
  if (
    req.nextUrl.pathname.startsWith("/esat-practice-tests/solutions/") &&
    req.nextUrl.pathname.toLowerCase().endsWith(".pdf")
  ) {
    return res;
  }
  const supabase = createServerClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      global: { fetch: serviceFetch },
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            req.cookies.set(name, value);
          });

          res = NextResponse.next({ request: req });

          cookiesToSet.forEach(({ name, value, options }) => {
            res.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  try {
    if (req.nextUrl.pathname === "/ib" || req.nextUrl.pathname.startsWith("/ib/")) {
      // Verify/refresh the signed token here. Each IB page still calls getUser()
      // before serving content, so this avoids a duplicate remote user lookup.
      const { data, error } = await withServiceTimeout(supabase.auth.getClaims());
      if (error && !isMissingSession(error)) return withSessionCookies(unavailableResponse(req), res);
      if (!data?.claims?.sub || !data.claims.email) return withSessionCookies(loginRedirect(req), res);
      return res;
    }
    const { data: { user }, error: authError } = await withServiceTimeout(supabase.auth.getUser());
    if (authError && !isMissingSession(authError)) return withSessionCookies(unavailableResponse(req), res);

    if (!user || !user.email) {
      return withSessionCookies(loginRedirect(req), res);
    }

    const pathname = req.nextUrl.pathname;
    const gate = matchProductGate(pathname);

    // Dashboard is signed-in only. Product tiles/access should be controlled by the dashboard UI/API.
    if (!gate) {
      return res;
    }

    const email = user.email.toLowerCase();
    const nowIso = new Date().toISOString();

    const { data: accessRows, error } = await supabase
      .from("student_access")
      .select("email, product, approved, expires_at")
      .ilike("email", email)
      .eq("product", gate.product)
      .eq("approved", true)
      .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
      .limit(1)
      .retry(false);

    if (error) {
      console.error("Access check failed:", {
        email,
        product: gate.product,
        error,
      });

      return withSessionCookies(unavailableResponse(req), res);
    }

    if (!accessRows || accessRows.length === 0) {
      return withSessionCookies(pendingRedirect(req, gate.product), res);
    }

    // Keep direct student links behind the same introduction as the two
    // dashboards. First check the usual product entitlement above. Retain
    // the original paper, edition, question and practice settings on return.
    const entry = tourEntry(pathname);
    if (entry && (await tourStatus(supabase, entry.exam, { id: user.id, email })).required) {
      const url = req.nextUrl.clone();
      url.pathname = entry.exam === "tmua" ? "/dashboard" : "/esat";
      url.search = "";
      if (entry.exam === "tmua") url.searchParams.set("view", "tmua");
      url.searchParams.set("section", entry.section);
      url.searchParams.set("afterTour", pathname + req.nextUrl.search);
      const redirect = NextResponse.redirect(url);
      redirect.headers.set("Cache-Control", "private, no-store");
      return withSessionCookies(redirect, res);
    }

    // Existing links launch the current paper. Explicit resume links still
    // reach the matching older player, which has its own local progress key.
    const edition = req.nextUrl.searchParams.get("edition");
    const tmuaEntry = /^\/practice-tests\/tests\/tmua-(?:january-2027|october-2026)\/index\.html$/;
    const esatEntry = /^\/esat-practice-tests\/tests\/esat-(?:october-2026|january-2027)-(?:engineering|physics-(?:biology|chemistry)|maths-2-(?:biology|chemistry)|chemistry-biology)\/(?:october-mock|index)\.html$/;
    if (edition !== "prior" && edition !== "original" && (tmuaEntry.test(pathname) || esatEntry.test(pathname))) {
      const url = req.nextUrl.clone();
      url.pathname = pathname.replace(/[^/]+$/, "reviewed.html");
      return withSessionCookies(NextResponse.redirect(url), res);
    }
    return res;
  } catch (error) {
    console.error("Portal access service unavailable", error);
    return withSessionCookies(unavailableResponse(req), res);
  }
}

export const config = {
  matcher: [
    "/dashboard/:path*",

    "/amc/:path*",
    "/sat/:path*",

    "/tmua-question-bank/:path*",
    "/practice-tests/:path*",

    "/amc-question-bank/:path*",
    "/amc-practice-tests/:path*",
    "/amc-resources/:path*",
    "/amc-8-question-bank/:path*",
    "/amc-10-question-bank/:path*",
    "/amc-12-question-bank/:path*",

    "/sat-question-bank/:path*",
    "/sat-question-bank-app.html",
    "/sat-practice-tests/:path*",

    "/classes/:path*",
    "/tmua-classes/:path*",
    "/group-sessions/:path*",

    "/esat/:path*",
    "/ib/:path*",
    "/esat-question-bank/:path*",
    "/esat-practice-tests/:path*",
    "/esat-classes/:path*",
  ],
};
