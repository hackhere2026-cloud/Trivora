import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const PROBLEM_STATEMENT_FILES: Record<string, string> = {
  echo: "PROJECT ECHO.pdf",
  sentinel: "PROJECT SENTINEL.pdf",
};

/** Serves the official Problem Statement PDF for a given challenge ID. */
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const key = id.trim().toLowerCase();
  const filename = PROBLEM_STATEMENT_FILES[key];
  if (!filename) {
    return NextResponse.json(
      { error: "Problem statement PDF not found." },
      { status: 404 },
    );
  }

  const filePath = path.join(process.cwd(), "PROBLEM STATEMENT", filename);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json(
      { error: "Problem statement file is missing on server." },
      { status: 404 },
    );
  }

  const bytes = await fs.promises.readFile(filePath);
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "public, max-age=300",
    },
  });
}
