/* Part of the sound tools: asks freesound.org. The key is in .env, which git ignores; it goes into a header and nowhere else, never into an address, a file or an error. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
export const CC0 = /^https?:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/?$/;
const env = new URL('../.env', import.meta.url),
  key = process.env.FREESOUND_API_KEY ?? (existsSync(env) ? readFileSync(env, 'utf8').match(/^FREESOUND_API_KEY=["']?([^"'\s]+)/m)?.[1] : undefined);
/** freesound lets us ask 60 times a minute: one after the other, a little more than a second apart */ let next = 0;
export async function ask(path, query = {}, tries = 3) {
  if (!key) throw new Error('no FREESOUND_API_KEY in .env');
  const u = new URL(`https://freesound.org/apiv2/${path}`);
  u.search = new URLSearchParams(query);
  const at = Math.max(Date.now(), next);
  next = at + 1050;
  await new Promise((r) => setTimeout(r, at - Date.now()));
  const r = await fetch(u, { headers: { Authorization: `Token ${key}` } });
  if (r.status >= 500 && tries) {
    /* it has its moments */ next = Math.max(next, Date.now() + 5000);
    return ask(path, query, tries - 1);
  }
  if (r.status === 429 && tries) {
    next = Math.max(next, Date.now() + 1000 * Math.min(65, Number(r.headers.get('retry-after')) || 30));
    return ask(path, query, tries - 1);
  }
  if (!r.ok) throw new Error(`freesound ${path}: ${r.status}`);
  return r.json();
}
export const FIELDS = 'id,name,username,license,url,tags,description,duration,samplerate,channels,type,filesize,avg_rating,num_ratings,num_downloads,created,previews';
/** what freesound says about one sound today */ export const sound = (id) => ask(`sounds/${id}/`, { fields: FIELDS });
export const search = async (query, secs, more = {}) =>
  (await ask('search/text/', { query, filter: `license:"Creative Commons 0" duration:[${secs[0]} TO ${secs[1]}]`, fields: FIELDS, page_size: 15, ...more })).results.filter((s) => CC0.test(s.license));
const copies = new URL('../captures/freesound/', import.meta.url);
/** the file of its preview, a throwaway copy for judging that git ignores; fetched once */
export async function preview(s) {
  const file = new URL(`${s.id}.mp3`, copies);
  if (!existsSync(file)) {
    mkdirSync(copies, { recursive: true });
    const r = await fetch((s.previews ?? (await sound(s.id)).previews)['preview-hq-mp3']);
    if (!r.ok) throw new Error(`preview of ${s.id}: ${r.status}`);
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  return file.pathname;
}
