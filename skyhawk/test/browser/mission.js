/* Plays the mission in the real page with keyboard events, doing only what the task line on the screen says.
   In the page: const m = await import('/test/browser/mission.js'); m.play(); m.log shows what was pressed. m.stop() ends it. */
const S = window.__s, CODE = { N: 'KeyN', F: 'KeyF', R: 'KeyR', G: 'KeyG', T: 'KeyT', S: 'KeyS', W: 'KeyW', A: 'KeyA', D: 'KeyD', Shift: 'ShiftLeft', Ctrl: 'ControlLeft', '.': 'Period', Tab: 'Tab', ',': 'Comma', C: 'KeyC', K: 'KeyK', B: 'KeyB', Q: 'KeyQ', E: 'KeyE', I: 'KeyI' };
const HOLD = new Set(['S', 'W', 'A', 'D', 'Shift', 'Ctrl', 'B', 'Q', 'E']), send = (t, k) => dispatchEvent(new KeyboardEvent(t, { code: CODE[k], key: '.'.includes(k) ? 'Unidentified' : 'q', bubbles: true, cancelable: true }));   // the letter is wrong on purpose: another keyboard layout must not matter
export const log = []; let id = 0, held = null, last = 0;
export const press = k => { send('keydown', k); send('keyup', k); };
export function play(maxWarp = 16) {
  stop(); id = setInterval(() => {
    let key; const text = document.querySelector('#mbar .tx').textContent, kb = [...document.querySelectorAll('#mbar kbd')].map(e => e.textContent.replace(/ .*/, '')), p = S.phys, now = performance.now(); key = kb[1] === 'E' ? Math.abs(S.mission.err) > 2 && p.kias > 5 ? S.mission.err < 0 ? 'Q' : 'E' : '' : kb[0] || ''; if (S.hold) { if (held) send('keyup', held); held = null; const b = document.querySelector('#brief:not([hidden]) button'); if (b && now - last > 2500) { b.click(); last = now; } return; } const bare = q => q?.replace(/\d+/g, ''); if (bare(log.at(-1)?.text) !== bare(text)) { log.push({ t: Math.round(S.mission.clock), key, text, ft: Math.round(S.mission.altFt), kt: Math.round(p.kias) }); last = now; }
    let want = HOLD.has(key) && now - last > 350 ? key : null; if (want === 'S' && p.pitch > 13 || want === 'W' && !S.mission.land && p.pitch < 3 || want === 'A' && p.bank < -20 || want === 'D' && p.bank > 20) want = null; if (held && !S.pilot.keys.has(CODE[held])) held = null;   // the window lost the focus and the game let the keys go
    if (held !== want) { if (held) send('keyup', held); if (want) send('keydown', want); held = want; }
    if (!want && key && CODE[key] && !HOLD.has(key) && now - last > 700 && !(key === '.' && S.warp >= maxWarp)) { press(key); last = now; }
  }, 60);
}
export const stop = () => { clearInterval(id); if (held) send('keyup', held); held = null; };
/* Values on the screen against values worked out here from latitude and longitude. */
export async function compare() {
  const { bearing, distance, toLL } = await import('/src/nav/geo.js'), { SAW } = await import('/src/nav/route.js'), m = S.mission, ll = toLL(S.phys.pos.x, S.phys.pos.z), dd = [...document.querySelectorAll('#nav dd')].map(e => e.textContent); return { screen: dd, command: [...document.querySelectorAll('#nav .cmd')].map(e => e.textContent), direct: Math.round(distance(ll, SAW.a) / 1000), toSaw: bearing(ll, SAW.a).toFixed(1), next: bearing(ll, m.next.ll).toFixed(1), stage: m.stage, warp: S.warp };
}
