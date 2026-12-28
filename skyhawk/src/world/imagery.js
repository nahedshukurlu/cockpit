/* Sharp satellite imagery around the airport, streamed from Esri World Imagery and kept only in memory. Needs VITE_ESRI_KEY in .env.local; without it, or if streaming fails, the stored Sentinel-2 picture stays. */
import * as T from 'three';
import { U } from './common.js';
const Z = 17, N = 16, PX = 256, R = 6378137, r = Math.PI / 180, LAT = 40.4755, LON = 50.012, K = Math.cos(LAT * r), WORLD = 2 * Math.PI * R * K, my0 = Math.asinh(Math.tan(LAT * r)) * R * K;
const key = import.meta.env.VITE_ESRI_KEY, url = import.meta.env.VITE_IMAGERY_URL || (key ? 'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=' + encodeURIComponent(key) : '');
export const CREDIT = import.meta.env.VITE_IMAGERY_URL ? '' : 'Powered by Esri | Esri, Maxar, Earthstar Geographics, GIS User Community' + ' | ';
/* Returns 'none' (no key), 'ok' or 'failed'. */
export async function streamImagery(renderer, cx, cz) {
  if (!url) return 'none';
  const n = 2 ** Z, tile = WORLD / n, ox = (LON / 360 + .5) * n, oy = (.5 - my0 / WORLD) * n, tx = Math.round(ox + cx / tile - N / 2), ty = Math.round(oy + cz / tile - N / 2), c = document.createElement('canvas'); c.width = c.height = N * PX; const g = c.getContext('2d'); let ok = 0, bad = 0; const jobs = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) jobs.push([i, j]); jobs.sort((a, b) => Math.hypot(a[0] - N / 2, a[1] - N / 2) - Math.hypot(b[0] - N / 2, b[1] - N / 2));
  const work = async () => { for (let q; (q = jobs.shift()) && !(bad > 5 && !ok);) try { const s = await fetch(url.replace('{z}', Z).replace('{x}', tx + q[0]).replace('{y}', ty + q[1]), { signal: AbortSignal.timeout(15000) }); if (!s.ok) throw 0; g.drawImage(await createImageBitmap(await s.blob()), q[0] * PX, q[1] * PX); ok++; } catch { bad++; } }; await Promise.all(Array.from({ length: 8 }, work));
  if (ok < N * N * .97) return 'failed';
  const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; renderer.initTexture(t); U.esT.value = t; U.esB.value.set((tx - ox) * tile, (ty - oy) * tile, N * tile, 1); return 'ok';
}
