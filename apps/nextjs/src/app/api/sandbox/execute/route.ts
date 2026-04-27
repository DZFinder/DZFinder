import { NextResponse } from "next/server";
import { Sandbox } from "@e2b/code-interpreter";

export async function POST(req: Request) {
  // AUTH-GUARD: Require a pre-shared secret so this endpoint cannot be called
  // by anonymous external clients (fixes INJ-VULN-01 / AUTHZ-VULN-01).
  const expectedSecret = process.env.SANDBOX_API_SECRET;
  if (!expectedSecret) {
    return NextResponse.json(
      { error: "Sandbox API is not configured" },
      { status: 503 },
    );
  }
  const providedSecret = req.headers.get("x-sandbox-secret");
  if (!providedSecret || providedSecret !== expectedSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { code } = await req.json();

    if (!code) {
      return NextResponse.json({ error: "Code is required" }, { status: 400 });
    }

    // Default E2B_API_URL to CubeSandbox if not explicitly set, 
    // although we expect it to be in the .env now.
    process.env.E2B_API_URL = process.env.E2B_API_URL || "http://127.0.0.1:3000";
    process.env.E2B_API_KEY = process.env.E2B_API_KEY || "dummy";
    
    // IMPORTANT: Make sure this is set in your .env
    const templateId = process.env.CUBE_TEMPLATE_ID;

    if (!templateId || templateId === "your-template-id-here") {
       return NextResponse.json(
        { error: "CUBE_TEMPLATE_ID is missing or not configured in your .env." },
        { status: 500 }
      );
    }

    // Create sandbox instance
    console.log(`[CubeSandbox] Starting proxy sandbox using template: ${templateId}`);
    
    // We use Sandbox.create because CubeSandbox intercepts it normally.
    // Make sure your backend node environment does not block http traffic to 127.0.0.1.
    const sandbox = await Sandbox.create({ template: templateId });
    
    try {
      console.log("[CubeSandbox] Running code...");
      const result = await sandbox.runCode(code);
      
      console.log("[CubeSandbox] Execution finished");
      return NextResponse.json({
        success: true,
        text: result.text,
        error: result.error,
        results: result.results // Any rich display data (charts, images)
      });
    } finally {
      // Ensure the sandbox is cleaned up
      await sandbox.kill();
    }
  } catch (error: any) {
    console.error("[CubeSandbox] Execution Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to execute code in sandbox" },
      { status: 500 }
    );
  }
}
