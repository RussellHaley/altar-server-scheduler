import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

export const dynamic = "force-static";

const iconSizes = [16, 32, 48];
const iconHeaderBytes = 6;
const directoryEntryBytes = 16;
const rgbaBitDepth = 32;
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };

export async function GET() {
  const medal = await readFile(join(process.cwd(), "src/assets/branding/saint-stephen-medal.avif"));
  const frames = await Promise.all(iconSizes.map((size) =>
    sharp(medal)
      .resize(size, size, { fit: "contain", background: transparent })
      .png()
      .toBuffer(),
  ));
  const directory = Buffer.alloc(iconHeaderBytes + directoryEntryBytes * frames.length);
  directory.writeUInt16LE(1, 2); // ICO type. A value of 2 identifies a cursor instead.
  directory.writeUInt16LE(frames.length, 4);

  // The ICO directory points to the PNG data for each native tab size.
  let offset = directory.length;
  frames.forEach((frame, index) => {
    const entry = iconHeaderBytes + directoryEntryBytes * index;
    directory[entry] = iconSizes[index];
    directory[entry + 1] = iconSizes[index];
    directory.writeUInt16LE(1, entry + 4); // Colour plane count.
    directory.writeUInt16LE(rgbaBitDepth, entry + 6);
    directory.writeUInt32LE(frame.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += frame.length;
  });

  return new Response(new Uint8Array(Buffer.concat([directory, ...frames])), {
    headers: { "Content-Type": "image/x-icon" },
  });
}
