// ============================================================
// GET /api/tags
//
// Returns every tag owned by the calling user so the Flow builder
// can render a dropdown instead of a raw UUID input.
//
// RLS on the tags table already scopes the query to auth.uid(),
// but we go through getCurrentAccount() for a consistent auth
// gate and to reuse the SSR Supabase client.
// ============================================================

import { NextResponse } from "next/server";

import { getCurrentAccount, toErrorResponse } from "@/lib/auth/account";

export async function GET() {
  try {
    const ctx = await getCurrentAccount();

    const { data, error } = await ctx.supabase
      .from("tags")
      .select("id, name, color")
      .eq("user_id", ctx.userId)
      .order("name", { ascending: true });

    if (error) {
      console.error("[GET /api/tags] fetch error:", error);
      return NextResponse.json(
        { error: "Failed to load tags" },
        { status: 500 },
      );
    }

    return NextResponse.json({ tags: data ?? [] });
  } catch (err) {
    return toErrorResponse(err);
  }
}
