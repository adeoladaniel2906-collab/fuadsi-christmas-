import { NextResponse } from "next/server";
import {
  AuthProviderUnavailableError,
  getAuthIdentity,
} from "@/lib/auth/identity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getAuthIdentity();
    return NextResponse.json(
      { user },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AuthProviderUnavailableError) {
      return NextResponse.json(
        { error: "Authentication is temporarily unavailable." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { error: "Unable to read the current session." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
