// speedtest.js: the Speed test (Dec 30, 2026; the owner: "before we ship we need to test all these scenes on
// different pc speeds to understand what the performance is on various levels").
//
// It shows every scene for a few seconds and times how long this computer takes to draw one frame of it, then
// gives a short report: the graphics chip, the picture's size, and for every scene the frames a second this
// computer could reach and whether that holds the 30 a second baseline. Nothing personal is in the report: no
// pictures, no names, no folders.
//
// How a scene is timed, two ways, and the lower of the two is reported:
// (1) Drawn alone: the engine is paused for a moment, the graphics chip is first left to finish whatever it still had
//     (or that leftover work would be counted too: on a slow chip it made a scene look two to three times slower than
//     it was), then one frame is drawn and one pixel read back, which makes the chip finish before the clock stops.
//     This shows how much room a fast computer has past its screen's own 60 or so frames a second.
// (2) As shown: the frames the screen really got while the scene ran by itself, counted twice: on an ordinary
//     stretch (for `fps`) and through a drop, the busiest moment (for `slowest`). This counts everything else the
//     page does in a frame, and is used whenever it is under the screen's own rate (`near_screen`).
//     A window that is hidden or minimized shows no frames; then only (1) is used.
// The picture is drawn at `size` (1920 x 1080, the size an output on a projector or a recording has) whatever the
// window's size, so two computers' reports compare.
//
// Used three ways: QRTZ > Speed test... in the app (app/main.js runs it and saves the report), the page opened
// with ?speedtest=1 on the website (the report is shown to copy), and web/demo/test/speed.js for hidden checks.
// The numbers are settings.json "speed_test" (SETTINGS.speed_test in demo.js); a caller can pass others for one run.
// `light_step`: 0 times every scene at full quality; 1 and up times it with the light setting held at that step
// (settings.json lite.steps), which is what a slow computer falls back to by itself.
(function () {
    'use strict';
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const round = (x, n) => { const k = Math.pow(10, n || 0); return Math.round(x * k) / k; };
    let running = false;

    function sceneNames() {
        const seen = [];
        document.querySelectorAll('[data-scene]').forEach((b) => { const n = b.getAttribute('data-scene'); if (n && seen.indexOf(n) < 0) seen.push(n); });
        return seen;
    }
    function sceneLabel(name) {
        const b = document.querySelector('[data-scene="' + name + '"]');
        let t = '';
        if (b) {                                   // the name alone: without the key's number and the Experimental mark
            const c = b.cloneNode(true); for (const x of c.querySelectorAll('small, kbd')) x.remove();
            t = (c.textContent || '').replace(/\s+/g, ' ').replace(/\s*\d+\s*$/, '').trim();
        }
        return t || name;
    }

    function overlay() {
        let el = document.getElementById('speedtest_overlay');
        if (el) return el;
        el = document.createElement('div');
        el.id = 'speedtest_overlay';
        el.setAttribute('role', 'status');
        el.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:99999;max-width:min(720px,92vw);max-height:86vh;overflow:auto;' +
            'background:rgba(12,14,18,0.94);color:#e8eaee;border:1px solid #3a4150;border-radius:10px;padding:12px 16px;font:14px/1.45 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,0.5)';
        document.body.appendChild(el);
        return el;
    }

    // Draws one frame now and returns how long it took, in milliseconds. The first read waits for whatever the
    // chip still had to draw, so only this frame is timed.
    function timeFrame(q, px) {
        const gl = q.gl;
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const a = performance.now();
        q.render(performance.now() / 1000 - q.start);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return performance.now() - a;
    }

    // The frames the screen gets for `ms`: the times between them, in milliseconds (none while the page is hidden).
    function shownFrames(ms) {
        return new Promise((done) => {
            const gaps = [], t0 = performance.now(); let last = 0;
            if (document.hidden) { setTimeout(() => done(gaps), ms); return; }
            const tick = (now) => { if (last) gaps.push(now - last); last = now; if (performance.now() - t0 < ms) requestAnimationFrame(tick); else done(gaps); };
            requestAnimationFrame(tick);
            setTimeout(() => done(gaps), ms + 1500);       // a page that stops showing frames half way still answers
        });
    }
    const middle = (list, share) => { const a = list.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * share))] : 0; };

    async function run(options) {
        if (running) throw new Error('a speed test is already running');
        const q = window.qrtz, demo = window.QRTZDemo;
        if (!q || !demo || !q.gl) throw new Error('the engine is not ready');
        const ST = demo.SETTINGS;
        if (!ST.speed_test) throw new Error('the settings have no speed_test');
        const cfg = Object.assign({}, ST.speed_test, options || {});
        const names = (cfg.scenes && cfg.scenes.length ? cfg.scenes : sceneNames());
        const gl = q.gl, px = new Uint8Array(4);
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        const report = {
            what: 'QRTZ speed test', when: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
            chip: dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'not told',
            system: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || 'not told',
            processors: navigator.hardwareConcurrency || 0,
            picture: q.canvas.width + ' x ' + q.canvas.height, baseline_fps: cfg.baseline_fps, scenes: [],
        };
        // The test runs at full quality: the automatic light setting is held off while it runs, and put back after.
        // The light step is set on the engine itself (lightStep) and put back after: nothing is remembered from a test.
        const lite = ST.lite || {}, was = { auto: lite.auto, light: q.lightStep, fixed: q.fixedScene, paused: q.paused, size: q.outputSize };
        const light = Math.min(Math.max(Math.round(cfg.light_step || 0), 0), (lite.steps || [1]).length - 1);
        report.light_step = light; report.light_steps = (lite.steps || [1]).length - 1; report.light_share = (lite.steps || [1])[light];
        running = true;
        try {
            lite.auto = false; q.lightStep = light;
            // (sizeHeld: the panel leaves the picture's size alone meanwhile; it would otherwise set it back to the window's.)
            if (cfg.size && cfg.size[0] > 0 && cfg.size[1] > 0) { q.sizeHeld = true; q.outputSize = [cfg.size[0], cfg.size[1]]; q.resize(); await wait(300); }
            report.picture = q.canvas.width + ' x ' + q.canvas.height;
            // The screen's own rate, with the engine standing still.
            { const held = q.paused; q.paused = true; const g = await shownFrames(600); q.paused = held; report.screen_fps = g.length > 3 ? round(1000 / middle(g, 0.5)) : 0; }
            const near = report.screen_fps * (cfg.near_screen || 0.92);
            // Brings a scene on and waits until it is the only one on screen (a scene's first start can take a
            // while: its shaders are built then; that wait is reported too).
            const comeOn = async (name) => {
                const t0 = performance.now();
                q.fixedScene = name;
                let there = false;
                while (performance.now() - t0 < cfg.start_wait_sec * 1000) {
                    const st = q.sceneState || {};
                    if ((st.from === name && !(st.fade > 0)) || (st.to === name && st.fade >= 1)) { there = true; break; }
                    await wait(100);
                }
                return { there, start_sec: round((performance.now() - t0) / 1000, 1) };
            };
            // Times the scene that is on screen: drawn alone, and as the screen showed it through a drop.
            const timeNow = async () => {
                const times = [], gap = Math.max(cfg.seconds * 1000 / cfg.samples, 20), half = Math.floor(cfg.samples / 2);
                let calm = [], shown = [];
                for (let k = 0; k < cfg.samples; k++) {
                    if (k === half) {
                        calm = await shownFrames(cfg.seconds * 250);    // what the screen really gets, on an ordinary stretch
                        if (cfg.drop && q.tryDrop) q.tryDrop();       // a drop, half way: the busiest moment
                        shown = await shownFrames(cfg.seconds * 500);   // and what the screen gets through it
                    }
                    await wait(gap);
                    const held = q.paused; q.paused = true;
                    try { times.push(timeFrame(q, px)); } finally { q.paused = held; }
                }
                const mid = middle(times, 0.5), slow = middle(times, 0.9), out = { ms: round(mid, 1), slow_ms: round(slow, 1) };
                out.alone_fps = round(1000 / Math.max(mid, 0.01)); out.fps = out.alone_fps; out.slow_fps = round(1000 / Math.max(slow, 0.01));
                // The frames really shown count wherever they fell short of the screen's own rate: the ordinary
                // stretch for `fps`, the stretch through the drop for `slowest`.
                if (calm.length > 3 && near > 0) {
                    const a = 1000 / Math.max(middle(calm, 0.5), 0.01);
                    out.shown_fps = round(a);
                    if (a < near) out.fps = Math.min(out.fps, round(a));
                }
                if (shown.length > 3 && near > 0) {
                    const b = 1000 / Math.max(middle(shown, 0.9), 0.01);
                    out.shown_drop_fps = round(b);
                    if (b < near) out.slow_fps = Math.min(out.slow_fps, round(b));
                }
                out.slow_fps = Math.min(out.slow_fps, out.fps);
                out.verdict = out.slow_fps >= cfg.smooth_fps ? 'smooth' : out.slow_fps >= cfg.baseline_fps ? 'ok' : out.fps >= cfg.baseline_fps ? 'dips' : 'too slow';
                return out;
            };
            for (let i = 0; i < names.length; i++) {
                const name = names[i], row = { scene: name, label: sceneLabel(name) };
                if (cfg.onProgress) cfg.onProgress(i, names.length, row.label);
                const on = await comeOn(name);
                row.start_sec = on.start_sec;
                if (!on.there) { row.note = 'did not come on screen in ' + cfg.start_wait_sec + ' s'; report.scenes.push(row); continue; }
                await wait(cfg.settle_sec * 1000);
                Object.assign(row, await timeNow());
                const err = gl.getError(); if (err) row.note = 'graphics error ' + err;
                report.scenes.push(row);
            }
            // The size is checked at the end: a report must not name a size the picture did not keep.
            { const end = q.canvas.width + ' x ' + q.canvas.height; if (end !== report.picture) report.picture += ' (it changed to ' + end + ' during the test)'; }
            // A second look (settings: second_look): the scenes that fell under the baseline are timed once more
            // with the light setting at its lightest step, the picture drawn smaller and scaled up. QRTZ turns
            // that on by itself on a slower computer, so this is what such a computer really shows.
            const lastStep = (lite.steps || [1]).length - 1;
            const slowRows = report.scenes.filter((r) => r.ms !== undefined && r.slow_fps < cfg.baseline_fps);
            if (cfg.second_look && light < lastStep && slowRows.length) {
                q.lightStep = lastStep; q.resize(); await wait(300);
                report.light_picture = q.canvas.width + ' x ' + q.canvas.height;
                for (let i = 0; i < slowRows.length; i++) {
                    const row = slowRows[i];
                    if (cfg.onProgress) cfg.onProgress(i, slowRows.length, row.label + ', with the light setting');
                    const on = await comeOn(row.scene);
                    if (!on.there) continue;
                    await wait(cfg.settle_sec * 1000);
                    const again = await timeNow();
                    row.light_fps = again.fps; row.light_slow_fps = again.slow_fps; row.light_verdict = again.verdict;
                }
            }
        } finally {
            lite.auto = was.auto; q.lightStep = was.light;
            q.fixedScene = was.fixed === undefined ? null : was.fixed; q.paused = was.paused;
            q.sizeHeld = false; q.outputSize = was.size; q.resize();
            running = false;
        }
        const timed = report.scenes.filter((r) => r.ms !== undefined);
        report.summary = {
            scenes: report.scenes.length,
            smooth: timed.filter((r) => r.verdict === 'smooth').length, ok: timed.filter((r) => r.verdict === 'ok').length,
            dips: timed.filter((r) => r.verdict === 'dips').length, too_slow: timed.filter((r) => r.verdict === 'too slow').length,
            not_started: report.scenes.length - timed.length,
            second_look: timed.filter((r) => r.light_fps !== undefined).length,
            second_look_ok: timed.filter((r) => r.light_fps !== undefined && r.light_slow_fps >= cfg.baseline_fps).length,
            slowest: timed.slice().sort((a, b) => a.slow_fps - b.slow_fps || b.slow_ms - a.slow_ms).slice(0, 3).map((r) => r.label),
        };
        report.text = asText(report);
        return report;
    }

    function asText(r) {
        const pad = (s, n) => (String(s) + '                              ').slice(0, n), lines = [];
        lines.push('QRTZ speed test, ' + r.when);
        lines.push('Graphics chip: ' + r.chip);
        lines.push('System: ' + r.system + ', ' + r.processors + ' processor threads' + (r.screen_fps ? ', the screen shows ' + r.screen_fps + ' frames a second' : ', the window was hidden (scenes timed alone)'));
        lines.push('Picture: ' + r.picture + (r.light_step > 0 ? ', the light setting on (step ' + r.light_step + ' of ' + r.light_steps + (r.light_share < 1 ? ': less fine detail, the picture drawn smaller and scaled up)' : ': the full size with less fine detail)') : ' at full quality (the light setting off)'));
        lines.push('');
        lines.push(pad('Scene', 20) + pad('fps', 7) + pad('slowest', 9) + pad('starts in', 11) + 'verdict');
        for (const s of r.scenes) {
            lines.push(s.ms === undefined ? pad(s.label, 20) + (s.note || 'not timed')
                : pad(s.label, 20) + pad(s.fps, 7) + pad(s.slow_fps, 9) + pad(s.start_sec + ' s', 11) + s.verdict
                    + (s.light_fps !== undefined ? '; light setting: ' + s.light_fps + ', slowest ' + s.light_slow_fps + ', ' + s.light_verdict : '') + (s.note ? ' (' + s.note + ')' : ''));
        }
        lines.push('');
        const m = r.summary;
        lines.push(m.smooth + ' smooth (60 or more), ' + m.ok + ' ok (' + r.baseline_fps + ' or more), ' + m.dips + ' dip under ' + r.baseline_fps + ', ' + m.too_slow + ' too slow' + (m.not_started ? ', ' + m.not_started + ' did not start' : '') + '.');
        if (m.slowest.length) lines.push('Heaviest scenes: ' + m.slowest.join(', ') + '.');
        if (m.second_look) lines.push('Light setting: the ' + m.second_look + ' under ' + r.baseline_fps + ' timed again with less fine detail and the picture drawn smaller (' + r.light_picture + ') and scaled up, which QRTZ does by itself on a slower computer: ' + m.second_look_ok + ' of ' + m.second_look + ' then hold ' + r.baseline_fps + ' or more.');
        lines.push('fps: the frames a second this computer can draw of the scene (past the screen\'s own rate when there is room); slowest: in its heaviest moments, a drop included.');
        return lines.join('\n');
    }

    // The test with its progress shown on the page; `show`: leave the report on the page to copy (the website).
    async function runShown(show) {
        const el = overlay();
        el.textContent = 'Speed test: starting…';
        try {
            const r = await run({ onProgress: (i, n, label) => { el.textContent = 'Speed test: ' + label + ' (' + (i + 1) + ' of ' + n + ')'; } });
            if (!show) { el.remove(); return r; }
            el.textContent = '';
            const pre = document.createElement('pre'); pre.textContent = r.text; pre.style.cssText = 'margin:0 0 10px;font:12px/1.5 ui-monospace,Consolas,monospace;white-space:pre-wrap';
            const copy = document.createElement('button'); copy.type = 'button'; copy.textContent = 'Copy the report';
            const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Close';
            for (const b of [copy, close]) b.style.cssText = 'min-height:44px;padding:0 16px;margin-right:8px;border-radius:8px;border:1px solid #556;background:#1d2330;color:#e8eaee;font:inherit;cursor:pointer';
            copy.onclick = () => { navigator.clipboard.writeText(r.text).then(() => { copy.textContent = 'Copied'; }, () => { copy.textContent = 'Select the text and copy it'; }); };
            close.onclick = () => el.remove();
            el.appendChild(pre); el.appendChild(copy); el.appendChild(close);
            return r;
        } catch (e) { el.textContent = 'Speed test could not run: ' + e.message; setTimeout(() => el.remove(), 6000); throw e; }
    }

    window.QRTZSpeedTest = { run, runShown, asText, isRunning: () => running };

    // The website: the page opened with ?speedtest=1 runs it once the engine is up.
    if (/[?&]speedtest=1\b/.test(location.search)) {
        (async () => { for (let i = 0; i < 600 && !(window.qrtz && window.QRTZDemo); i++) await wait(100); await wait(2000); runShown(true).catch(() => {}); })();
    }
})();
