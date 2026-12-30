// Makes the small photos the home page shows, in public/images/small/ (not in git).
import { mkdir, readdir } from "node:fs/promises";
import sharp from "sharp";

const from = "public/images";
const to = `${from}/small`;

await mkdir(to, { recursive: true });
const photos = (await readdir(from)).filter((name) => /\.(jpe?g|png)$/.test(name));
await Promise.all(
  photos.map((name) =>
    // 560 px is sharp in a phone's half-width card and in the iPad's grid.
    sharp(`${from}/${name}`).rotate().resize({ width: 560, height: 560, fit: "cover" }).jpeg({ quality: 78, mozjpeg: true }).toFile(`${to}/${name}`),
  ),
);
