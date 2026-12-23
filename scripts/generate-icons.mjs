import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const source = "public/logo.jpg";
const outDir = "public/icons";

await mkdir(outDir, { recursive: true });

const sizes = [192, 512];

for (const size of sizes) {
  await sharp(source)
    .resize(size, size, { fit: "cover" })
    .png()
    .toFile(`${outDir}/icon-${size}.png`);
}

// Maskable icon: logo padded inside a black safe zone
const maskableLogo = await sharp(source)
  .resize(410, 410, { fit: "cover" })
  .png()
  .toBuffer();

await sharp({
  create: {
    width: 512,
    height: 512,
    channels: 4,
    background: "#0a0a0a",
  },
})
  .composite([{ input: maskableLogo, gravity: "center" }])
  .png()
  .toFile(`${outDir}/maskable-512.png`);

await sharp(source)
  .resize(180, 180, { fit: "cover" })
  .png()
  .toFile(`${outDir}/apple-touch-icon.png`);

await sharp(source)
  .resize(32, 32, { fit: "cover" })
  .png()
  .toFile(`${outDir}/favicon-32.png`);

console.log("Watchfolio icons generated in public/icons");