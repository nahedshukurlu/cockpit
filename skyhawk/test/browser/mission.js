/* Plays the mission in the real page with keyboard events, doing only what the task line on the screen says.
   In the page: const m = await import('/test/browser/mission.js'); m.play(); m.log shows what was pressed. m.stop() ends it. */
const S = window.__s, CODE = { N: 'KeyN', F: 'KeyF', R: 'KeyR', G: 'KeyG', T: 'KeyT', S: 'KeyS', W: 'KeyW', A: 'KeyA', D: 'KeyD', Shift: 'ShiftLeft', Ctrl: 'ControlLeft', '.': 'Period', Tab: 'Tab', ',': 'Comma', C: 'KeyC' };
const HOLD = new Set(['S', 'W', 'A', 'D', 'Shift', 'Ctrl']), send = (t, k) => dispatchEvent(new KeyboardEvent(t, { code: CODE[k], key: k === '.' ? 'Unidentified' : 'q', bubbles: true, cancelable: true }));   // the letter is wrong on purpose: another keyboard layout must not matter
export const log = []; let id = 0, held = null, last = 0;
export const press = k => { send('keydown', k); send('keyup', k); };
export function play(maxWarp = 16) {
  stop(); id = setInterval(() => {
    const text = document.querySelector('#mbar .tx').textContent, key = document.querySelector('#mbar kbd')?.textContent.replace(/ .*/, '') || '', p = S.phys, now = performance.now(); if (log.at(-1)?.text !== text) { log.push({ t: Math.round(S.mission.clock), key, text, ft: Math.round(S.mission.altFt), kt: Math.round(p.kias) }); last = now; }
    let want = HOLD.has(key) && now - last > 350 ? key : null; if (want === 'S' && p.pitch > 13 || want === 'W' && p.pitch < 3 || want === 'A' && p.bank < -20 || want === 'D' && p.bank > 20) want = null; if (held !== want) { if (held) send('keyup', held); if (want) send('keydown', want); held = want; }
    if (!want && key && CODE[key] && !HOLD.has(key) && now - last > 700 && !(key === '.' && S.warp >= maxWarp)) { press(key); last = now; }
  }, 60);
}
export const stop = () => { clearInterval(id); if (held) send('keyup', held); held = null; };
/* Values on the screen against values worked out here from latitude and longitude. */
export async function compare() {
  const { bearing, distance, toLL } = await import('/src/nav/geo.js'), { SAW } = await import('/src/nav/route.js'), m = S.mission, ll = toLL(S.phys.pos.x, S.phys.pos.z), dd = [...document.querySelectorAll('#nav dd')].map(e => e.textContent); return { screen: dd, command: [...document.querySelectorAll('#nav .cmd')].map(e => e.textContent), direct: Math.round(distance(ll, SAW.a) / 1000), toSaw: bearing(ll, SAW.a).toFixed(1), next: bearing(ll, m.next.ll).toFixed(1), stage: m.stage, warp: S.warp };
}
