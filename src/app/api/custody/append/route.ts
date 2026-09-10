import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/session";
import { isActionAllowedForRole } from "@/lib/actions";

/**
 * Every custody-changing write in the UI calls this route before it commits
 * the event to the client-side store. There is no server database in this
 * prototype (see SECURITY.md), so nothing is persisted here — but the role
 * on the signed session cookie IS re-checked against the action being
 * attempted, server-side, independent of whatever the UI shows. A request
 * with no cookie, an expired cookie, or a role that isn't allowed to perform
 * the given action is rejected with 401/403 before an ack is issued.
 */
export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
  }

  let body: { action?: string; caseId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Malformed request body" }, { status: 400 });
  }

  if (!body.action || !body.caseId) {
    return NextResponse.json({ ok: false, error: "action and caseId are required" }, { status: 400 });
  }

  if (!isActionAllowedForRole(session.role, body.action)) {
    return NextResponse.json(
      { ok: false, error: `Role ${session.role} is not authorised for action ${body.action}` },
      { status: 403 }
    );
  }

  return NextResponse.json({
    ok: true,
    ackedBy: { userId: session.userId, role: session.role, name: session.name },
    ackedAt: new Date().toISOString(),
  });
}
