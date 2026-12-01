// The 400 answer that lists EVERY broken field at once (ddd.md, "Error shapes of the JSON API"):
//   { "error": "validation failed", "fields": { "<field>": "<message>", … } }
// Used by POST /api/register. The validation middleware that will give every API this shape is
// still planned; until then the other routes keep { "error": "<message>" }.

import { NextResponse } from "next/server";

export function validationFailed(fields: Record<string, string>) {
  return NextResponse.json({ error: "validation failed", fields }, { status: 400 });
}
