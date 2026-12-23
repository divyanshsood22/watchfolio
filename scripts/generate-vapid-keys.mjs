import { appendFile, readFile } from "node:fs/promises";
import { generateVAPIDKeys } from "web-push";

const envPath = ".env.local";
const existing = await readFile(envPath, "utf8").catch(() => "");

if (
  existing.includes("VITE_VAPID_PUBLIC_KEY=") ||
  existing.includes("VAPID_PRIVATE_KEY=")
) {
  console.log("VAPID keys already exist in .env.local — not overwriting.");
  process.exit(0);
}

const keys = generateVAPIDKeys();

await appendFile(
  envPath,
  [
    "",
    `VITE_VAPID_PUBLIC_KEY=${keys.publicKey}`,
    `VAPID_PRIVATE_KEY=${keys.privateKey}`,
    "VAPID_SUBJECT=https://sood-watchfolio.vercel.app/",
    "",
  ].join("\n"),
);

console.log("VAPID keys added to .env.local");