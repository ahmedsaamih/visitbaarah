// Downloads the source data for the 3D island: six cloud-free Sentinel-2 passes, the OpenStreetMap extract and
// the house outlines from Google Open Buildings v3 (CC BY 4.0; the page credits it).
// Run in a temp folder with `npm i geotiff sharp`, then run bake.mjs there. Usage: node fetch.mjs
import { fromUrl } from "geotiff";
import fs from "fs";
import zlib from "zlib";
import { utm, SIZE, CENTRE } from "./geo.mjs";

const PASSES = ["S2C_43NCH_20250306_0_L2A", "S2B_43NCH_20230220_0_L2A", "S2B_43NCH_20260306_0_L2A", "S2A_43NCH_20230215_0_L2A", "S2B_43NCH_20260405_0_L2A", "S2B_43NCH_20250219_0_L2A"];
const [cx, cy] = utm(...CENTRE);
const half = (SIZE / 2) * 10, x0 = Math.round((cx - half) / 10) * 10, y1 = Math.round((cy + half) / 10) * 10;
fs.writeFileSync("frame.json", JSON.stringify({ cx, cy, x0, y1 }));
for (const id of PASSES) {
  const item = await (await fetch(`https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/${id}`)).json();
  for (const [name, key] of [["r", "red"], ["g", "green"], ["b", "blue"], ["n", "nir"]]) {
    const image = await (await fromUrl(item.assets[key].href)).getImage();
    const [ox, oy] = image.getOrigin(), left = (x0 - ox) / 10, top = (oy - y1) / 10;
    const [band] = await image.readRasters({ window: [left, top, left + SIZE, top + SIZE] });
    fs.writeFileSync(`${id}.${name}.bin`, Buffer.from(Uint16Array.from(band).buffer));
  }
  console.log(id);
}
const query = "[out:json][timeout:50];nwr(6.78,73.17,6.86,73.25);out geom tags;";
const osm = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "User-Agent": "island-map-builder/1.0" }, body: new URLSearchParams({ data: query }) });
fs.writeFileSync("osm.json", await osm.text());

const rows = zlib.gunzipSync(Buffer.from(await (await fetch("https://storage.googleapis.com/open-buildings-data/v3/polygons_s2_level_4_gzip/3b7_buildings.csv.gz")).arrayBuffer())).toString().split("\n").slice(1);
fs.writeFileSync("houses.json", JSON.stringify(rows.flatMap((row) => {
  const [lat, lon, area, confidence] = row.split(",", 4).map(Number);
  if (!(lat > 6.8 && lat < 6.83 && lon > 73.19 && lon < 73.222)) return [];
  const pts = [...row.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => { const [e, n] = utm(+m[2], +m[1]); return [e - cx, cy - n]; });
  return [{ ar: area, cf: confidence, pts }];
})));
