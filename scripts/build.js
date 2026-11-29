// Writes public/config.js from environment variables (Vercel project settings or local shell).
// Also loads .env.local / .env if present (local dev only - never commit these).
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

// Load .env.local / .env for local dev (simple parser, no dependency)
for (const name of [".env.local", ".env"]) {
  const p = path.join(root, name);
  if (fs.existsSync(p)) {
    for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const i = t.indexOf("=");
      if (i === -1) continue;
      const k = t.slice(0, i).trim();
      const v = t.slice(i + 1).trim().replace(/^["']|["']$/g, "");
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

const url = (process.env.SUPABASE_URL || "").trim();
const key = (process.env.SUPABASE_ANON_KEY || "").trim();

if (!url || !key) {
  console.error("");
  console.error("Missing SUPABASE_URL or SUPABASE_ANON_KEY.");
  console.error("Local: copy .env.example to .env.local and fill it, OR run:");
  console.error('  $env:SUPABASE_URL="https://YOUR-PROJECT.supabase.co"');
  console.error('  $env:SUPABASE_ANON_KEY="YOUR-ANON-KEY"');
  console.error("Vercel: Project > Settings > Environment Variables - add both, then Redeploy.");
  console.error("");
  process.exit(1);
}

if (!url.startsWith("https://") || !url.includes(".supabase.co")) {
  console.warn("Warning: SUPABASE_URL does not look like https://YOUR-PROJECT.supabase.co - got: " + url);
}

const out = path.join(root, "public", "config.js");
fs.writeFileSync(out, `window.APP_CONFIG=${JSON.stringify({ SUPABASE_URL: url, SUPABASE_ANON_KEY: key })};\n`);
console.log("public/config.js written from " + (process.env.SUPABASE_URL ? "env" : ".env.local"));
