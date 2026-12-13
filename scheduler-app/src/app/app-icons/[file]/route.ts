import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { schedulerAppBackground, schedulerHomeScreenIconSize, schedulerManifestIconSizes } from "@/lib/scheduler-app-metadata";

export const dynamic = "force-static";
export const dynamicParams = false;

const iconSizes = [schedulerHomeScreenIconSize, ...schedulerManifestIconSizes];

export function generateStaticParams() {
  return iconSizes.map((size) => ({ file: `${size}.png` }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const size = iconSizes.find((value) => file === `${value}.png`);
  if (size === undefined) return new Response(null, { status: 404 });

  const medal = await readFile(join(process.cwd(), "src/assets/branding/saint-stephen-medal.avif"));
  const inset = Math.round(size * 0.13);
  const background = schedulerAppBackground;
  const icon = await sharp(medal)
    .resize(size - 2 * inset, size - 2 * inset, { fit: "contain", background })
    .extend({ top: inset, bottom: inset, left: inset, right: inset, background })
    .flatten({ background })
    .png()
    .toBuffer();
  return new Response(new Uint8Array(icon), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  });
}
