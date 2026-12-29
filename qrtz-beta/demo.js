// The QRTZ browser demo: the virtual crystal reacting to sound, with nothing to install.
//
// The same ideas as the TouchDesigner project, in JavaScript: audio_bands.py's band split,
// auto gain and drop detector; a beat tracker in place of Ableton Link; crystal_motion.py's
// turn, kick, sway, sparkle, shape changes and explosion; and the shaders in shaders.js.
// The numbers are the ones in config/settings.json, copied into SETTINGS below.

(function () {
'use strict';

const SETTINGS = {
    // The Crystal scene's room (scene_crystal in settings.json, D47): the crystal over a glossy floor,
    // the picture a wall behind it. `horizon`: where floor meets wall (0 bottom, 1 top); the floor lies
    // `foot_gap` under the crystal's lowest point, found each frame and followed over `foot_sec` (never under
    // `foot_low`; held while the crystal is in pieces); `floor_dark`: how much of the wall the floor mirrors; `mirror`: how strongly the floor mirrors, fading
    // `mirror_fade` and softening `rough` with height (`soft_size`: how wide the soft copy is blurred,
    // in picture heights); `wall` and `wall_soft`: the wall's brightness and how far out of focus
    // it is; `pool`, `rays`, `ray_count`: the crystal's light on the floor; `haze`: the beam in the
    // air and the mist at the horizon; `drift` and `drift_sec`: how far and how slowly the wall
    // drifts. `on: false` is the flat scene as it was. The Layers land fills the picture, so it keeps the flat scene.
    crystal_room: { on: true, horizon: 0.32, foot_gap: 0.012, foot_low: 0.04, foot_sec: 0.6, floor_dark: 0.65, mirror: 0.55, mirror_fade: 3, rough: 5, soft_size: 0.03, wall: 0.9, wall_soft: 2.5,
                    pool: 0.35, rays: 0.4, ray_count: 9, haze: 0.2, drift: 0.012, drift_sec: 47,
                    // D61 (Dec 26, 2026): the patches of light the crystal throws about the room. `spots`: their brightness
                    // (0: none); `spot_cells`: how many fit once round the crystal; `spot_rainbow`: the share split into a
                    // rainbow; `spot_floor`: their brightness on the floor against the wall; `spot_wall`: how far behind the
                    // crystal the wall is, in picture heights. They travel as the crystal turns; nothing else moves them.
                    spots: 1, spot_cells: 14, spot_rainbow: 0.45, spot_floor: 0.8, spot_wall: 0.5 },
    // The finishing pass (finish in settings.json): what every scene goes through last. `contrast` (0 to 1):
    // darks pushed down and brights up, with black, mid grey and white staying put; `rich`: colour
    // strength, 1 as drawn. `glow`: how
    // strongly the bright parts glow; `glow_from` and `glow_knee`: a part starts to glow at this
    // brightness and glows fully that much higher; `glow_size`: how far the glow spreads, in
    // picture heights. `edge`: how much darker the corners are, starting `edge_from` of the way
    // out. `grain`: a fine film grain. `on: false` shows the scenes as they were.
    // The look pass (Dec 17, 2026; the owner: the graphics should look modern, not like an old visualizer): the
    // pass now works like a lens and a film stock. `soft`: how far out of focus the corners are, from `soft_from`
    // of the way out, blurred `soft_size` picture heights; `fringe`: how far red and blue part at the corners;
    // `highlights`: how much the brightest colours wash toward white; `tone`: darks cool, brights warm; `lift`:
    // how far black is lifted; `halo`: a second glow `halo_size` times wider. `looks`: the panel's Look buttons,
    // each a set of these values; the panel's sliders change them and are remembered on that computer.
    // settings.json "look_link" (Dec 29, 2026): Share look. `address`: where a shared look's link points when QRTZ runs as the app, which has no
    // address of its own (on the website the link is the page's own address).
    start_up: { shaders_at_once: 2 },   // how many of the shaders the page does not wait for are being built at a time (see Pass.beginHeld)
    look_link: { address: 'https://scenebiscuit.com/qrtz-beta/', keep: 40 },      // keep: how many looks the saved list holds
    // settings.json "alive" (Dec 28, 2026; the owner, after the Doodle eye's crawl: "make the whole scene alive. for every scene"):
    // the living layer, in the finishing pass (finish.glsl). The picture is laid out in soft patches `cell` picture heights
    // across (finer ones, `fine` of that, under them), and each creeps up to `amount` picture heights along a path of its own,
    // a step and a rest; the clock runs `speed` steps a second at full music, `still` of that in silence, `mids` more at full
    // mids. Round the crystal (within 0.7 of `crystal_reach` picture heights, fading out by 1.5 of it) the picture is `crystal_calm` calmer, so the crystal stays the
    // steady thing. `scenes`: each scene's share of it (any scene not named: 1; 0 leaves a scene as it is).
    // The pulse (the owner: "it should be like a live pulsing energy"): the patches creep `energy` more at full music; the bass
    // (counted against how loud it has lately been, so a quiet recording pulses as far as a loud one) swells the whole picture
    // `pulse` picture heights out from the crystal, rising in `pulse_rise` s and easing back in `pulse_fall`; and a slow roll
    // `wave` picture heights high and `wave_long` long travels out from the crystal, one length every `wave_beats` beats.
    // (Dec 28, 2026, the owner: "add more organic movement based on the beats", "the movement is the most integral part": the swell
    // leaves the crystal and reaches the picture's edge a moment later and softer, each third of the way `pulse_lag` s behind the
    // last, a breath going out through the scene; 0: the whole picture at once, as before. `pulse` 0.012 became 0.016.)
    // The beat (the owner: "every object in the scene should react to the beat"): on every beat each patch kicks `beat` picture
    // heights its own way and comes back (a gate open `beat_hold` s from the beat, followed up in `beat_rise` s and back in
    // `beat_fall`, so it is a throb and never a jump), and leans `sway` picture heights to its own side, one side a beat and the
    // other the next (eased over `sway_sec`). Both are there with any music and gone in silence.
    // All of it is motion; none of it changes the light. Paint drip is left out (the owner: leave it alone unless asked by name).
    alive: { amount: 0.0035, cell: 0.09, fine: 0.41, speed: 1.2, still: 0.5, mids: 0.5, crystal_calm: 0.85, crystal_reach: 0.3,
             energy: 0.8, pulse: 0.016, pulse_lag: 0.07, pulse_rise: 0.1, pulse_fall: 0.4, wave: 0.004, wave_long: 0.8, wave_beats: 4,
             beat: 0.006, beat_hold: 0.08, beat_rise: 0.06, beat_fall: 0.25, sway: 0.003, sway_sec: 0.12,
             scenes: { mandala: 0.5, organic: 0.5, cymatics: 0.5, grid: 0.5, flow: 0.5, drip: 0, doodle: 0.4, ink: 0.5 } },
    finish: { on: true, contrast: 0.45, rich: 1.05, glow: 0.3, glow_from: 0.55, glow_knee: 0.35, glow_size: 0.03, edge: 0.3, edge_from: 0.5, grain: 0.04,
              soft: 0.5, soft_from: 0.45, soft_size: 0.012, fringe: 0.006, highlights: 0.3, tone: 1, warm: 0, lift: 0.025, halo: 0.16, halo_size: 3.5,
              looks: {
                  raw: { contrast: 0, rich: 1, glow: 0, halo: 0, soft: 0, fringe: 0, highlights: 0, tone: 0, warm: 0, lift: 0, edge: 0, grain: 0 },
                  film: { contrast: 0.45, rich: 1.05, glow: 0.3, halo: 0.16, soft: 0.5, fringe: 0.006, highlights: 0.3, tone: 1, warm: 0, lift: 0.025, edge: 0.3, grain: 0.04 },
                  clean: { contrast: 0.3, rich: 1.1, glow: 0.15, halo: 0.05, soft: 0, fringe: 0, highlights: 0.3, tone: 0.2, warm: 0, lift: 0, edge: 0.1, grain: 0 },
                  dream: { contrast: 0.15, rich: 0.9, glow: 0.8, halo: 0.7, soft: 1, fringe: 0.012, highlights: 0.9, tone: 1.4, warm: 0.15, lift: 0.06, edge: 0.35, grain: 0.04 },
                  noir: { contrast: 0.85, rich: 0.06, glow: 0.2, halo: 0.1, soft: 0.4, fringe: 0, highlights: 0.2, tone: 0, warm: 0, lift: 0, edge: 0.5, grain: 0.1 },
                  neon: { contrast: 0.6, rich: 1.55, glow: 0.55, halo: 0.3, soft: 0.2, fringe: 0.016, highlights: 0.1, tone: 0.4, warm: -0.2, lift: 0, edge: 0.25, grain: 0.02 },
                  amber: { contrast: 0.35, rich: 1.15, glow: 0.4, halo: 0.25, soft: 0.5, fringe: 0.006, highlights: 0.4, tone: 1.6, warm: 0.8, lift: 0.04, edge: 0.35, grain: 0.06 },
                  ice: { contrast: 0.5, rich: 0.8, glow: 0.35, halo: 0.2, soft: 0.3, fringe: 0.004, highlights: 0.6, tone: 0.3, warm: -0.8, lift: 0.03, edge: 0.3, grain: 0.03 },
              } },
    audio: {
        // In the app, when computer sound stops by itself (a sleep, a change of speakers), the panel
        // tries to take it up again after each of these waits, in seconds, then gives up.
        computer_sound_retry_sec: [1, 3, 8, 20],
        bands_hz: { bass: [20, 150], mids: [150, 2000], treble: [4000, 16000] },
        band_gain: { bass: 2, mids: 2.5, treble: 5 },
        auto_gain: { target: 0.25, max: 12, halflife_sec: 20, rise_sec: 2, floor: 0.002 },
        meter_floor_db: -48, meter_attack_sec: 0.02, meter_release_sec: 0.3,
        attack_sec: 0.05, release_sec: 0.3, fluid_sec: 0.07,
        drop_breakdown_ratio: 0.35, drop_breakdown_sec: 4, drop_return_ratio: 0.6, drop_rise_ratio: 3,
        drop_rise_min_level: 0.2, drop_rise_sec: 1.5, drop_min_bass: 0.05, drop_reference_halflife_sec: 60,
        drop_min_music_sec: 30, drop_silence_reset_sec: 3, drop_min_level: 0.03, drop_jump_ratio: 2,
        drop_jump_min_level: 0.3, drop_jump_lag_sec: 1, drop_band_share: 0.35, drop_ranges_needed: 3,
        drop_hit_bars: 2, drop_full_follow_sec: 0.3, drop_beat_window: 0.35, drop_flag_hold_sec: 0.25,
        drop_cooldown_bars: 16, drop_manual_min_gap_sec: 0.5, fallback_bpm: 128,
        // The page's own beat tracker only (the project gets its beat from Link). How late a kick
        // shows in the tracker's readings, measured by the offline test (65 to 70 ms at 100 to
        // 172 BPM; the analyser's 46 ms window is most of it), and about how long a frame takes
        // to reach the screen. The beat runs this far ahead, less the sound's own way to the
        // speakers, which the browser reports.
        beat_analysis_lag_sec: 0.065, beat_display_lag_sec: 0.03,
    },
    // A drop of its own for every scene (D45, Dec 15, 2026, owner: "it should be unique to each scene").
    // `ways`: which of the crystal's ways to break (crystal.drop_ways) a scene uses; a scene not named uses
    // them all. Then each scene's own motion, all fading with the drop: Flow winds its ribbons `flow_whip`
    // radians into a whirl and the pieces bend them `flow_bend` times as far; in Grid each tile turns its own
    // way, up to `grid_tumble` turns, and snaps back; in Mandala `mandala_rings` rings of petals turn against
    // each other by `mandala_swirl` radians; in both a ring runs outward and pushes the pattern `push` picture
    // heights; in Cymatics a shock ring `cymatics_ridge` tall leaves the plate `cymatics_flat` flat behind it;
    // in Organic the paint blooms `organic_bloom` outward from the crystal and is drawn back.
    // Dec 28, 2026 (the owner: "think about how to use the crystal in relevant ways to the scenes relative to the drop/explosion"):
    // every scene's break now belongs to its world, where sixteen of them took any of the five at random. The Particle vortex
    // catches the pieces in its whirl; Fibre optics throws them out along its strands; in City and Mountains they fall; Contour
    // lines and Prism cut the crystal in slabs; Liquid glass and Ink send them out as a ring; the mirrors and panes (Funhouse,
    // Shaders, Dancing shadows) slide apart in slabs. Paint drip, Doodle eye, Door and Crystal only are as they were.
    drops: { ways: { organic: ['fall', 'spiral'], flow: ['spiral', 'slices'], grid: ['burst', 'spiral'], mandala: ['ring', 'spiral'],
                     cymatics: ['ring', 'burst'], shards: ['burst', 'fall'],
                     vortex: ['spiral', 'ring'], pipes: ['burst', 'ring'], city: ['fall', 'slices'], terrain: ['fall', 'burst'], topography: ['slices', 'ring'], liquid: ['fall', 'ring'], ink: ['ring', 'spiral'], prism: ['slices', 'ring'], particles: ['burst', 'spiral'], deck: ['slices', 'burst'], shadows: ['fall', 'slices'], funhouse: ['slices', 'burst'], garden: ['burst', 'fall'], supernova: ['burst', 'ring'] },
             flow_whip: 2.4, flow_bend: 2.5, grid_tumble: 0.3, mandala_swirl: 0.6, mandala_rings: 2, push: 0.05,
             cymatics_flat: 0.9, cymatics_ridge: 0.8, organic_bloom: 0.4 },
    crystal: {
        turn_bars: 8, gem_size: 0.54, gem_tilt_deg: 28, ior: 1.55, refraction: 0.45, dispersion: 0.05,
        bass_breathe: 0.15, bass_pulse: 0.05, pulse_from: 0.35, pulse_floor: 0.05, pulse_rise_sec: 0.05,
        pulse_fall_sec: 0.25, pulse_peak_halflife_sec: 30, treble_sparkle: 1.5,
        facet_base: 0.7, facet_contrast: 0.9, gem_edge_glow: 0.0, glint_gain: 1.4, background_dim: 0.45,
        white_knee: 0.5, white_max: 0.88, halo_shadow: 0.8, beat_pulse: 0.06, beat_kick_release_sec: 0.18, beat_kick_rise_sec: 0.05,
        beat_twist_deg: 6, beat_kick_window_sec: 0.12, beat_spin_gain: 1.5, beat_spin_release_sec: 0.3, heavy_spin_gain: 0.5,
        sparkle_rise_sec: 0.5, sparkle_fall_sec: 1, sway_deg: 9, sway_bars: 2,
        move_change_bars: [2, 4, 4, 8], move_glide_bars: 1, move_spin_range: [0.6, 1.3],
        move_spin_reverse_chance: 0.2, move_sway_size_range: [0.5, 1.5], move_sway_speed_range: [0.5, 1.5],
        move_tilt_deg: 8, move_roll_deg: 6, motion_attack_sec: 0.15, motion_release_sec: 1.5,
        // `calm` (D79, Dec 28, 2026; the owner: "the camera movements are more impactful than the crystal movements"):
        // how much of the crystal's own movement is taken out (0: none), reached over `calm_sec`; the scenes in
        // `calm_keep` keep all of it (the owner's "leave that alone" scenes, whose movement is the crystal's).
        calm: 0.6, calm_sec: 2, calm_keep: ['mandala', 'organic', 'cymatics', 'grid', 'flow'],
        motion_floor_bass: 0.1, motion_peak_halflife_sec: 60, motion_full_at: 0.6, idle_motion: 0.12,
        idle_spin: 0.25, punch_floor_level: 0.25, punch_from: 0.35, punch_full_at: 0.7,
        shapes: ['brilliant', 'layers', 'disco', 'cluster', 'skull', 'eyeball', 'ball'],
        eye_iris: 0.62, eye_pupil: 0.24, eye_sclera: 0.75, eye_veins: 0.35, eye_iris_color: [0.36, 0.56, 0.6],
        eye_iris_tint: 0.6, eye_catchlight: 0.9, eye_look_deg: 26, eye_look_dirs_deg: [-140, -40], eye_look_spread_deg: 12,
        eye_hold_sec_range: [2, 5], eye_move_sec: 0.5, eye_blink_close_sec: 0.1, eye_blink_open_sec: 0.22,
        eye_blink_wait_sec_range: [3, 7], eye_double_blink_chance: 0.15, eye_double_blink_gap_sec: 0.2, eye_center_chance: 0.3,
        structure_size: 1.05, structure_edge_glow: 0.0, structure_lean_deg: 10, model_tilt_deg: 12,
        model: { file: 'models/marble_bust', grid: 96, span: 1.1 },
        // Dec 27, 2026: the crystals carved from a grid like the bust, by the shape's name (scripts/model_sculpt.py made the cluster and the skull).
        models: { model: 'models/marble_bust', cluster: 'models/quartz_cluster', skull: 'models/crystal_skull' },
        sphere_change_sec: 8, sphere_size: 0.42, disco_rows: 22, disco_size: 0.62, disco_grout: 0.09,
        disco_scatter: 0.09, disco_twinkle: 0.5, disco_bubble: 0.2, shape_change_interval_sec: 90,
        // Auto's crystals (Dec 17, 2026; the owner: "the layers crystal clashes with a lot of the scenes, need some way
        // to take it out of the rotation or only pair it with certain scenes, maybe create an 'auto' section for
        // crystal as well"). `out`: crystals Auto never brings up (the panel's tick boxes); `only_with`: for a crystal,
        // the only scenes Auto brings it up in. A crystal picked by hand is held until Auto is pressed.
        auto: { out: [], only_with: { layers: ['organic', 'flow', 'mandala', 'deck', 'crystal', 'cymatics'] } },
        camera_distance: 3, camera_lens: 1.6, render_samples: 2,
        // Real glass (Dec 15, 2026). `amount`: 0 the first look (every facet evenly lit), 1 glass as it is, with no
        // light of its own: it shows the picture where a ray leaves it forward, the dark room behind the camera
        // where it leaves backward (`room`: how bright that room is), and the room's lamps as flashes (`lamps`:
        // their brightness; `lamp_size`: bigger is smaller and sharper). Its surface mirrors the room too, `mirror`
        // of the light head-on (0.04 glass, 0.17 diamond) and nearly all of it at a glancing angle; `reach`: how
        // far across the picture a mirrored ray reaches. With it on, the gem bends the picture `bend` times as
        // far and splits its colours `fire` times as much. The colours never stripe a facet's edge: one ray is
        // followed and red and blue are turned a little less and more than it, so a whole facet flashes warm
        // or cool as it catches a lamp's edge. So far only the Brilliant has it (and its 24 small facets, as a
        // real brilliant is cut); the other crystals keep their own look.
        // (Third pass, Dec 15: the Brilliant read as a dark, hollow bowl. `glow` is the light a cut stone
        // returns from the lit room above and behind the camera, dark only straight back where the viewer stands;
        // `stone` is how strongly its inside mirrors: 1.55 is glass, which leaks light out of the back; 2.4 diamond.)
        real: { amount: 1, room: 0.45, lamps: 3, lamp_size: 90, mirror: 0.12, reach: 0.5, bend: 1.55, fire: 0.6, glow: 0.55, stone: 2.2 },
        // The Marble bust as clear crystal (D33 b, Dec 15, 2026; it was an oil slick of rainbow bands). `size`:
        // its size against the other figures; `fire`: how far it splits colours, as a share of the gem's;
        // `body` and `tint`: how much its thick parts hold back the light, and the colour of the glass seen
        // there; `frost`: how milky the thick parts are, lit softly from above (0 clear glass); `sheen`: the broad soft light mirrored along its form; `calm`: how far the light's way out
        // follows its way in (1) and not every bump of the far side (0), which keeps the picture readable in it.
        statue: { size: 1.3, fire: 0.5, body: 1.6, tint: [0.62, 0.86, 1.0], sheen: 0.5, calm: 0.8, frost: 0.5 },
        // Dec 27, 2026: a carved crystal's own glass, over the statue's numbers. The quartz is clear with more fire; the skull a little milky.
        statue_by: { cluster: { size: 1.35, fire: 0.9, body: 0.8, tint: [0.80, 0.92, 1.0], sheen: 0.8, calm: 0.6, frost: 0.22 }, skull: { size: 1.3, fire: 0.7, body: 1.2, tint: [0.70, 0.88, 1.0], sheen: 0.6, calm: 0.7, frost: 0.28 } },
        eye_wet: 0.6,       // how much of the room the eye's wet surface mirrors
        // The Layers shape: the brilliant built from layer_count flat plates, like a contour model,
        // that the bass pushes apart, from layer_gap_min to layer_gap_max gem sizes between
        // neighbours, opening over layer_open_sec and closing over layer_close_sec.
        layer_count: 10, layer_gap_min: 0.04, layer_gap_max: 0.3, layer_open_sec: 0.06, layer_close_sec: 0.45,
        explode_out_beats: 0.5, explode_hold_beats: 16, explode_reform_beats: 6, explode_every_bars: 32,
        // No two drops alike (D45, Dec 15, 2026, owner: "too static with the patterns it breaks into"). Each drop
        // cuts the crystal afresh, into pieces `shard_size_range` wide [calm music, hard music] (smaller is more
        // pieces; not under 0.085), and sends them one of `drop_ways`, never the same twice running: burst (all
        // over the picture), spiral (three arms wound `shard_wind` radians), slices (slabs that slide
        // `shard_slide` picture heights apart), ring (radius `shard_ring`), fall (sinking `shard_fall_per_bar`).
        drop_ways: ['burst', 'spiral', 'slices', 'ring', 'fall'], shard_size_range: [0.15, 0.09], shard_wind: 2.6, shard_slide: 0.3,
        shard_ring: 0.36, shard_fall_per_bar: 0.12,
        explode_min_intensity: 0.6, shard_gem_size: 0.85, shard_spread: 1.1, shard_size: 0.11,
        shard_grow: 1.5, shard_spin: 1.2, shard_turns_per_bar: 0.205, shard_spin_max: 2,
        shard_pulse_release_sec: 0.25, shard_pulse_rise_sec: 0.07, shard_pulse_size: 0.12,
        // Dec 28, 2026 (the owner: "the break/drop and pieces spinning needs to be refined for every scene", "for the crystal").
        // The pieces spun flat like cards, up to `shard_spin_max` 6 times for one turn of the cloud (now 2), hung dead still
        // and swelled by `shard_pulse_size` 0.3 on every kick (now 0.12). Now each turns over in depth as it hangs
        // (`shard_tumble`, 0: flat as before; up to `shard_flip_max` times over for one turn of the cloud), so it narrows to
        // its edge, opens again and catches the light as it comes round. They leave one after another, the outside of the
        // crystal first and its heart last, and come home the other way round (`shard_stagger`: how far apart, 0 all at
        // once). While they hang each floats on a slow path of its own (`shard_float` picture heights), they drift
        // `shard_drift` further out each bar, and a kick pushes them out by `shard_pulse_push`. The cuts light up for a
        // moment as it breaks and as it comes together (`shard_crack`, 0: not).
        // (Later that day the owner: "the shards are layering over the crystals". With the stagger, half the pieces were home, a part-built
        // crystal, while the rest flew across it for seconds on the way back. `shard_stagger` is 0 again: all the pieces travel together.)
        shard_tumble: 1, shard_flip_max: 3, shard_quads: true, shard_stagger: 0, shard_float: 0.03, shard_drift: 0.05, shard_pulse_push: 0.05, shard_crack: 0.6,
        // Dec 15 (owner: the explosion looks very plain): the pieces are chips of glass, not flat cut-outs. They differ
        // in size by `shard_depth` (near ones big and far-flung, far ones small and dimmer); each face leans
        // `shard_lean` from the screen and tumbles, so it lets `shard_clear` of the picture behind through, bent
        // `shard_bend` picture heights, and flashes `shard_flash` bright as it catches a lamp; the cut edge,
        // `shard_bevel` wide, is bright toward the light and dark away from it. The burst also sends one ring
        // over the whole picture, `explode_ripple` strong (0: none).
        shard_depth: 0.8, shard_lean: 0.6, shard_flash: 0.7, shard_clear: 0.5, shard_bend: 0.12, shard_bevel: 0.014, explode_ripple: 1.5,
    },
    beats_per_bar: 4,
    max_flashes_per_second: 3,
    palette: ['#2b1f5c', '#0e6f8a', '#e26d3c', '#f2c14e'],
    // The project's palettes (settings.json "palettes"), and how the scenes take their colors
    // from the picture on screen (photo_deck "palette_from_photos", "palette_fade_sec", ...).
    palettes: {
        dusk: ['#2b1f5c', '#0e6f8a', '#e26d3c', '#f2c14e'],
        ember: ['#14070f', '#6a1b4d', '#e2522f', '#f6c453'],
        tide: ['#04121c', '#0e4d64', '#30b0c7', '#d8f3f0'],
        aura: ['#0d0a1f', '#4b2a8a', '#c56cf0', '#ffe3fa'],
    },
    palette_from_photos: true, palette_fade_sec: 2, palette_saturation: 1.3, palette_contrast: 1.3,
    recolor_fade_sec: 0.5,  // the picture recolors to a chosen palette (photo_fx.glsl's uRecolor)
    blackout_fade_sec: 0.5, // settings.json output.blackout_fade_sec: B fades the picture to black, and back
    // settings.json operator_screen: the Controls card's sliders and how far they go.
    // take_fade_bars: how long a Take's scene and picture fades last.
    operator: { controls: ['warp', 'ripple', 'intensity', 'bass', 'mids', 'treble'], control_max: 2, take_fade_bars: 1,
                silence_flag_sec: 3, beat_quiet_sec: 2, log_lines: 3, log_keep: 200, meter_peak_fall_sec: 1.5, fps_warn: 30, fps_alert: 20,
                // A frame more than late_frame_ms after the one before is late; late_report_min of them within late_report_sec are logged.
                late_frame_ms: 30, late_report_sec: 10, late_report_min: 5,
                // With Preview full screen: how wide Live is drawn behind it (only a clip saved meanwhile shows it), and how wide Preview is while an output screen shows Live.
                behind_across: 1280, beside_output_across: 1280 },
    // The operator's keys, from settings.json (scene_change.keys, audio.drop_manual_key, output.key_blackout,
    // shader_deck.key_next, photo_deck.key_*, light_modes.key_hanging, virtual_crystal.key_*,
    // crystal_images.key_*, operator_screen.key_*). README.md's Keys section lists them.
    keys: {
        scenes: { organic: '1', flow: '2', grid: '3', shards: '4', mandala: '5', deck: '6', auto: '0' },
        next_shader: 'k', drop: 'j', blackout: 'b', hanging: 'h',
        shape: 'n', model: 'm', satellite: 's', skin_next: 'c', skin_on: 'v',
        photo_next: 'i', recolor: 'p', photos: 'o', get_art: 'r', get_asset: 'g',
        window: 'u', window_fit: 'f', fullscreen: 'F1', clip: 'x', dive: 'd', orbit: 'a',
    },
    // settings.json "clips" (D10): Save clip (X) saves the last `seconds` of Program with its sound as an
    // MP4, from a rolling memory encoded at `fps` and `video_mbps`, a keyframe every `keyframe_sec`.
    // `enabled` false turns it off (the encoding never stops while it's on, which costs a little).
    // The encoder may hold up to `queue_sec` seconds of frames waiting; past that, frames are left out.
    // The clip is `landscape` or `vertical` pixels (the panel's switch; `shape` until one is picked),
    // cut from Program, a vertical strip following the crystal sideways by `follow_crystal`. While
    // clips are on, Program renders big enough that the part a clip shows is `render_height` tall;
    // if its frame rate stays under `slow_fps` (or the clip's under `clip_min_fps`) for `slow_sec`,
    // it steps down to `light_render_height`, then to its view's own size (0 there, or in
    // render_height, means the view's size), and tries the bigger size again when the crystal
    // changes shape, until that has failed `slow_tries` times in a row. While it renders bigger
    // for clips the crystal takes `render_samples` per pixel (crystal.render_samples otherwise).
    clips: { enabled: true, seconds: 30, fps: 30, video_mbps: 8, audio_kbps: 192, keyframe_sec: 1, queue_sec: 1,
             shape: 'landscape', landscape: [1920, 1080], vertical: [1080, 1920], follow_crystal: 1,
             render_height: 1080, light_render_height: 720, render_samples: 1,
             slow_fps: 30, clip_min_fps: 24, slow_sec: 5, slow_tries: 3 },
    // settings.json "lite" (D82): the light setting, for a computer whose graphics chip can't keep up. When
    // Program's frame rate stays under `slow_fps` for `slow_sec`, the picture is drawn one step smaller and the
    // screen scales it up (`steps`: the share of its full size, across and down; never under `min_height`
    // pixels tall), and the crystal takes `samples` lines of sight a pixel. `settle_sec` later it looks again:
    // if two steps didn't make it `gain` faster (0.1: a tenth), the size isn't what holds it back (a screen
    // at 30 Hz, or the processor) and it goes back. After `fast_sec` at `fast_fps` or more it tries one step
    // bigger; a try that turns slow goes back down, and after `tries` of those it stays, in that scene. Each
    // scene keeps the step it needed, also for the next run (`remember`). `auto` false: it stays at `step`.
    lite: { auto: true, step: 0, steps: [1, 0.75, 0.56, 0.42, 0.32], min_height: 270, samples: 1,
             slow_fps: 40, slow_sec: 4, settle_sec: 3, gain: 0.1, fast_fps: 50, fast_sec: 20, tries: 1, remember: true,
             lost_wait_sec: 2, lost_max: 3, lost_within_sec: 300 },
    // settings.json "particles" (D29): the Particles scene, the picture as `columns` points across
    // (rows to fit 16:9; 192 is the light setting), each `point_size` grid steps wide at rest and up
    // to `thin` thinner when pushed. A touch (D28) reaches `radius` picture heights and pushes with
    // `force`; `spring` pulls a point back to its place, `drag` slows it, `swirl` curls a moving
    // point sideways, `reach` is the farthest it may go; a moving point leaves a streak for `trail_sec`.
    // settings.json "topo": the Layers crystal (crystal_topo.glsl), a block of land cut into
    // `layers` stacked contour slabs on a rounded square base, `size` of the gem's size to its
    // edge and `height` of that tall, seen from `view_deg` round and leaning `tilt_deg` toward the
    // camera. The model holds that view (`turn`: how much of the crystal's turning it follows, 0
    // for none); the slabs move one by one. Lift: the bass opens the gaps from `gap_min` to
    // `gap_max` slab thicknesses (over crystal.layer_open_sec and layer_close_sec), and a wave of
    // wider and narrower gaps (`wave_amount`, `waves` of them in the stack) climbs the stack
    // `wave_per_bar` times a bar. Turn: each slab swings up to `twist_deg` either way,
    // `twist_swings` times for each turn of the crystal, each `twist_lag_deg` behind the one below.
    // Slide: each slab drifts `slide_rest` of the base's half-width, plus `slide_mids` times the
    // mids. The land holds a form for `hold_bars` bars, then morphs into the next one in `lands`
    // over `morph_bars` bars. `freq` and `detail`: the small bumps; `drift`: how fast they creep.
    // Look: the slabs are crystal, `glass` of the way from a matte model (0: `tint` in the light,
    // `shade` in shadow, mixed `palette` of the way to the palette's second colour) to clear glass
    // (1) that bends the picture like the other crystals, `bend` times as far as they do, and
    // `depth` times further again at the top slab than at the base (so each terrace shifts the
    // picture a step). `rim`: the light each terrace's cut edge catches, `edge`: the lit top of a
    // wall (the palette's brightest colour), `shadow`: how deep the shadow under a slab is.
    // `steps` and `samples`: quality (4 and 1 is the light setting); `land_size`: the land's
    // height is drawn into an image this many pixels square once a frame, which the slabs read.
    // (Dec 15, fifth build: the land is real country, as on a contour map: `lands` are a mountain range, a
    // volcano, canyon country, a glacier's valley, islands and a massif; `freq` is how many ridges and
    // valleys fit across the block, `detail` how rugged it is.)
    // Dec 15 (owner: a map, not a tall stack): the model is low and wide and seen from higher up. Land below `sea`
    // (0 to 1 of its height) is cut away down to the base sheet, and toward the sheet's border the land sinks by
    // `coast` (1: an island on the sheet), so every slab is a contour line of its own size and shape. The sea rises
    // and falls by `tide` every `tide_bars` bars, so the outlines grow and shrink. `fire`: the colour fringes, as a
    // share of the crystal's.
    // Later (owner: no square background, and it should morph to different looking shapes more): no sheet lies under
    // the land; each form ends at its own outline (`coast` 1): long, round, three-armed, a block, a ring, a cluster
    // of towers, so the model's whole shape changes as it morphs, every `hold_bars` bars. `top_tint`: how far the
    // summits take the palette's brightest colour (the shore keeps `tint`), as a map colours height.
    topo: { layers: 20, size: 1.3, height: 0.42, view_deg: 32, tilt_deg: 44, turn: 0, sea: 0.16, coast: 1, tide: 0.03, tide_bars: 8, fire: 0.4, top_tint: 0.5,
            // how sharp each land is, 0 (round and low) to 1 (tall and jagged): the mood picks by it (D36)
            sharpness: { atoll: 0, islands: 0.15, volcano: 0.3, valley: 0.45, massif: 0.6, canyon: 0.7, range: 0.85, spires: 1 },
            gap_min: 0.3, gap_max: 1.0, wave_amount: 0.9, waves: 1.25, wave_per_bar: 0.5,
            twist_deg: 7, twist_swings: 2, twist_lag_deg: 26, slide_rest: 0.01, slide_mids: 0.05,
            lands: ['range', 'atoll', 'volcano', 'spires', 'canyon', 'islands', 'massif', 'valley'], hold_bars: 4, morph_bars: 2,
            freq: 2.4, detail: 0.8, drift: 0.01, glass: 0.9, bend: 0.6, depth: 2.5, rim: 0.35, tint: '#f2f5fb', shade: '#3d4d6e', palette: 0.25,
            edge: 0.25, shadow: 0.45, steps: 9, samples: 2, land_size: 1024,
            // The map spreads out (owner, Dec 15, 2026: the layers should spread across more of the screen; the map
            // should cover the whole screen and the crystal turn into parts of the land). The Layers crystal arrives the
            // size of a crystal and over `spread_bars` bars grows into a map `spread` of the way (0: it stays a model;
            // 1: all the way) to `spread_size` gem sizes across, wider than the picture, seen from `spread_tilt_deg`
            // above and `spread_height` of its width high; the form keeps the middle (the map is `spread_zoom` forms
            // wide) and other lands `surround` high lie round it, out past the picture's edges. `spread_steps`:
            // the steps through a slab then (the view is steeper, so fewer do); `spread_twist`: how much of the
            // slabs' turning and sliding is left then.
            spread: 1, spread_bars: 3, spread_size: 5.4, spread_tilt_deg: 60, spread_height: 0.085, spread_zoom: 2.9, surround: 0.7,
            spread_steps: 5, spread_twist: 0.3,
            // Dec 17, 2026: spread over the whole picture, the land buried the Shards' pieces and the Twin vortex's
            // particles. `spread_scenes`: the share of the spread in a scene (any not named: 1), eased over `spread_scene_sec`.
            spread_scenes: { shards: 0, vortex: 0 }, spread_scene_sec: 1.5 },
    // settings.json "cymatics" (D27): the Cymatics scene (scene_cymatics.glsl), held with `key`.
    // The strongest pitch between `lo_hz` and `hi_hz` (higher notes favoured by `tilt_db` an
    // octave, followed over `pitch_sec`) picks the pattern: from `petals`[0] to [1] around and
    // `rings`[0] to [1] outward, finer for a higher note. A new pattern is taken on a new bar, no
    // sooner than `hold_bars` after the last, and melts in over `melt_bars`. The ripples stand
    // `height` tall plus `bass_height` times the bass (followed over `height_sec`); `relief` is how
    // strongly the light shows them, `sand` the bright still lines, `bend` the crystal's bending,
    // `crystal` how much of the crystal shows, `turn_rate` the pattern's turn for each turn of
    // the crystal.
    cymatics: { key: '9', lo_hz: 180, hi_hz: 2400, tilt_db: 3, pitch_sec: 1.5, petals: [4, 16], rings: [3, 10], hold_bars: 1, melt_bars: 1,
                height: 0.5, bass_height: 1.4, height_sec: 0.15, relief: 1, sand: 0.5, bend: 0.05, crystal: 0.75, turn_rate: 0.35, brightness: 0.8, inner: 0, inner_sand: 0.45, inner_plate: 0.7,
                // Round the crystal the plate lies flat out to `inner` image heights (owner, Dec 15: no bulge circling
                // in the middle): no ripples there, only a fine figure of sand lines `inner_sand` bright on a plate
                // `inner_plate` bright, when `inner` is about 0.48. It is 0 (the ripples run to the middle, as the owner liked
                // them): the bulge they meant turned out to be the music's push, in every scene.
                // The plate is never still: the rings run outward `travel` times the music's flow, and the petals
                // wind into a spiral and back, `swirl_deg` at the plate's edge, `swirl_rate` times the flow.
                travel: 1.3, swirl_deg: 50, swirl_rate: 4,
                // Dec 29, 2026 (the scene read as soft blobs). cam_lean: the camera leans from straight down by up to this, radians (0: the flat
                // view, as it was), cam_lean_min at least, there and back every cam_lean_sec seconds; cam_haze: how fast the far plate fades into
                // haze, cam_haze_light: the haze's brightness. sand_light: grains of sand on the still lines, their brightness (0: none), sand_grains
                // across one image height, sand_still: how still the plate must be for sand to settle; fine: fine ripples riding on the big ones
                // (0: none); gloss: a second, tight highlight (0: none).
                cam_lean: 0.6, cam_lean_min: 0.1, cam_lean_sec: 52, cam_haze: 1.5, cam_haze_light: 0.5,
                sand_light: 0.55, sand_grains: 230, sand_still: 0.16, fine: 0.16, gloss: 0.35 },
    // settings.json "name" (D11): a name (or a logo) through the crystal. The letters are `size`
    // of the picture's height (smaller if the line is wider than `max_width` of the picture), in
    // `color` and the `font` family at `weight`, `opacity` solid; a logo fits inside `max_width`
    // by `logo_height`. Shown, it fades in over `fade_bars`, stays until `show_bars` have passed
    // and fades out; `on_track_change` shows it again when a track starts. The bass swells it by
    // up to `swell`.
    name: { size: 0.22, color: '#ffffff', font: 'Inter, "Segoe UI", Helvetica, Arial, sans-serif', weight: 800, opacity: 0.92, max_width: 0.86,
            logo_height: 0.5, show_bars: 8, fade_bars: 2, on_track_change: 1, swell: 0.04 },
    // settings.json "look" (D16): a look for each DJ, made from their name. The name is the seed, so the
    // same name gives the same look on any computer (as long as these lists stay as they are: changing
    // one changes every name's look). `shapes`: the crystals it picks from. `scenes`: the scenes it
    // picks `scene_count` favourites from, for Auto to rotate through. `controls`: each slider's range
    // [from, to]. `palette`: its own four colours, darkest to brightest: a first hue anywhere on the
    // colour wheel, the other three turned from it by one of `schemes` (degrees), each with a
    // saturation (`sat`) and a lightness (`light`) picked inside its [from, to].
    look: {
        shapes: ['brilliant', 'layers', 'disco', 'cluster', 'skull', 'eyeball', 'ball'],
        scenes: ['organic', 'flow', 'grid', 'shards', 'mandala', 'deck', 'crystal', 'particles', 'prism', 'cymatics', 'topography', 'drip', 'liquid', 'terrain', 'vortex', 'city', 'door', 'pipes', 'ink', 'doodle', 'shadows', 'funhouse', 'garden', 'supernova'],
        scene_count: 5,
        controls: { warp: [0.7, 1.5], ripple: [0.6, 1.5] },
        palette: {
            schemes: [[0, 30, 55], [20, 150, 175], [-35, -160, -135], [0, 180, 205], [30, -120, -95], [-20, 60, 40]],
            sat: [[0.45, 0.7], [0.55, 0.8], [0.7, 0.9], [0.6, 0.95]],
            light: [[0.06, 0.1], [0.24, 0.34], [0.52, 0.62], [0.82, 0.9]],
        },
    },
    // settings.json "topography" (D41): the Topography scene (scene_topography.glsl), land drawn in fine lines.
    // The land is the Layers crystal's (topo: its lands, sea and detail), one map `span` wide, mirrored past
    // its edges, held `hold_bars` and morphed over `morph_bars` (times the mood's pace). The camera drifts
    // between a low view and a high one once in `view_sec` seconds: `camera` is its height [low, high] and
    // `horizon` where the land ends on screen [low, high]. `lift`: the tallest land's height as a share of the
    // camera's (under 1); the bass lifts it `bass_lift` further, smoothed over `bass_sec`. `rows`: lines per
    // unit of depth; the land slides toward the viewer `speed` units a second, `mids_speed` more at full mids;
    // lines are lost in the haze by depth `far`. `line_width` pixels (at 1080 lines of picture), `line_light`
    // their brightness; `picture`: how much of the picture shows between them, shifted `bend` by the land's
    // height; `sky`, `sky_soft`: the picture above the horizon; `haze`: the glow along the horizon;
    // No key: the Scene button holds it.
    // Dec 28, 2026: the crystal's place over the land, as in Mountains (terrain.crystal_world): `crystal_far` away, its middle `crystal_above`
    // above the horizon, `crystal_radius` across at depth 1, drifting `crystal_drift`, with `crystal_light` on the land under it. 0: as it was.
    topography: { crystal_world: 1, crystal_far: 3.5, crystal_above: 0.03, crystal_radius: 0.72, crystal_drift: 0.9, crystal_light: 0.3,
                  crag: 0.55, horizon: [0.58, 0.8], camera: [1.0, 1.9], view_sec: 48, lift: 0.62, bass_lift: 0.22, bass_sec: 0.5, rows: 26,
                  speed: 0.12, mids_speed: 0.5, span: 5, far: 9, line_width: 1.4, line_light: 0.95, picture: 0.28, bend: 0.05,
                  sky: 0.45, sky_soft: 3, haze: 0.22, relief: 1, bands: 10, sea: 0.07, stars: 0.6, bold: 1.2, aurora: 0.45, hold_bars: 8, morph_bars: 4, land_size: 512, land_zoom: 2, surround: 1 },
    // settings.json "moves" (D39): the Dive and Orbit buttons beside Drop. Each runs for a set number of bars and
    // eases back; pressed again while it runs, it ends early. Motion only.
    // dive: an endless zoom into the picture for `bars` bars, one doubling every `bars_per_doubling` bars, easing
    // in over `ease_bars`; then it slows evenly to a stop on the picture as it was (in at most `settle_max_sec`);
    // `centre`: where it goes in.
    // orbit: over `bars` bars the camera goes `turns` times round the crystal, rising `rise_deg` and coming
    // `closer` (a share of its distance) on the way, while the picture slides `slide` picture widths behind
    // the crystal and back (2: once round); ended early, the rest plays `hurry` times as fast.
    moves: { dive: { bars: 8, bars_per_doubling: 2, ease_bars: 1, settle_max_sec: 8, centre: [0.5, 0.5] },
             orbit: { bars: 8, turns: 1, rise_deg: 22, closer: 0.22, slide: 2, hurry: 3 } },
    // settings.json "liquid" (D25): the Liquid glass scene (scene_liquid.glsl): the picture through flowing
    // ribbons of glass. `ribbons` fit in the picture's height; they wave `wave` picture heights (`mids_wave`
    // times further at full mids), slow currents push them `warp` out of line, they travel at `speed` times
    // the music's flow, a kick twists them `twist`, a drop winds them `whirl` radians round the crystal.
    // `bend`: how far a ribbon bends the picture; `split`: how far the colours part; `shade`, `gloss`, `shine`:
    // the glass's light; `film`: the rainbow sheen on its steep parts; `picture`: the picture's brightness.
    // No key: the Scene button holds it.
    // Reworked Dec 17, 2026 (the owner: "really weak, doesn't look great and motion is the same"): clear glass over a
    // plain picture, in `forms` taken in turn (0 drops that join and part, 1 streams running down, 2 a pool with
    // rings), a new one every `form_bars` bars and after a drop, melting over `morph_sec`. `drops` of `drop_size`
    // picture heights; `rings` in one picture height; the bass swells the glass `bass_swell` (over `bass_sec`).
    // `rim`: how dark its steep edge is; `tint`: how much palette colour thick glass takes; `outside`: the
    // picture's brightness where there is no glass.
    liquid: { forms: [0, 1, 2], form_bars: 8, morph_sec: 3, drops: 10, drop_size: 0.105, rings: 4, bass_swell: 0.3, bass_sec: 0.3,
              ribbons: 2.2, wave: 0.05, mids_wave: 1.5, speed: 0.35, twist: 0.08, whirl: 2.4, bend: 0.16, split: 0.35,
              shade: 0.6, gloss: 0.7, shine: 60, rim: 0.55, tint: 0.3, outside: 0.8, picture: 0.95, shadow: 0.6, shadow_far: 0.035, caustic: 2.2, meander: 0.14,
              // `level_*`: the scene is held to its own brightness (level_hold.glsl), as the other scenes are.
              level_hold: 0.8, level: 1, level_gain: 2.5, level_sec: 2 },
    // settings.json "terrain" (D20): the Sound terrain scene (scene_terrain.glsl): the music builds a landscape.
    // Each moment's bass, mids and treble become a new ridge at the far edge and the land slides toward the
    // viewer at `speed` units of depth a second (`far` units are in view, so far / speed seconds of music).
    // `bass`, `mids`, `treble`: how high each lifts the land (broad mountains, ridges, fine crags), each level
    // counted against `full` (the level a loud passage reaches); `gain` times them all, `power` above 1 keeps
    // quiet music flatter; `smooth_sec` smooths the levels, so a range rises over a passage, not on each kick. `history_rows`
    // moments are kept for each unit of depth, `columns` places across. `terraces`: how many steps the land is
    // cut into (0: smooth); `body`: how bright a face is in its height's colour. The rest as `topography`.
    // No key: the Scene button holds it.
    // Dec 28, 2026 (the owner on the crystal's interaction), a trial as in City: the crystal hangs over the land `crystal_far` away (the
    // land's own depth; `far` is where the land is lost), its middle `crystal_above` picture heights above the horizon, `crystal_radius`
    // across at depth 1, drifting `crystal_drift` to either side: ridges nearer than it pass in front of it. `crystal_world: 0`: as it was.
    terrain: { crystal_world: 1, crystal_far: 3.5, crystal_above: 0.02, crystal_radius: 0.72, crystal_drift: 0.9, crystal_light: 0.3,
               speed: 0.55, far: 9, bass: 0.6, mids: 0.35, treble: 0.2, full: { bass: 0.35, mids: 0.28, treble: 0.4 }, gain: 1.5, power: 1.4, smooth_sec: 0.5,
               history_rows: 14, columns: 96,
               // (Dec 18, 2026, the owner: "more variation from the music and more interesting terrain") a valley `valley_wide`
               // of the land's width winds `valley_wander` from side to side; `ridges`: how sharp the ridged country is;
               // `mesa`: how flat-topped the mesa country; `rest`: low dunes under quiet music; `drop_wall`: the wall a drop
               // raises; `bass_lift`: the live bass lifts the whole land this much; `shade`: faces lit by their slope.
               valley_wide: 0.3, valley_wander: 0.45, ridges: 1, mesa: 0.9, rest: 0.1, drop_wall: 0.45, bass_lift: 0.2, shade: 1.1,
               terraces: 9, body: 1.5, stars: 0.6, horizon: 0.62, camera: 1.25, lift: 0.7, rows: 40, span: 4.5, line_width: 1.4, line_light: 0.18, sun: 1, mist: 0.35, water: 0.1, peak: 1.6,
               picture: 0.2, bend: 0.04, sky: 0.45, sky_soft: 3, haze: 0.27, far_hills: 0.075,
               // Dec 26, 2026: held to its own slow brightness (level_hold.glsl), as the other scenes are. level_hold: 0 is the scene as it was.
               level_hold: 0.8, level: 1, level_gain: 2.5, level_sec: 2 },
    // settings.json "city" (D48, Dec 17, 2026; the owner: "another sound terrain scene that uses like a sound bar
    // levels ... they act like buildings in a city scene getting larger and smaller or wider"): the Sound city scene
    // (scene_city.glsl). Sixteen bands of the sound from `from_hz` to `to_hz`: a band's level is how far it stands
    // above `floor_db` (full at `top_db`; `tilt_db` more for the highest band), against the loudest band lately
    // (forgotten over `peak_sec`), raised to `power`, rising over `rise_sec` and falling over `fall_sec`. Three rows
    // of buildings, `columns` across the picture in the near row, the tallest `tall` picture heights, a silent one
    // `floor` of that; the bass closes `bass_wide` of the gaps (over `bass_sec`); the city slides `travel` picture
    // widths a second, faster with the mids. `orders`: which band a building takes (0 the bass in the middle, 1 the
    // bass at the left, 2 scattered), the next every `order_bars` bars, melting over `morph_sec`. `ground`: the
    // water's edge; `windows`, `lit`, `window_light`, `wall`, `roof`: a building's look; `haze`, `mirror`, `sky`,
    // `sky_soft`: the rest. `level_*`: the scene is held to its own brightness (level_hold.glsl). No key.
    // Dec 28, 2026 (the owner: "the more I watch the scenes the less I like the crystals interaction. how can we make it better?"), a trial:
    // the crystal has a place in the street. It hangs `crystal_high` blocks over the road, `crystal_ahead` blocks ahead of the camera
    // (`crystal_ahead_close` when the music is full, eased over `crystal_near_sec`), `crystal_radius` blocks in radius, drifting
    // `crystal_drift` blocks to either side; so it moves and grows with the buildings as the camera travels, whatever stands nearer is in
    // front of it, the wet road mirrors it (`crystal_mirror`) and its light lies on the road (`crystal_light`). `crystal_world: 0` is the
    // flat picture over the scene, as it was.
    city: { crystal_world: 1, crystal_ahead: 3.2, crystal_ahead_close: 2.1, crystal_near_sec: 3, crystal_high: 0.62, crystal_radius: 0.5, crystal_drift: 0.55, crystal_mirror: 1, crystal_light: 0.5,
            from_hz: 40, to_hz: 12000, floor_db: -85, top_db: -25, tilt_db: 22, peak_sec: 6, power: 2, rise_sec: 0.05, fall_sec: 0.28,
            // Dec 17, 2026, later (owner: "3dimensional close to the street, moving through the street"): a street seen
            // from `eye` blocks above the road, looking `look` up through a `lens`, drifting `sway` blocks side to side,
            // moving `speed` blocks a second (`bass_speed` times faster at full bass). Buildings are up to `tall`
            // blocks high, a cross street opens every `cross` blocks, and the street is lost in haze `reach` blocks
            // away. `mirror`: how much the wet road reflects. columns, ground and travel are no longer used.
            eye: 0.14, look: 0.2, sway: 0.16, lens: 1.05, reach: 22, cross: 6, speed: 0.7, bass_speed: 1.8,
            columns: 11, tall: 3.2, floor: 0.14, bass_wide: 0.7, bass_sec: 0.2, travel: 0.02, orders: [0, 1, 2], order_bars: 8, morph_sec: 2,
            ground: 0.24, windows: 5, lit: 0.4, window_light: 1, wall: 0.2, roof: 1.1, haze: 0.45, mirror: 0.6, sky: 0.34, sky_soft: 2, lamps: 0.9, neon: 1.0, meter: 0.8, puddles: 1, stars: 0.6,
            level_hold: 1, level: 1, level_gain: 2.5, level_sec: 1.5 },
    // settings.json "live": the sound's levels against their own recent peak, forgotten over `peak_sec`; a peak under `floor` counts as that.
    live: { peak_sec: 10, floor: 0.12 },
    // settings.json "door" (D50, rebuilt Dec 18, 2026, after the owner's picture and video; scene_door.glsl). The camera comes
    // up to a wooden door from `far` metres, it swings open (`ajar_deg` until `open_from` metres off, wide by `open_by`), and
    // a smooth winding tube behind it (`long` by `wide`; a roller coaster ride, Dec 19, 2026) comes out in the next world, its colours turned by the next of `world_turns`. `speed`: worlds a
    // second, `bass_speed` times faster at full bass, `rush` more through a drop. The rest is explained in settings.json.
    door: { speed: 0.011, beat_swing: 0.5, bass_speed: 1.8, rush: 0.11, turns: 0.009, mids_turns: 0.03, beat_step: 0.012, beat_speed: 0, kick_sec: 0.3, glide_sec: 3, punch: 0, beat_lean: 0, wave: 0, shadows: 0.6, detail: 1, land_bounce: 0.3, land_sway: 1, fog: 0.5, planet_air: 1, cloud_depth: 1, cloud_roll: 1, ground_lights: 1, door_finish: 1, land_depth: 1, land_contact: 1, wall_roll: 0.8, bass_wall_roll: 1.2, wall_roll_sec: 0.6, ring_push: 0.1, wind: 0.12, sway: 0.12, drift: 1.1, far: 20,
            share: 0.43, long: 60, wide: 2, bass_wide: 0.34, curve: 2.2, hills: 1.3, bank: 3.5, roll: 1, launch: 0.55, twist: 1, pattern: 1, stream: 0.5, wave_sec: 2.6, events: 1, comets: 1, ring_sec: 2.2, ring_beats: 4, aurora: 1, land_moves: 1.8, land_steps: 90, ranges: 1, land_sec: 0.35, land_speed: 0.5, mids_land: 2.4, pulse_far: 30, pulse_sec: 1.6, doors: 1, door_size: 1024, picture_door: 1, picture_walls: 0.8, ajar_deg: 24, open_from: 7.5,
            open_by: 2.2, hue_from: 0.4, hue_to: 1.06, hue_apart: 0.14, mandala_calm: 0.22, ride_moves: 1, beat_ring: 1.6, floor_ring_speed: 7, floor_ring_sec: 1.8, floor_veins: 1, floor_vein_size: 0.8, sparks: 1, front: 1, front_props: 1, water_moves: 1, front_clouds: 0.85, palette: 0.2, picture: 0.2, sun: 1, gas: 0.9, fire: 1.1, stars: 0.9, clouds: 1,
            fan: 1, craters: 0.8, mist: 0.85, wet: 1, ridge: 1, steps: 84, star_size: 0.075, star_lead: 3.4, star_hop: 0.5, star_glide_sec: 1.2, star_weave: 0.38, star_weave_sec: 9, star_rays: 1, star_light: 1, star_trail: 1, level_hold: 0.6, level: 1,
            level_gain: 2.5, level_sec: 1.5, walls: 1, walls_speed: 1, swirl: 0.9, door_glass: 1, gem_size: 0.6, brass: 1, arrive: 0.2 },
    // settings.json "garden" (D89, Dec 28, 2026; the owner: "make a scene where it's plants growing to the beat", "particle style with
    // colors", "from seed to plant growth", "show the life cycle"; garden_vertex.glsl, garden_point.glsl). See its _comment.
    garden: { plants: 56, points: 640, motes: 1400, life_beats: [56, 96], radius: 1.3, ground: 0.36, height: 0.5, leaf: 0.16, flower: 0.085, root: 0.16,
              beat_step: 1, grow_sec: 0.12, idle_after_sec: 2, idle_steps_per_sec: 1.5, drop_steps: 8,
              kick_sway: 0.1, wind: 0.05, lean: 0.35, seed_drift: 0.9, hit_drift: 0.25, hit_span: 0.25, flex_rise_sec: 0.06, flex_fall_sec: 0.22, flex_lag_sec: 0.08,
              burst_rise_sec: 0.15, burst_fall_sec: 3,
              stem: 0.5, leaf_light: 0.45, flower_light: 1.0, seed_light: 1.0, point: 0.0045, blur: 0.55, bokeh: 3, bokeh_keep: 0.45, focus_range: 0.5,
              front: 0.8, air: 0.08, back: 0.3, tone: 1.1, tone_white: 0.12, color_speed: 0.01, color_mids: 0.03,
              orbit: 0.05, orbit_mids: 0.08, turn_back_chance: 0.3, shot_beats: 16, shot_glide_sec: 2.5, close_chance: 0.35,
              pitch_min: 0.25, pitch_max: 0.75, dist_min: 2.2, dist_max: 3.2, dist_close: 1.6, zoom_min: 0.7, zoom_max: 1.0, zoom_close: 1.35,
              level_hold: 0.6, level: 1, level_gain: 2.5, level_sec: 2 },
    // settings.json "pipes" (D51, Dec 17, 2026; the owner: pipes that draw themselves and build, in a QRTZ design;
    // scene_pipes.glsl). `pipes` tubes of clear glass grow along a grid (`cell` picture heights a step, up to
    // `reach` steps from the middle, `steps` pieces each, turning at a grid point with chance `bendy`), `thick` of
    // a step in radius and `bass_thick` thicker at full bass. They grow `speed` pieces a second and
    // `beat_pieces` more on each beat; full, they stay `hold_sec`, then draw back over `clear_sec` (a drop clears
    // them at once) and a new set starts. The camera turns `spin` radians a second, `mids_spin` more at full
    // mids. `bend`, `tint`, `rim`, `gloss`, `shine`, `film`: the glass; `tip`: the light at the growing end;
    // `back`, `back_soft`: the picture behind; `fog`: how much the far tubes fade. Brightness held as the Mandala's.
    // settings.json "supernova" (D84, Dec 28, 2026; the owner: "there needs to be some sort of an epic drop scene"; scene_supernova.glsl).
    // See its _comment for every number. The flight's speeds are in layers of shards a second: `cruise` in the calm drift, `ride`
    // just after a drop (easing to cruise over `ride_bars`), `blast` at the drop itself (gone in `blast_beats`), all reached in `accel_sec`.
    supernova: { layers: 14, places: 2, layers_light: 8, places_light: 2.5, density: 0.62, shard: 0.3, streak: 1.6, streak_dim: 0.7, hole: 0.45, cruise: 0.7, ride: 2.2, blast: 9, blast_beats: 3, ride_bars: 8, accel_sec: 0.14, bass_surge: 0.5,
                 charge_bars: 4, charge_pull: 0.9, build_sec: 8, every_bars: 32, enter_bars: 8, roll: 0.05, roll_mids: 0.15, roll_blast: 0.9, lean: 0.07, lean_sec: 23,
                 ring_speed: 0.9, ring_reach: 2.4, ring_width: 0.07, ring: 0.7, lines: 0.3, bloom: 0.25, bloom_rise: 0.7, bloom_beats: 3, picture: 0.5, haze: 0.8, exposure: 1, bend: 0.05, beat: 0.5 },
    // settings.json "funhouse" (D81, Dec 28, 2026; the owner: "a scene based on this that is like fun house mirror pov in a
    // funhouse, with the reflection and objects looking different every time"; scene_funhouse.glsl). See its _comment for
    // what each number does. No key.
    funhouse: { walk: 8, wide: 1.15, tall: 1.2, mirror_long: 1.6, mirror_share: 0.8, bend: 0.3, bass_bend: 0.5, bow: 0.5, bow_rise: 0.25, melt_sec: 1.5,
                crystal_ahead: 2.1, crystal_size: 1.2, crystal_frame: 0.95, look: 0.3, look_sec: 14, aside: 0.3, tip: 0.05, roll: 0.04, lens: 1.3,
                haze: 0.05, floor_gloss: 0.5, lamps: 1.0, lamp_size: 0.12, neon: 1.2, mirror_keep: 0.88, tiles: 4, exposure: 2.4, samples: 4 },
    // settings.json "shadows" (D56, Dec 22, 2026; the owner: slightly opaque glass with people's shadows dancing behind it,
    // shifting forms; scene_shadows.glsl). See its _comment for what each number does. No key.
    shadows: { dancers: 5, size: 0.6, speed: 0.9, mids_speed: 1.3, bounce: 0.06, arms: 0.3, arms_energy: 0.5, form_sec: 16, forms: 1, drop_jump: 1, blur_near: 0.006, blur_far: 0.06, dark: 0.92, ribs: 0.5, rib_count: 34, grain: 0.3, picture: 0.55, glow: 1, press: 1, sheen: 1, split: 0.045, floor: 0.45, floor_dark: 0.4, beams: 0.6, mirror: 0.45,
               level_hold: 1, level: 1, level_gain: 2.5, level_sec: 2 },
    // settings.json "fibre" (D71, Dec 27, 2026): Fibre optics, in the Glass pipes scene's place (scene_fibre.glsl). See its _comment.
    fibre: { trunks: 11, reach: 0.7, fork: 0.5, bend: 0.8, droop: 1, sway: 0.1, width: 0.003, strand: 0.2, pulses: 2, pulse_len: 0.3, pulse: 1.5, glow: 0.35, tip: 1.1, tip_size: 0.012, from_picture: 0.6, back: 0.28, fog: 0.7, star: 0.5, zoom_drift: 0.07, zoom_drift_sec: 23, camera_dist: 3.2, speed: 0.15, energy_speed: 0.2, beat_push: 0.1, glide_sec: 0.25, spin: 0.12, mids_spin: 0.25, spread_sec: 0.3, shot_beats: 32, shot_glide_sec: 2.2, zoom_min: 0.6, zoom_max: 1.45, pitch_max: 1.0, roll_max: 0.3, pan_max: 0.14, close_chance: 0.4, level_hold: 0.6, level: 1, level_gain: 2.5, level_sec: 2,
             // The spray (Dec 28, 2026): Fibre optics as real strands; settings.json fibre.spray says what each number does.
             spray: { on: 1, strands: 900, segs: 22, motes: 500, cables: 0.03, fine: 0.0011, tip_size: 0.0065, tip: 1.8, mote: 0.9, strand: 0.1, pulse: 1.1, hot: 0.35, front: 0.55, tone: 1.1, tone_white: 0.12, from_picture: 0.35, air: 0.1, bands: 2, color_speed: 0.02, color_mids: 0.06, blur: 1.0, bokeh: 5, bokeh_keep: 0.45, focus_range: 0.3, close_dolly: 0.35, flat_pitch: 0.4, kick_bow: 0.16, kick_long: 0.05, wind: 0.07, hit_drift: 0.25, hit_span: 0.25, flex_rise_sec: 0.06, flex_fall_sec: 0.22, flex_lag_sec: 0.07, burst_rise_sec: 0.12, burst_fall_sec: 1.4, form_bars: 8, form_sec: 5,
                      forms: { lamp: { cone: 0.85, flat: 0, long: 1.0, droop: 1.0, curl: 0, wave: 0.02, sweep: 0, tuck: 0 },
                               urchin: { cone: 0, flat: 0, long: 0.85, droop: 0.05, curl: 0, wave: 0.03, sweep: 0, tuck: 0 },
                               anemone: { cone: 0.75, flat: 0, long: 0.95, droop: 0.1, curl: 0.3, wave: 0.12, sweep: 0, tuck: 0 },
                               willow: { cone: 0.5, flat: 0, long: 1.2, droop: 1.8, curl: 0, wave: 0.04, sweep: 0, tuck: 0 },
                               whirl: { cone: 0, flat: 0.9, long: 1.1, droop: 0.06, curl: 2.4, wave: 0.03, sweep: 0, tuck: 0 },
                               comet: { cone: 0, flat: 0, long: 1.0, droop: 0.1, curl: 0, wave: 0.05, sweep: 1.1, tuck: 0 },
                               bud: { cone: 0.8, flat: 0, long: 1.0, droop: 0.15, curl: 0.6, wave: 0.03, sweep: 0, tuck: 0.9 } } },
    },
    pipes: { away: 5, flat: 0.7, kick_push: 0.04, apart: 0.25, body: 1.9, lines: 1, reflect: 1.3, split: 0.35, wall: 0.8, light_in: 0.6, pipes: 4, steps: 38, reach: 3, cell: 0.3, thick: 0.115, bass_thick: 0.07, bendy: 0.45, speed: 0.6, beat_pieces: 0.5, hold_sec: 6, clear_sec: 2.5,
             spin: 0.07, mids_spin: 0.25, bend: 0.16, tint: 0.85, rim: 1.3, gloss: 0.8, shine: 40, film: 0.5, tip: 0.3, back: 0.62, back_soft: 3.5, fog: 0.4,
             level_hold: 1, level: 1, level_gain: 2.5, level_sec: 2 },
    // settings.json "ink" (D54, Dec 19, 2026; the owner's video of ink and paint in oil; ink_sim.glsl, scene_ink.glsl).
    // A real fluid of `flow_size` by `ink_size` pixels. New ink wells up every `well_sec` (`bass_wells` more often at
    // full bass), on every `beat_every`th beat, and in a great bloom on a drop; `looks` take turns every `look_bars` bars.
    // `moods` take turns every `mood_bars` bars: how it all moves and which marks the ink makes. `picture`: how much an
    // opened picture is painted in the ink; `picture_melt`: how far the flow carries it. The crystal is the eye of a whirl (`eye`, `bass_eye` more at full bass), each beat
    // turns an eddy somewhere (`beat_twirl`), and `crystal_ink` is how much the ink runs over the glass and colours it. The
    // liquid's clock is the music: `pace_still` of its speed in silence, `pace` more at full bass and mids, `beat_pace`
    // more on each beat, which also sends a ring out from the crystal (`ring_push` shoves the ink, `ring_bend` bends it). The
    // camera takes a new angle every `view_bars` bars: it turns up to `view_turn_deg`, closes in up to `view_close` and leans.
    ink: { flow_size: 320, ink_size: 1280, press_steps: 18, pace_still: 0.4, surge_sec: 1.4, pace: 0.85, beat_pace: 0.1, ring_push: 2.5, ring_bend: 0.014, ring_speed: 1.15, ring_sec: 0.9, drag: 0.55, stir: 0.09, mids_stir: 0.1, curl: 1.7, soap: 0.022, well: 5, sharp: 0.10, fade: 0.022,
           well_sec: 1.5, bass_wells: 0.75, beat_every: 4, drop_size: [0.025, 0.15], wash: 0.8, bloom: 0.20, spin: 0.35, path_sec: 9, crystal_size: 0.80, crystal_well: 0.45, crystal_well_sec: 1.6,
           mood_bars: 8, mood_sec: 7, move_speed: 0.15, mids_move: 0.22, beat_stir: 0.4, kick_sec: 0.28, eye: 0.7, bass_eye: 0.45, beat_twirl: 2.2, crystal_ink: 1, view_bars: 8, view_sec: 9, view_turn_deg: 40, view_close: 1.6, view_lean: 0.55,
           moods: [{ move: 0, marks: { drop: 3, splatter: 2, pool: 3, water: 1 } },
                   { move: 6, marks: { stroke: 2, spiral: 2, target: 2, drop: 1 } },
                   { move: 1, marks: { stroke: 3, comb: 1, drop: 2, ring: 2 } },
                   { move: 7, marks: { target: 3, drop: 2, beads: 2 } },
                   { move: 5, marks: { beads: 3, splatter: 3, pool: 1, drop: 1 } },
                   { move: 8, marks: { spiral: 2, burst: 2, pool: 2, stroke: 1 } },
                   { move: 2, marks: { comb: 3, stroke: 2, pool: 2, water: 1 } },
                   { move: 9, marks: { comb: 2, target: 2, ring: 2, pool: 1 } },
                   { move: 4, marks: { burst: 3, ring: 2, pool: 2, splatter: 1 } },
                   { move: 3, marks: { pool: 2, beads: 2, drop: 2, burst: 1, water: 2 } }],
           look_bars: 16, look_sec: 8, palette: 0.2, picture: 0.85, picture_melt: 0.4, gloss: 0.5, detail: 1,
           looks: [{ inks: ['#0a4dff', '#12e84a', '#ffcf00'], under: '#00020c', feather: 0.75, marble: 0, glitter: 0.25 },
                   { inks: ['#2340e0', '#4f9dff', '#6a24c8'], under: '#01020a', feather: 1.15, marble: 0, glitter: 1 },
                   { inks: ['#ff3a08', '#7aa4f0', '#2a3ab0'], under: '#0a0c2a', feather: 0.45, marble: 1, glitter: 0.1 },
                   { inks: ['#1184d8', '#e0587a', '#22b45c'], under: '#0a2a6a', feather: 0.6, marble: 0.35, glitter: 0.5 }],
           level_hold: 0.8, level: 1, level_gain: 2.5, level_sec: 2 },
    // settings.json "doodle" (D55, Dec 19, 2026; the owner: "a scene with the eyeball that looks like an interactive version
    // of the album art": a page of ink doodles round one great eye; scene_doodle.glsl). The page flows (`sway`, more with the
    // mids), is wrung round the eye (`twist`, more with the bass), and a beat's ring pushes it and runs `ink` of the palette into
    // its shapes. The pupil is `pupil` of the iris and `pupil_bass` more at full bass. The eye looks somewhere new every
    // `look_beats` beats, or at your hand, and blinks every `blink_sec` or so. `little_awake` of the little eyes are open in
    // silence, `little_music` more at full music. A drop, or `dive_bars` bars (0: never), drops the camera into the pupil in `dive_sec`.
    // The doodles are drawn live on a page `page_sharp` times as high as the picture on screen, at least `page_rows_min` and at most `page_rows` (fewer: lighter;
    // it used to be `page_rows` whatever the window's size, most of a frame on a laptop chip; `hidden_ink` 1: ink that lies under a solid doodle is not drawn,
    // the same picture for about a fifth of the inking, 0: every doodle is drawn whole, as it was), `doodles` how many, and turn into other shapes as a wave
    // of change crosses every `morph_beats` beats; they sway `weed`, and they crawl: each creeps `crawl` of its size along a path of its own, a step and a
    // rest, rocking `crawl_rock` radians (a wave of `crawl_wriggle` runs down the long ones), `crawl_speed` steps a second at full music, `crawl_still` of that in
    // silence and `crawl_mids` more at full mids. With the sound (the owner: "more auditory reactive"): every doodle swells `react_swell` with its own band of
    // the music and hops `react_hop` of its size its own way with it, jumps `beat_hop` of its size on every beat (a gate open `beat_hold` s, followed up in
    // `beat_rise` s and back in `beat_fall`), and the long ones wriggle `react_wriggle` more at a loud note. Not all at once (the owner: "without being too overstimulating at once"):
    // `react_focus` of that reaction is gathered into soft patches `focus_size` across that wander over the page in `focus_sec`; inside one a doodle reacts `focus_gain` times as much, outside hardly.
    // The fall into the pupil (the owner: "make the camera transitions slower and trippier", "the changing of layers ... should have more effect"): the camera rolls `dive_turns` whole turns as it
    // falls (the other way at each fall of a chain), the page inside turns `dive_counter` times as far against it (0 with it, 1 level, 2 the other way; whole numbers, so it is met upright), the page is
    // wrung `dive_twist` more half way down, the camera weaves `dive_weave` and the bass throws it `dive_bass` closer; the page inside grows in from `dive_small` of its size, and on landing a ring
    // `land_ring` strong goes out and the doodles swell `land_blow` of a drop's swell. A drop breaks the crystal as the fall starts: its pieces fly out past the camera, `crystal_fly` times bigger by the end, and are gone `crystal_gone` of the way in, before the page inside shows (the owner, Dec 28, 2026: "the shards are going on top of the eye layer"). Anime eyes (the owner: "even more realistic and different anime eyes like the girls"): `anime_real` is how much
    // of the finer drawing they have, `anime_looks` the looks one may take (0 plain, 1 an idol's stars, 2 two colours, 3 cut like a gem, 4 a night sky, 5 a flower), and `anime_mood` of the time one takes a mood from `anime_moods`. Behind a blink the big eyes take a new mood every `mood_beats`, a new
    // kind every `kind_beats`, and part into more or run together every `layout_beats` (back to one `alone` of the time). moods: half width, height up and down, tilt, slant of the
    // upper and lower lid, how pointed, brow (over 0 lowered), iris size. kinds: pupil, swirl, rings, colour, 1 for anime, its style
    // (0 glossy, in ink: 1 rings, 2 black, 3 strokes, 4 a dot; these take one of `ink_moods`). A tenth number in a mood: lids cut straight. layouts: x, y, size.
    // The light mirrored in the eyes goes round above them in `lamp_sec` and changes form every `lamp_beats`.
    doodle: { zoom: 1.36, breathe: 0.03, flow_sec: 70, flow_mids: 1, sway: 0.009, sway_mids: 0.016, twist: 0.1, twist_bass: 0.2, ring_speed: 1.15, ring_push: 0.055, ink: 0.85, tint: 0.3, pupil: 0.4, pupil_bass: 0.2, open: 0.94, blink_sec: 6, look_beats: 4, little_awake: 0.45, little_music: 0.55, hand_hold: 0.25, crystal_size: 2.3, picture: 1, picture_page: 0.3, picture_ring: 0.2, picture_clear: 0, pump: 0.35, band_push: 0.05, hit: 2.4, eye_bass: 0.07, eye_rock: 0.03, morph_music: 0.8, risers: 3, rise_beats: 32, rise_size: 0.17, rise_wait: 24, rise_pulse: 0.1, ring_beats: 2, drop_ring: 2.2, drop_pump: 1.2, drop_twist: 0.5, dive_sec: 13, dive_bars: 64, dive_chain: 4, dive_chain_sec: 8, drop_dives: 1, dive_turns: 1, dive_counter: 2, dive_twist: 0.5, dive_weave: 0.05, dive_bass: 0.2, dive_small: 0.55, land_ring: 1.6, land_blow: 0.5, crystal_gone: 0.09, crystal_fly: 2.5, level_hold: 1, level: 1, level_gain: 1.8, level_sec: 2, page_rows: 1440, page_sharp: 1.4, page_rows_min: 360, hidden_ink: 1, doodles: 1, weed: 0.12, weed_mids: 0.4, crawl: 0.14, crawl_rock: 0.1, crawl_wriggle: 0.2, crawl_speed: 1.5, crawl_still: 0.5, crawl_mids: 0.6, react_swell: 0.2, react_hop: 0.13, beat_hop: 0.1, react_wriggle: 1.3, beat_hold: 0.08, beat_rise: 0.06, beat_fall: 0.25, react_focus: 0.7, focus_size: 0.3, focus_sec: 9, focus_gain: 1.8, morph_beats: 16, mood_beats: 16, kind_beats: 32, layout_beats: 48, alone: 0.5, lamp_sec: 24, lamp_beats: 12, blink_takes: 0.42,
        kinds: [[0, 0, 0, 0], [1, 0, 0, 3], [2, 0, 0, 2], [3, 0.4, 0, 1], [4, 0, 0.6, 0], [5, 0, 0, 1], [6, 0.3, 0, 2], [0, 2.2, 0.9, 0], [7, 0, 0, 1, 1, 0], [8, 0, 0, 2, 1, 0], [1, 0, 0, 0, 1, 0], [0, 0, 0, 3, 1, 0], [3, 0, 0, 1, 1, 0], [4, 0, 0, 2, 1, 0], [0, 0, 0, 1, 1, 1], [7, 0, 0, 0, 1, 2], [7, 0, 0, 2, 1, 3], [0, 0, 0, 3, 1, 4]],
        ink_moods: ['blade', 'heavy', 'block', 'dome', 'scowl', 'sly'], anime_real: 1, anime_looks: [0, 1, 2, 3, 4, 5], anime_mood: 0.8, anime_moods: ['doe', 'gentle', 'cat', 'dreamy', 'wide', 'smile'], techniques: [0, 1, 2, 3, 4], technique_change: 0.7,
        moods: { calm: [0.52, 0.285, 0.285, 0, 0, 0, 1.12, 0, 1], scowl: [0.55, 0.2, 0.22, -0.12, -0.75, 0.1, 0.8, 0.95, 0.95], wide: [0.46, 0.37, 0.36, 0, 0, 0, 0.62, -0.75, 0.82], squint: [0.56, 0.13, 0.12, -0.05, -0.25, 0, 0.75, 0.55, 0.95], sly: [0.6, 0.21, 0.13, 0.16, 0.45, 0.3, 1.0, 0.35, 1.0], sleepy: [0.52, 0.12, 0.27, 0, 0.1, 0, 0.55, -0.35, 1.05], smile: [0.52, 0.3, 0.05, 0, 0, 0, 0.95, -0.45, 1.0], sad: [0.5, 0.24, 0.25, 0.14, 0.6, -0.1, 0.95, 0.5, 1.05], owl: [0.36, 0.36, 0.36, 0, 0, 0, 0.5, 0, 1.35], tall: [0.27, 0.46, 0.46, 0, 0, 0, 0.95, 0, 0.95], sharp: [0.66, 0.19, 0.17, 0.1, -0.35, -0.35, 1.5, 0.7, 0.85], blade: [0.58, 0.16, 0.14, -0.04, -0.38, 0.1, 0.9, 0.6, 1.0, 1], heavy: [0.56, 0.10, 0.17, 0, 0.14, 0, 0.8, 0, 1.0, 0.9], block: [0.40, 0.23, 0.22, 0, -0.12, 0, 0.4, 0.3, 1.05, 1], dome: [0.34, 0.42, 0.20, 0, 0, 0, 0.45, 0, 0.9, 0],
                 doe: [0.46, 0.31, 0.29, 0, 0.05, 0, 0.6, -0.5, 1.2], gentle: [0.5, 0.31, 0.27, 0.06, 0.3, -0.05, 0.7, -0.4, 1.15], cat: [0.56, 0.27, 0.22, -0.1, -0.3, 0.15, 0.85, 0.1, 1.05], dreamy: [0.5, 0.2, 0.27, 0, 0.12, 0, 0.6, -0.3, 1.2] },
        layouts: { one: [[0, 0, 1]], giant: [[0, 0, 1.45]], two: [[-0.56, 0, 0.88], [0.56, 0, 0.88]], odd: [[-0.4, 0.05, 1.05], [0.78, -0.22, 0.55]], third: [[0, 0.4, 0.6], [-0.56, -0.18, 0.82], [0.56, -0.18, 0.82]], five: [[0, 0, 0.8], [-0.82, 0.42, 0.5], [0.82, 0.42, 0.5], [-0.82, -0.42, 0.5], [0.82, -0.42, 0.5]], seven: [[0, -0.1, 0.62], [-0.72, 0.06, 0.55], [0.72, 0.06, 0.55], [-0.4, 0.48, 0.4], [0.4, 0.48, 0.4], [-0.46, -0.5, 0.42], [0.46, -0.5, 0.42]], stack: [[0, 0.02, 0.66], [-0.12, 0.5, 0.46], [0.12, -0.48, 0.52]] } },
    // settings.json "land_show" (Dec 17, 2026; the owner: Topo lines and Sound terrain "need to change more and the
    // background shift to the music in different ways"). Both scenes share it. The picture behind moves in one of
    // `backs` ways (0 it slides sideways, `slide` pictures a second and `mids_slide` more at full mids; 1 it waves
    // `wave` pictures, `bass_wave` more at full bass; 2 it pushes in `zoom` at full bass; 3 it steps in `strips`
    // strips like a level meter, `strip` pictures at a full level), melting over `morph_sec`. The lines take one of
    // `looks` (`width` times as wide; `dash` 1 broken into running dashes; `sweep` 1 bands of colour travelling
    // through them), eased over `look_sec`. One of the two changes every `change_bars` bars. The levels are
    // smoothed over `level_sec`. The camera moves `side` units of land sideways and back every `side_sec`.
    land_show: { backs: [0, 1, 3, 2], looks: [{ width: 1, dash: 0, sweep: 0 }, { width: 1.7, dash: 0, sweep: 1 }, { width: 1.4, dash: 1, sweep: 0.5 }],
                 change_bars: 4, morph_sec: 3, look_sec: 2, level_sec: 0.25, slide: 0.02, mids_slide: 0.12, wave: 0.008, bass_wave: 0.05,
                 zoom: 0.3, strips: 28, strip: 0.18, side: 0.6, side_sec: 45,
                 // (Dec 18, 2026) live music in the land: a kick's wave `wave_high` tall and `wave_wide` deep runs `wave_far`
                 // units away in `wave_sec`; the treble makes the lines quiver `quiver`; the camera leans up to `roll` radians.
                 wave_high: 0.16, wave_wide: 0.7, wave_far: 7, wave_sec: 1.4, quiver: 0.035, roll: 0.07 },
    // settings.json "vortex" (D24): the Twin vortex scene (scene_vortex.glsl): two rings of particles round the
    // crystal, leaning `tilt_deg` from face-on and turned `cross_deg` in the picture, opposite ways, turning
    // opposite ways. Each beat they step `step_turns` of a turn (eased over `step_share` of the beat). A ring is
    // `radius` picture heights across its half, `bass_widen` wider at full bass (smoothed over `bass_sec`), and
    // `thick` of its radius thick, in `layers` rows with `count` particles round the innermost. A particle is
    // `size` picture heights, `streak` times longer along its path, `light` bright; the treble shakes it
    // `tremble`. `picture`, `picture_soft`: the picture behind. A drop pulls both rings in through the crystal.
    // No key: the Scene button holds it.
    vortex: { radius: 0.36, bass_widen: 0.1, bass_sec: 0.25, thick: 0.34, tilt_deg: 62, cross_deg: 24, layers: 8, count: 58, step_turns: 0.01,
              step_share: 0.55, size: 0.005, trail: 0.2, halo: 1, dust: 0.7, core: 0.22, band: 1, streak: 2.6, light: 0.9, tremble: 0.25, picture: 0.7, picture_soft: 2,
              // Reworked Dec 17, 2026 (the owner: "very basic and has the same movement"). `figures`: the shapes the
              // particles take in turn (0 two rings, 1 two funnels, 2 a cage of orbits, 3 one wide disc), a new one every
              // `figure_bars` bars and after a drop, melting over `morph_sec`. While they step they stretch up to
              // `rush_streak` times longer (full at `rush_turns` turns a second, eased over `rush_sec`). The mids turn the
              // whole figure up to `sway` radians a second. The picture behind is wound up to `twist` radians at the
              // crystal (`twist_bass` more at full bass), out to `twist_reach` picture heights, one way and back every
              // `twist_turns` turns of the rings.
              // Dec 17, 2026, later (the owner: "headed in the right direction but needs more morphing and variation in
              // the patterns, movements"): eight figures (4 two columns, 5 a spindle, 6 a halo round a tight ring, 7 a
              // flower), picked by chance; the two sets change in turn, one every `figure_bars` bars. `moves`: the two
              // sets' paces, taken in turn every `move_bars` bars (eased over `move_sec`); `glide`: turns a second
              // between beats; `breath`: a ripple through the rows, deeper with the mids.
              moves: [[1, -1], [1, 1], [1.8, -0.4], [-1, 1.5], [0.4, -2], [-1.4, -1.4]], move_bars: 2, move_sec: 1.2, glide: 0.012, breath: 0.12,
              figures: [0, 1, 3, 2, 4, 5, 6, 7], figure_bars: 2, morph_sec: 3, rush_streak: 3, rush_turns: 0.35, rush_sec: 0.12, sway: 0.5,
              twist: 2.2, twist_bass: 0.4, twist_reach: 0.45, twist_turns: 1,
              // Dec 27, 2026: a bright picture is shaded softly round the crystal (`pool`, out to `pool_reach` picture heights) so the vortex shows on it.
              pool: 0.65, pool_reach: 0.6,
              // Dec 28, 2026 (the owner: "particle vortex is weird", "it doesn't work well with the crystal"). `clear`: the space
              // kept clear round the crystal, in picture heights; no row runs through it (0: as before). `both_sides` 1: a set's
              // tall figure (funnels, columns, spindle) goes above and below the crystal, row by row (0: one set up, one down,
              // which hung a string of light under it). `glass`: how much of the vortex's light the crystal holds, a small
              // picture of the rings turned over inside it, `glass_lens` times smaller. `face`: how much fainter a ring is where it
              // crosses the crystal's face. A drop blows the figure open by `drop_open` of its size, with the pieces
              // (`drop_pull`: pulled in through the crystal instead, 0.92 before, which made a white knot on top of them).
              clear: 0.24, both_sides: 1, glass: 0.9, glass_lens: 1.8, face: 0.45, drop_open: 0.45, drop_pull: 0,
              // Dec 28, 2026, later (the owner: "I don't like how the scene is interacting with the music in most of the parts").
              // It stepped the same 0.045 of a turn on every beat, loud or quiet, like a clock (`step_turns`, now 0.01), and the
              // bass pumped the whole figure by `bass_widen` 0.3 (now 0.1, and by each kick). Now it flows without stopping, at the music's
              // own pace: `pace_quiet` turns a second in a quiet part, `pace_loud` when it is full. A kick winds both sets round
              // the crystal like a spring, the inner rows most, `kick_wind` of a turn, and lets go (up over `wind_rise_sec`,
              // back over `wind_fall_sec`), and pushes the flow on by `kick_surge` turns a second while it lasts. The camera
              // comes `cam_push` closer as the music fills (over `cam_sec`) and `cam_kick` on each kick. Below `quiet_below`
              // the figures change every `figure_bars_quiet` bars and not every `figure_bars`.
              // `hit_drift`, `hit_span`: how each kick is told from the bass line under it (see where it is worked out);
              // `drive_rise_sec`, `drive_fall_sec`: how soon the vortex picks up when the kick drum comes in, and slows when it stops.
              pace_quiet: 0.02, pace_loud: 0.06, kick_surge: 0.12, kick_wind: 0.035, wind_rise_sec: 0.05, wind_fall_sec: 0.12,
              hit_drift: 0.25, hit_span: 0.25, drive_rise_sec: 0.6, drive_fall_sec: 1.5,
              cam_push: 0.14, cam_kick: 0.025, cam_sec: 1.5, quiet_below: 0.3, figure_bars_quiet: 4 },
    // settings.json "drip" (D42, rebuilt Dec 19, 2026; the owner: the same quality as the Wheel door; drip_sim.glsl, scene_drip.glsl).
    // Carved marble walls rendered in Blender (`walls`, the next every `wall_bars` bars behind a pouring over everything) and
    // thick glossy paint that really runs down them, worked out `sim_tall` rows high in `sim_steps` steps a frame. It runs `run`,
    // `bass_run` faster at full bass; the mids lean it `lean`; pours start every `pour_sec` (`bass_pours` more often), each
    // `pour_wide` across, `pour` thick, `beat_pour` thicker on a beat; a drop pours `sheet` over the whole wall. The rest is the
    // paint's nature and look, explained in settings.json.
    drip: { walls: ['cloth', 'window', 'flowers', 'crystals', 'steps'], wall_bars: 16, wall_sec: 2.5, sim_tall: 400, sim_steps: 6,
            run: 4.2, bass_run: 1.2, beat_run: 1.4, lean: 0.5, lean_sec: 7, level_out: 0.45, hold: 0.28, coat: 0.04, dry: 0.09,
            pour_gap: 0.075, pour_wide: [0.006, 0.024], pour_share: 0.66, pour_sec: 13, pour_keep: 0.06, pour: 0.8, pour_still: 0.45, beat_pour: 0.5, brim: 0.08, brim_reach: 0.72, brim_hold: 0.3, hold_down: 0.9, soak: 0.12, eye_step: 0.5, eye_sec: 14, deep: 0.26, lamp_near: 0.8, kick_sec: 0.28, sheet: 0.75, sheet_sec: 1.4,
            picture: 0.75, thick: 0.030, gloss: 0.85, film: 0.6, bright: 0.8, rich: 1.5, relief: 0.8, pool: 12, pool_lean: 1.5, pool_deep: 1.5, pool_back: 0.06, pool_fill: 1.5, pool_drain: 0.25, body: 8, stone: '#a2a7b1', lamp: '#fff0dc', fill: '#8fb4ff', room: '#a8b8d8', crystal_size: 0.80, crystal_wet: 0.45,
            view_sec: 17, view_pan: 0.08, view_close: 1.18, view_lean: 0.10, bass_view: 0.07,
            level_hold: 0.8, level: 1, level_gain: 2.5, level_sec: 2 },
    // settings.json "prism" (D12): the Prism scene (scene_prism.glsl), held with `key`. A white
    // beam `beam_width` picture heights wide (up to `bass_widen` times wider again with the bass)
    // enters the crystal and leaves as `rays` rainbow rays fanned over `spread` radians, each
    // `ray_width` wide at the crystal; the treble sways them `shimmer` radians. The light is
    // `strength` bright over `picture` of the picture; a drop's spokes are `burst` of that. The
    // fan turns `turn_rate` times for each turn of the crystal and meets it `start` heights out.
    prism: { key: '7', rays: 16, spread: 1.2, beam_width: 0.03, bass_widen: 1.5, ray_width: 0.015, shimmer: 0.14, strength: 0.75,
             burst: 0.6, picture: 0.35, turn_rate: 1, start: 0.17,
             // The music moves the light: the bass opens the fan by `open`; the fan swings `sway_deg` either way,
             // `sway_rate` times the music's flow; `bands` bands of light across a picture height (`band_depth`
             // dark between) travel along the rays `travel` times the flow; `side_fans`: two fainter fans.
             open: 0.6, sway_deg: 14, sway_rate: 5, bands: 5, band_depth: 0.2, travel: 5, side_fans: 0.35,
             // `apart_dim`: how much dimmer the crystal's pieces are when a drop has thrown them fully apart. Spread over
             // the dark room they cover more of it, and without this the picture got up to 0.1 brighter in a fifth of a second.
             apart_dim: 0.3,
             // The room (`on: false` is the flat scene as it was; the floor line, the horizon and the wall's drift are
             // the Crystal scene's, crystal_room). `wall`: the wall's brightness where no light falls, `wall_soft`: how far out
             // of focus it is; `lit`: how much the light shows the wall it falls on; `air`: the light in the air,
             // against `strength`; `dust`: how uneven the dusty air is, in clouds `dust_size` to a picture height
             // drifting at `dust_drift`; `floor_dark`: how much of the wall the floor mirrors; `mirror`: how strongly it
             // mirrors the crystal and the rays, fading `mirror_fade` with height; `splash`: how much of the light
             // that points below the floor line lies on the floor.
             room: { on: true, wall: 0.22, wall_soft: 3, lit: 0.6, air: 1, dust: 0.3, dust_size: 3, dust_drift: 0.05,
                     floor_dark: 0.5, mirror: 0.5, mirror_fade: 2.2, splash: 0.35 } },
    // settings.json "ball" (D30): the Particle ball crystal (particle_ball.glsl), `points` points on
    // a glass sphere `size` of the gem's size. `glass`: how much of the bent picture shows in it,
    // `shade`: how much it darkens the picture behind, `rim`: its bright edge. Each point is
    // `point_size` of the picture's height wide and `bright` bright (`back` of that on the far
    // side). A touch reaches `touch_radius` picture heights, lifts points `lift` ball radii off
    // the surface, pushes them `push` heights aside and curls them `swirl` heights, `swirl_speed`
    // turns a second. The sparkle makes the points tremble `shiver` ball radii; a drop throws
    // them up to `burst` radii outward and they fall back as it ends.
    // (Dec 15: the points gather into veins by `clump` at `clump_scale` veins around the ball, leave `bare`
    // of it as bare glass in `bare_scale` patches, and `creep`; the glass has a `halo` reaching
    // `halo_width` radii and two highlights, `shine`. A bare patch is clean bright glass: `bare_glass`
    // of the bent picture shows in it, under a light `bare_shine` bright. The glass under the points
    // is smoked, not black: it has its own soft grey light from the upper left, `body`.)
    // (Dec 15, later, owner: the particles shouldn't show the underlying sphere, and should take on some of the
    // picture's colour. `sphere`: how much of the glass ball shows under the points, 0 none (only while the
    // crystal changes shape is it a plain glass ball), 1 as it was; `picture_color`: how much of the picture's
    // colour a point takes where it is, 0 white to 1.)
    // (Dec 15, 2026, owner: "the particles should shape shift"): the points form each of `shapes` in turn, picked
    // at random, never the same twice running; a figure stays `shape_bars` bars [slow music, hard music], the
    // change takes `shape_morph_bars`, and mid-change the points fly `loose` ball radii off their path. A drop
    // throws them out and they come back as the next figure (`shape_on_drop`).
    // (Dec 18, 2026, owner: "the particle ball should turn into different flowers and plants instead of the shapes
    // it's in"): ten plants take the turns now. The older figures (ball, ring, cube, galaxy, star, hourglass, knot, helix,
    // saturn, wave, twins, cage, tornado) are still in the shader: put a name back in `shapes` to have it again.
    // (Dec 18, 2026, later, owner: "need to pull some actual flower models... those look bad that you have drawn"): the
    // points now form real 3D models (Poly Haven, CC0), scattered over their surfaces by web/demo/tools/points_from_model.js
    // into models/ball_points.js. `models`: each figure's name, its .gltf in models/ and which of the file's variants
    // (`node`); run the tool after changing it. `model_size`: a model's size in ball radii. The drawn plants (daisy,
    // tulip, lily, rose, lotus, dandelion, fern, tree, mushroom, cactus) are still there by name.
    ball: { shapes: ['wild_dandelion', 'star_flower', 'periwinkle', 'ursinia', 'gazania', 'calathea', 'potted_plant', 'quiver_tree'],
            models: [{ name: 'wild_dandelion', file: 'models/polyhaven_dandelion_01.gltf', node: 0 }, { name: 'star_flower', file: 'models/polyhaven_flower_empodium.gltf', node: 2 }, { name: 'periwinkle', file: 'models/polyhaven_periwinkle_plant.gltf', node: 5 }, { name: 'ursinia', file: 'models/polyhaven_flower_ursinia.gltf', node: 3 }, { name: 'gazania', file: 'models/polyhaven_flower_gazania.gltf', node: 5 }, { name: 'calathea', file: 'models/polyhaven_calathea_orbifolia_01.gltf', node: 0 }, { name: 'potted_plant', file: 'models/polyhaven_potted_plant_04.gltf' }, { name: 'quiver_tree', file: 'models/polyhaven_quiver_tree_02.gltf' }],
            // `form_color` (Dec 18, 2026, the owner chose "B, coloured points"; 0 is the white look as it was; with it `points` went 160000 to 300000, `point_size` 0.0022 to 0.0016, `bright` 0.65 to 0.75, `model_size` 1.1 to 1.3): 1 gives the points the
            // palette's colour by depth and height and lights them from one side, so the figure reads as a form.
            /* `grow` 1: a figure draws back into its root and the next grows up out of it (0: the points pour across) */ model_size: 1.3, form_color: 1, grow: 1, shape_bars: [8, 4], shape_morph_bars: 4, loose: 0.22, shape_on_drop: true,
            // (Dec 17, 2026, owner: "it just needs more of everything"): six more figures (helix, saturn, wave, twins,
            // cage, tornado), changes twice as often, and the figure moves with the music: it swells `pulse` with the
            // bass (followed over `pulse_sec`), twists `twist` radians from middle to top with the mids (`twist_sec`),
            // a ripple `ripple` ball radii deep runs through it (`ripple_waves` across, `ripple_speed`), and changing
            // figure the points wind `morph_turn` radians round on their way.
            pulse: 0.14, pulse_sec: 0.12, twist: 0.9, twist_sec: 0.4, ripple: 0.05, ripple_waves: 3, ripple_speed: 1.6, morph_turn: 1.4,
            sphere: 0, picture_color: 0.75, points: 300000, size: 0.95, glass: 0.5, shade: 0.75, body: 0.32, rim: 0.9, halo: 0.35, halo_width: 0.22, shine: 0.5, point_size: 0.0016, bright: 0.75, back: 0.3,
            clump: 0.16, clump_scale: 5, bare: 0.26, bare_scale: 1.6, creep: 0.05, bare_glass: 0.8, bare_shine: 0.75,
            touch_radius: 0.1, lift: 0.2, push: 0.09, swirl: 0.3, swirl_speed: 0.4, shiver: 0.03, burst: 1.2 },
    // (Dec 15, calmer: `fray` is how differently each point takes a push, 0 the picture slides whole, 0.5 it frays into grain.)
    // (D37, Dec 15, 2026, after the owner's two image-to-particle references: a point for every second pixel
    // (`columns` 1024 is 589,824 points; 512 is the light setting), and none where the picture is darker than
    // `cut`[0] (whole from `cut`[1]), so a subject on a dark ground stands alone; `hole` is low, so the ground
    // behind the points is nearly black. The music is a wind: its strength now, the gust, is `wind_rest` plus
    // `wind_bass` times the bass, followed over `wind_rise_sec` up and `wind_fall_sec` down; a drop adds
    // `wind_drop` (over 1 every point lets go and is pushed `blast` outward). A full gust takes `loose` of the
    // points, those at the subject's edges `edge_first` sooner; a loose point is blown `wind` hard along curling
    // currents (`curl` of it, more with the mids by `curl_mids`; the rest a steady breeze turning once in
    // `breeze_turn_sec`) and `fuzz` outward from the subject, its spring `slack` looser, so it draws a fine
    // hair and drifts home when the gust dies. `bloom` is a soft glow round bright points, `bloom_radius`
    // picture heights wide.)
    particles: { key: '8', columns: 1024, point_size: 1.1, thin: 0.75, radius: 0.2, force: 3, spring: 6, drag: 2.6, swirl: 0.7, reach: 0.55, trail_sec: 0.9,
                 flow: 0.5, flow_scale: 2.2, fray: 0.3, glow: 1, speck_px: 1, hole: 0.12, hole_soft: 4, burst: 0.8, burst_radius: 0.17, burst_lines: 110,
                 cut: [0.05, 0.16], wind: 1.6, wind_rest: 0.07, wind_bass: 0.3, wind_drop: 1.6, wind_rise_sec: 0.3, wind_fall_sec: 1.6, loose: 0.45, edge_first: 0.7,
                 curl: 0.65, curl_mids: 0.25, breeze_turn_sec: 40, fuzz: 0.9, slack: 0.9, blast: 3.5, bloom: 0.35, bloom_radius: 0.02,
                 // (Dec 17, 2026, owner: "you can't tell what's going on because there are too many particles".) `keep`: the share of
                 // the open picture that is points at all, its brightest parts (1: all of it, as before); the rest is the dark ground,
                 // so a subject stands out of any picture, not only one shot on black. `keep_soft`: how gradually points thin out
                 // toward that edge, as a share of the picture; `keep_sec`: how long a new picture's cut takes to settle.
                 keep: 0.4, keep_soft: 0.08, keep_sec: 1,
                 // `streak_dim`: how much fainter a fast point's speck is (0: not at all; 1: a hair carries only its speck's light), so a gust or a drop is hairs, not a white haze.
                 // `gust_dim`: how much fainter every speck is in a hard gust or a drop (when nearly all points are loose), so the picture does not brighten.
                 // (Dec 16: with soft points that add up to the picture a drop already keeps its light, so both are far lower (0.15 and 4 before), and `blast` is 3.5 (5 before): measured, a harder push or more dimming made a drop change the brightness by over 0.1 within a third of a second.)
                 streak_dim: 0.003, gust_dim: 0,
                 // (D37, Dec 16, 2026: the cloud has depth.) Every point is a soft disc that adds its light, `point_size` grid steps in
                 // radius at rest and `speck_px` pixels (at 1080 lines) when loose, so points side by side add up to the picture and
                 // `glow` is a loose point's light as a share of a resting one's. The picture's bright parts stand `relief` picture
                 // heights nearer than its dark parts (`relief_gust` more of that for a full gust of the music's wind); the cloud is
                 // `thick` deep, each point drifting `shimmer` of that; a loose point flies `fly` deep for each picture height it has
                 // moved. A camera `camera` picture heights away turns `sway_deg` degrees to each side and up and down, once round in
                 // `sway_sec` seconds, with the cloud drawn `zoom` larger so its edges stay out of view. A point off the middle of the
                 // cloud is `focus_blur` wider for each picture height of depth, up to `max_px` pixels. `hole_soft`: how far out of
                 // focus the dim picture behind the points is.
                 // `stars` of the points are stars, as fine as a loose point at rest too and `star_light` times as bright, so the
                 // cloud is seen to be made of points; `speck_floor` is the light a loose point gives even from a dark part.
                 relief: 0.2, relief_gust: 0.5, thick: 0.012, shimmer: 0.5, stars: 0.06, star_light: 2.5, speck_floor: 0.06, fly: 0.8, sway_deg: [18, 6], sway_sec: 36, camera: 2.2, zoom: 1.2,
                 focus_blur: 0.02, max_px: 14 },
    // settings.json "touch" (D28): a hand or the music pushes the picture (touch_push.glsl). `mode`:
    // who pushes until the panel's switch is used, 'hand' (the pointer), 'sound' (the music),
    // 'both' or 'off' (nothing stirs the picture, not even the pointer). A push reaches `radius` picture heights and moves the picture up to `push` heights,
    // its colours split by `dispersion`; it rises over `attack_sec` and settles back over
    // `release_sec`. The pointer has to stay on the picture `hold_sec` before it counts (a passing
    // hand doesn't stir it); it pushes `hand_rest` when still and up to 1 when moving `hand_speed`
    // picture heights a second. The sound's three points: one roams the whole picture
    // on a long looping path (`roam_span` of the picture, once around every `roam_bars` bars),
    // pushing `kick_base` plus `kick_strength` times the bass; one
    // sweeps side to side over `sweep_span` of the width every `sweep_bars` bars, pushing
    // `sweep_mids` times the mids; a drop pushes `drop_strength` out from the middle, gone in `drop_sec`.
    // settings.json "night" (D18): the show that runs by itself. `on`: start with it running (the
    // panel's Night show button is remembered over it). `parts`: the night in order, each from
    // its clock time `from` until the next one's (the last runs until the first comes round
    // again): its `palettes` take turns every `palette_every_min`; `scenes` is 'auto' (the tempo
    // picks) or a list that takes turns every `scene_every_min`; `intensity` is where the
    // Intensity slider sits, reached over `ease_sec`; the pictures move on every
    // `picture_every_bars` and the crystal changes shape every `shape_change_sec`. After `idle_after_sec` without sound the
    // `idle` look shows; sound for `wake_sec` brings the night's part back. `test_minutes` above
    // 0 runs the whole night, first `from` to `ends`, in that many minutes from the moment the
    // show is switched on (for checking it). `sound_on_start`: the sound the app starts by itself
    // when it opens with the show on: '' (none), 'demo', 'microphone' or 'computer'.
    // `restart_wait_sec`, `restart_max_per_hour`: app/keepalive.js bringing the app back.
    night: {
        on: 0, test_minutes: 0, ends: '03:00', ease_sec: 30, idle_after_sec: 60, wake_sec: 2, sound_on_start: '',
        restart_wait_sec: 5, restart_max_per_hour: 10,
        idle: { scene: 'organic', palette: 'tide', intensity: 0.5 },
        parts: [
            { name: 'Early', from: '18:00', palettes: ['tide', 'dusk'], palette_every_min: 20, scenes: ['organic', 'flow'], scene_every_min: 15, intensity: 0.7, picture_every_bars: 64, shape_change_sec: 180 },
            { name: 'Peak', from: '22:00', palettes: ['ember', 'aura', 'dusk', 'picture'], palette_every_min: 8, scenes: 'auto', scene_every_min: 0, intensity: 1.15, picture_every_bars: 16, shape_change_sec: 60 },
            { name: 'Closing', from: '01:00', palettes: ['tide', 'aura'], palette_every_min: 15, scenes: ['organic', 'mandala'], scene_every_min: 20, intensity: 0.6, picture_every_bars: 64, shape_change_sec: 240 },
        ],
    },
    // settings.json "installation" (D32): QRTZ as a piece with no operator. `on`: start in
    // installation mode (the panel's Installation button is remembered over it). A visitor's
    // hand always pushes the picture, whatever the Push switch says. After `idle_sec` with no
    // movement the hand's point drifts on its own: a slow wander over `drift_span` of the
    // picture, once around every `drift_period_sec`, pushing `drift_strength`. The first movement
    // gives the point back to the visitor: the push fades over `handover_sec`, moves, and rises again.
    installation: { on: 0, idle_sec: 20, drift_ring_sec: 1.2, drift_strength: 0.6, drift_span: 0.6, drift_period_sec: 40, handover_sec: 0.15 },
    // Dec 15 (owner: a bulge circles in the interior of every scene, and they don't like it): `mode` is 'hand', so the
    // music no longer pushes the picture by itself; the panel's Push switch (Sound, Both) brings it back.
    // Dec 15, later (owner: keep it for the mouse and make it a ripple): the finished picture is no longer dented;
    // rings spread over it like water. One leaves the hand every `ripple_every` picture heights it moves (no
    // sooner than `ripple_gap_sec` apart), spreads `ripple_speed` heights a second, `ripple_width` across, and is
    // gone after `ripple_life_sec`; `push` is how far a full ring moves the picture. With Push on Sound or Both
    // each kick sends a ring from the roaming point and a drop one from the middle. `radius`, `attack_sec` and
    // `release_sec` still shape the hand's point for Particles and the Particle ball.
    touch: { mode: 'off', radius: 0.22, push: 0.03, dispersion: 0.2, attack_sec: 0.1, release_sec: 0.6,
             ripple_every: 0.06, ripple_gap_sec: 0.1, ripple_speed: 0.5, ripple_width: 0.06, ripple_life_sec: 1.8,
             hold_sec: 0.15, hand_rest: 0.35, hand_speed: 1.5,
             sound: { roam_span: 0.8, roam_bars: 7, kick_base: 0.2, kick_strength: 1.6, sweep_span: 0.7, sweep_bars: 4,
                      sweep_mids: 1.6, drop_strength: 1, drop_sec: 1.5 } },
    // settings.json "photo_deck": what the music does to a picture (photo_fx.glsl), and the
    // still moment a new picture gets before it starts to bend.
    photo: {
        // photo_deck: a new picture crossfades in over crossfade_bars, and with more than one
        // picture the deck moves on by itself every auto_advance_bars.
        // backdrop (Dec 23, 2026): the picture while there is no photo (backdrop.glsl). `scenes`: how much of the rich
        // one each scene takes (0: the plain one from the first day; any not named: 1); `light` its brightness,
        // `detail` its bright threads, `speed` how fast it drifts.
        backdrop: { light: 1, detail: 1, speed: 1, scenes: { organic: 0, flow: 0, grid: 0, mandala: 0, cymatics: 0, city: 0.4, terrain: 0.6, topography: 0.6 } },
        crossfade_bars: 4, auto_advance_bars: 32, max_side: 2560, extensions: ['jpg', 'jpeg', 'png', 'tif', 'tiff'],
        still_hold_sec: 4, still_ease_sec: 3, energy_flow_gain: 1.5, treble_follow_sec: 0.4,
        warp_amount: 0.02, wave_blend: 0.85, wave_size: 0.8, wave_speed: 3,
        wave_styles: ['bands', 'rings', 'spiral', 'blobs'], wave_style_fade_sec: 6, copy_zoom: 1.25,
        ring_amount: 0, ring_speed: 1.1, ring_width: 0.14, ring_fade: 2, ring_bass_gain: 2.5,
        ripple_amount: 0.03, ripple_scale: 1.5, ripple_per_bar: 0.1, dispersion_amount: 0.012,
        zoom_pulse_amount: 0, zoom_release_sec: 0.2,
        glitch_on_drop: true, glitch_amount: 0.12, glitch_slices: 14, glitch_release_sec: 0.5,
        // Owner's request, Nov 11, 2026 (the project's photo_deck.py does the same since Nov 13): the
        // bend and the waves are subtle in quiet music and grow with it. The
        // drive is the louder of the bass and the mids, from drive_from (0) to drive_full (1),
        // rising over drive_attack_sec and settling over drive_release_sec. The waves follow it
        // only that slowly, never the beat, since their mix shifts the brightness a little.
        drive_from: 0.1, drive_full: 0.5, drive_attack_sec: 0.3, drive_release_sec: 1.5,
        warp_quiet: 0.25, wave_blend_quiet: 0.1, wave_blend_loud: 0.5,
    },
    // scene_common, music_sections, scene_flow and scene_grid in settings.json.
    scenes: {
        crossfade_sec: 1.5,
        flow_per_bar: 0.12, flow_mids_gain: 1.5, burst_release_sec: 1.5, turn_gain: 0.35,
        beat_release_sec: 0.2, pulse_attack_sec: 0.15, pulse_release_sec: 1.5, pulse_peak_halflife_sec: 60,
        pulse_floor_level: 0.08, pulse_from: 0.35, pulse_full_at: 0.7,
        energy_rise_sec: 2, energy_fall_sec: 5, flow_gain: 1.5, cells_quiet: 0.8, cells_loud: 1.25,
        beats_per_view: 16, view_fade_bars: 2, hard_above: 0.7,
        kick_from: 0.35, kick_floor: 0.05, kick_rise_sec: 0.06, kick_fall_sec: 0.2, kick_peak_halflife_sec: 30, kick_share: 1,
        calm_below: 0.25, calm_ends_above: 0.5, calm_hold_bars: 8, plain_in_bars: 4, plain_out_bars: 2,
        // music_sections: a jump in energy or tempo held for a few bars is a new part of the song.
        energy_jump: 0.35, bpm_jump: 4, hold_bars: 4, min_bars: 32,
    },
    flow: {
        bars_per_look: 16, fade_bars: 8, ribbons: 6, bend: 0.12, picture: 0.5, crystal: 1,
        // The camera (Dec 29, 2026; as the Grid's and the Cymatics'): cam_lean: how far it leans from straight down at most, radians (0: the
        // flat view, as it was), cam_lean_min at least, there and back every cam_lean_sec seconds; cam_haze: how fast the far floor fades
        // into haze; cam_haze_light: the haze's brightness, against the darkest colour. The tunnel look keeps the flat view.
        cam_lean: 0.62, cam_lean_min: 0.1, cam_lean_sec: 58, cam_haze: 1.4, cam_haze_light: 0.8,
        looks: [{ style: 0, width: 0.035, invert: 0 }, { style: 1, width: 0.05, invert: 1 }, { style: 2, width: 0.03, invert: 0 },
                { style: 4, width: 0.04, invert: 1 }, { style: 5, width: 0.05, invert: 0 }, { style: 0, width: 0.07, invert: 1 },
                { style: 2, width: 0.055, invert: 1 }],
    },
    // scene_organic in settings.json.
    organic: {
        bars_per_look: 16, fade_bars: 8, bend: 0.25, picture: 0.45, crystal: 1, trail: 0.25, trail_zoom: 1.003,
        // Wet paint (Dec 29, 2026): the paint is lit as a thick wet surface, so each wash, vein and contour line stands up as a ridge
        // with a lit side, a shaded side and a line of shine. relief: how deep (0: flat paint, as it was); relief_shine: how bright
        // the shine is; relief_tight: how tight (higher is a thinner line); relief_shade: how far the slopes are lit and shaded, 0 to 1.
        relief: 0.11, relief_shine: 0.3, relief_tight: 48, relief_shade: 0.5,
        looks: [{ style: 'washes', scale: 1.3, warp: 2.2, invert: 0 }, { style: 'marble', scale: 1.0, warp: 2.6, invert: 0 },
                { style: 'contours', scale: 0.9, warp: 1.6, invert: 1 }, { style: 'rings', scale: 1.5, warp: 1.2, invert: 0 },
                { style: 'washes', scale: 2.4, warp: 3.2, invert: 1 }, { style: 'marble', scale: 1.8, warp: 1.4, invert: 1 }],
    },
    // scene_shards in settings.json.
    shards: {
        cells: 3, snap_deg: 30, turn_range_deg: 60, spread: 0.5, picture_gain: 0.9, contrast: 1.5, tint: 0.3, edge_width: 0.02,
        crystal_share: 0.55, crystal_share_quiet: 0.25, crystal_all_chance: 0.2, crystal_all_energy: 0.85,
        cell_pop: 0.3, cell_spin: 1.2, crystal_fill: 0.72, crystal_reach: 0.345,
        line_colors: ['#ff2fa0', '#20e6ff', '#a8ff2a', '#ff9a1f', '#b05cff'], line_hue_shifts: [0, 0.06, -0.06, 0.03, -0.03],
        line_color_bars: 4, line_color_fade_bars: 1, colors_per_cut: 2, line_leave_bars: 4, line_return_bars: 4,
        line_facet_px: 6, line_round: 5, line_facets: 7, line_bend: 0.09, line_split: 0.14, line_glint: 0.35,
        line_edge: 0.25, line_neon: 0.3, line_floor: 0.3, line_glow: 0.15,
        // The project renders its scenes 540 pixels high; line_facet_px is at that size.
        design_height: 540,
        // D38 (Dec 15, 2026, owner: "the shards scene is really weak"): `look` 'glass' is the rework
        // (scene_shards_glass.glsl), 'tiles' the scene as it was (flat tiles, a small crystal in some, neon lines).
        // Glass: one crystal drawn `crystal_scale` times its size, seen through a sheet of thick glass that breaks
        // while you watch. The sheet starts whole for `whole_bars`; then a crack runs outward from one point
        // (within `impact_spread` of the middle: share of the half width, picture heights) and leaves large panes,
        // `cells` to the picture's height for [slow music, hard music]; the panes then split into pieces
        // `split_by` times smaller, and those again, as far as `levels` sizes [slow, hard] (2.5: half of them).
        // The breaking takes `break_bars` bars [slow, hard] and moves on each beat, eased over `crack_sec`; the
        // broken sheet holds `hold_bars`; then the pieces shrink away over `away_bars` and a new sheet starts. A
        // drop breaks the whole sheet at once (over `shatter_sec`). A smaller piece's crack, bevel and lean are
        // `finer` of its parent's.
        // A pane leans `lean` at rest and rocks `sway` with the crystal's turn; a kick tilts it `kick`, a wave of
        // tilt `wave` runs outward each bar; a full lean shifts the view `bend` picture heights; a pane turns its
        // view up to `turn_deg` and a near one magnifies `depth_zoom` more than a far one, which is `far` dimmer.
        // Its cut edge is a bevel `bevel` picture heights wide that bends the view `bevel_bend` further, lit
        // `bevel_light` toward the light (tinted `edge_tint` by the line colour) and `bevel_dark` away; `gap` is the
        // crack between panes; `split` parts the colours; `sheen` is the soft light on a face; a drop turns the
        // panes `tumble` turns, slides each pane's view `spread` picture heights its own way and opens the cracks
        // `drop_gap` times wider.
        // Dec 17, 2026 (the owner: "I still don't like shards at all really, it needs a complete re work"): `look`
        // 'float' is the second rework (scene_shards_float.glsl); 'glass' and 'tiles' are kept. `float`: `count` loose
        // pieces of a broken mirror (at most 24), about `size` picture heights, each showing its own part of the
        // picture (moved `shift` pictures, magnified `zoom`). They take the `arrangements` in turn (0 adrift, 1 a ring
        // round the crystal, 2 streaming outward, 3 put back together as the whole picture), a new one every
        // `arrange_bars` bars and after a drop, travelling over `morph_sec`. They travel at `speed` times the music's
        // flow and tumble `tumble` radians a second (`mids_tumble` times faster at full mids); a kick knocks them
        // `jolt` outward. `bevel`, `bevel_light`, `edge`, `glint`: a piece's edge; `shadow`, `shadow_wide`: its
        // shadow; `front`: the share in front of the crystal; `behind`, `behind_soft`: the picture behind;
        // `piece_light`: a piece's brightness. `level_*`: the scene is held to its own brightness (level_hold.glsl).
        float: { arrangements: [0, 1, 3, 2], arrange_bars: 4, morph_sec: 2.5, count: 24, size: 0.16, speed: 0.5, shift: 0.3, zoom: 1.25,
                 tumble: 0.5, mids_tumble: 3, jolt: 0.14, bevel: 0.012, bevel_light: 0.7, edge: 0.5, glint: 0.5, shadow: 0.6, shadow_wide: 0.03,
                 front: 0.35, behind: 0.3, behind_soft: 3, piece_light: 1, level_hold: 1, level: 1, level_gain: 2.5, level_sec: 1.5 },
        // D60 (Dec 26, 2026): `look` 'solid' is the fourth look (scene_shards_solid.glsl): the floating pieces as thick
        // slabs of real glass, each pixel's line of sight followed through the slab. It keeps `float`'s arrangements,
        // count, speed, tumble, jolt, shift, zoom, front and level_*. `solid`: a piece is about `size` picture heights
        // and `thick` thick, with the rim of its face rounded over `bevel`; the glass bends the picture seen through
        // it by `bend` and splits its colours by `split`; its face mirrors the room at a slant (`reflect`) and the
        // light glints on it (`glint`); its sides take `edge` of the palette's colour; it leans up to `lean` radians;
        // `focal` is the camera's lens (lower: wider, more depth); the farthest piece is `far_dim` dimmer and
        // `far_soft` out of focus; the loose pieces keep `clear` picture heights from the crystal; `shadow`, `shadow_wide`, `behind`, `behind_soft`, `piece_light` as in `float`.
        solid: { size: 0.15, thick: 0.022, bevel: 0.014, bend: 0.1, split: 0.2, reflect: 0.7, glint: 0.6, edge: 0.45, lean: 0.5, focal: 1.5,
                 far_dim: 0.35, far_soft: 1.6, clear: 0.3, shadow: 0.55, shadow_wide: 0.035, behind: 0.72, behind_soft: 3, piece_light: 1.05, tile_bevel: 0.012, tile_edge: 0.55, tile_sheen: 0.14 },
        look: 'solid',
        // `pattern` 'web' (owner, Dec 15: "more like spider webbing broken glass"): straight cracks radiate from the
        // impact, `spokes` of them at first [slow, hard], crossed by rings, the first `ring_first` picture heights
        // out and each `ring_ratio` times further than the last; every split adds a spoke between two spokes and a
        // ring between two rings. 'cells': the scattered panes (`cells`, `split_by`).
        glass: { pattern: 'web', spokes: [8, 12], ring_first: 0.07, ring_ratio: 2, crystal_scale: 1.9, cells: [1.5, 2.3], split_by: 2.1, levels: [2.3, 3], finer: 0.65,
                 whole_bars: 2, break_bars: [24, 12], hold_bars: [8, 8], away_bars: 4, crack_sec: 0.25, shatter_sec: 0.35, impact_spread: [0.55, 0.3],
                 picture_gain: 1, contrast: 1.15, tint: 0.2, lean: 0.5, sway: 0.25, kick: 0.5, wave: 0.6,
                 // Depth between the pieces: `shadow`, reaching `shadow_wide` picture heights into a pane: the shadow a nearer piece throws on a
                 // farther one; `parallax`: how far a slow camera sway (once in `parallax_sec`) slides near and far views apart; `far_soft`: how far
                 // out of focus the picture is through the farthest piece; `behind`, `behind_soft`: the picture far behind, seen in an open crack.
                 shadow: 0.55, shadow_wide: 0.06, parallax: 0.05, parallax_sec: 29, far_soft: 2.5, behind: 0.3, behind_soft: 4.5,
                 bend: 0.07, turn_deg: 9, depth_zoom: 0.35, far: 0.3, bevel: 0.014, bevel_bend: 4, bevel_light: 0.9, bevel_dark: 0.6,
                 gap: 0.0025, split: 0.18, sheen: 0.12, tumble: 0.7, spread: 0.3, drop_gap: 7, edge_tint: 0.5 },
    },
    // scene_grid in settings.json: the Grid scene's looks and lines (the Mandala below shares the shader).
    grid: {
        looks: [{ shape: 'square', cells: 3, wedges: 0 }, { shape: 'hexagon', cells: 2, wedges: 6 }, { shape: 'triangle', cells: 1.6, wedges: 3 },
                { shape: 'diamond', cells: 2.5, wedges: 4 }, { shape: 'radial', cells: 1, wedges: 8, on_drop: true }, { shape: 'square', cells: 2, wedges: 0 },
                { shape: 'hexagon', cells: 3, wedges: 6 }, { shape: 'radial', cells: 1, wedges: 12, on_drop: true }, { shape: 'radial', cells: 1, wedges: 6, on_drop: true },
                { shape: 'radial', cells: 1, wedges: 10, on_drop: true }, { shape: 'radial', cells: 1.3, wedges: 8, on_drop: true }, { shape: 'radial', cells: 0.8, wedges: 12, on_drop: true }],
        bars_per_look: 16, look_fade_bars: 4, drop_look_bars: 8, line_width: 0.03, line_dark: 0.35,
        lines_every_bars: 8, lines_off_chance: 0.35, lines_fade_bars: 4,
        // A kaleidoscope look (any look with wedges) shows one thin slice of the crystal all over the
        // picture, so whatever moves in that slice changed the whole picture's brightness at once.
        // `level_hold` (0 to 1): how far such a look is held to a steady brightness; `level`: that
        // brightness, as a share of the plain crystal picture's (1.2 matches the tile looks); `level_gain`: the most the look may
        // be brightened or dimmed to get there (dark parts by the whole factor, bright parts less). `level_sec`: how slowly that brightness follows the
        // crystal picture's own (which dims in one frame as the crystal breaks on a drop), in seconds.
        // The tile looks without wedges are left alone.
        level_hold: 1, level: 1.6, level_gain: 3, level_sec: 0.5,
        // The camera and the glass (Dec 29, 2026; the Grid was the flattest scene left). cam_lean: how far the camera leans from
        // straight down at most, radians (0: the flat view, as it was), cam_lean_min at least, there and back every cam_lean_sec seconds;
        // cam_travel: how fast it glides over the tiles in quiet music, picture heights a second, cam_travel_music more in busy music;
        // cam_haze: how fast far tiles fade into the haze, cam_haze_light: the haze's brightness (in the look's colours).
        // glass_rim: the bevelled rim's width, in tiles; glass_light: how strongly its sides are lit and shaded (0: flat tiles, as they were);
        // glass_rich: colour push (1 leaves it); glass_lift: lift of the picture's dark parts (1 leaves it, 0 switches both off).
        cam_lean: 0.72, cam_lean_min: 0.14, cam_lean_sec: 46, cam_travel: 0.035, cam_travel_music: 0.08, cam_haze: 1.6, cam_haze_light: 0.12,
        glass_rim: 0.06, glass_light: 0.6, glass_rich: 1.3, glass_lift: 1.25,
        // tint: where a tile has no crystal in it, it is coloured glass in the look's colours (0: the dim picture, as it was); tint_bands: colour
        // bands across one tile, from its middle; tint_flow: how fast the colours run outward, against the music's flow; tint_light: the glass's brightness.
        tint: 0.85, tint_bands: 3.2, tint_flow: 0.25, tint_light: 0.36,
        // music_sections in settings.json: when the music hits hard, a new look is usually a big
        // single mirror; in quiet passages looks stay twice as long.
        hard_mirror_chance: 0.75, quiet_below: 0.35,
    },
    // crystal_images in settings.json: crystal skins (C next, V on and off).
    skins: { amount: 0.75, fade_sec: 1 },
    // light_modes in settings.json: the hanging-crystal light (H), switched on a bar.
    light: {
        switch_on_bar: true, crossfade_bars: 1,
        hanging: {
            dispersion: 0.012, caustic_strength: 0.45, caustic_scale: 14, caustic_reach: 0.35, caustic_blur: 0.12, caustic_speed: 0.4,
            caustic_scenes: { organic: 1.0, flow: 1.0, grid: 0.0, shards: 1.0, mandala: 0.5, deck: 0.5, crystal: 1.0, particles: 1.0, prism: 1.0, cymatics: 1.0, topography: 1.0, drip: 1.0, liquid: 1.0, terrain: 1.0, vortex: 1.0, city: 1.0, door: 1.0, pipes: 1.0, ink: 0.0, doodle: 0.0, shadows: 0.0, funhouse: 0.0, supernova: 1.0 },
            sway_length: 1.1, sway_deg: 26, sway_punch_deg: 10, sway_period_beats: 8, spin_scale: 0.25, split_sway: 0.4, sway_widen_sec: 1.5,
        },
    },
    // settings.json "tempo": the tempo read from the music when there is no Ableton Link. It looks for a tempo in
    // `audio_bpm_range`; readings are gathered over `evidence_sec` so a passing bar doesn't move the number; a tempo
    // and its double both fit, and the slower is taken when the faster spacing matches less than `half_time_ratio`
    // as well (every other beat empty), sticking by `half_time_hold` to the one it has; a change over
    // `jump_percent` is taken at once, a smaller one followed slowly. The beat is heard in four pitch ranges
    // split at `onset_bands_hz`, weighed by `onset_band_weights` (the kick counts most). `bar_weight` is how much
    // a tempo gains from also fitting four beats later (a whole bar).
    tempo: { audio_bpm_range: [70, 180], evidence_sec: 8, half_time_ratio: 0.7, half_time_hold: 0.1, jump_percent: 4, bar_weight: 0.7,
             onset_bands_hz: [150, 800, 3000, 8000], onset_band_weights: [3, 1.5, 1, 1] },
    // settings.json "mood" (D36): the look follows the kind of music. One number, the mood, runs from 0 (slow
    // and loose) to 1 (fast and hard). It comes from the tempo, 0 at `slow_bpm` to 1 at `fast_bpm`, and from how
    // hard the music is hitting (the energy the scenes already follow), which counts for `energy_weight` of it.
    // A fast tempo with little energy (over `half_time_bpm`, energy under `half_time_energy`) is felt at half
    // time, as drum and bass often is. The mood follows over `follow_bars` bars, so it never jumps. `bands` name
    // the tempo for the panel (each up to `max_bpm`, with the `mood` it holds when picked by hand; a tempo has to
    // pass a band's edge by `band_margin_bpm` to change it); `mode` is 'auto' or a band's name, until the panel's
    // Mood row is used. What the mood changes so far, each [at 0, at 1]: `warp`, times the picture's bend
    // (liquid when slow); `pace`, times how long the Layers crystal holds a land and takes to morph; and which
    // land comes next: the nearer a land's `topo.sharpness` is to the mood (within about `land_spread`), the
    // likelier, so slow music gets the round lands and hard music the sharp ones.
    mood: { mode: 'auto', slow_bpm: 85, fast_bpm: 150, energy_weight: 0.35, half_time_bpm: 155, half_time_energy: 0.4,
            follow_bars: 8, hold_follow_sec: 2, band_margin_bpm: 2,
            bands: [{ name: 'slow', max_bpm: 100, mood: 0.05 }, { name: 'groove', max_bpm: 115, mood: 0.3 }, { name: 'house', max_bpm: 130, mood: 0.5 },
                    { name: 'techno', max_bpm: 150, mood: 0.75 }, { name: 'hard', max_bpm: 999, mood: 1 }],
            warp: [1.8, 0.6], pace: [1.5, 0.7], land_spread: 0.35 },
    // bpm_bands and scene_change in settings.json: which scene the tempo picks (brain_ext.py).
    // The page's own Crystal scene is last, with no tempo of its own: it shows only when held.
    bpm_bands: [
        { name: 'organic', min_bpm: 0, max_bpm: 100 }, { name: 'flow', min_bpm: 0, max_bpm: 0 },
        { name: 'grid', min_bpm: 100, max_bpm: 135 }, { name: 'shards', min_bpm: 135, max_bpm: 999 },
        { name: 'mandala', min_bpm: 0, max_bpm: 0 }, { name: 'deck', min_bpm: 0, max_bpm: 0 },
        { name: 'crystal', min_bpm: 0, max_bpm: 0 }, { name: 'particles', min_bpm: 0, max_bpm: 0 },
        { name: 'prism', min_bpm: 0, max_bpm: 0 }, { name: 'cymatics', min_bpm: 0, max_bpm: 0 }, { name: 'topography', min_bpm: 0, max_bpm: 0 }, { name: 'drip', min_bpm: 0, max_bpm: 0 }, { name: 'liquid', min_bpm: 0, max_bpm: 0 }, { name: 'terrain', min_bpm: 0, max_bpm: 0 }, { name: 'vortex', min_bpm: 0, max_bpm: 0 }, { name: 'city', min_bpm: 0, max_bpm: 0 }, { name: 'door', min_bpm: 0, max_bpm: 0 }, { name: 'pipes', min_bpm: 0, max_bpm: 0 }, { name: 'ink', min_bpm: 0, max_bpm: 0 }, { name: 'doodle', min_bpm: 0, max_bpm: 0 }, { name: 'shadows', min_bpm: 0, max_bpm: 0 }, { name: 'funhouse', min_bpm: 0, max_bpm: 0 }, { name: 'garden', min_bpm: 0, max_bpm: 0 }, { name: 'supernova', min_bpm: 0, max_bpm: 0 },
    ],
    scene_change: {
        crossfade_bars: 4, change_only_on_bar: true, drop_scenes: ['supernova', 'mandala', 'supernova', 'grid', 'supernova', 'shards'], drop_keeps_held_scene: true,
        band_margin_bpm: 5, band_hold_bars: 4, min_bars_between_changes: 32,
        deck_scene: 'deck', deck_visit_every_bars: 64, deck_visit_bars: 32, override_bpm: 0,
        // D44 (Dec 15, 2026): Auto rotates through every scene, picked by the mood (D36), instead of three scenes
        // by tempo. `homes` is where each scene sits on the mood line, 0 calm to 1 hard; a scene comes up more often
        // the nearer its home is to the mood now, falling off over `spread`. A scene stays `change_bars` bars
        // [calm music, hard music], or only `leave_after_bars` once the mood has moved more than `leave_distance`
        // from its home. Never the same scene twice running. `out` lists scenes kept out (the panel's tick boxes).
        // A drop still cuts to the next of drop_scenes, which then stays its turn. `on` false: the old tempo bands.
        rotation: {
            on: true, spread: 0.3, change_bars: [64, 32], leave_distance: 0.45, leave_after_bars: 16, out: [],
            // `start_out`: scenes that are new and not yet checked by the owner. They start unticked under Auto's scenes,
            // on every computer, until someone ticks them there (Dec 17, 2026).
            start_out: ['topography', 'drip', 'liquid', 'terrain', 'vortex', 'city', 'door', 'pipes', 'ink', 'doodle', 'shadows', 'funhouse', 'garden', 'supernova'],
            homes: { organic: 0.1, flow: 0.2, cymatics: 0.3, particles: 0.4, prism: 0.45, crystal: 0.5, deck: 0.55, grid: 0.6, mandala: 0.8, shards: 0.9, topography: 0.35, drip: 0.25, liquid: 0.3, terrain: 0.65, vortex: 0.7, city: 0.75, door: 0.5, pipes: 0.45, ink: 0.4, doodle: 0.6, shadows: 0.5, funhouse: 0.65, garden: 0.3, supernova: 0.85 },
        },
    },
    mandala: {
        cells: 1, wedges: [8, 12, 6, 10], bars_per_look: 16, look_fade_bars: 4,
        kick_twist: 0.3, kick_open: 0.1, view_turn: 1, sparkle_glow: 0.5, facet_view: 0.75, facet_floor: 1.5, facet_wander: 0.3,
        paint_zoom: 0.9, paint_bands: 1.6, paint_drift: 0.25, paint_lines: 0.85, paint_picture: 1, paint_blur: 3,
        paint_rich: 1.5, paint_lift: 1.6, paint_shards: 0.35,
        paint_colors: ['#ff9a00', '#8a0c24', '#b8148e', '#1c1056', '#0b8a7e', '#ffd000'],
        // The mirrors show one wedge all over the picture, so a kick's twist or a drop changed the whole picture's
        // brightness at once (measured 0.14 in a third of a second, limit 0.1). `level_hold` (0 to 1): how far the
        // Mandala is held to its own brightness, followed over `level_sec` seconds (its slow changes stay, its quick
        // ones go); `level`: that brightness, as a share of its own; `level_gain`: the most it may be brightened or dimmed.
        level_hold: 1, level: 1, level_gain: 3, level_sec: 1.5,
    },
    deck: {
        bars_per_shader: 16, transition_bars: 2,
        // `turns`: the shaders that take turns by themselves (Dec 17, 2026: the pick of the best; Prism rays is the
        // weakest and the Prism scene now does its job). The others stay in the Shaders strip, to hold by hand.
        turns: ['oil_slick', 'kaleidoscope', 'fluted', 'cut_glass', 'infinity', 'ripples'],
        // `hold`: the shaders held to a steady brightness (level_hold.glsl). Kaleidoscope repeats the middle of the
        // picture all over the screen, so a drop that throws the crystal out of the middle darkened the whole screen
        // at once (measured 0.15 in a third of a second, limit 0.1). `level`: the brightness it is held to, as a share
        // of the plain picture's; `level_gain`: the most it may be brightened or dimmed to get there; `level_sec`:
        // how slowly that brightness follows the plain picture's own, in seconds.
        hold: ['kaleidoscope'], level: 1, level_gain: 5, level_sec: 0.5,
        // `swing`, a source a shader's control can follow (see deckControls): out and back on each beat. `swing_rise`: the
        // share of a beat it takes to go out; `swing_quiet`: how much of it is left when the music has no energy.
        swing_rise: 0.25, swing_quiet: 0.35,
        shaders: {
            oil_slick: { bands: 3, amount: 0.75, flow: 0.25, palette: 0.4, sharp: 0.4, swirl: ['bass', 0.012, 0.03] },
            prism_rays: { spread: 0.6, picture: 0.45, rays: ['bass', 0.55, 0.9], glow: ['energy', 1.0, 1.3] },
            kaleidoscope: { slidey: 0, center: [0.5, 0.5], sides: ['energy', 5, 9], angle: ['turn', 0.159, 'wrap'], slidex: ['flow', 0.03, 'wrap'] },
            // Fluted glass (Dec 15, 2026; it took the place of Exploded, which the owner found really bad): the picture
            // through a pane of `ribs` glass ribs, each bending its strip `bend` (more with the bass); the pane
            // slides with the flow and its ribs sway as the crystal turns; `split` parts the colours at a rib's
            // edges, `shine` is the light down each rib, `dim` the picture's brightness behind the glass.
            // `through` (Dec 26, 2026): 1 the crystal is behind the pane, seen through the ribs; 0 it stands in front, as before.
            fluted: { ribs: 18, split: 0.12, shine: 0.5, dim: 1, through: 1, bend: ['bass', 1.5, 2.3], lean: ['turn', 0.02, 'wrap'], slide: ['flow', 0.5, 'wrap'] },
            // Cut glass, Infinity mirror and Ripples (Dec 27, 2026): three more panes of glass to see the picture through; shaders/library has each one's notes.
            cut_glass: { cells: 7, split: 0.25, edge: 0.6, bend: ['bass', 0.05, 0.12], drift: ['flow', 0.05, 'wrap'], spin: ['turn', 0.03, 'wrap'] },
            // (Infinity mirror, Dec 28, 2026, D79: the camera flies down the hall. `gap`: how far apart the walls stand; `wind`: how far
            // the hall winds aside; `bank`: how far the camera rolls into a bend; `travel` and `along` are the same flight, the first
            // within one wall's spacing and the second running on, so the bends stay where they are as the camera passes.
            // `beat`: how far the panes slide toward the viewer and away on each beat, in pane spacings, every other pane the
            // other way (the owner: "can the panes of glass move in and out to the beat while still keeping the crystal");
            // under 0.5, or panes would pass through each other. `gem`: how much the crystal shows, flying ahead of the camera.)
            infinity: { lean: 0.07, dimmer: 0.95, bezel: 0.5, gap: 0.55, wind: 0.5, bank: 0.5, gem: 1, beat: ['swing', 0, 0.3], shrink: ['bass', 0.76, 0.68], travel: ['flow', 5, 'wrap'], along: ['flow', 5, 'run'], sway: ['turn', 0.02, 'wrap'] },
            ripples: { rings: 9, split: 0.35, glint: 0.5, bend: ['bass', 0.014, 0.032], travel: ['flow', 0.3, 'wrap'] },
        },
    },
};

const SHAPE_NUMBERS = { brilliant: 0, quartz: 1, octahedron: 2, emerald: 3, disco: 4, layers: 8, eyeball: 10, model: 11, cluster: 11, skull: 11, ball: 12 };
const STRUCTURE_SHAPES = ['eyeball', 'model', 'cluster', 'skull'];  // drawn by the structure shader, not the gem one
const BANDS = ['bass', 'mids', 'treble'];
const MAX_STEP_SEC = 0.25;

function ease(x) { return x * x * (3 - 2 * x); }
function follow(current, target, dt, sec) { return current + (target - current) * (1 - Math.exp(-dt / Math.max(sec, 1e-6))); }
function smoothStep(current, target, dt, attack, release) {
    const tc = target > current ? attack : release;
    return tc <= 0 ? target : current + (target - current) * (1 - Math.exp(-dt / tc));
}
function choice(list) { return list[Math.floor(Math.random() * list.length)]; }
function uniform(a, b) { return a + Math.random() * (b - a); }
function hexColor(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
const LUMINANCE = [0.299, 0.587, 0.114];
// Four colors of a picture, darkest to brightest: the average color of each quarter of its
// pixels sorted by brightness (photo_deck.py's _photo_palette), read from a small copy.
function imagePalette(image) {
    const canvas = document.createElement('canvas');
    const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height;
    const scale = Math.min(160 / Math.max(w, 1), 1);
    canvas.width = Math.max(Math.round(w * scale), 1); canvas.height = Math.max(Math.round(h * scale), 1);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const pixels = [];
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
        pixels.push([r, g, b, r * LUMINANCE[0] + g * LUMINANCE[1] + b * LUMINANCE[2]]);
    }
    pixels.sort((a, b) => a[3] - b[3]);
    const out = [];
    const quarter = pixels.length / 4;
    for (let q = 0; q < 4; q++) {
        const from = Math.floor(q * quarter), to = Math.max(Math.floor((q + 1) * quarter), from + 1);
        const sum = [0, 0, 0];
        for (let i = from; i < to && i < pixels.length; i++) for (let k = 0; k < 3; k++) sum[k] += pixels[i][k];
        out.push(sum.map((v) => v / Math.max(Math.min(to, pixels.length) - from, 1)));
    }
    return out;
}
// A picture's average colors are muted, so they're pushed apart: richer by saturation, and
// farther from mid-grey by contrast (photo_deck.py's _lively).
function lively(color, saturation, contrast) {
    const grey = color[0] * LUMINANCE[0] + color[1] * LUMINANCE[1] + color[2] * LUMINANCE[2];
    return color.map((c) => Math.min(Math.max(0.5 + (grey + (c - grey) * saturation - 0.5) * contrast, 0), 1));
}

// ---- Sound (audio_bands.py) ----

class AutoGain {
    constructor() { this.peak = 0; this.gain = 1; }
    update(dt, level, cfg) {
        const decay = Math.pow(0.5, dt / cfg.halflife_sec);
        this.peak = Math.max(this.peak * decay, level, cfg.floor);
        const wanted = Math.min(Math.max(cfg.target / this.peak, 1), cfg.max);
        if (wanted < this.gain) this.gain = wanted;
        else this.gain = follow(this.gain, wanted, dt, cfg.rise_sec);
        return this.gain;
    }
}

class DropDetector {
    constructor() {
        this.reference = 0; this.jumpBase = 0; this.lastTime = null; this.lastLoud = -Infinity;
        this.musicSince = Infinity; this.quietSince = null; this.armed = false; this.cooldownUntil = -Infinity;
        this.flagUntil = -Infinity; this.lastFired = -Infinity; this.full = 0; this.reason = '';
        this.recentBass = 0; this.hitSince = null; this.peaks = { bass: 0, mids: 0, treble: 0 };
        // Off while a track with drops marked by hand plays: the marks are that track's drops, and the
        // detector would also fire where the bass comes back after a breakdown, at the start of a build.
        this.autoOff = false;
    }
    update(now, levels, rms, cfg, bpm, beatPhase) {
        const dt = this.lastTime === null ? 0 : Math.max(now - this.lastTime, 0);
        this.lastTime = now;
        const bass = levels.bass;
        const bassNow = Math.max(bass, Math.min(rms.bass * cfg.band_gain.bass, 1));
        const beatSec = 60 / bpm;
        const decay = Math.pow(0.5, dt / cfg.drop_reference_halflife_sec);
        let present = 0;
        for (const band of BANDS) if (levels[band] >= cfg.drop_band_share * this.peaks[band]) present++;
        for (const band of BANDS) this.peaks[band] = Math.max(this.peaks[band] * decay, levels[band], cfg.drop_min_bass);
        this.full = follow(this.full, present / BANDS.length, dt, cfg.drop_full_follow_sec);
        const wholeBand = present >= cfg.drop_ranges_needed;
        const window = cfg.drop_beat_window;
        const onBeat = beatPhase === null || beatPhase <= window || beatPhase >= 1 - window;
        if (rms.bass + rms.mids + rms.treble >= cfg.drop_min_level) {
            if (now - this.lastLoud > cfg.drop_silence_reset_sec) {
                this.musicSince = now; this.reference = 0; this.jumpBase = 0; this.quietSince = null; this.armed = false;
            }
            this.lastLoud = now;
        }
        this.reference = Math.max(this.reference * decay, cfg.drop_min_bass);
        if (bass < cfg.drop_breakdown_ratio * this.reference) {
            if (this.quietSince === null) this.quietSince = now;
            if (now - this.quietSince >= cfg.drop_breakdown_sec) this.armed = true;
        } else {
            this.quietSince = null;
        }
        const risen = bassNow >= cfg.drop_rise_min_level
            && bassNow >= cfg.drop_rise_ratio * Math.max(this.recentBass, cfg.drop_min_bass);
        const hit = this.armed && (bassNow >= cfg.drop_return_ratio * this.reference || risen);
        if (hit && this.hitSince === null) this.hitSince = now;
        if (this.hitSince !== null && now - this.hitSince > cfg.drop_hit_bars * SETTINGS.beats_per_bar * beatSec) {
            this.armed = false; this.hitSince = null;
        }
        const returned = hit && onBeat;
        this.recentBass = follow(this.recentBass, bass, dt, cfg.drop_rise_sec);
        this.jumpBase = follow(this.jumpBase, this.reference, dt, cfg.drop_jump_lag_sec);
        const jumped = bassNow >= cfg.drop_jump_min_level
            && bassNow >= cfg.drop_jump_ratio * Math.max(this.jumpBase, cfg.drop_min_bass);
        if ((returned || jumped) && wholeBand && onBeat && now - this.musicSince >= cfg.drop_min_music_sec
                && now >= this.cooldownUntil && !this.autoOff) {
            this.reason = returned ? 'bass return' : 'bass jump';
            this.fire(now, cfg, bpm);
        }
        this.reference = Math.max(this.reference, bass);
        return now < this.flagUntil ? 1 : 0;
    }
    fire(now, cfg, bpm) {
        this.armed = false; this.hitSince = null;
        const barSec = SETTINGS.beats_per_bar * 60 / bpm;
        this.cooldownUntil = now + cfg.drop_cooldown_bars * barSec;
        this.flagUntil = now + cfg.drop_flag_hold_sec;
        this.lastFired = now;
    }
    press(now, cfg, bpm) {
        if (now - this.lastFired >= cfg.drop_manual_min_gap_sec) { this.reason = 'button'; this.fire(now, cfg, bpm); }
    }
    // A drop marked in the track itself, which counts like a detected one (and uses up any breakdown).
    mark(now, cfg, bpm) { this.reason = 'marked in the track'; this.fire(now, cfg, bpm); }
}

// A beat tracker in place of Ableton Link, the way beat trackers usually work. Onset strength:
// how much louder each part of the spectrum got since the last reading (spectral flux), which
// spikes on every kick, snare and note, kept at a steady 100 readings a second for the last
// 8 seconds. Tempo: the spacing at which that signal best lines up with itself
// (autocorrelation) between 90 and 180 BPM, with the half and double spacing weighed in so a
// half-time groove doesn't read as the wrong octave, re-estimated twice a second and only
// followed once the same answer keeps coming. Phase: the offset at which a comb of beats at that
// spacing catches the most onsets over the last two bars, which the running beat is nudged
// toward. Without music it ticks at the fallback tempo, like the project's clock.
// In the desktop app, Ableton Link's tempo can take over (followLink): the tempo is then the DJ
// software's, and the music only places the beat. On the website there is no Link.
const ONSET_RATE = 100;           // readings a second
const ONSET_SECONDS = 12;

class BeatTracker {
    constructor() {
        this.bpm = SETTINGS.audio.fallback_bpm; this.phase = 0; this.beatInBar = 0;
        this.onsets = new Float32Array(ONSET_RATE * ONSET_SECONDS); this.head = 0; this.filled = 0;
        this.previous = null; this.pending = 0; this.pendingSec = 0; this.lastEstimate = 0;
        this.candidate = null; this.agree = 0; this.locked = false; this.beat = false; this.lastLoud = -Infinity;
        this.onset = 0; this.onsetAverage = 0; this.beatsWaiting = 0;
        this.speakerLatency = 0;  // seconds from the analyser to the speakers, set by Sound
        this.linkBpm = null;      // Ableton Link's tempo while a Link session is heard
    }
    // The tempo from Ableton Link, or null when Link is gone, which hands the tempo back to
    // this tracker: it starts listening afresh, as if the music had just started.
    followLink(bpm) {
        if (bpm) {
            this.linkBpm = bpm; this.bpm = bpm; this.locked = true;
        } else if (this.linkBpm !== null) {
            this.linkBpm = null; this.locked = false; this.candidate = null; this.agree = 0; if (this.seen) this.seen.fill(0);
        }
    }
    get source() { return this.linkBpm !== null ? 'link' : 'audio'; }
    // Whether a beat has passed since the last call. The tracker runs on its own 10 ms clock and
    // `beat` is up for one of its readings only, which a drawn frame (16 to 50 ms apart) mostly
    // misses; so each frame takes the beats counted since the frame before, as tempo_out gives
    // the project one beat per frame.
    takeBeat() {
        const any = this.beatsWaiting > 0;
        this.beatsWaiting = 0;
        return any;
    }
    // One spectrum (dB per bin) from the analyser, and how long since the last one.
    feed(now, dt, bins, hzPerBin, loud) {
        const top = Math.min(bins.length, Math.ceil(8000 / hzPerBin));
        if (this.previous === null || this.previous.length !== top) this.previous = new Float32Array(top);
        // How much louder each pitch got since the last reading, in four ranges (kick, low mids,
        // mids, highs), each range averaged over its own pitches and then weighed. Averaging is
        // what stops a snare or a clap, which sounds at hundreds of pitches at once, from
        // drowning the kick, which sounds at a handful. The rise is compressed so one loud
        // note doesn't swamp the beat.
        const edges = SETTINGS.tempo.onset_bands_hz, weights = SETTINGS.tempo.onset_band_weights;
        let flux = 0, band = 0, sum = 0, count = 0;
        for (let i = 1; i < top; i++) {
            const m = Math.pow(10, bins[i] / 20);
            sum += Math.log1p(Math.max(m - this.previous[i], 0) * 200); count++;
            this.previous[i] = m;
            if (i === top - 1 || (band < edges.length - 1 && (i + 1) * hzPerBin >= edges[band])) {
                flux += weights[band] * sum / count; sum = 0; count = 0; band = Math.min(band + 1, edges.length - 1);
            }
        }
        this.onset = flux;
        if (loud) this.lastLoud = now;
        // Into the steady 100 Hz record: a frame may cover several readings or part of one.
        this.pending = Math.max(this.pending, flux);
        this.pendingSec += dt;
        const step = 1 / ONSET_RATE;
        while (this.pendingSec >= step) {
            this.onsetAverage = follow(this.onsetAverage, this.pending, step, 2);
            this.onsets[this.head] = this.pending - this.onsetAverage;  // without the slow average, so steady sound reads flat
            this.head = (this.head + 1) % this.onsets.length;
            this.filled = Math.min(this.filled + 1, this.onsets.length);
            this.pendingSec -= step;
        }
        this.pending = 0;
        if (this.filled >= ONSET_RATE * 3 && now - this.lastEstimate >= 0.5) {
            this.lastEstimate = now;
            this.estimate();
        }
    }
    at(index) {  // index 0 is the oldest reading in the record
        return this.onsets[(this.head - this.filled + index + this.onsets.length * 2) % this.onsets.length];
    }
    estimate() {
        if (this.linkBpm !== null) {
            // Link sets the tempo; the music, while there is some, says where the beats fall.
            if (this.lastEstimate - this.lastLoud < 1) this.align(60 * ONSET_RATE / this.bpm);
            return;
        }
        const cfg = SETTINGS.tempo, n = this.filled;
        const minLag = Math.round(60 / cfg.audio_bpm_range[1] * ONSET_RATE), maxLag = Math.round(60 / cfg.audio_bpm_range[0] * ONSET_RATE);
        const data = new Float32Array(n);
        for (let i = 0; i < n; i++) data[i] = Math.max(this.at(i), 0);
        // How well the record matches itself a given spacing later, for every spacing up to four
        // beats of the slowest tempo (as far as the record reaches).
        const size = 4 * maxLag + 6, top = Math.min(size - 1, Math.floor(n / 2) - 1);
        if (!this.match || this.match.length !== size) { this.match = new Float32Array(size); this.seen = new Uint8Array(size); }
        const raw = new Float32Array(size);
        let peak = 0;
        for (let lag = 10; lag <= top; lag++) {
            let sum = 0;
            for (let i = lag; i < n; i++) sum += data[i] * data[i - lag];
            raw[lag] = sum / (n - lag);
            if (lag >= minLag && lag <= maxLag) peak = Math.max(peak, raw[lag]);
        }
        if (peak <= 0) return;
        // One reading of a few seconds of music is often wrong for a moment (a fill, a break, a
        // busy bar). So the readings are gathered over `evidence_sec`, and the tempo is read
        // from what they agree on; a passing bar no longer moves it.
        for (let lag = 10; lag <= top; lag++) {
            const v = raw[lag] / peak;
            this.match[lag] = this.seen[lag] ? follow(this.match[lag], v, 0.5, cfg.evidence_sec) : v;
            this.seen[lag] = 1;
        }
        const score = (lag) => (lag >= 10 && lag < size && this.seen[lag] ? this.match[lag] : 0);
        // The beat spacing, plus its double and half, since all three line up on a beat; plus
        // four beats, a whole bar: music repeats bar by bar, so a spacing that fits a syncopated
        // kick but not the bar (two thirds or three quarters of the tempo) loses there. And a
        // mild preference for the tempos most dance music sits at. The longer spacings count
        // only once the record reaches them for every tempo, so none gets a head start. Only a
        // peak counts (higher than the spacings either side): the signal always matches itself
        // best at the shortest spacings, which isn't a beat.
        const two = this.seen[2 * maxLag + 2] ? 0.5 : 0, four = this.seen[4 * maxLag + 4] ? cfg.bar_weight : 0;
        const wide = (lag) => Math.max(score(lag - 1), score(lag), score(lag + 1));
        const total = new Float32Array(maxLag + 2);
        for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
            const bpm = 60 * ONSET_RATE / lag;
            const prior = Math.exp(-0.5 * Math.pow(Math.log(bpm / 125) / 0.35, 2));
            total[lag] = (score(lag) + two * wide(lag * 2) + four * wide(lag * 4) + 0.3 * score(Math.round(lag / 2))) * (0.6 + 0.4 * prior);
        }
        let best = -Infinity, bestLag = 0;
        for (let lag = minLag; lag <= maxLag; lag++) {
            if (total[lag] >= total[lag - 1] && total[lag] >= total[lag + 1] && total[lag] > best) { best = total[lag]; bestLag = lag; }
        }
        if (bestLag === 0 || best <= 0) return;
        // Half time or double time. A tempo and its double both fit the music; what tells them
        // apart is whether every beat of the faster one carries a hit. Where every other beat of
        // the faster one is empty (a slow song, or a half-time beat) the slower one is the tempo
        // you would nod to. `half_time_ratio` is how much weaker the faster spacing has to match;
        // `half_time_hold` makes the reading stick to the one it already has.
        const nearPeak = (lag) => { let at = lag; for (let l = lag - 2; l <= lag + 2; l++) if (score(l) > score(at)) at = l; return at; };
        const lockedLag = this.locked ? 60 * ONSET_RATE / this.bpm : 0;
        const sticks = (lag) => (lockedLag && Math.abs(lag / lockedLag - 1) < 0.04 ? cfg.half_time_hold : 0);
        if (bestLag * 2 <= maxLag + 1) {
            const slow = nearPeak(bestLag * 2);
            if (score(bestLag) < (cfg.half_time_ratio + sticks(slow) - sticks(bestLag)) * score(slow)) bestLag = Math.min(slow, maxLag);
        } else if (bestLag / 2 >= minLag - 1) {
            const fast = nearPeak(Math.round(bestLag / 2));
            if (score(fast) >= (cfg.half_time_ratio + sticks(bestLag) - sticks(fast)) * score(bestLag)) bestLag = Math.max(fast, minLag);
        }
        // The exact spacing lies between whole readings. Four beats apart the same peak is four
        // times as sharp, so read it there when the record reaches that far, and divide.
        let fine = bestLag;
        for (const times of [4, 2, 1]) {
            let at = bestLag * times;
            if (at + times + 1 >= size || !this.seen[at + times + 1]) continue;
            for (let l = bestLag * times - times; l <= bestLag * times + times; l++) if (score(l) > score(at)) at = l;
            const a = score(at - 1), b = score(at), c = score(at + 1), bend = a - 2 * b + c;
            fine = (at + (bend < 0 ? 0.5 * (a - c) / bend : 0)) / times;
            break;
        }
        const bpm = 60 * ONSET_RATE / fine;
        // Lock only once the estimate repeats. A small change is followed slowly; a different
        // tempo is taken at once, instead of sliding through numbers that were never played.
        if (this.candidate !== null && Math.abs(bpm - this.candidate) <= 2) this.agree++;
        else { this.candidate = bpm; this.agree = 0; }
        // The first number waits until the record reaches whole bars (about 7 seconds of music):
        // before that it is often a wrong one.
        if (this.agree >= 2 && (this.locked || four > 0)) {
            const small = Math.abs(bpm / this.bpm - 1) * 100 < cfg.jump_percent;
            this.bpm = this.locked && small ? follow(this.bpm, bpm, 1, 2) : bpm;
            this.locked = true;
            this.align(60 * ONSET_RATE / this.bpm);  // the tempo the beat runs at
        }
    }
    // Where the beats fall: the comb offset with the most onset strength over the last two bars.
    // lag is the beat's exact length in readings, between whole readings, so the comb's teeth
    // don't drift off the beats across two bars.
    align(lag) {
        const span = Math.min(this.filled, Math.floor(lag * SETTINGS.beats_per_bar * 2));
        const start = this.filled - span;
        let best = -Infinity, bestOffset = 0;
        for (let offset = 0; offset < Math.ceil(lag); offset++) {
            let sum = 0;
            for (let x = start + offset; x < this.filled; x += lag) sum += this.at(Math.round(x));
            if (sum > best) { best = sum; bestOffset = offset; }
        }
        // The comb's last tooth is the last beat in the record, readingsAgo readings before the
        // newest reading. (This used to count from the record's start instead of the comb's,
        // which put the beat early or late by an amount that changed with the tempo: 70 ms
        // late at 128 BPM, nearly on the off-beat at 124.)
        const first = start + bestOffset;
        const last = first + Math.floor((this.filled - 1 - first) / lag) * lag;
        const readingsAgo = this.filled - 1 - last;
        const cfg = SETTINGS.audio;
        const lead = cfg.beat_analysis_lag_sec + cfg.beat_display_lag_sec - this.speakerLatency;
        const beatPhaseNow = (((readingsAgo + lead * ONSET_RATE) / lag) % 1 + 1) % 1;
        const current = this.phase - Math.floor(this.phase);
        let shift = beatPhaseNow - current;
        if (shift > 0.5) shift -= 1;
        if (shift < -0.5) shift += 1;
        this.phase += shift * 0.5;  // halfway each time, so the beat slides rather than jumps
    }
    update(now, dt) {
        this.beat = false;
        const was = this.phase;
        this.phase += dt * this.bpm / 60;
        if (Math.floor(this.phase) !== Math.floor(was)) {
            this.beat = true;
            this.beatsWaiting++;
            this.beatInBar = (this.beatInBar + 1) % SETTINGS.beats_per_bar;
        }
        if (this.linkBpm === null && now - this.lastLoud > 4) { this.locked = false; this.candidate = null; this.agree = 0; if (this.seen) this.seen.fill(0); }
    }
    get beatPhase() { return this.phase - Math.floor(this.phase); }
    get barPhase() { return (this.beatInBar + this.beatPhase) / SETTINGS.beats_per_bar; }
}

class Sound {
    constructor() {
        this.context = null; this.analyser = null; this.source = null; this.element = null;
        this.levels = { bass: 0, mids: 0, treble: 0 }; this.fluid = { bass: 0, mids: 0, treble: 0 }; this.rms = { bass: 0, mids: 0, treble: 0 };
        this.bandLevels = { bass: 0, mids: 0, treble: 0 };
        this.autoGain = new AutoGain(); this.drops = new DropDetector(); this.beats = new BeatTracker();
        this.drop = 0; this.playing = false; this.bins = null; this.lastTime = null; this.kind = 'none';
        this.markedDrops = []; this.lastTrackTime = null;
    }
    setMarkedDrops(dropsSec) {
        this.markedDrops = dropsSec; this.lastTrackTime = null; this.drops.autoOff = dropsSec.length > 0;
    }
    // Where the playing track is, in seconds, or null. A test sets its own.
    trackTime() { return this.element && !this.element.paused ? this.element.currentTime : null; }
    // Fires a marked drop as the track plays through it. A jump (a seek, the loop going round)
    // crosses nothing, so it fires none.
    checkMarkedDrops(now) {
        const at = this.markedDrops.length ? this.trackTime() : null;
        const last = this.lastTrackTime;
        this.lastTrackTime = at;
        if (at === null || last === null || at <= last || at - last > 0.5) return;
        for (const drop of this.markedDrops) {
            if (last < drop && drop <= at) { this.drops.mark(now, SETTINGS.audio, this.beats.bpm); this.drop = 1; }
        }
    }
    // The analysis graph, the way audio.tox is built: every source feeds `input`; from there a
    // spectrum analyser (for the beat tracker), and three band chains, each a pair of filters
    // (two 12 dB biquads in series make the project's 24 dB per octave slope) into an analyser
    // whose time-domain window gives the band's RMS, as the Analyze CHOP does after the Audio
    // Filter CHOPs. A test may pass its own context (an OfflineAudioContext renders a track
    // faster than real time, deterministically).
    ensure(context) {
        if (this.context) return;
        this.context = context || new (window.AudioContext || window.webkitAudioContext)();
        this.input = this.context.createGain();
        this.analyser = this.context.createAnalyser();
        this.analyser.fftSize = 2048;
        this.analyser.smoothingTimeConstant = 0;
        this.bins = new Float32Array(this.analyser.frequencyBinCount);
        this.input.connect(this.analyser);
        const hz = SETTINGS.audio.bands_hz;
        this.bandAnalysers = {};
        this.window = new Float32Array(2048);
        // A Web Audio lowpass or highpass takes its Q in decibels of resonance, not as a plain Q:
        // -3.01 dB is the flat (Butterworth) Q of 0.707. Q = 0.707 (Nov 10, 2026) gave +0.7 dB of
        // resonance per filter, which read each band about 30% high and the band edges nearly 3
        // times the project's (measured with test tones through both), so the meters sat near
        // full and the drop detector saw different levels from the project's.
        const FLAT_Q_DB = 20 * Math.log10(Math.SQRT1_2);
        for (const band of BANDS) {
            let node = this.input;
            // Both edges on every band, as audio.tox has a highpass and a lowpass on each.
            const [low, high] = hz[band];
            for (const [type, frequency] of [['highpass', low], ['lowpass', high]]) {
                for (let i = 0; i < 2; i++) {
                    const filter = this.context.createBiquadFilter();
                    filter.type = type; filter.frequency.value = frequency; filter.Q.value = FLAT_Q_DB;
                    node.connect(filter); node = filter;
                }
            }
            const analyser = this.context.createAnalyser();
            analyser.fftSize = 2048;   // 46 ms at 44.1 kHz: the window the RMS is read over
            node.connect(analyser);
            this.bandAnalysers[band] = analyser;
        }
        // What reaches the speakers goes through this, so a track can be analyzed silently
        // (muted = true), for tests.
        this.gainNode = this.context.createGain();
        this.gainNode.connect(this.context.destination);
    }
    set muted(value) { if (this.gainNode) this.gainNode.gain.value = value ? 0 : 1; }
    disconnect() {
        if (this.source) { try { this.source.disconnect(); } catch (e) { /* already gone */ } }
        // A live input (the microphone, the computer's sound) lets go of its device or capture.
        if (this.stream) { for (const track of this.stream.getTracks()) track.stop(); this.stream = null; }
        if (this.element) { this.element.pause(); this.element = null; }
        try { this.input.disconnect(this.gainNode); } catch (e) { /* wasn't going to the speakers */ }
        this.source = null; this.playing = false;
        this.setMarkedDrops([]);  // a new source starts with no marks and the detector on
    }
    async playFile(file) { return this.playUrl(URL.createObjectURL(file)); }
    // A track by address: the visitor's own file as an object URL, or the bundled demo track.
    // dropsSec lists drops marked by hand, in seconds into the track. With marks, they are the
    // track's drops and the detector stays off (the Drop button still works).
    async playUrl(url, dropsSec = []) {
        this.ensure(); this.disconnect();
        this.setMarkedDrops(dropsSec);
        const element = new Audio(url);
        // Played once: at the end it stops and goes back to the start, as Stop does, and Play starts it again.
        element.loop = false;
        element.addEventListener('ended', () => { element.currentTime = 0; if (this.onEnded) this.onEnded(); });
        this.element = element;
        this.source = this.context.createMediaElementSource(element);
        this.source.connect(this.input);
        this.input.connect(this.gainNode);
        await this.context.resume();
        await element.play();
        this.playing = true; this.kind = 'file';
    }
    // The transport for a loaded track. Paused, the analysis keeps running on silence, so the
    // crystal settles the way it does between songs; stopped, the track goes back to its start.
    async play() {
        if (!this.element) return false;
        await this.context.resume();
        await this.element.play();
        this.playing = true;
        return true;
    }
    pause() {
        if (!this.element) return;
        this.element.pause();
    }
    stop() {
        if (!this.element) return;
        this.element.pause();
        this.element.currentTime = 0;
    }
    get paused() { return !this.element || this.element.paused; }
    get position() { return this.element ? this.element.currentTime : 0; }
    get duration() { return this.element && isFinite(this.element.duration) ? this.element.duration : 0; }
    async useMicrophone() {
        this.ensure(); this.disconnect();
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        this.stream = stream;
        this.source = this.context.createMediaStreamSource(stream);
        this.source.connect(this.input);  // not on to the speakers: that would feed back
        await this.context.resume();
        this.playing = true; this.kind = 'microphone';
    }
    // The computer's own sound: whatever it is playing (Spotify, YouTube, DJ software), heard
    // straight from the sound card, not through the air. It comes in through screen sharing,
    // the one way a page can get it. In the app, main.js answers that request with the whole
    // computer's sound (Electron's "loopback") and no picker; in Chrome the visitor picks a tab
    // and ticks "Also share tab audio", or (on Windows) picks Entire screen and turns on "Also
    // share system audio", which brings every app's sound, Spotify's included. Only the sound is
    // kept: the shared picture is stopped at once and never drawn or saved. onEnded runs if the
    // sharing stops from outside (Chrome's "Stop sharing" bar). Returns what was shared: 'browser'
    // (a tab), 'monitor' (a screen, so the whole computer's sound) or 'window'.
    async useSystemAudio(onEnded) {
        if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)) throw new Error('this browser cannot share its sound');
        // Only Chromium browsers (Chrome, Edge, the app) share sound with a page. Firefox and Safari
        // share a picture only, so their share window would never bring sound (and Firefox brings
        // the shared window to the front): say so instead of opening it. userAgentData is Chromium's.
        if (!navigator.userAgentData) throw new Error("this browser can't share sound with a page (Firefox and Safari can't); open this page in Chrome or Edge, or use the microphone");
        this.ensure(); this.disconnect();
        // Chrome's hints (other browsers ignore them): open its share window on Entire screen, the
        // one that brings the whole computer's sound, and leave QRTZ's own tab out of the list.
        // A controller lets the page ask Chrome not to jump to what was shared (it brings a shared
        // window or tab to the front otherwise).
        const controller = typeof CaptureController === 'function' ? new CaptureController() : null;
        const stream = await navigator.mediaDevices.getDisplayMedia({
            video: { displaySurface: 'monitor' },  // browsers only share sound along with a picture
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
            systemAudio: 'include',
            selfBrowserSurface: 'exclude',
            ...(controller ? { controller } : {}),
        });
        const video = stream.getVideoTracks()[0];
        const surface = (video && video.getSettings && video.getSettings().displaySurface) || '';
        // Has to come straight after the share, before anything else waits.
        if (controller && surface !== 'monitor') { try { controller.setFocusBehavior('no-focus-change'); } catch (err) { /* too late or not supported */ } }
        for (const track of stream.getVideoTracks()) track.stop();
        const audio = stream.getAudioTracks();
        if (!audio.length) {
            for (const track of stream.getTracks()) track.stop();
            throw new Error(surface === 'monitor'
                ? 'no sound came with it (turn on "Also share system audio" in the share window)'
                : surface === 'window'
                ? 'a window brings no sound (pick Entire screen and turn on "Also share system audio", or a Chrome tab with "Also share tab audio")'
                : 'no sound came with it (pick Entire screen and turn on "Also share system audio", or a Chrome tab with "Also share tab audio")');
        }
        this.stream = stream;
        audio[0].addEventListener('ended', () => {
            if (this.stream !== stream) return;  // already switched to another source
            this.disconnect();
            if (onEnded) onEnded();
        });
        this.source = this.context.createMediaStreamSource(new MediaStream(audio));
        this.source.connect(this.input);  // not on to the speakers: it's already playing there
        await this.context.resume();
        this.playing = true; this.kind = 'system';
        return surface;
    }
    // One band's RMS over its analyser's window, from the filtered waveform, as the project
    // measures it. (An earlier version averaged the spectrum's bins over the band instead,
    // which read the wide treble band far too low against the narrow bass one, so the
    // sparkle, the punch and the drop's whole-band gate never got their numbers.)
    bandLevel(band) {
        const analyser = this.bandAnalysers[band];
        analyser.getFloatTimeDomainData(this.window);
        let sum = 0;
        for (let i = 0; i < this.window.length; i++) sum += this.window[i] * this.window[i];
        const rms = Math.sqrt(sum / this.window.length);
        return isFinite(rms) ? rms : 0;
    }
    update(now) {
        const dt = this.lastTime === null ? 0 : Math.max(now - this.lastTime, 0);
        this.lastTime = now;
        const cfg = SETTINGS.audio;
        // A file's sound reaches the speakers this long after the analyser reads it (the
        // microphone isn't played back); an offline render reports none.
        this.beats.speakerLatency = this.context && this.kind === 'file'
            ? (this.context.baseLatency || 0) + (this.context.outputLatency || 0) : 0;
        if (!this.analyser || !this.playing) {
            this.beats.update(now, dt);
            return;
        }
        this.analyser.getFloatFrequencyData(this.bins);
        const raw = {};
        for (const band of BANDS) raw[band] = this.bandLevel(band);
        // The level meter (audio_bands.py): the whole mix as it comes in, before the auto gain, so
        // a quiet input reads quiet; in decibels from meter_floor_db (the bottom) to 0 (the top).
        const mix = Math.sqrt(raw.bass * raw.bass + raw.mids * raw.mids + raw.treble * raw.treble);
        const db = 20 * Math.log10(Math.max(mix, 1e-9));
        this.meter = smoothStep(this.meter || 0, Math.min(Math.max((db - cfg.meter_floor_db) / -cfg.meter_floor_db, 0), 1), dt, cfg.meter_attack_sec, cfg.meter_release_sec);
        const gain = this.autoGain.update(dt, raw.bass + raw.mids + raw.treble, cfg.auto_gain);
        // bandLevels are the levels as measured, which the drop detector reads; `levels`, which
        // everything else reads, are those scaled by the Intensity, Bass, Mids and Treble sliders.
        const ctl = this.controls || { intensity: 1, bass: 1, mids: 1, treble: 1 };
        for (const band of BANDS) {
            this.rms[band] = raw[band] * gain;
            this.bandLevels[band] = smoothStep(this.bandLevels[band], Math.min(this.rms[band] * cfg.band_gain[band], 1), dt, cfg.attack_sec, cfg.release_sec);
            // What the scenes read is eased once more over fluid_sec (the owner, Dec 21, 2026: "more fluid less jerky"): a level
            // now sets off gently instead of at full speed, so what it moves starts and stops like something with weight.
            this.fluid[band] = follow(this.fluid[band], this.bandLevels[band], dt, cfg.fluid_sec);
            this.levels[band] = Math.min(this.fluid[band] * ctl[band] * ctl.intensity, 1);
        }
        this.beats.feed(now, dt, this.bins, this.context.sampleRate / this.analyser.fftSize,
                        this.rms.bass + this.rms.mids + this.rms.treble >= cfg.drop_min_level);
        this.beats.update(now, dt);
        this.drop = this.drops.update(now, this.bandLevels, this.rms, cfg, this.beats.bpm, this.beats.locked ? this.beats.beatPhase : null);
        this.checkMarkedDrops(now);
    }
    pressDrop(now) { this.drops.press(now, SETTINGS.audio, this.beats.bpm); this.drop = 1; }
}

// ---- Motion (crystal_motion.py) ----

class LevelFollower {
    constructor() { this.level = 0; this.peak = 0; }
    update(step, value, cfg, floor) {
        this.level = follow(this.level, value, step, value > this.level ? cfg.motion_attack_sec : cfg.motion_release_sec);
        this.peak = Math.max(this.peak * Math.pow(0.5, step / cfg.motion_peak_halflife_sec), this.level, floor);
        return this.level / this.peak;
    }
}

class KickFollower {
    constructor() { this.kick = 0; this.peak = 0; }
    update(step, bass, cfg) {
        this.peak = Math.max(this.peak * Math.pow(0.5, step / cfg.pulse_peak_halflife_sec), bass, cfg.pulse_floor);
        const target = Math.min(Math.max((bass / this.peak - cfg.pulse_from) / (1 - cfg.pulse_from), 0), 1);
        this.kick = follow(this.kick, target, step, target > this.kick ? cfg.pulse_rise_sec : cfg.pulse_fall_sec);
        return this.kick;
    }
}

class MoveVariation {
    constructor() { this.barsLeft = 0; this.spin = 1; this.swaySize = 1; this.swaySpeed = 1; this.tilt = 0; this.roll = 0; this.targets = {}; }
    pick(cfg) {
        let spin = uniform(cfg.move_spin_range[0], cfg.move_spin_range[1]);
        if (Math.random() < cfg.move_spin_reverse_chance) spin = -spin;
        this.targets = {
            spin, swaySize: uniform(cfg.move_sway_size_range[0], cfg.move_sway_size_range[1]),
            swaySpeed: uniform(cfg.move_sway_speed_range[0], cfg.move_sway_speed_range[1]),
            tilt: uniform(-cfg.move_tilt_deg, cfg.move_tilt_deg), roll: uniform(-cfg.move_roll_deg, cfg.move_roll_deg),
        };
        this.barsLeft = choice(cfg.move_change_bars);
    }
    update(step, barsPerSec, cfg) {
        const bars = barsPerSec * step;
        this.barsLeft -= bars;
        if (this.barsLeft <= 0) this.pick(cfg);
        const glide = 1 - Math.exp(-bars / cfg.move_glide_bars);
        for (const name in this.targets) this[name] += (this.targets[name] - this[name]) * glide;
    }
}

const SHARD_WAYS = ['burst', 'spiral', 'slices', 'ring', 'fall'];   // their numbers in the shatter shader
// For each way: how many times the burst's turn the whole cloud of pieces turns, and each piece spins (whole
// numbers, so the crystal comes back together the right way round), and how much each piece is thrown askew.
// Then how much the pieces grow as they fly, and how much they differ in size, against the burst's.
const SHARD_WAY_TURN = [1, 1, 0, 1, 0], SHARD_WAY_SPIN = [1, 1, 0, 1, 1], SHARD_WAY_ASKEW = [1, 0.5, 0.03, 1, 0.6];
const SHARD_WAY_GROW = [1, 0.7, 1, 0.8, 0.7], SHARD_WAY_DEPTH = [1, 0.6, 0, 1, 1];
class Explosion {
    constructor() {
        this.time = null; this.amount = 0; this.startAmount = 0; this.turn = 0; this.way = 1; this.reformTurn = null;
        this.pulse = 0; this.sincePulse = Infinity; this.barsSince = 0; this.lastPhase = null; this.beatSec = null;
        this.timerOn = true;  // the every-32-bars burst; off for a track whose drops are marked
        this.breakWay = 0; this.breakSeed = [0, 0]; this.breakSize = SETTINGS.crystal.shard_size; this.clockBars = 0;
    }
    get running() { return this.time !== null; }
    // No two drops alike (D45): each drop cuts the crystal afresh (seed), into fewer, larger pieces in
    // calm music and more, smaller ones in hard music, and sends them one of `drop_ways`, never the
    // same way twice running. Not while the pieces are already out: they would jump.
    pickBreak() {
        const cfg = SETTINGS.crystal, ways = ((SETTINGS.drops.ways || {})[this.scene] || cfg.drop_ways || ['burst']).map((n) => SHARD_WAYS.indexOf(n)).filter((n) => n >= 0);
        if (!ways.length) ways.push(0);
        const others = ways.filter((n) => n !== this.breakWay);
        this.breakWay = others.length ? choice(others) : ways[0];
        this.breakSeed = [Math.floor(uniform(0, 64)), Math.floor(uniform(0, 64))];
        const [calm, hard] = cfg.shard_size_range, mood = Math.min(Math.max(this.mood === undefined ? 0.5 : this.mood, 0), 1);
        this.breakSize = (calm + (hard - calm) * mood) * uniform(0.9, 1.1);
        this.clockBars = 0;
    }
    start() {
        if (this.amount <= 0.02) this.pickBreak();
        if (this.amount <= 0) this.way = choice([-1, 1]);
        this.time = 0; this.startAmount = this.amount; this.reformTurn = null; this.barsSince = 0;
    }
    countBars(barPhase, intensity, cfg) {
        const newBar = this.lastPhase !== null && this.lastPhase - barPhase > 0.5;
        this.lastPhase = barPhase;
        if (!newBar) return;
        this.barsSince++;
        if (this.timerOn && !this.running && this.barsSince >= cfg.explode_every_bars && intensity >= cfg.explode_min_intensity) this.start();
    }
    beatPulse(step, beat, punch, maxFlashes, cfg) {
        this.sincePulse += step;
        // The kick sets a goal that fades; the swell follows it up over shard_pulse_rise_sec, so the pieces
        // grow over a few frames, never in one (in one frame it read as a step in brightness: Dec 17, 2026).
        this.pulseGoal = (this.pulseGoal || 0) * Math.exp(-step / cfg.shard_pulse_release_sec);
        if (beat && this.sincePulse >= 1 / maxFlashes) { this.pulseGoal = Math.max(this.pulseGoal, punch); this.sincePulse = 0; }
        this.pulse = this.pulseGoal > this.pulse ? follow(this.pulse, this.pulseGoal, step, cfg.shard_pulse_rise_sec || 0) : this.pulseGoal;
    }
    reformTurning(x, turnSpeed, backSec) {
        if (this.reformTurn === null) {
            const whole = 2 * Math.PI;
            const coast = turnSpeed * backSec * 0.5;
            const turns = Math.ceil((Math.abs(this.turn) + coast) / whole - 0.1);
            this.reformTurn = [this.turn, this.way * turns * whole];
        }
        const [start, end] = this.reformTurn;
        this.turn = start + (end - start) * (1 - Math.pow(1 - x, 2));
    }
    update(step, barsPerSec, beatSec, beat, barPhase, intensity, punch, maxFlashes, cfg) {
        this.countBars(barPhase, intensity, cfg);
        this.beatPulse(step, beat, punch, maxFlashes, cfg);
        if (!this.running) return;
        this.time += step; this.clockBars += barsPerSec * step;
        if (this.time <= step) this.beatSec = beatSec;
        beatSec = this.beatSec || beatSec;
        const outSec = cfg.explode_out_beats * beatSec;
        const holdSec = cfg.explode_hold_beats * beatSec;
        const backSec = cfg.explode_reform_beats * beatSec;
        const turnSpeed = 2 * Math.PI * cfg.shard_turns_per_bar * barsPerSec;
        const t = this.time;
        if (t >= outSec + holdSec + backSec) {
            this.time = null; this.amount = 0; this.turn = 0;
        } else if (t >= outSec + holdSec) {
            const x = (t - outSec - holdSec) / backSec;
            this.amount = 1 - ease(x);
            this.reformTurning(x, turnSpeed, backSec);
        } else {
            this.turn += this.way * turnSpeed * step;
            if (t >= outSec) this.amount = 1;
            else {
                const burst = 1 - Math.pow(1 - t / outSec, 3);
                this.amount = this.startAmount + (1 - this.startAmount) * burst;
            }
        }
    }
}

// What a form of the Fibre optics bundle is made of (settings fibre.spray.forms), in the order the shader takes them (uForm, uForm2).
const FIBRE_FORM_KEYS = ['cone', 'flat', 'long', 'droop', 'curl', 'wave', 'sweep', 'tuck'];

// A kick as something to move with (Dec 28, 2026; first worked out in the Particle vortex). scene.kick only swings between
// about 0.55 and 0.9 while a bass line plays, so each kick is taken against the kick's own latest low and high (which
// drift `drift` a second back toward each other; under `span` apart no kick drum is playing and nothing moves). `wind`
// rises with the hit in `rise` s and lets go in `fall` s: a wind-up and a release, never a jump. `there`: is a kick drum playing.
class KickWind {
    constructor() { this.lo = null; this.hi = null; this.wind = 0; this.there = 0; this.hit = 0; }
    update(step, raw, drift, span, rise, fall) {
        raw = Math.min(Math.max(raw || 0, 0), 1);
        this.lo = Math.min(raw, (this.lo === null ? raw : this.lo) + step * drift);
        this.hi = Math.max(raw, (this.hi === null ? raw : this.hi) - step * drift);
        const wide = this.hi - this.lo;
        this.there = Math.min(wide / Math.max(span, 1e-3), 1);
        this.hit = wide > 1e-3 ? Math.pow((raw - this.lo) / wide, 2) * this.there : 0;
        this.wind = follow(this.wind, this.hit, step, this.hit > this.wind ? rise : fall);
        return this.wind;
    }
}

// Where the eyeball looks: still for a few seconds, then a dart somewhere else.
class EyeGaze {
    constructor() { this.x = 0; this.y = 0; this.start = [0, 0]; this.goal = [0, 0]; this.moving = null; this.hold = 1; }
    update(step, cfg) {
        if (this.moving === null) {
            this.hold -= step;
            if (this.hold <= 0) {
                this.start = [this.x, this.y]; this.moving = 0;
                if (Math.random() < cfg.eye_center_chance) this.goal = [0, 0];
                else {
                    const angle = (choice(cfg.eye_look_dirs_deg) + uniform(-1, 1) * cfg.eye_look_spread_deg) * Math.PI / 180;
                    const reach = cfg.eye_look_deg * uniform(0.7, 1);
                    this.goal = [Math.cos(angle) * reach, Math.sin(angle) * reach * 0.7];
                }
            }
        } else {
            this.moving = Math.min(this.moving + step / cfg.eye_move_sec, 1);
            const eased = ease(this.moving);
            this.x = this.start[0] + (this.goal[0] - this.start[0]) * eased;
            this.y = this.start[1] + (this.goal[1] - this.start[1]) * eased;
            if (this.moving >= 1) { this.moving = null; this.hold = uniform(cfg.eye_hold_sec_range[0], cfg.eye_hold_sec_range[1]); }
        }
        return [this.x, this.y];  // degrees
    }
}

// The eyelids: a quick close and a slower open every few seconds, now and then twice.
class EyeBlink {
    constructor() { this.wait = 2; this.time = null; }
    update(step, cfg) {
        if (this.time === null) {
            this.wait -= step;
            if (this.wait > 0) return 0;
            this.time = 0;
        }
        this.time += step;
        const close = cfg.eye_blink_close_sec;
        if (this.time < close) return ease(this.time / close);
        const x = (this.time - close) / cfg.eye_blink_open_sec;
        if (x < 1) return 1 - ease(x);
        this.time = null;
        this.wait = Math.random() < cfg.eye_double_blink_chance ? cfg.eye_double_blink_gap_sec
            : uniform(cfg.eye_blink_wait_sec_range[0], cfg.eye_blink_wait_sec_range[1]);
        return 0;
    }
}

class CrystalMotion {
    constructor() {
        this.gaze = new EyeGaze(); this.blink = new EyeBlink();
        this.angle = 0; this.kick = 0; this.swayPhase = 0; this.moves = new MoveVariation(); this.explosion = new Explosion();
        this.dropWasUp = false; this.bassFollower = new LevelFollower(); this.loudnessFollower = new LevelFollower();
        this.shapeIndex = 0; this.changeClock = 0; this.changeTime = null; this.shapeSwapped = false; this.jumpTo = null;
        this.held = false; this.sceneNow = null;      // held: the operator picked a crystal, Auto leaves it; sceneNow: the scene showing
        this.bassKick = new KickFollower(); this.whip = 0; this.sparkle = 0;
    }
    get shapeName() { return SETTINGS.crystal.shapes[this.shapeIndex]; }
    // A track starts: the 32-bar burst counts from here, not from when the page opened, and a
    // track with its drops marked bursts on those alone. (The project's clock runs all show long;
    // on the page a visitor plays one track, so its bursts should belong to it.)
    newTrack(hasMarkedDrops) {
        this.explosion.barsSince = 0;
        this.explosion.timerOn = !hasMarkedDrops;
    }
    // Auto's crystals (Dec 17, 2026): may Auto bring this crystal up now? Not one unticked in the panel (auto.out),
    // and one named in auto.only_with only in the scenes listed there (the Layers land clashes with many scenes).
    allowed(cfg, name) {
        const auto = cfg.auto || {}, only = (auto.only_with || {})[name];
        if ((auto.out || []).includes(name)) return false;
        return !only || !this.sceneNow || only.includes(this.sceneNow);
    }
    // The next crystal Auto may bring up, after the one showing; the one showing if there is no other.
    nextAuto(cfg) {
        const names = cfg.shapes;
        for (let i = 1; i <= names.length; i++) { const at = (this.shapeIndex + i) % names.length; if (this.allowed(cfg, names[at])) return at; }
        return this.shapeIndex;
    }
    // Auto changes the crystal: not while the operator holds one, and only if there is another to go to.
    autoChange(cfg) {
        this.changeClock = 0;
        if (this.held || this.nextAuto(cfg) === this.shapeIndex) return;
        this.changeShapeNow(cfg);
    }
    changeShapeNow(cfg) {
        if (this.changeTime !== null) return;
        this.changeTime = 0; this.changeClock = 0; this.shapeSwapped = false;
    }
    goToNow(cfg, shape) {
        if (!SETTINGS.crystal.shapes.includes(shape)) return false;
        if (this.shapeName === shape && this.changeTime === null) return false;
        this.jumpTo = shape;
        if (this.changeTime !== null && this.shapeSwapped) this.changeClock = cfg.shape_change_interval_sec;
        else this.changeShapeNow(cfg);
        return true;
    }
    shape(step, cfg) {
        const names = cfg.shapes;
        this.changeClock += step;
        // changeEvery: the night show's own pace for this part of the night (D18), in seconds.
        if (this.changeClock >= (this.changeEvery || cfg.shape_change_interval_sec)) this.autoChange(cfg);
        // A scene came in that the crystal showing doesn't go with: Auto melts it into one that does.
        if (!this.held && this.changeTime === null && !this.allowed(cfg, names[this.shapeIndex])) this.autoChange(cfg);
        let toSphere = 0;
        if (this.changeTime !== null) {
            this.changeTime += step;
            const x = this.changeTime / cfg.sphere_change_sec;
            if (x >= 1) this.changeTime = null;
            else if (x < 0.5) toSphere = ease(x * 2);
            else {
                if (!this.shapeSwapped) {
                    this.shapeIndex = names.includes(this.jumpTo) ? names.indexOf(this.jumpTo) : this.nextAuto(cfg);
                    this.jumpTo = null; this.shapeSwapped = true;
                }
                toSphere = ease(2 - x * 2);
            }
        }
        return { shapeName: names[this.shapeIndex], shapeA: SHAPE_NUMBERS[names[this.shapeIndex]], shapeB: SHAPE_NUMBERS[names[(this.shapeIndex + 1) % names.length]], toSphere };
    }
    intensity(step, bass, cfg) { return Math.min(this.bassFollower.update(step, bass, cfg, cfg.motion_floor_bass) / cfg.motion_full_at, 1); }
    punch(step, bass, mids, treble, cfg) {
        const ratio = this.loudnessFollower.update(step, Math.max(bass, mids, treble), cfg, cfg.punch_floor_level);
        return Math.min(Math.max((ratio - cfg.punch_from) / (cfg.punch_full_at - cfg.punch_from), 0), 1);
    }
    update(dt, bpm, barPhase, bass, mids, treble, beat, drop, cfg) {
        const step = Math.min(dt, MAX_STEP_SEC);
        const intensity = this.intensity(step, Math.max(bass, 0), cfg);
        const motion = cfg.idle_motion + (1 - cfg.idle_motion) * intensity;
        const punch = this.punch(step, Math.max(bass, 0), Math.max(mids, 0), Math.max(treble, 0), cfg);
        const spin = cfg.idle_spin + (1 - cfg.idle_spin) * intensity;
        const barsPerSec = bpm / 60 / SETTINGS.beats_per_bar;
        const moves = this.moves;
        moves.update(step, barsPerSec, cfg);
        // How hard the kick drum hits right now (0 to 1, against its recent peak). The beat's
        // whip, twist and pulse go by it, so a beat found in the mids alone (a snare, a strummed
        // guitar, in music without a heavy kick) barely moves the crystal, while a real kick
        // does as before. The kick is read over beat_kick_window_sec after the beat, since the
        // beat can come a moment before the kick's peak (measured on the demo track: about 0.47
        // at the beat, 0.9 within 0.15 s). (The project's crystal_motion.py still uses the whole
        // intensity.)
        const kickNow = this.bassKick.update(step, Math.max(bass, 0), cfg);
        this.whip *= Math.exp(-step / cfg.beat_spin_release_sec);
        if (beat) { this.beatKick = 0; this.kickWindow = cfg.beat_kick_window_sec; }
        if (this.kickWindow > 0) {
            this.kickWindow -= step;
            this.beatKick = Math.max(this.beatKick, kickNow);
            this.whip = Math.max(this.whip, intensity * kickNow);
        }
        // In the hanging light (this.hang, 0 to 1, set by the Demo) the crystal turns slower.
        const hangCfg = SETTINGS.light.hanging, hang = this.hang || 0;
        // A calmer crystal (D79; the owner: the camera's movements do more than the crystal's). this.calm (0 to 1, set by
        // the Demo: `calm` outside the scenes in `calm_keep`) takes that share out of what the beat and the bass do to the
        // crystal (the whip, the twist, the swell), and half that share out of its steady turning and swaying.
        const calm = Math.min(Math.max(this.calm || 0, 0), 1), lively = 1 - calm, soft = 1 - 0.5 * calm;
        const spinSpeed = 360 * barsPerSec / cfg.turn_bars * spin * soft * (1 + (moves.spin - 1) * intensity)
            * (1 + intensity * cfg.heavy_spin_gain * lively) * (1 + this.whip * cfg.beat_spin_gain * lively) * (1 - hang * (1 - hangCfg.spin_scale));
        this.angle = (this.angle + spinSpeed * step) % 360;
        // (It rises over beat_kick_rise_sec instead of jumping to full in one frame.)
        if (beat) this.kickTo = 1; else this.kickTo = (this.kickTo || 0) * Math.exp(-step / cfg.beat_kick_release_sec);
        this.kick = follow(this.kick, this.kickTo, step, cfg.beat_kick_rise_sec);
        this.swayPhase = (this.swayPhase + barsPerSec / cfg.sway_bars * moves.swaySpeed * step) % 1;
        const sway = 2 * Math.PI * this.swayPhase;
        if (drop && !this.dropWasUp) this.explosion.start();
        this.dropWasUp = drop;
        this.explosion.update(step, barsPerSec, 60 / bpm, beat, barPhase, intensity, punch, SETTINGS.max_flashes_per_second, cfg);
        const shape = this.shape(step, cfg);
        const target = Math.min(Math.max(treble * cfg.treble_sparkle, 0), 1);
        this.sparkle = follow(this.sparkle, target, step, target > this.sparkle ? cfg.sparkle_rise_sec : cfg.sparkle_fall_sec);
        const [eyeX, eyeY] = this.gaze.update(step, cfg);
        // crystal_motion.py's Pendulum: hanging from a thread, the crystal swings across in time
        // with the music, one full swing every sway_period_beats, wider the harder it hits,
        // tilting toward the thread. It fades in and out with the light mode.
        this.pendulumPhase = ((this.pendulumPhase || 0) + step * bpm / 60 / hangCfg.sway_period_beats) % 1;
        this.pendulumExtra = follow(this.pendulumExtra || 0, punch, step, hangCfg.sway_widen_sec);
        const swing = (hangCfg.sway_deg + hangCfg.sway_punch_deg * this.pendulumExtra) * Math.PI / 180 * hang * Math.sin(2 * Math.PI * this.pendulumPhase);
        return {
            ...shape,
            offsetX: Math.sin(swing) * hangCfg.sway_length, hangTilt: swing * 180 / Math.PI,
            eyeX, eyeY, eyeBlink: this.blink.update(step, cfg),
            angle: this.angle, sparkle: this.sparkle, intensity, punch, bassKick: kickNow,
            breathe: (Math.max(bass, 0) * cfg.bass_breathe + this.kick * cfg.beat_pulse * punch * (this.beatKick || 0)
                + kickNow * cfg.bass_pulse) * lively,
            twist: this.kick * cfg.beat_twist_deg * punch * (this.beatKick || 0) * lively,
            swayTilt: (Math.sin(sway) * cfg.sway_deg * moves.swaySize + moves.tilt) * motion * soft,
            swayRoll: (Math.cos(sway) * cfg.sway_deg * 0.7 * moves.swaySize + moves.roll) * motion * soft + swing * 180 / Math.PI,
            explode: this.explosion.amount, shardTurn: this.explosion.turn, shardPulse: this.explosion.pulse,
            shardWay: this.explosion.breakWay, shardSeed: this.explosion.breakSeed, shardSize: this.explosion.breakSize, shardClock: this.explosion.clockBars,
        };
    }
}

// ---- Scenes (scene_clock.py) ----

class LookFader {
    constructor() { this.now = 0; this.next = 0; this.fade = null; this.barsHeld = 0; }
    update(bars, newBar, looks, barsPerLook, fadeBars) {
        const count = looks.length;
        this.now %= count; this.next %= count;
        this.barsHeld += bars;
        if (this.fade === null && newBar && count > 1 && this.barsHeld >= barsPerLook) {
            const others = []; for (let i = 0; i < count; i++) if (i !== this.now) others.push(i);
            this.next = choice(others); this.fade = 0;
        }
        let amount = 0;
        if (this.fade !== null) {
            this.fade += bars / fadeBars;
            if (this.fade >= 1) { this.now = this.next; this.fade = null; this.barsHeld = 0; }
            else amount = ease(this.fade);
        }
        return [looks[this.now], looks[this.next], amount];
    }
}

// The numbers the scenes share: the beat pulse, the turn that follows the crystal, the flow,
// the burst, the kick, the energy, the tiles' view, the Flow's look, the Mandala's mirrors and
// the calm opening to the single crystal.
// The numbers the Organic shader uses for each style, and scene_grid.glsl for each tile shape.
const ORGANIC_STYLES = { washes: 0, marble: 1, contours: 2, rings: 3 };
const GRID_SHAPES = { square: 0, hexagon: 1, triangle: 2, diamond: 3, radial: 4 };

// scene_clock.py's CellLines: the life of the Shards scene's lines. They change color a few
// times, then shrink away as the pieces turn back into the whole picture, and a new pattern of
// cuts turns out of it as new lines grow back. The pattern only changes while no lines show it.
class CellLines {
    constructor() { this.cut = 0; this.color = 0; this.colorFade = null; this.changes = 0; this.held = 0; this.leaving = null; this.back = 1; this.share = null; }
    newCutSoon() { this.held = Infinity; this.changes = Infinity; }
    pickShare(energy, cfg) {
        if (energy >= cfg.crystal_all_energy || Math.random() < cfg.crystal_all_chance) return 1;
        return cfg.crystal_share_quiet + (cfg.crystal_share - cfg.crystal_share_quiet) * energy;
    }
    update(bars, newBar, energy, cfg) {
        this.held += bars;
        if (this.colorFade !== null) {
            this.colorFade += bars / cfg.line_color_fade_bars;
            if (this.colorFade >= 1) { this.color++; this.colorFade = null; }
        }
        if (this.leaving !== null) {
            this.leaving += bars / cfg.line_leave_bars;
            if (this.leaving >= 1) {
                this.leaving = null; this.back = 0; this.cut++;
                this.share = this.pickShare(energy, cfg); this.color++; this.changes = 0; this.held = 0;
            }
        } else if (this.back < 1) {
            this.back = Math.min(this.back + bars / cfg.line_return_bars, 1);
        } else if (newBar && this.held >= cfg.line_color_bars && this.colorFade === null) {
            this.held = 0;
            if (this.changes >= cfg.colors_per_cut) this.leaving = 0;
            else { this.changes++; this.colorFade = 0; }
        }
        const colors = cfg.line_colors.map(hexColor);
        const now = colors[this.color % colors.length], going = colors[(this.color + 1) % colors.length];
        const amount = this.colorFade !== null ? ease(this.colorFade) : 0;
        const hues = cfg.line_hue_shifts;
        const hueNow = hues[this.color % hues.length], hueGoing = hues[(this.color + 1) % hues.length];
        const here = ease(this.back) * (1 - ease(this.leaving || 0));
        return {
            cut: this.cut, crystalShare: this.share === null ? cfg.crystal_share : this.share,
            lineColor: now.map((v, i) => v + (going[i] - v) * amount), lineHue: hueNow + (hueGoing - hueNow) * amount,
            linesIn: here, show: here,
        };
    }
}

// The Shards glass (D38): one sheet's life. Whole, then it breaks a step on every beat (a crack
// from the impact, then the panes split into smaller sizes), holds, and its pieces shrink away;
// then a new sheet. A drop breaks all of it at once. The numbers are SETTINGS.shards.glass.
class GlassBreak {
    constructor() { this.cut = 0; this.cells = null; this.lastBurst = 0; }
    newSheet(mood, g, aspect) {
        this.phase = 'whole'; this.bars = 0; this.target = 0; this.value = 0; this.away = 0; this.fast = false;
        this.cells = mood.between(g.cells); this.levels = mood.between(g.levels); this.spokes = Math.round(mood.between(g.spokes));
        this.impact = [(Math.random() * 2 - 1) * g.impact_spread[0] * aspect / 2, (Math.random() * 2 - 1) * g.impact_spread[1]];
    }
    update(dt, bars, beat, burst, mood, g, aspect) {
        if (this.cells === null) this.newSheet(mood, g, aspect);
        const dropped = burst > this.lastBurst + 0.5;
        this.lastBurst = burst;
        this.bars += bars;
        if (dropped && this.phase !== 'away') { this.target = 1; this.fast = true; this.phase = 'hold'; this.bars = 0; }
        if (this.phase === 'whole') {
            if (this.bars >= g.whole_bars) { this.phase = 'break'; this.bars = 0; }
        } else if (this.phase === 'break') {
            if (beat) this.target = Math.min(this.target + 1 / (mood.between(g.break_bars) * SETTINGS.beats_per_bar), 1);
            if (this.target >= 1) { this.phase = 'hold'; this.bars = 0; }
        } else if (this.phase === 'hold') {
            if (this.bars >= mood.between(g.hold_bars) && this.value > 0.98) { this.phase = 'away'; this.bars = 0; }
        } else {
            this.away = Math.min(this.bars / g.away_bars, 1);
            if (this.away >= 1) { this.cut++; this.newSheet(mood, g, aspect); }
        }
        this.value = follow(this.value, this.target, dt, this.fast ? g.shatter_sec : g.crack_sec);
        const v = this.value, part = (from, span) => Math.min(Math.max((v - from) / span, 0), 1);
        return { cut: this.cut, cells: this.cells, spokes: this.spokes, impact: this.impact, away: this.away, phase: this.phase,
                 breaks: [part(0, 0.3), part(0.3, 0.35), part(0.65, 0.35) * Math.min(Math.max(this.levels - 2, 0), 1)] };
    }
}

class SceneClock {
    constructor() {
        // The Grid's looks and lines, the Organic's looks and the Shards' lines (scene_clock.py).
        this.look = 0; this.lookNext = null; this.lookFade = 0; this.lookBars = 0;
        this.linesShow = 1; this.linesOn = true; this.linesBars = 0;
        this.organicLooks = new LookFader(); this.cellLines = new CellLines();
        this.pulse = 0; this.view = 0; this.viewBeats = 0; this.viewFade = null; this.bar = 0; this.lastPhase = null;
        this.sinceBar = Infinity; this.sincePulse = Infinity; this.loudness = 0; this.loudnessPeak = 0; this.turn = 0;
        this.lastAngle = null; this.flow = 0; this.burst = 0; this.dropWasUp = false; this.energy = 0;
        this.kick = 0; this.bassPeak = 0; this.calm = false; this.calmBars = 0; this.plain = 0;
        this.flowLooks = new LookFader(); this.mandalaLook = 0; this.mandalaNext = null; this.mandalaFade = 0; this.mandalaBars = 0;
        this.sectionLevel = null; this.sectionTempo = null; this.awayBars = 0; this.sinceSection = Infinity; this.section = 0;
    }
    // scene_clock.py's MusicSections: notices when the music changes for good, an energy or tempo
    // jump that lasts a few bars (a new part of the song), and says so on that bar.
    sectionChanged(bars, newBar, bpm, cfg) {
        if (this.sectionLevel === null) { this.sectionLevel = this.energy; this.sectionTempo = bpm; }
        this.sinceSection += bars;
        const away = Math.abs(this.energy - this.sectionLevel) >= cfg.energy_jump || Math.abs(bpm - this.sectionTempo) >= cfg.bpm_jump;
        this.awayBars = away ? this.awayBars + bars : 0;
        if (newBar && this.awayBars >= cfg.hold_bars && this.sinceSection >= cfg.min_bars) {
            this.sectionLevel = this.energy; this.sectionTempo = bpm; this.awayBars = 0; this.sinceSection = 0; this.section++;
            return true;
        }
        return false;
    }
    update(dt, bpm, beat, barPhase, angle, bass, mids, treble, drop) {
        const cfg = SETTINGS.scenes, step = Math.min(dt, MAX_STEP_SEC);
        const barsPerSec = bpm / 60 / SETTINGS.beats_per_bar, bars = step * barsPerSec;
        if (this.lastAngle !== null) {
            const change = ((angle - this.lastAngle + 180) % 360 + 360) % 360 - 180;
            this.turn += change * Math.PI / 180 * cfg.turn_gain;
        }
        this.lastAngle = angle;
        this.sinceBar += step; this.sincePulse += step;
        // How hard the music is hitting: the loudest band against the song's recent peak.
        const level = Math.max(bass, mids, treble, 0);
        this.loudness = follow(this.loudness, level, step, level > this.loudness ? cfg.pulse_attack_sec : cfg.pulse_release_sec);
        this.loudnessPeak = Math.max(this.loudnessPeak * Math.pow(0.5, step / cfg.pulse_peak_halflife_sec), this.loudness, cfg.pulse_floor_level);
        const strength = Math.min(Math.max((this.loudness / this.loudnessPeak - cfg.pulse_from) / (cfg.pulse_full_at - cfg.pulse_from), 0), 1);
        this.energy = follow(this.energy, strength, step, strength > this.energy ? cfg.energy_rise_sec : cfg.energy_fall_sec);
        this.flow += bars * cfg.flow_per_bar * (1 + Math.max(mids, 0) * cfg.flow_mids_gain) * (1 + this.energy * cfg.flow_gain);
        this.burst *= Math.exp(-step / cfg.burst_release_sec);
        if (drop && !this.dropWasUp) {
            this.burst = 1; this.plain = 0;
            // A drop lands the Grid on a kaleidoscope look straight away, and holds it for the explosion.
            const looks = SETTINGS.grid.looks;
            const strong = looks.map((l, i) => i).filter((i) => looks[i].on_drop);
            this.lookNext = null;
            this.look = choice(strong.length ? strong : looks.map((l, i) => i));
            this.lookBars = SETTINGS.grid.bars_per_look - SETTINGS.grid.drop_look_bars;
        }
        this.dropWasUp = drop;
        this.pulse *= Math.exp(-step / cfg.beat_release_sec);
        if (beat && this.sincePulse >= 1 / SETTINGS.max_flashes_per_second) {
            this.pulse = Math.max(this.pulse, strength); this.sincePulse = 0;
            this.viewBeats++;
            if (this.viewBeats >= cfg.beats_per_view * (this.energy >= cfg.hard_above ? 0.5 : 1)) {
                this.viewBeats = 0;
                if (this.viewFade === null) this.viewFade = 0;
            }
        }
        const wrapped = this.lastPhase !== null && this.lastPhase - barPhase > 0.5;
        this.lastPhase = barPhase;
        const newBar = wrapped && this.sinceBar * barsPerSec >= 0.5;
        if (newBar) { this.sinceBar = 0; this.bar++; }
        // Calm passages open the Mandala to the single crystal.
        this.calmBars = strength < cfg.calm_below ? this.calmBars + bars : 0;
        if (drop) { this.calm = false; this.calmBars = 0; }
        else if (newBar) {
            if (!this.calm && this.calmBars >= cfg.calm_hold_bars) this.calm = true;
            else if (this.calm && strength >= cfg.calm_ends_above) this.calm = false;
        }
        this.plain = this.calm ? Math.min(this.plain + bars / cfg.plain_in_bars, 1) : Math.max(this.plain - bars / cfg.plain_out_bars, 0);
        // A new part of the song: every scene shows something new (scene_clock.py's _on_section),
        // and the crystal changes shape (Demo.render reads `section`).
        const grid = SETTINGS.grid;
        if (this.sectionChanged(bars, newBar, bpm, cfg)) {
            this.flowLooks.barsHeld = Infinity;
            this.organicLooks.barsHeld = Infinity;
            this.cellLines.newCutSoon();
            if (this.lookNext === null) { this.lookNext = this.nextLook(grid); this.lookFade = 0; }
            this.lookBars = 0;
            if (this.mandalaNext === null) { this.mandalaNext = this.mandalaLook + 1; this.mandalaFade = 0; }
            this.mandalaBars = 0;
        }
        // The Grid's look changes on a bar, every bars_per_look (twice that in quiet passages).
        if (newBar) {
            this.lookBars++;
            if (this.lookBars >= grid.bars_per_look * (this.energy < grid.quiet_below ? 2 : 1)) {
                this.lookBars = 0;
                if (this.lookNext === null) { this.lookNext = this.nextLook(grid); this.lookFade = 0; }
            }
        }
        if (this.lookNext !== null) {
            this.lookFade += bars / grid.look_fade_bars;
            if (this.lookFade >= 1) { this.look = this.lookNext; this.lookNext = null; }
        }
        // The Grid's lines fade away and come back; every so often it decides which.
        if (newBar && ++this.linesBars >= grid.lines_every_bars) {
            this.linesBars = 0;
            this.linesOn = Math.random() >= grid.lines_off_chance;
        }
        this.linesShow = Math.min(Math.max(this.linesShow + (this.linesOn ? 1 : -1) * bars / grid.lines_fade_bars, 0), 1);
        if (this.viewFade !== null) {
            this.viewFade += bars / cfg.view_fade_bars;
            if (this.viewFade >= 1) { this.view++; this.viewFade = null; }
        }
        this.bassPeak = Math.max(this.bassPeak * Math.pow(0.5, step / cfg.kick_peak_halflife_sec), bass, cfg.kick_floor);
        const kickTarget = Math.min(Math.max((bass / this.bassPeak - cfg.kick_from) / (1 - cfg.kick_from), 0), 1);
        this.kick = follow(this.kick, kickTarget, step, kickTarget > this.kick ? cfg.kick_rise_sec : cfg.kick_fall_sec);
        // The Flow's look, and the Mandala's mirrors.
        const flowCfg = SETTINGS.flow;
        const [leaving, going, amount] = this.flowLooks.update(bars, newBar, flowCfg.looks, flowCfg.bars_per_look, flowCfg.fade_bars);
        const mandala = SETTINGS.mandala;
        if (newBar) {
            this.mandalaBars++;
            if (this.mandalaBars >= mandala.bars_per_look && this.mandalaNext === null) { this.mandalaNext = this.mandalaLook + 1; this.mandalaFade = 0; this.mandalaBars = 0; }
        }
        if (this.mandalaNext !== null) {
            this.mandalaFade += bars / mandala.look_fade_bars;
            if (this.mandalaFade >= 1) { this.mandalaLook = this.mandalaNext; this.mandalaNext = null; }
        }
        const wedges = mandala.wedges;
        this.values = {
            pulse: this.pulse, bar: this.bar, section: this.section, turn: this.turn, flow: this.flow, burst: this.burst, energy: this.energy, kick: this.kick,
            step: this.view + (this.viewFade === null ? 0 : ease(this.viewFade)), plain: ease(this.plain),
            cells: mandala.cells * (cfg.cells_quiet + (cfg.cells_loud - cfg.cells_quiet) * this.energy),
            wedges: wedges[this.mandalaLook % wedges.length],
            wedgesB: wedges[(this.mandalaNext === null ? this.mandalaLook : this.mandalaNext) % wedges.length],
            lookMix: this.mandalaNext === null ? 0 : ease(this.mandalaFade),
            flowStyleA: leaving.style, flowStyleB: going.style, flowMix: amount,
            flowWidth: leaving.width + (going.width - leaving.width) * amount,
            flowInvert: leaving.invert + (going.invert - leaving.invert) * amount,
        };
        // The Grid: the look now and the one it's fading to, denser the harder the music hits.
        const looks = grid.looks, look = looks[this.look % looks.length];
        const goingLook = this.lookNext === null ? look : looks[this.lookNext % looks.length];
        const density = cfg.cells_quiet + (cfg.cells_loud - cfg.cells_quiet) * this.energy;
        Object.assign(this.values, {
            gridCells: look.cells * density, gridCellsB: goingLook.cells * density,
            gridShape: GRID_SHAPES[look.shape], gridShapeB: GRID_SHAPES[goingLook.shape],
            gridWedges: look.wedges, gridWedgesB: goingLook.wedges,
            gridLookMix: this.lookNext === null ? 0 : ease(this.lookFade), gridLines: ease(this.linesShow),
        });
        // The Organic's look.
        const org = SETTINGS.organic;
        const [oLeaving, oGoing, oAmount] = this.organicLooks.update(bars, newBar, org.looks, org.bars_per_look, org.fade_bars);
        Object.assign(this.values, {
            organicStyleA: ORGANIC_STYLES[oLeaving.style], organicStyleB: ORGANIC_STYLES[oGoing.style], organicMix: oAmount,
            organicScale: oLeaving.scale + (oGoing.scale - oLeaving.scale) * oAmount,
            organicWarp: oLeaving.warp + (oGoing.warp - oLeaving.warp) * oAmount,
            organicInvert: oLeaving.invert + (oGoing.invert - oLeaving.invert) * oAmount,
        });
        // The Shards' cuts and lines.
        this.values.shards = this.cellLines.update(bars, newBar, this.energy, SETTINGS.shards);
        this.values.newBar = newBar;
        return this.values;
    }
    // Any Grid look but the current one, so every change shows. When the music hits hard it's
    // usually one of the big single mirrors, where a kick shows best.
    nextLook(grid) {
        const looks = grid.looks, others = [];
        for (let i = 0; i < looks.length; i++) if (i !== this.look % looks.length) others.push(i);
        const strong = others.filter((i) => looks[i].on_drop);
        if (strong.length && this.energy >= SETTINGS.scenes.hard_above && Math.random() < grid.hard_mirror_chance) return choice(strong);
        return others.length ? choice(others) : 0;
    }
}

// The shader deck: the three library shaders take turns, crossing from one to the next.
class Deck {
    constructor() { this.names = Object.keys(SETTINGS.deck.shaders); this.showing = 0; this.going = null; this.fade = 0; this.barsHeld = 0; this.lastBar = null; this.wantNext = false; }
    // The K key: the next shader in the list comes in on the next bar.
    next() { this.wantNext = true; }
    // The Shaders strip: hold one shader (its index, or -1 for None: the crystal over the
    // picture with no shader, as the project's none.glsl), crossing to it now; null goes back
    // to taking turns.
    pin(index) {
        this.pinned = index;
        if (index !== null && index !== this.showing) { this.going = index; this.fade = 0; this.barsHeld = 0; }
    }
    update(bar, bars) {
        const cfg = SETTINGS.deck;
        if (this.lastBar !== null && bar !== this.lastBar) {
            this.barsHeld++;
            if (this.pinned !== undefined && this.pinned !== null) {
                // Held: no turns.
            } else if (this.wantNext && this.going === null && this.names.length > 1) {
                this.going = (this.showing + 1) % this.names.length; this.fade = 0; this.barsHeld = 0;
                this.wantNext = false;
            } else if (this.going === null && this.barsHeld >= cfg.bars_per_shader && this.names.length > 1) {
                // Only the picked shaders (deck.turns) take turns; with none picked, all of them do.
                const picked = (cfg.turns || []).map((n) => this.names.indexOf(n)).filter((i) => i >= 0);
                const pool = picked.length ? picked : this.names.map((n, i) => i);
                const others = pool.filter((i) => i !== this.showing);
                if (others.length) { this.going = choice(others); this.fade = 0; this.barsHeld = 0; }
            }
        }
        this.lastBar = bar;
        if (this.going !== null) {
            this.fade += bars / cfg.transition_bars;
            if (this.fade >= 1) { this.showing = this.going; this.going = null; this.fade = 0; }
        }
    }
    get mix() { return this.going === null ? 0 : ease(Math.min(this.fade, 1)); }
}

// ---- Which scene shows (brain_ext.py's SceneBrain) ----
// Picks a scene and crossfades to it, starting on a new bar. Auto rotates through the scenes by the
// mood (scene_change.rotation, D44); with that off, the tempo's band picks, as below. A tempo reading can
// wobble, so a new band has to outlast a short wait and a margin past the band's edge, and
// scenes don't change again right after a change. A drop is the one hard cut: straight to the
// drop scene, and the usual fade brings the tempo's scene back afterward. While the tempo picks,
// the shader deck takes a turn every deck_visit_every_bars for deck_visit_bars. A scene key or
// click holds a scene until another one or Follow tempo (the auto key).
class SceneBrain {
    constructor() {
        this.current = null; this.target = null; this.fadeBars = null; this.wanted = null; this.wantedBars = 0;
        this.sinceChange = Infinity; this.lastPhase = null; this.dropWasUp = false; this.dropTurn = 0;
        this.held = null; this.keyWaiting = false; this.keyFade = null; this.keyOnBar = true; this.fadeLength = null;
        this.visiting = false; this.onSceneBars = 0; this.autoPick = null; this.guest = false;
    }
    get names() { return SETTINGS.bpm_bands.map((b) => b.name); }
    // Auto's scene while the rotation is on (D44). It keeps its pick for its turn, then draws the
    // next one by the mood: each scene in play weighs by how near its home is to the mood now.
    rotate(mood, rot) {
        const names = this.names, home = (i) => rot.homes[names[i]];
        const inPlay = (i) => home(i) !== undefined && !(rot.out || []).includes(names[i]);
        const choose = (not) => {
            const weights = names.map((n, i) => (inPlay(i) && i !== not ? Math.exp(-Math.pow((home(i) - mood) / rot.spread, 2)) : 0));
            const total = weights.reduce((a, b) => a + b, 0);
            if (!(total > 1e-6)) {   // nothing near the mood: the nearest scene in play, or stay
                let best = not, gap = Infinity;
                names.forEach((n, i) => { if (inPlay(i) && i !== not && Math.abs(home(i) - mood) < gap) { gap = Math.abs(home(i) - mood); best = i; } });
                return best;
            }
            let x = Math.random() * total, last = not;
            for (let i = 0; i < names.length; i++) { if (weights[i] > 0) { last = i; x -= weights[i]; if (x <= 0) return i; } }
            return last;
        };
        if (this.autoPick === null || this.autoPick < 0) { this.autoPick = Math.max(choose(-1), 0); this.guest = false; return this.autoPick; }
        const stay = rot.change_bars[0] + (rot.change_bars[1] - rot.change_bars[0]) * Math.min(Math.max(mood, 0), 1);
        this.stayBars = stay;
        if (this.held !== null) return this.autoPick;   // held by hand: Auto waits where it was
        const here = this.fadeBars === null && this.current === this.autoPick;
        const far = home(this.autoPick) !== undefined && Math.abs(home(this.autoPick) - mood) > rot.leave_distance;
        const due = here && (this.onSceneBars >= stay || (far && this.onSceneBars >= rot.leave_after_bars));
        // A scene ticked out leaves on the next bar, unless a drop brought it: that one plays its turn.
        if (due || (!this.guest && !inPlay(this.autoPick) && this.fadeBars === null)) {
            const next = choose(this.autoPick);
            if (next !== this.autoPick && next >= 0) { this.autoPick = next; this.guest = false; }
        }
        return this.autoPick;
    }
    deckVisit(choiceIndex, cfg) {
        const names = this.names, every = cfg.deck_visit_every_bars || 0;
        if (!every || !names.includes(cfg.deck_scene)) { this.visiting = false; return choiceIndex; }
        const deck = names.indexOf(cfg.deck_scene), settled = this.fadeBars === null;
        if (this.visiting) {
            if (settled && this.current === deck && this.onSceneBars >= (cfg.deck_visit_bars || 32)) this.visiting = false;
        } else if (settled && this.current === choiceIndex && this.current !== deck && this.onSceneBars >= every) {
            this.visiting = true;
        }
        return this.visiting ? deck : choiceIndex;
    }
    // Hold the named scene, or 'auto' to follow the tempo again. Skips the waits, because someone
    // just asked for it, but still starts on a new bar unless onBar is false.
    pressKey(name, fadeBars = null, onBar = true) {
        this.held = name === 'auto' ? null : this.names.indexOf(name);
        this.visiting = false; this.keyWaiting = true; this.keyFade = fadeBars; this.keyOnBar = onBar;
    }
    bandFor(bpm, margin) {
        const bands = SETTINGS.bpm_bands;
        if (this.current !== null) {
            const band = bands[this.current];
            if (band.min_bpm - margin <= bpm && bpm < band.max_bpm + margin) return this.current;
        }
        for (let i = 0; i < bands.length; i++) if (bands[i].min_bpm <= bpm && bpm < bands[i].max_bpm) return i;
        return this.current !== null ? this.current : 0;
    }
    update(dt, bpm, barPhase, drop, mood = 0.5) {
        const cfg = SETTINGS.scene_change, rot = cfg.rotation, rotating = !!(rot && rot.on);
        const bars = Math.min(dt, MAX_STEP_SEC) * bpm / 60 / SETTINGS.beats_per_bar;
        const newBar = this.lastPhase !== null && this.lastPhase - barPhase > 0.5;
        this.lastPhase = barPhase;
        this.sinceChange += bars;
        this.onSceneBars = this.fadeBars !== null ? 0 : this.onSceneBars + bars;
        // Drops take turns between the scenes on the list. A scene the operator holds stays: its own
        // drop plays there (drop_keeps_held_scene), instead of the picture leaving for another scene.
        if (drop && !this.dropWasUp && !(this.held !== null && cfg.drop_keeps_held_scene)) {
            // The next scene in turn whose shader is built (in the first seconds after opening one may not be yet); if none is, the drop
            // plays on the scene that is up.
            const scenes = cfg.drop_scenes, built = (turn) => !this.isReady || this.isReady(scenes[turn % scenes.length]);
            let turn = this.dropTurn; while (turn < this.dropTurn + scenes.length && !built(turn)) turn++;
            if (turn < this.dropTurn + scenes.length) {
                this.current = this.target = this.names.indexOf(scenes[turn % scenes.length]);
                this.dropTurn = turn + 1; this.visiting = false; this.fadeBars = null; this.wanted = null; this.sinceChange = 0; this.onSceneBars = 0;
                if (rotating) { this.autoPick = this.current; this.guest = true; }   // the drop's scene plays its turn, then Auto moves on
            }
        }
        this.dropWasUp = drop;
        const auto = rotating ? this.rotate(mood, rot) : this.bandFor(cfg.override_bpm || bpm, cfg.band_margin_bpm);
        let pick = this.held;
        if (pick === null) {
            pick = auto;
            if (!rotating && this.current !== null) pick = this.deckVisit(pick, cfg);
        }
        if (this.current === null) this.current = this.target = pick;
        let length = this.fadeLength || cfg.crossfade_bars;
        if (this.fadeBars !== null) {
            this.fadeBars += bars;
            if (this.fadeBars >= length) { this.current = this.target; this.fadeBars = null; this.sinceChange = 0; }
            this.wanted = null;
        } else if (pick === this.current) {
            this.wanted = null; this.keyWaiting = false;
        } else if (pick !== this.wanted) {
            this.wanted = pick; this.wantedBars = 0;
        } else {
            this.wantedBars += bars;
        }
        // A tempo reading can wobble, so its pick has to outlast the waits; the rotation's pick is meant.
        const waited = (rotating && this.held === null) || (this.wantedBars >= cfg.band_hold_bars && this.sinceChange >= cfg.min_bars_between_changes);
        const now = this.keyWaiting && !this.keyOnBar;
        if (this.fadeBars === null && this.wanted !== null && (waited || this.keyWaiting) && (newBar || now || !cfg.change_only_on_bar)
            && (!this.isReady || this.isReady(this.names[this.wanted]))) {
            this.target = this.wanted; this.fadeBars = 0;
            this.fadeLength = this.keyWaiting ? this.keyFade : null;
            length = this.fadeLength || cfg.crossfade_bars;
            this.wanted = null; this.keyWaiting = false;
        }
        const names = this.names;
        return {
            from: names[this.current], to: names[this.target],
            fade: this.fadeBars === null ? 0 : ease(Math.min(this.fadeBars / length, 1)),
            held: this.held === null ? null : names[this.held],
            // What the tempo would pick, for the panel's dashed outline while a scene is held.
            tempoPick: names[auto],
            // Auto by the mood (the rotation) or by the tempo's bands, and how many bars the scene has left.
            rotating, barsLeft: rotating && this.held === null && this.current === this.autoPick && this.fadeBars === null ? Math.max((this.stayBars || 0) - this.onSceneBars, 0) : null,
            // A scene asked for, waiting for the next bar.
            waiting: this.keyWaiting && this.wanted !== null ? names[this.wanted] : (this.keyWaiting && this.held !== null && this.held !== this.current ? names[this.held] : null),
        };
    }
}

// ---- Drawing ----

// ---- The picture's motion (photo_deck.py's PhotoMotion, WaveStyle and still moment) ----

const WAVE_SHAPES = { bands: 0, rings: 1, spiral: 2, blobs: 3 };

class PhotoMotion {
    constructor() {
        this.pulse = 0; this.sincePulse = Infinity; this.burst = 0; this.flow = 0;
        this.ringAge = 0; this.ringPower = 0; this.treble = 0; this.dropWasUp = false;
        this.drive = 0;   // how hard the music is going, 0 to 1, for how far the picture bends and waves
        // A new picture holds still for still_hold_sec, then the bending eases in over still_ease_sec.
        this.stillSec = null; this.distort = 0;
        // The waves' shape: each new picture melts into another one over wave_style_fade_sec.
        this.styleA = 0; this.styleB = 0; this.styleMix = 0; this.pictures = 0;
        this.pinned = null;   // a shape picked on the Waves switch, kept across pictures; null is Auto
    }
    // The Waves switch (photo_deck.py's WaveStyle.pinned): a shape name holds that shape across
    // pictures, melting into it now; 'auto' gives each new picture another shape again.
    pinWaves(name) {
        this.pinned = name === 'auto' ? null : WAVE_SHAPES[name];
        if (this.pinned === null || this.pinned === this.styleB) return;
        this.styleA = this.styleMix > 0.5 ? this.styleB : this.styleA;
        this.styleB = this.pinned; this.styleMix = 0;
    }
    newPicture(cfg) {
        this.stillSec = 0; this.distort = 0;
        if (this.pinned !== null) { this.pictures++; return; }
        const names = cfg.wave_styles.filter((n) => n in WAVE_SHAPES);
        if (this.pictures++ === 0) { this.styleA = this.styleB = WAVE_SHAPES[choice(names)]; this.styleMix = 0; return; }
        const others = names.map((n) => WAVE_SHAPES[n]).filter((s) => s !== this.styleB);
        // A change still melting jumps to its end first, so the new one starts from a whole shape.
        this.styleA = this.styleB; this.styleB = others.length ? choice(others) : this.styleA; this.styleMix = 0;
    }
    update(dt, bpm, beat, drop, bass, mids, treble, energy, cfg) {
        const step = Math.min(dt, MAX_STEP_SEC);
        const level = Math.min(Math.max((Math.max(bass, mids) - cfg.drive_from) / (cfg.drive_full - cfg.drive_from), 0), 1);
        this.drive = follow(this.drive, level, step, level > this.drive ? cfg.drive_attack_sec : cfg.drive_release_sec);
        // The treble flickers many times a second, so the color split only follows it slowly.
        this.treble = follow(this.treble, treble, step, cfg.treble_follow_sec);
        this.sincePulse += step; this.ringAge += step;
        this.pulse *= Math.exp(-step / cfg.zoom_release_sec);
        if (beat && this.sincePulse >= 1 / SETTINGS.max_flashes_per_second) {
            this.pulse = 1; this.sincePulse = 0;
            this.ringAge = 0; this.ringPower = Math.min(bass * cfg.ring_bass_gain, 1);
        }
        this.burst *= Math.exp(-step / cfg.glitch_release_sec);
        if (drop && !this.dropWasUp && cfg.glitch_on_drop) this.burst = 1;
        this.dropWasUp = drop;
        // The picture moves faster the harder the music hits.
        this.flow += step * bpm / 60 / SETTINGS.beats_per_bar * cfg.ripple_per_bar * (1 + energy * cfg.energy_flow_gain);
        if (this.stillSec !== null) {
            this.stillSec += step;
            this.distort = ease(Math.min(Math.max((this.stillSec - cfg.still_hold_sec) / cfg.still_ease_sec, 0), 1));
        }
        if (this.styleB !== this.styleA) {
            this.styleMix = Math.min(this.styleMix + step / cfg.wave_style_fade_sec, 1);
            if (this.styleMix >= 1) { this.styleA = this.styleB; this.styleMix = 0; }
        }
    }
    // The shader's uniforms, wired as photo_deck.tox wires photo_fx: the Warp and Ripple sliders
    // scale the bend and the ripple, and the bend and the waves grow with the drive.
    uniforms(bass, cfg, controls = { warp: 1, ripple: 1 }) {
        const d = this.distort, m = this.drive;
        const warp = cfg.warp_amount * controls.warp * (cfg.warp_quiet + (1 - cfg.warp_quiet) * m);
        const waveBlend = cfg.wave_blend_quiet + (cfg.wave_blend_loud - cfg.wave_blend_quiet) * m;
        return {
            uBass: bass, uTreble: this.treble, uPulse: this.pulse, uBurst: this.burst, uFlow: this.flow,
            uRingAge: this.ringAge, uRingPower: this.ringPower, uRing: cfg.ring_amount * d,
            uRingSpeed: cfg.ring_speed, uRingWidth: cfg.ring_width, uRingFade: cfg.ring_fade,
            uWarp: warp * d, uWaveBlend: waveBlend * d, uWaveSize: cfg.wave_size,
            uWaveSpeed: cfg.wave_speed, uCopyZoom: cfg.copy_zoom,
            uRipple: cfg.ripple_amount * controls.ripple * d, uRippleScale: cfg.ripple_scale,
            uDispersion: cfg.dispersion_amount * d, uZoom: cfg.zoom_pulse_amount * d,
            uGlitch: cfg.glitch_amount, uSlices: cfg.glitch_slices,
            uStyleA: this.styleA, uStyleB: this.styleB, uStyleMix: ease(this.styleMix),
        };
    }
}

class Pass {
    // `later` (for the big crystal shaders, which the graphics chip's driver takes seconds to
    // build the first time): don't wait for the shader to be built. The page opens at once, the
    // shader is built in the background (KHR_parallel_shader_compile), and until it is ready
    // draw() leaves its target clear, so the picture shows without that crystal for a moment.
    // `vertex`: a vertex shader of its own, for a pass that draws shapes (strips) and not the whole picture.
    constructor(gl, fragment, later, vertex) {
        const S = window.QRTZ_SHADERS;
        this.gl = gl;
        this.program = null;
        this.parallel = later ? gl.getExtension('KHR_parallel_shader_compile') : null;
        this.shaders = []; this.sources = [vertex || S.VERTEX, fragment];
        this.built = false; this.failed = false;
        // (Dec 29, 2026) A shader the page does not wait for is not handed to the graphics driver here either, but once the
        // first picture is up (Pass.beginHeld). A laptop chip builds them one after another, so the ones the page waits for
        // stood in line behind these: on the weak test chip the page took 18 s to open the first time.
        this.held = !!this.parallel && !Pass.begun;
        if (this.held) Pass.heldList.push(this); else this.begin();
        // (Dec 23, 2026) Start-up: asking a shader whether it built makes the page wait for it, and the
        // engine has about sixty, so opening took ten seconds, one shader after another. Now every shader
        // is handed to the graphics driver first and none is asked until all are in (Pass.finishAll, at
        // the end of the engine's set-up), so the driver builds several at once.
        this.waiting = !this.parallel;
        if (this.waiting) Pass.waitingList.push(this);
        this.locations = {};
    }
    // Hand the shader to the graphics driver, which starts building it.
    begin() {
        const gl = this.gl;
        this.held = false;
        this.program = gl.createProgram();
        [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((kind, i) => {
            const shader = gl.createShader(kind);
            gl.shaderSource(shader, this.sources[i]);
            gl.compileShader(shader);
            gl.attachShader(this.program, shader);
            this.shaders.push(shader);
        });
        gl.linkProgram(this.program);
    }
    // The shaders that were held back go to the driver, `first` ones first (the scene on screen, the crystal), the rest in the
    // order they were made, and never more than `atOnce` being built at a time: handed over all together, the picture stood
    // still for 24 s on the weak test chip while the driver worked through them. Called once a frame until none is left.
    // From the first call on, a new shader goes to the driver as it is made.
    static beginHeld(first = [], atOnce = Infinity) {
        if (!Pass.begun) Pass.heldList = [...first.filter((pass) => pass && pass.held), ...Pass.heldList.filter((pass) => !first.includes(pass))];
        Pass.begun = true;
        Pass.building = Pass.building.filter((pass) => !pass.ready() && !pass.failed);
        while (Pass.heldList.length && Pass.building.length < atOnce) { const pass = Pass.heldList.shift(); if (pass.held) { pass.begin(); Pass.building.push(pass); } }
    }
    // A held shader that is wanted now goes to the front of the line.
    static sooner(passes) { const wanted = passes.filter((pass) => pass && pass.held); if (wanted.length) Pass.heldList = [...wanted, ...Pass.heldList.filter((pass) => !wanted.includes(pass))]; }
    // Wait for a shader that was not built `later`, and stop with its error if it failed (as at set-up before).
    finish() {
        if (!this.waiting) return;
        const gl = this.gl;
        this.waiting = false;
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS))
            throw new Error('shader: ' + this.shaders.map((shader) => gl.getShaderInfoLog(shader) || '').join(' ') + ' link: ' + gl.getProgramInfoLog(this.program));
        this.built = true;
    }
    static finishAll() { const list = Pass.waitingList; Pass.waitingList = []; for (const pass of list) pass.finish(); }
    // Is the shader built? Never waits. A shader that failed to build says so once, in the
    // console, and stays not ready (its crystal is left out; the picture carries on).
    ready() {
        if (this.built) return true;
        if (this.failed || this.held) return false;
        // A shader made after the engine's set-up is waited for here, the first time it is drawn.
        if (this.waiting) {
            try { this.finish(); return true; }
            catch (e) { this.failed = true; console.error(e.message); return false; }
        }
        const gl = this.gl;
        if (!gl.getProgramParameter(this.program, this.parallel.COMPLETION_STATUS_KHR)) return false;
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            this.failed = true;
            console.error('shader: ' + this.shaders.map((shader) => gl.getShaderInfoLog(shader)).join(' ') + ' ' + gl.getProgramInfoLog(this.program));
            return false;
        }
        this.built = true;
        return true;
    }
    location(name) {
        if (!(name in this.locations)) this.locations[name] = this.gl.getUniformLocation(this.program, name);
        return this.locations[name];
    }
    draw(target, width, height, uniforms, textures) {
        const gl = this.gl;
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.viewport(0, 0, width, height);
        if (!this.ready()) {
            // Not built yet: a clear image (unless this draw was to go over one already there).
            if (!gl.isEnabled(gl.BLEND)) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
            return;
        }
        this.set(uniforms, textures);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // `count` strips of two triangles each, over what is in the target already (the vertex shader places their corners by
    // number, so `vertices` is an empty list of them). Nothing is drawn until the shader is built.
    strips(target, width, height, uniforms, textures, vertices, count) {
        const gl = this.gl;
        if (!this.ready()) return;
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.viewport(0, 0, width, height);
        this.set(uniforms, textures);
        gl.bindVertexArray(vertices);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        gl.bindVertexArray(null);
    }
    set(uniforms, textures) {
        const gl = this.gl;
        gl.useProgram(this.program);
        for (const name in uniforms) {
            const value = uniforms[name];
            const where = this.location(name);
            if (where === null) continue;
            if (Array.isArray(value)) (value.length === 2 ? gl.uniform2fv : value.length === 4 ? gl.uniform4fv : gl.uniform3fv).call(gl, where, value);
            else gl.uniform1f(where, value);
        }
        let unit = 0;
        for (const name in textures) {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, textures[name]);
            gl.uniform1i(this.location(name), unit);
            unit++;
        }
    }
}

// The size of the small picture the Grid measures its own brightness on (drawScene, 'grid').
const GRID_METER = [64, 32];
// The Grid's held brightness starts afresh when the Grid has not been drawn for this long.
const GRID_LEVEL_AWAY_SEC = 0.25;

function makeTarget(gl, width, height, mipmaps) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, framebuffer, width, height };
}
Pass.waitingList = [];
Pass.heldList = []; Pass.building = []; Pass.begun = false;

// The Doodle eye scene (D55). DoodleInk draws a page of doodles live: every one is a shape the graphics card bends, so a leaf
// can become a worm or a feather, and a mask a flower (doodle_ribbon*.glsl, doodle_shape*.glsl). Each page is dealt afresh.
class DoodleInk {
    constructor(gl) {
        this.gl = gl; const C = window.QRTZ_SCENES, S = window.QRTZ_SHADERS;
        this.ribbon = this.program(C.DOODLE_RIBBON_VERTEX, C.DOODLE_RIBBON); this.shape = this.program(C.DOODLE_SHAPE_VERTEX, C.DOODLE_SHAPE);
        // Hidden ink (doodle_ribbon_depth.glsl): where a long doodle is solid. If it can't be built the page is drawn whole, as it was.
        this.solid = C.DOODLE_RIBBON_DEPTH ? this.program(C.DOODLE_RIBBON_VERTEX, C.DOODLE_RIBBON_DEPTH) : null;
        this.target = null; this.rows = 0;
        // The drawings that have come up out of the page: a list written anew each frame.
        const array = gl.createVertexArray(), buffer = gl.createBuffer(); gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, 16 * 32, gl.DYNAMIC_DRAW);
        for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
        gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); this.up = { array, buffer, count: 0, steps: 4 };
    }
    raise(list) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.up.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list)); gl.bindBuffer(gl.ARRAY_BUFFER, null); this.up.count = list.length / 8; }
    program(vertex, fragment) {
        const gl = this.gl, program = gl.createProgram();
        for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
            const shader = gl.createShader(kind); gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
        }
        gl.linkProgram(program); return { program, where: {}, built: false };
    }
    // The shaders take some seconds to build, so they do it in the background; the scene on screen stays up meanwhile.
    get ready() {
        const gl = this.gl, later = gl.getExtension('KHR_parallel_shader_compile');
        return [this.ribbon, this.shape, this.solid].every((p) => !p || p.built || !later || gl.getProgramParameter(p.program, later.COMPLETION_STATUS_KHR));
    }
    finish() {
        const gl = this.gl;
        for (const p of [this.ribbon, this.shape]) if (!p.built) {
            p.built = true; if (gl.getProgramParameter(p.program, gl.LINK_STATUS)) continue;
            throw new Error('doodle shader: ' + gl.getAttachedShaders(p.program).map((h) => gl.getShaderInfoLog(h)).join(' ') + gl.getProgramInfoLog(p.program));
        }
        if (this.solid && !this.solid.built) { this.solid.built = true; if (!gl.getProgramParameter(this.solid.program, gl.LINK_STATUS)) this.solid = null; }
    }
    // Deal a page: where every doodle is rooted, how it lies, its length, width and seed, in the order they are drawn.
    deal(c) {
        const any = (a, b) => a + (b - a) * Math.random(), grid = Float32Array.from({ length: 4096 }, () => Math.random() * 2 - 1), gl = this.gl;
        const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const at = (a, b) => grid[(a & 63) + (b & 63) * 64]; return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; };
        const flow = (x, y) => 2.6 * noise(x * 1.7 + 9, y * 1.7) + 1.4 * noise(x * 4.1, y * 4.1 + 5), low = [], high = [], round = [], taken = [];
        const many = Math.max(c.doodles, 0.2) ** -0.5;
        // Three depths of long doodles under the round ones, the deepest the biggest and darkest.
        const depths = [];                                      // how many doodles came before each depth
        for (const [step, long, wide, dark] of [[0.105, 0.58, 0.046, 0.34], [0.072, 0.40, 0.030, 0.15], [0.050, 0.27, 0.0185, 0]]) {
            const gap = step * many, spots = []; depths.push(low.length / 8);
            for (let x = -1.9; x < 1.9; x += gap) for (let y = -1.12; y < 1.12; y += gap) spots.push([x + any(-0.5, 0.5) * gap, y + any(-0.5, 0.5) * gap]);
            for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
            for (const [x, y] of spots) low.push(x, y, flow(x, y) + any(-0.3, 0.3) + (Math.random() < 0.35 ? Math.PI : 0), long * any(0.6, 1.25), wide * any(0.7, 1.3), any(0, 900), dark, 0);
        }
        for (const [count, a, b] of [[12, 0.12, 0.19], [26, 0.07, 0.12], [26, 0.04, 0.07]]) for (let n = 0; n < count; n++) for (let k = 0; k < 60; k++) {
            const s = any(a, b), x = any(-1.72, 1.72), y = any(-0.95, 0.95);
            if (Math.hypot(x / 0.5, y / 0.28) < 1 || taken.some((t) => Math.hypot(x - t[0], y - t[1]) < (s + t[2]) * 1.04)) continue;
            taken.push([x, y, s]); round.push(x, y, s, any(-0.35, 0.35), any(0, 900), taken.length - 1, 0, 0); break;
        }
        for (let n = 0; n < 420; n++) {
            const x = any(-1.8, 1.8), y = any(-1.02, 1.02); if (taken.some((t) => Math.hypot(x - t[0], y - t[1]) < t[2] * 1.05)) continue;
            high.push(x, y, flow(x, y) + any(-0.6, 0.6), any(0.12, 0.30), any(0.010, 0.022), any(0, 900), 0, 0);
        }
        const load = (list, steps) => {
            const array = gl.createVertexArray(), buffer = gl.createBuffer(); gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
            for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
            gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); return { array, buffer, count: list.length / 8, steps };
        };
        // Hidden ink's depth takes the lower doodles from their uppermost depth on: the same list, begun further along.
        const lower = load(low, 34), array = gl.createVertexArray(); gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, lower.buffer);
        for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, depths[2] * 32 + i * 16); gl.vertexAttribDivisor(i, 1); }
        gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); lower.upper = { array, count: lower.count - depths[2], first: depths[2], steps: 34 };
        return { layers: [['ribbon', lower], ['shape', load(round, 4)], ['ribbon', load(high, 34)]], places: taken };
    }
    drop(page) { for (const [, l] of page.layers) { this.gl.deleteVertexArray(l.array); if (l.upper) this.gl.deleteVertexArray(l.upper.array); this.gl.deleteBuffer(l.buffer); } }
    size(rows) {
        if (this.rows === rows) return;
        for (const t of this.targets || []) { this.gl.deleteFramebuffer(t.framebuffer); this.gl.deleteTexture(t.texture); }
        this.rows = rows; this.targets = [0, 1].map(() => makeTarget(this.gl, Math.round(rows * 16 / 9), rows, true));
        // Hidden ink: the page keeps a depth (how near the eye the ink at each place is), one for both pages, since each is cleared
        // before it is drawn. Where the graphics chip won't take one, `deep` stays false and the page is drawn whole, as it was.
        const gl = this.gl; if (this.depth) gl.deleteRenderbuffer(this.depth);
        this.depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, Math.round(rows * 16 / 9), rows);
        this.deep = true;
        for (const t of this.targets) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.framebuffer); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.deep = false; }
        if (!this.deep) for (const t of this.targets) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.framebuffer); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null); }
        gl.bindRenderbuffer(gl.RENDERBUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    draw(page, target, uniforms, textures, up) {
        this.finish(); const gl = this.gl, blend = gl.isEnabled(gl.BLEND), depthOn = gl.isEnabled(gl.DEPTH_TEST), width = Math.round(this.rows * 16 / 9);
        const layers = up ? [...page.layers, ['shape', this.up]] : page.layers, places = layers.reduce((n, [, l]) => n + l.count, 0);
        // Hidden ink (settings doodle.hidden_ink; Dec 29, 2026): the long doodles lie about twenty deep and most of that ink is under other
        // doodles, which was most of this scene's cost on a laptop chip. Every doodle has a place in the drawing order (a later one is nearer
        // the eye). First the upper doodles are drawn into the page's depth alone, only where one is solid; then the page is inked as
        // before, in the same order, and the graphics chip leaves out whatever lies under a solid place. The same picture, less work.
        const hidden = SETTINGS.doodle.hidden_ink > 0 && this.deep && this.solid ? places : 0;
        const inked = (p, layer, first, toward) => {
            const at = (n) => (n in p.where ? p.where[n] : (p.where[n] = gl.getUniformLocation(p.program, n))); gl.useProgram(p.program);
            for (const n in uniforms) { const v = uniforms[n], l = at(n); if (l === null) continue; if (Array.isArray(v)) gl['uniform' + v.length + 'fv'](l, v); else gl.uniform1f(l, v); }
            let unit = 0; for (const n in textures) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, textures[n]); gl.uniform1i(at(n), unit++); }
            const order = at('uOrder'); if (order !== null) gl.uniform3f(order, first, hidden, toward);
            gl.bindVertexArray(layer.array); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, layer.steps, layer.count);
        };
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer); gl.viewport(0, 0, width, this.rows); gl.clearColor(0.018, 0.020, 0.030, 1); gl.depthMask(true);
        gl.clear(gl.COLOR_BUFFER_BIT | (hidden ? gl.DEPTH_BUFFER_BIT : 0));
        if (hidden) {
            // The depth alone, nearest layer first: the long doodles' solid parts (of the lower ones only the uppermost depth, layer.upper:
            // the two under it lie beneath nearly everything and hide next to nothing).
            gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.colorMask(false, false, false, false); gl.disable(gl.BLEND);
            let first = places;
            for (let i = layers.length - 1; i >= 0; i--) { const [kind, layer] = layers[i]; first -= layer.count; if (kind === 'ribbon') { const u = layer.upper || layer; inked(this.solid, u, first + (u.first || 0), 0); } }
            // The inking: a doodle's ink is drawn where nothing solid lies over it (its own solid part is itself, a quarter place nearer).
            gl.colorMask(true, true, true, true); gl.depthMask(false); gl.depthFunc(gl.LEQUAL);
        }
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        let first = 0;
        for (const [kind, layer] of layers) { inked(this[kind], layer, first, 0.25); first += layer.count; }
        if (hidden) { gl.depthMask(true); gl.depthFunc(gl.LESS); if (!depthOn) gl.disable(gl.DEPTH_TEST); }
        gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, target.texture); gl.generateMipmap(gl.TEXTURE_2D);
        if (!blend) gl.disable(gl.BLEND);
    }
}

// The round drawings that read well large, the ones that come up out of the page (doodle_shape.glsl's numbers).
const FORMS_UP = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 22, 23, 24, 25, 26];

// What the eyes of the Doodle eye scene do. Up to seven big ones: how many there are and where (settings `layouts`), their moods
// (`moods`: how the lids sit) and their kinds (pupil and iris) change with the music, each change behind a blink. They look about,
// and at the hand; every little eye has a mind of its own; a drop sends the camera into the first one's pupil, where another page is.
class DoodlePage {
    // `ink`: the shaders that draw the doodles, where the engine had them built ahead (see the end of Demo's set-up).
    constructor(gl, ink) {
        this.gl = gl; this.ink = ink || new DoodleInk(gl); this.last = null; this.phase = 0; this.quiet = 0;
        const c = SETTINGS.doodle; this.page = this.ink.deal(c); this.next = this.ink.deal(c);
        this.lids = this.table(7, 8); this.eyes = this.table(80, 1);
        this.risers = []; this.bands = new Array(16).fill(0); this.usual = new Array(16).fill(0); this.hits = new Array(16).fill(0);
        this.little = Array.from({ length: 80 }, () => ({ wakes: Math.random(), open: 0, shut: 0, next: 1 + 6 * Math.random(), x: 0, y: 0, toX: 0, toY: 0 }));
        this.big = Array.from({ length: 7 }, () => ({ x: 0, y: 0, size: 0, tilt: 0, shape: c.moods.calm.slice(), kind: 0, to: 0, mix: 1, tone: [0.035, 0.075, 0.235], swirl: 0, rings: 0, anime: 0, shut: 0, blink: 3 + 4 * Math.random(), open: 0, want: [0, 0, 0], mood: 'calm', wantKind: 0, due: false, gaze: [0, 0], look: [0, 0], slow: 0.3, tech: 0, warm: 0, pen: 1 }));
        this.big[0].want = [0, 0, 1]; this.big[0].size = 1; this.layout = 'one'; this.beats = 0; this.morph = 8 * Math.random(); this.morphTo = this.morph; this.time = 100 * Math.random();
        this.bass = 0; this.mids = 0; this.full = 0; this.flow = Math.random(); this.breath = 0; this.to = [0, 0]; this.look = 0; this.handOn = 0; this.hand = [0, 0]; this.twist = 0;
        this.rings = [0, 1, 2, 3].map(() => ({ at: 9, power: 0 })); this.dive = 0; this.diving = false; this.bar = null; this.lastBurst = 0;
        this.lamp = { turn: Math.random(), x: -0.5, y: 0.5, from: 0, to: 0, mix: 1 };
    }
    get settled() { return this.ink.ready; }
    table(width, height) {
        const gl = this.gl, texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture);
        for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.NEAREST);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
        return { texture, width, height, data: new Float32Array(width * height * 4) };
    }
    load(t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, t.width, t.height, 0, gl.RGBA, gl.FLOAT, t.data); }
    pick(list, not) { const l = list.filter((v) => v !== not); return l[Math.floor(Math.random() * l.length)] ?? list[0]; }
    // A new set of big eyes: a new one parts from the nearest there is, one that isn't wanted runs back into its neighbour.
    arrange(c, name) {
        // On an upright screen the same eyes stand one above the other.
        this.layout = name; const seats = c.layouts[name].map(([x, y, s]) => (this.upright ? [y * 0.6, x * 0.95, s * 0.68] : [x, y, s])), here = this.big.filter((e) => e.want[2] > 0).map((e) => [e.x, e.y]);
        this.big.forEach((e, i) => {
            const seat = seats[i], near = (x, y, from) => from.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? b : a));
            if (seat) { if (e.want[2] <= 0 && e.size < 0.03) { const n = near(seat[0], seat[1], here); e.x = n[0]; e.y = n[1]; e.size = 0.12; e.kind = e.to = this.big[0].to; e.mix = 1; } e.want = seat.slice(); }
            else { const n = near(e.x, e.y, seats); e.want = [n[0], n[1], 0]; }
            e.shut = Math.max(e.shut, 1);
        });
    }
    // A new mood or kind waits for the blink that covers it.
    feel(c, e, mood, kind) { if (mood) e.mood = mood; if (kind !== null) e.wantKind = kind; e.due = true; if (e.shut <= 0) e.shut = 1; }
    // The drawings that come up out of the page: each spins up from nothing, stands there moving with its band of the music, turns
    // over like a card to show another a few times, and spins back down; then another comes up somewhere else.
    lift(c, dt, beats, zoom) {
        const any = (a, b) => a + (b - a) * Math.random(), many = Math.min(Math.round(c.risers), 16), list = [], wide = (this.upright ? 0.62 : 1.55) / zoom * 1.0;
        while (this.risers.length < many) this.risers.push({ age: -any(0.1, 1) * c.rise_wait, x: 9, y: 9 });
        this.risers.length = many;
        this.risers.forEach((r, i) => {
            r.age += beats;
            if (r.age >= 0 && !r.life) {                        // up: a free place, clear of the big eyes and of the others
                r.size = c.rise_size * any(0.65, 1.3) * (this.upright ? 0.75 : 1); let best = -9;
                for (let k = 0; k < 24; k++) {
                    const x = any(-wide, wide), y = any(-0.86, 0.86) / zoom;
                    const free = Math.min(...this.big.filter((e) => e.want[2] > 0).map((e) => (Math.hypot((x - e.want[0]) / 0.55, (y - e.want[1]) / 0.36) / e.want[2] - 1) * 0.36 * e.want[2] - r.size), ...this.risers.filter((o) => o !== r && o.life).map((o) => Math.hypot(x - o.x, y - o.y) - o.size - r.size));
                    if (free > best) { best = free; r.x = x; r.y = y; }
                }
                r.life = c.rise_beats * any(0.75, 1.25); r.seed = any(0, 900); r.form = this.pick(FORMS_UP, r.form); r.way = Math.random() < 0.5 ? -1 : 1; r.tilt = any(-0.25, 0.25); r.turn = 0; r.flip = any(3.5, 5.5); r.next = null; r.band = Math.floor(any(0, 16));
            }
            if (!r.life) return;
            const up = ease(Math.min(r.age / 3, 1)), down = ease(Math.min(Math.max((r.age - r.life) / 3, 0), 1)), there = up * (1 - down), hit = this.hits[r.band];
            if (r.age > r.life + 3) { r.life = 0; r.age = -any(0.3, 1) * c.rise_wait; return; }
            if (r.age > r.flip && r.age < r.life - 1.5 && !r.next) { r.next = this.pick(FORMS_UP, r.form); r.turn = 0; }
            let edge = 1; if (r.next) { r.turn += beats / 1.5; const t = ease(Math.min(r.turn, 1)); edge = Math.max(Math.abs(Math.cos(Math.PI * t)), 0.03); if (t > 0.5 && !r.over) { r.form = r.next; r.over = true; } if (r.turn >= 1) { r.next = null; r.over = false; r.flip = r.age + any(3, 5); } }
            const spin = r.way * (1 - up) * 5.5 - r.way * down * 5.5 + r.tilt + 0.08 * Math.sin(this.time * 0.6 + r.seed) * (0.4 + this.mids);
            list.push(r.x + 0.03 * Math.sin(this.time * 0.5 + r.seed), r.y + 0.03 * Math.cos(this.time * 0.6 + r.seed) + 0.012 * hit, Math.max(r.size * there * (1 + c.rise_pulse * hit), 0.0005), spin, r.seed, 64 + i, r.form + 1, edge);
        });
        this.ink.raise(list);
    }
    step(now, aspect, c, sound, scene, hand, palette, picture, photo, bands) {
        if (now === this.last) return false;                     // one step a frame, however often the scene is drawn
        const away = this.last === null || now < this.last || now - this.last > 1, dt = away ? 1 / 60 : Math.min(now - this.last, 1 / 24); this.last = now;
        if (this.upright !== aspect < 1) { this.upright = aspect < 1; this.arrange(c, this.layout); }
        const unit = (v) => Math.min(Math.max(v || 0, 0), 1), any = (a, b) => a + (b - a) * Math.random(), chance = (p) => Math.random() < p;
        const phase = sound.beats.beatPhase, beat = !away && phase < this.phase - 0.5; this.phase = phase; this.time += dt; if (this.time > 5000) this.time -= 1000 * Math.PI;
        // The crawl's clock, in steps: quicker with the music, never still, and it starts again at 4096 (a whole number of every doodle's steps).
        // The beat's kick for the doodles: a gate that opens on the beat and shuts beat_hold later, followed smoothly, and only with music.
        if (beat) this.beatAt = 0;
        this.beatAt = (this.beatAt ?? 9) + dt;
        { const gate = this.beatAt < c.beat_hold ? (this.live || 0) : 0; this.beatNow = follow(this.beatNow || 0, gate, dt, gate > (this.beatNow || 0) ? c.beat_rise : c.beat_fall); }
        this.focus = ((this.focus || 0) + dt / Math.max(c.focus_sec, 1)) % 10;                     // the wandering patches' clock; every wave in it has gone whole turns at 10
        this.crawl = ((this.crawl || 0) + dt * c.crawl_speed * (c.crawl_still + (1 - c.crawl_still) * (this.live || 0)) * (1 + c.crawl_mids * this.mids)) % 4096;
        if (away) { this.dive = 0; this.diving = false; this.bar = scene.bar; this.lastBurst = 1; }
        this.bass = follow(this.bass, unit(sound.levels.bass), dt, 0.13); this.mids = follow(this.mids, unit(sound.levels.mids), dt, 0.35);
        // A band's hit: how far it stands over what it usually does, so a steady sound rests and every note of a moving one shows.
        this.hits.forEach((h, i) => { const v = unit(bands && bands[i]); this.usual[i] = follow(this.usual[i], v, dt, 2.5); const hit = unit((v - this.usual[i]) * c.hit + 0.35 * v); this.hits[i] = follow(h, hit, dt, hit > h ? 0.05 : 0.22); });
        this.full = follow(this.full, unit(0.5 * this.bass + 0.5 * this.mids), dt, 1.2);
        this.flow = (this.flow + dt / Math.max(c.flow_sec, 1) * (1 + c.flow_mids * this.full)) % 1;
        this.breath = (this.breath + dt / 11) % 1; this.twist = follow(this.twist, c.twist * (0.3 + 0.7 * Math.min(this.full * 3, 1)) * Math.sin(2 * Math.PI * this.breath) + c.twist_bass * Math.max(this.full - 0.2, 0), dt, 0.8);
        for (const r of this.rings) { r.at += dt * c.ring_speed; r.power *= Math.exp(-dt / 0.75); }
        this.live = Math.min(this.full * 3, 1);     // how much music there is: in silence the page all but rests
        if (beat) { this.beats++; if (this.beats % Math.max(Math.round(c.ring_beats), 1) === 0) { const r = this.rings.pop(); r.at = 0.12; r.power = (0.1 + 1.1 * this.bass) * this.live; this.rings.unshift(r); } }
        // The clock of change runs with the beat: a wave of it crosses the page every `morph_beats` beats.
        this.morph = (this.morph + dt * (sound.beats.bpm || 120) / 60 / Math.max(c.morph_beats, 1) * (0.35 + c.morph_music * this.full)) % 128;
        this.handOn = follow(this.handOn, hand.strength > 0.02 ? 1 : 0, dt, c.hand_hold);
        const zoom = c.zoom * Math.max(aspect / 1.7778, 1); this.hand = [(hand.x - 0.5) * 2 * aspect / zoom, (hand.y - 0.5) * 2 / zoom];
        // New moods, kinds and numbers of eyes, each on its own count of beats (never while falling).
        const moods = Object.keys(c.moods), on = (n, shift) => beat && n > 0 && this.beats % n === shift % n;
        // From several eyes it comes back to a single one `alone` of the time.
        const alone = ['one', 'giant'].filter((n) => c.layouts[n]), single = alone.includes(this.layout);
        if (!this.diving && on(c.layout_beats, 0)) this.arrange(c, !single && alone.length && chance(c.alone) ? this.pick(alone) : this.pick(Object.keys(c.layouts).filter((n) => !alone.includes(n)), this.layout));
        if (!this.diving && on(c.mood_beats, 2)) { const all = this.pick(moods, this.big[0].mood), same = chance(0.6); this.big.forEach((e) => this.feel(c, e, same ? all : this.pick(moods, e.mood), null)); }
        if (!this.diving && on(c.kind_beats, 6)) { const kinds = c.kinds.map((_, i) => i), all = this.pick(kinds, this.big[0].wantKind), same = chance(0.35); this.big.forEach((e) => this.feel(c, e, null, same ? all : this.pick(kinds, e.wantKind)));
            this.big.forEach((e) => { if (c.kinds[e.wantKind][5] > 0 && chance(0.75)) e.mood = this.pick(c.ink_moods, e.mood); else if (c.kinds[e.wantKind][4] && chance(c.anime_mood)) e.mood = this.pick(c.anime_moods, e.mood); }); }
        // The light the eyes mirror drifts round above them, quicker with the mids, and melts into another form every `lamp_beats`.
        const l = this.lamp; l.turn = (l.turn + dt / Math.max(c.lamp_sec, 1) * (1 + 1.5 * this.mids)) % 1; l.mix = Math.min(l.mix + dt / 0.8, 1);
        l.x = 0.50 * Math.sin(2 * Math.PI * l.turn); l.y = 0.42 + 0.10 * Math.cos(4 * Math.PI * l.turn);
        if (on(c.lamp_beats, 4)) { l.from = l.to; l.to = this.pick([0, 1, 2, 3], l.from); l.mix = 0; }
        // Into the pupil: on a drop, or when the page has been up long enough.
        const burst = unit(scene.burst), dropped = burst > 0.5 && this.lastBurst <= 0.5; this.lastBurst = burst;
        // A drop: every drawing swells at once, a great ring goes out, new drawings spring up everywhere, and the page is wrung.
        this.blow = follow(this.blow || 0, 0, dt, 0.9); if (dropped) { this.blow = 1; const r = this.rings.pop(); r.at = 0.05; r.power = c.drop_ring; this.rings.unshift(r); for (const r of this.risers) if (!r.life) r.age = Math.max(r.age, -Math.random()); }
        this.blown = follow(this.blown || 0, this.blow, dt, 0.06);
        if (!this.diving && ((dropped && c.drop_dives > 0) || (c.dive_bars > 0 && scene.bar - this.bar >= c.dive_bars))) { this.diving = true; this.dive = 0; const e = this.big[0]; e.mood = 'wide'; e.wantKind = 0; e.due = true;
            this.chain = c.dive_chain > 1 ? 2 + Math.floor(Math.random() * (c.dive_chain - 1)) : 1; this.fall = c.dive_sec; this.rollWay = Math.random() < 0.5 ? -1 : 1; }   // it falls into eye after eye, a few times running
        if (this.diving) {
            this.dive += dt / Math.max(this.fall || c.dive_sec, 1);
            if (this.dive >= 1) { this.dive = 0; this.diving = false; this.ink.drop(this.page); this.page = this.next; this.next = this.ink.deal(c); this.ink.targets.reverse(); this.bar = scene.bar; this.look = 2; this.risers = [];
                // Landed on the page inside: a ring goes out from the middle and the doodles swell, as on a small drop.
                if (c.land_ring > 0) { const r = this.rings.pop(); r.at = 0.05; r.power = c.land_ring * (0.5 + 0.5 * (this.live || 0)); this.rings.unshift(r); } this.blow = Math.max(this.blow || 0, c.land_blow);
                if (--this.chain > 0) { this.diving = true; this.fall = c.dive_chain_sec; this.rollWay = -(this.rollWay || 1); } }
        }
        if (beat && --this.look <= 0) { this.look = Math.max(1, Math.round(c.look_beats * any(0.5, 1.5))); const a = any(0, 2 * Math.PI), far = chance(0.3) ? 0 : any(0.45, 1); this.to = [Math.cos(a) * far, Math.sin(a) * far]; this.big.forEach((e) => { e.look = chance(0.7) ? this.to : [any(-1, 1), any(-0.8, 0.8)]; }); }
        const tones = [[0.035, 0.075, 0.235], palette[1], palette[2], palette[3]].map((v, i) => i === 0 ? v.map((x, j) => x * (1 - c.tint) + c.tint * (0.35 * x + 0.30 * palette[1][j])) : v.map((x) => x * 0.42 / Math.max(...v, 0.2)));
        this.big.forEach((e, i) => {
            const diving = this.diving && i === 0;
            e.x = follow(e.x, e.want[0], dt, 0.45); e.y = follow(e.y, e.want[1], dt, 0.45); e.size = follow(e.size, e.want[2], dt, 0.40);
            if (e.want[2] <= 0 && e.size < 0.03) e.size = 0;
            e.blink -= dt; if (e.blink <= 0 && !diving) { if (e.shut <= 0) e.shut = 1; e.blink = c.blink_sec * any(0.6, 1.4); }
            e.shut = Math.max(e.shut - dt / c.blink_takes, 0);
            const lid = diving ? 1 : 1 - Math.sin(Math.PI * Math.min(e.shut, 1)) ** 2;
            // Shut: now the new mood and kind come in, so the eye opens as another.
            if (e.due && (e.shut < 0.55 || diving)) { e.due = false; if (chance(c.technique_change)) { e.tech = this.pick(c.techniques, e.tech); e.warm = any(0, 1) ** 2; e.pen = any(0.7, 1.7); } e.shape_to = c.moods[e.mood]; if (e.wantKind !== e.to) { e.kind = e.mix > 0.5 ? e.to : e.kind; e.to = e.wantKind; e.mix = 0;
                // A glossy anime eye opens in another of its looks, with a number of its own (the fraction).
                if (c.kinds[e.to][4] && !c.kinds[e.to][5]) e.gloss = this.pick(c.anime_looks, Math.floor(e.gloss ?? -1)) + 0.98 * Math.random(); } }
            e.mix = Math.min(e.mix + dt / (diving ? 0.7 : 0.45), 1);
            // Moods are drawn for an eye whose nose is on its right; the ones on the other side are turned round.
            const way = e.x > 0.12 ? -1 : 1, want = e.shape_to || c.moods.calm; e.way = follow(e.way ?? way, way, dt, 0.2);
            e.cut = follow(e.cut || 0, want[9] || 0, dt, diving ? 0.5 : 0.11); for (let k = 0; k < 9; k++) e.shape[k] = follow(e.shape[k], want[k], dt, diving ? 0.5 : 0.11);
            const [wide, up_, down, tilt, slantUp, slantDown, point_, brow, iris_] = e.shape, kind = c.kinds[e.to];
            // An anime eye is drawn taller, rounder at the top and with a bigger iris than the others.
            e.anime = follow(e.anime, kind[4] || 0, dt, diving ? 0.4 : 0.07); if (e.anime < 0.004) e.anime = 0; if (kind[4]) e.style = kind[5] || 0;
            const glossy = e.style ? 0 : e.anime, grown = e.style === 4 ? -0.45 : e.style ? 0.12 : 0.28;
            const up = up_ * (1 + 0.30 * glossy), point = point_ + (Math.min(point_, 0.62) - point_) * glossy, iris = iris_ * (1 + grown * e.anime);
            e.swirl = follow(e.swirl, kind[1], dt, 0.3); e.rings = follow(e.rings, kind[2], dt, 0.3); for (const k of [0, 1, 2]) e.tone[k] = follow(e.tone[k], tones[kind[3]][k], dt, 0.3);
            const toHand = [(this.hand[0] - e.x) * 1.5 / Math.max(e.size, 0.3), (this.hand[1] - e.y) * 1.5 / Math.max(e.size, 0.3)].map((v) => Math.max(-1, Math.min(1, v)));
            for (const k of [0, 1]) e.gaze[k] = follow(e.gaze[k], diving ? 0 : e.look[k] * (1 - this.handOn) + toHand[k] * this.handOn, dt, diving ? 0.35 : 0.085);
            e.open = follow(e.open, lid * Math.min(c.open + 0.06 * this.bass, 1), dt, 0.03);
            e.pupil = follow(e.pupil ?? 0.4, diving ? 0.56 : c.pupil + c.pupil_bass * (this.bass - 0.3), dt, diving ? 0.5 : 0.09);
            const row = (n, v) => this.lids.data.set(v, (n * 7 + i) * 4);
            const own = this.hits[(i * 2) % 6], rock = c.eye_rock * this.full * Math.sin(Math.PI * (this.beats % 2 + phase) + i * 2.1) * (diving ? 0 : 1);
            row(0, [e.x, e.y + (diving || e.size < 0.03 ? 0 : 0.03 * own), e.size * (1 + (diving ? 0 : c.eye_bass * (0.5 * this.bass + 0.5 * own))), tilt * e.way + rock]); row(1, [wide, up, down, e.open]); row(2, [slantUp * e.way, slantDown * e.way, point, brow]);
            row(3, [e.gaze[0], e.gaze[1], e.pupil, iris]); row(4, [c.kinds[e.kind][0], kind[0], e.mix, e.swirl]); row(5, [...e.tone, e.rings]); row(6, [e.anime, e.way, e.style || 0, e.cut]); row(7, [e.tech, e.warm, e.pen, e.gloss || 0]);
        });
        this.load(this.lids);
        // The little eyes: some sleep until the music is full; each looks about, and at the hand.
        const awake = c.little_awake + c.little_music * this.full, places = this.page.places; this.lift(c, dt, dt * (sound.beats.bpm || 120) / 60, zoom);
        this.little.forEach((e, i) => {
            const up = this.risers[i - 64], at = i < 64 ? places[i] : up && up.life ? [up.x, up.y] : null; e.next -= dt; if (e.next <= 0) { e.next = any(2, 9); if (chance(0.55)) e.shut = 1; }
            if (beat && chance(0.16)) { const a = any(0, 2 * Math.PI), far = any(0.3, 1), l = at ? Math.hypot(at[0], at[1]) + 1e-3 : 1; if (at && chance(0.35)) { e.toX = -at[0] / l; e.toY = -at[1] / l; } else { e.toX = Math.cos(a) * far; e.toY = Math.sin(a) * far; } }
            let x = e.toX, y = e.toY;
            if (this.handOn > 0.02 && at) { const dx = this.hand[0] - at[0], dy = this.hand[1] - at[1], l = Math.hypot(dx, dy), k = Math.min(l / 0.15, 1) / (l + 1e-3); x += (dx * k - x) * this.handOn; y += (dy * k - y) * this.handOn; }
            e.x = follow(e.x, x, dt, 0.08); e.y = follow(e.y, y, dt, 0.08); e.shut = Math.max(e.shut - dt / 0.35, 0);
            e.open = follow(e.open, e.wakes < awake || this.handOn > 0.5 || this.diving ? 1 : 0, dt, 0.18);
            this.eyes.data.set([e.x, e.y, e.open * (1 - Math.sin(Math.PI * e.shut) ** 2), 0.38 + 0.2 * this.bass], i * 4);
        });
        this.load(this.eyes);
        // The page, and while the camera falls the one inside the pupil too.
        // The page is as fine as the picture on screen needs (in steps of 30 rows, so dragging the window doesn't rebuild it every frame).
        this.ink.size(Math.round(Math.min(c.page_rows, Math.max(c.page_rows_min, Math.ceil((this.high || c.page_rows) * c.page_sharp / 30) * 30))));
        const dye = (v) => { const m = Math.max(...v, 0.1); return v.map((x) => 0.5 * x + 0.425 * x / m); };
        const uniforms = { uHalf: [16 / 9, 1], uPhotoPage: photo, uPx: 2 / this.ink.rows, uMorph: this.morph, uTimeNow: this.time, uSway: c.weed * (0.3 + 0.7 * this.live) + c.weed_mids * this.mids, uRings: this.rings.map((r) => r.at), uRingPower: this.rings.map((r) => r.power),
            uHand: [this.hand[0], this.hand[1], this.diving ? 0 : this.handOn], uBassNow: this.bass, uDrift: [0.030 * Math.sin(this.time * 0.11), 0.020 * Math.cos(this.time * 0.09)], uCrawlAt: this.crawl || 0, uCrawl: [c.crawl, c.crawl_rock, c.crawl_wriggle], uReact: [c.react_swell, c.react_hop, c.beat_hop, c.react_wriggle], uBeatNow: this.beatNow || 0, uFocus: [c.react_focus, c.focus_size, this.focus || 0, c.focus_gain], uArrive: 1, uPump: c.pump * (1 + c.drop_pump * this.blown), uBandsA: this.hits.slice(0, 4), uBandsB: this.hits.slice(4, 8), uBandsC: this.hits.slice(8, 12), uBandsD: this.hits.slice(12, 16), uInk: c.ink, uDye0: dye(tones[0].map((x) => x * 2.2)), uDye1: dye(palette[1]), uDye2: dye(palette[2]), uDye3: dye(palette[3]) };
        const textures = { uLids: this.lids.texture, uEyes: this.eyes.texture, uPicture: picture };
        this.ink.draw(this.page, this.ink.targets[0], uniforms, textures, true);
        // The page inside the pupil grows in as the camera falls to it.
        if (this.diving) { const k = this.dive, near = Math.min(Math.max((k * k * (3 - 2 * k) - 0.15) / 0.75, 0), 1); this.ink.draw(this.next, this.ink.targets[1], Object.assign({}, uniforms, { uArrive: c.dive_small + (1 - c.dive_small) * ease(near) }), textures); }
        return true;
    }
    uniforms(c) {
        const k = this.dive, b = this.hits, deep = k * k * (3 - 2 * k), mid = Math.sin(Math.PI * k), way = this.rollWay || 1;
        // The roll is whole turns by the end of a fall, and the page inside is turned a whole number of times as far against it, so the next page is met upright.
        const roll = 2 * Math.PI * Math.round(c.dive_turns) * way * deep;
        return { uBandPush: c.band_push, uPageRows: this.ink.rows, uZoom: c.zoom * (1 + c.breathe * Math.sin(2 * Math.PI * this.breath)), uDive: k * k * (3 - 2 * k), uFlowTime: this.flow, uSwayAmount: c.sway * (0.3 + 0.7 * (this.live || 0)) + c.sway_mids * this.mids, uTwist: this.twist + c.drop_twist * (this.blown + Math.sin(Math.PI * k)) + c.dive_twist * mid * way + 0.03 * Math.sin(2 * Math.PI * this.flow),
            uDiveTrip: [roll, -Math.round(c.dive_counter) * roll, c.dive_weave * mid * Math.sin(3 * Math.PI * k), c.dive_weave * mid * Math.sin(2 * Math.PI * k)], uDiveKick: c.dive_bass * this.bass * mid, uAnimeReal: c.anime_real,
            uRings: this.rings.map((r) => r.at), uRingPower: this.rings.map((r) => r.power), uRingPush: c.ring_push, uLamp: [this.lamp.x, this.lamp.y, this.lamp.from, this.lamp.to], uLampMix: ease(this.lamp.mix), uCrystalSize: c.crystal_size, uCrystalOut: [c.crystal_gone, c.crystal_fly], uBandsA: b.slice(0, 4), uBandsB: b.slice(4, 8), uBandsC: b.slice(8, 12), uBandsD: b.slice(12, 16) };
    }
    textures() { return { uPage: this.ink.targets[0].texture, uNext: this.ink.targets[1].texture, uLids: this.lids.texture }; }
}

// The Ink scene's liquid (D54): a fluid simulation, which is a set of small pictures redrawn many times a frame, each
// from the last (ink_sim.glsl). It needs pictures that hold fractions and signs (render-to-float); `ok` is false
// where the graphics chip has none, and the scene then shows the plain crystal over the picture.
class InkFluid {
    // `stageSource(n)`: the fluid's shader with stage n built in. One small program for each stage is built in the background
    // (the whole shader, `pass`, does every stage's work in every drawing on a laptop chip); until one is ready `pass` stands in.
    constructor(gl, pass, stageSource) {
        this.gl = gl; this.pass = pass; this.full = !!gl.getExtension('EXT_color_buffer_float');
        this.stages = stageSource ? [0, 1, 2, 3, 4, 5].map((stage) => new Pass(gl, stageSource(stage), true)) : [];
        this.ok = this.full || !!gl.getExtension('EXT_color_buffer_half_float');
        this.last = null; this.fresh = true; this.wells = []; this.next = 0; this.beats = 0; this.beat = null; this.kind = 0; this.dropped = false;
        this.path = 0; this.look = 0; this.from = 0; this.morph = 1; this.bar = null; this.bass = 0; this.mids = 0; this.turn = null; this.time = 0;
        this.mood = 0; this.was = 0; this.going = 1; this.moodBar = null; this.moveAt = 0; this.kick = 0;
        this.view = [0, 1, 0, 0]; this.viewWas = this.view; this.viewTo = this.view; this.viewing = 1; this.viewBar = null; this.way = 1; this.eye = 1; this.twirl = [0, 0, 0.2, 0]; this.rings = []; this.surge = 0;
    }
    make(width, height, exact, smooth) {
        const gl = this.gl, texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, exact ? gl.RGBA32F : gl.RGBA16F, width, height, 0, gl.RGBA, exact ? gl.FLOAT : gl.HALF_FLOAT, null);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        const framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.ok = false;
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        return { texture, framebuffer, width, height };
    }
    size(aspect, c) {
        const key = aspect.toFixed(3) + ' ' + c.flow_size + ' ' + c.ink_size;
        if (this.key === key) return;
        this.key = key; this.fresh = true;
        const gl = this.gl, tall = (w) => Math.max(Math.round(w / aspect), 16), pair = (w, exact, smooth) => [0, 1].map(() => this.make(w, tall(w), exact, smooth));
        for (const t of this.all || []) { gl.deleteTexture(t.texture); gl.deleteFramebuffer(t.framebuffer); }
        this.flow = pair(c.flow_size, false, true); this.press = pair(c.flow_size, false, true); this.div = this.make(c.flow_size, tall(c.flow_size), false, true);
        this.inks = pair(c.ink_size, false, true); this.paths = pair(Math.round(c.ink_size / 2), false, true);
        this.all = [...this.flow, ...this.press, this.div, ...this.inks, ...this.paths];
        if (!this.noise && this.ok) {
            this.noise = this.make(512, 512, false, true);
            this.run(7, this.noise, {}, {});
            gl.bindTexture(gl.TEXTURE_2D, this.noise.texture); gl.generateMipmap(gl.TEXTURE_2D);
            for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        }
    }
    run(stage, to, uniforms, textures) { const own = this.stages[stage]; (own && own.ready() ? own : this.pass).draw(to.framebuffer, to.width, to.height, Object.assign({ uStage: stage, uRes: [to.width, to.height] }, uniforms), textures); }
    // New ink, welling up for `sec` seconds. kind: which ink, 3 for clear oil.
    // form: 0 a drop, 1 a splatter, 2 a brush stroke (it moves as it paints), 3 a pool with lobes, 4 a ring, 5 a comb's lines
    // (it moves too), 6 a burst of spikes, 7 a string of beads, 8 a spiral. load: 1 thick ink, 0.4 a thin wash.
    well(x, y, reach, kind, sec, strength, form = 0, load = 1, wait = 0) {
        if (this.wells.length >= 5) return;
        const a = Math.random() * 2 * Math.PI, fast = form === 2 ? 0.16 + 0.22 * Math.random() : 0, own = 0.999 * Math.random();
        // (A comb is drawn along its own lines: the shader turns it by the same fraction.)
        const way = form === 5 ? own * 40 * 5.7 : a, pace = form === 5 ? 0.22 : fast;
        this.wells.push({ x, y, reach, kind, sec, strength, age: -wait, form: form + own, load, dx: Math.cos(way) * pace, dy: Math.sin(way) * pace, bend: form === 5 ? 0 : (Math.random() - 0.5) * 2.4 });
    }
    // One mark, picked by the shares in the mood's `marks`.
    mark(x, y, size, c, strong) {
        const m = c.moods[this.mood % c.moods.length].marks, r = Math.random, kind = this.kind = [0, 1, 0, 1, 2, 0, 2][Math.floor(r() * 7)], load = r() < 0.4 ? 1 : 0.35 + 0.5 * r();
        const names = Object.keys(m); let at = r() * names.reduce((t, n) => t + m[n], 0), name = names[0];
        for (const n of names) { name = n; if ((at -= m[n]) < 0) break; }
        if (name === 'drop') return this.well(x, y, size * (0.35 + 0.9 * r()), kind, strong ? 0.55 : 0.7 + r(), strong ? 1 : 0.5 + 0.4 * r(), 0, load);
        if (name === 'splatter') return this.well(x, y, size * (0.7 + 1.8 * r()), kind, 0.35, 1, 1, 1);
        if (name === 'stroke') return this.well(x, y, 0.010 + 0.045 * r() * r(), kind, 1.2 + 2.2 * r(), 1, 2, 0.6 + 0.4 * r());
        if (name === 'pool') return this.well(x, y, size * (1.0 + 1.1 * r()), kind, 1.6 + 1.2 * r(), 0.45, 3, 0.35 + 0.3 * r());
        if (name === 'ring') return this.well(x, y, size * (0.6 + 1.2 * r()), kind, 0.6, 0.9, 4, 0.6 + 0.4 * r());
        if (name === 'comb') return this.well(x, y, size * (0.7 + 0.7 * r()), kind, 1.3 + 0.9 * r(), 0.9, 5, 0.7 + 0.3 * r());
        if (name === 'burst') return this.well(x, y, size * (0.7 + 0.9 * r()), kind, 0.45, 1, 6, 0.8 + 0.2 * r());
        if (name === 'beads') return this.well(x, y, size * (0.7 + 0.8 * r()), kind, 0.5, 1, 7, 1);
        if (name === 'spiral') return this.well(x, y, size * (0.9 + 0.9 * r()), kind, 0.8, 1, 8, 0.8 + 0.2 * r());
        if (name === 'target') { for (let i = 0; i < 3; i++) this.well(x, y, size * 0.8, i === 1 ? 3 : (kind + i) % 3, 0.8, 0.8, 0, 1, i * 0.75); return; }      // drop on drop, each pushing the last out into a ring
        return this.well(x, y, size * (0.5 + 0.9 * r()), 3, 0.8 + 0.8 * r(), 0.7, [0, 3, 4][Math.floor(r() * 3)], 1);      // clear water
    }
    step(now, aspect, c, sound, scene, values, beatsPerBar) {
        if (now === this.last || !this.pass.ready()) return;      // one step a frame, however often the scene is drawn
        const dt = this.last === null || now < this.last ? 1 / 60 : Math.min(now - this.last, 1 / 24); this.last = now;
        this.size(aspect, c);
        if (!this.ok) return;
        const unit = (v) => Math.min(Math.max(v || 0, 0), 1), any = (a, b) => a + (b - a) * Math.random();
        this.bass = follow(this.bass, unit(sound.levels.bass), dt, 0.15); this.mids = follow(this.mids, unit(sound.levels.mids), dt, 0.4);
        const still = this.fresh ? 40 : 1;                        // the first time, let it run in before it is seen
        // The look changes every few bars.
        if (this.bar === null) this.bar = scene.bar;
        if (scene.bar - this.bar >= c.look_bars) { this.bar = scene.bar; this.from = this.look; this.look = (this.look + 1) % c.looks.length; this.morph = 0; }
        this.morph = Math.min(this.morph + dt / Math.max(c.look_sec, 0.1), 1);
        // So does its mood: which marks are made, and how the whole liquid moves.
        if (this.moodBar === null) { this.moodBar = scene.bar; this.mood = this.was = Math.floor(Math.random() * c.moods.length); }
        if (scene.bar - this.moodBar >= c.mood_bars) { this.moodBar = scene.bar; this.was = this.mood; this.mood = (this.mood + 1 + Math.floor(Math.random() * (c.moods.length - 1))) % c.moods.length; this.going = 0; this.way = -this.way; }      // (any other one, and the whirl turns round)
        this.going = Math.min(this.going + dt / Math.max(c.mood_sec, 0.1), 1);
        for (const r of this.rings) r.age += dt;
        // How loud it is, against how loud it has lately been: it swells and sinks slowly (surge_sec), never by the moment.
        this.surge = follow(this.surge, unit(0.65 * this.bass + 0.45 * this.mids), dt, c.surge_sec);
        this.kickTo = (this.kickTo || 0) * Math.exp(-dt / Math.max(c.kick_sec, 0.05)); this.kick = follow(this.kick, this.kickTo, dt, 0.07);
        this.moveAt = (this.moveAt + dt * (c.move_speed + c.mids_move * this.mids)) % 6283.1853;
        this.eye += (this.way - this.eye) * Math.min(dt / 1.5, 1);
        // So does the camera: it turns, leans and comes closer, each time from where it was.
        if (this.viewBar === null) this.viewBar = scene.bar;
        if (scene.bar - this.viewBar >= c.view_bars) {
            this.viewBar = scene.bar; this.viewWas = this.view; this.viewing = 0;
            const lean = c.view_lean * any(0.4, 1), a = any(0, 2 * Math.PI), flat = Math.random() < 0.25;
            this.viewTo = [(Math.random() < 0.5 ? -1 : 1) * any(0.2, 1) * c.view_turn_deg * Math.PI / 180, flat ? 1 : any(1.15, c.view_close), flat ? 0 : lean * Math.cos(a), flat ? 0 : lean * Math.sin(a)];
        }
        this.viewing = Math.min(this.viewing + dt / Math.max(c.view_sec, 0.5), 1);
        this.view = this.viewWas.map((v, i) => v + (this.viewTo[i] - v) * ease(this.viewing));
        // What wells up: now and then by itself, on the beat, and a great bloom on a drop.
        const spot = () => { const a = any(0, 2 * Math.PI), r = any(0.30, 0.62); return [aspect / 2 + Math.cos(a) * r * aspect * 0.75, 0.5 + Math.sin(a) * r * 0.75]; };
        const reach = () => c.drop_size[0] + (c.drop_size[1] - c.drop_size[0]) * Math.pow(Math.random(), 1.8);      // many small, a few great
        if (this.beat !== null && Math.floor(sound.beats.barPhase * beatsPerBar + 1e-6) !== this.beat) { this.kickTo = 0.4 + 0.6 * this.bass; this.rings.unshift({ age: 0, hard: 0.35 + 0.65 * this.bass }); this.rings.length = Math.min(this.rings.length, 2); const t = spot(); this.twirl = [t[0], t[1], any(0.10, 0.24), Math.random() < 0.5 ? -1 : 1]; }      // each beat shoves the whole liquid along
        this.next -= dt * (1 + c.bass_wells * this.bass);
        if (this.next <= 0) { this.next = c.well_sec * any(0.6, 1.4); this.mark(...spot(), reach(), c, false); }
        const beat = Math.floor(sound.beats.barPhase * beatsPerBar + 1e-6);
        if (this.beat !== null && beat !== this.beat && ++this.beats % Math.max(Math.round(c.beat_every), 1) === 0) this.mark(...spot(), reach() * (0.8 + 0.5 * this.bass), c, true);
        this.beat = beat;
        if (scene.burst > 0.5 && !this.dropped) { this.dropped = true; this.wells.length = Math.min(this.wells.length, 3); this.well(aspect / 2, 0.5, c.bloom, 3, 2.8, 0.45); this.well(aspect / 2 + any(-0.1, 0.1), 0.5 + any(-0.1, 0.1), c.bloom * 0.6, this.kind = (this.kind + 1) % 3, 3.2, 0.6); }
        else if (scene.burst < 0.2) this.dropped = false;
        const turn = scene.turn || 0, spin = this.turn === null ? 0 : Math.max(Math.min((turn - this.turn) / Math.max(dt, 1e-3), 4), -4); this.turn = turn;
        // While a drop's great bloom spreads the liquid goes no faster than it used to, or the picture would brighten at a stroke.
        this.calm = follow(this.calm || 0, unit(scene.burst) > 0.05 ? 1 : 0, dt, unit(scene.burst) > 0.05 ? 0.03 : 2.5);
        const full = c.pace_still + c.pace * this.surge + c.beat_pace * this.kick, pace = full + (Math.min(full, 0.9) - full) * this.calm;
        for (let i = 0; i < still; i++) this.advance(dt * pace, aspect, c, spin, Math.max(pace, 1));
        this.fresh = false;
    }
    // `rate`: how much faster than usual the liquid runs. New ink keeps its own time: were it to well up faster too, a whole
    // pool would open at a stroke and change the picture's brightness.
    advance(dt, aspect, c, spin, rate = 1) {
        const slow = dt / rate;
        this.time = (this.time + slow) % 3600;
        for (const w of this.wells) { w.age += slow; const co = Math.cos(w.bend * slow), si = Math.sin(w.bend * slow); [w.dx, w.dy] = [w.dx * co - w.dy * si, w.dx * si + w.dy * co]; w.x += w.dx * slow; w.y += w.dy * slow; }
        this.wells = this.wells.filter((w) => w.age < w.sec);
        // The crystal's own spring, always there, slowly changing ink; then the others.
        const drops = [[aspect / 2, 0.5, 0.15, c.crystal_well * Math.pow(Math.abs(Math.sin(this.time * Math.PI / c.crystal_well_sec)), 0.7)], ...this.wells.map((w) => [w.x, w.y, w.reach * (0.6 + 0.4 * Math.max(w.age, 0) / w.sec), w.strength * Math.sin(Math.PI * Math.sqrt(Math.max(w.age, 0) / w.sec))])];
        const kinds = [[0, 1, 3, 2, 1, 0, 3, 2][Math.floor(this.time / c.crystal_well_sec) % 8], ...this.wells.map((w) => w.kind)], forms = [0.3, ...this.wells.map((w) => w.form)], loads = [0.8, ...this.wells.map((w) => w.load)];
        for (const d of drops) d[3] /= rate;
        while (drops.length < 6) { drops.push([0, 0, 0.1, 0]); kinds.push(3); forms.push(0); loads.push(1); }
        const texel = (t) => [1 / t.width, 1 / t.height], noise = { uNoise: this.noise.texture };
        const common = { uAspect: aspect, uDt: dt, uTime: this.time, uDrop0: drops[0], uDrop1: drops[1], uDrop2: drops[2], uDrop3: drops[3], uDrop4: drops[4], uDrop5: drops[5], uKindA: kinds.slice(0, 3), uKindB: kinds.slice(3, 6), uFormA: forms.slice(0, 3), uFormB: forms.slice(3, 6), uLoadA: loads.slice(0, 3), uLoadB: loads.slice(3, 6),
            uDrag: c.drag, uStir: (c.stir + c.mids_stir * this.mids) * (1 + c.beat_stir * this.kick), uMove: [c.moods[this.was % c.moods.length].move, c.moods[this.mood % c.moods.length].move, ease(this.going)], uMoveAt: this.moveAt, uBeatRing: this.beatRings(c, c.ring_push * (1 - 0.6 * (this.calm || 0))), uEye: this.eye * (c.eye + c.bass_eye * this.bass * (1 - 0.6 * (this.calm || 0))), uTwirl: [this.twirl[0], this.twirl[1], this.twirl[2], this.twirl[3] * c.beat_twirl * this.kick], uCurl: c.curl, uSoap: c.soap, uWell: c.well, uSpin: spin * c.spin, uMiddle: 0.5, uSharp: c.sharp, uFade: c.fade, uFresh: this.fresh && this.time <= dt * 1.5 ? 1 : 0, uTexel: texel(this.div) };
        const go = (stage, pair, more, textures) => { this.run(stage, pair[1], Object.assign({}, common, more), Object.assign({}, noise, textures)); pair.reverse(); };
        if (this.freshStart !== this.key) { this.freshStart = this.key; common.uFresh = 1; }
        go(0, this.flow, {}, { uFlowIn: this.flow[0].texture, uInkIn: this.inks[0].texture });
        this.run(1, this.div, common, Object.assign({ uFlowIn: this.flow[0].texture }, noise));
        for (let i = 0; i < c.press_steps; i++) go(2, this.press, {}, { uPress: this.press[0].texture, uDiv: this.div.texture });
        go(3, this.flow, {}, { uFlowIn: this.flow[0].texture, uPress: this.press[0].texture });
        go(4, this.inks, { uTexel: texel(this.inks[0]) }, { uInkIn: this.inks[0].texture, uFlowIn: this.flow[0].texture });
        const was = this.path; this.path = (this.path + dt / Math.max(c.path_sec, 0.5)) % 1;
        go(5, this.paths, { uTexel: texel(this.paths[0]), uLetGo: [this.path < was ? 1 : 0, was < 0.5 && this.path >= 0.5 ? 1 : 0] }, { uPathIn: this.paths[0].texture, uFlowIn: this.flow[0].texture });
    }
    // The two last beats' rings: how far out, how strong (it fades as it runs).
    beatRings(c, size) { return [0, 1].flatMap((i) => { const r = this.rings[i]; return r ? [0.06 + c.ring_speed * r.age, size * r.hard * Math.min(r.age / 0.05, 1) * Math.max(1 - r.age / c.ring_sec, 0)] : [0, 0]; }); }
    textures() { return this.key ? { uInkIn: this.inks[0].texture, uPathIn: this.paths[0].texture, uNoise: this.noise.texture } : {}; }
    uniforms(c, palette) {
        const a = c.looks[this.from % c.looks.length], b = c.looks[this.look % c.looks.length], k = ease(this.morph), mix = (x, y) => x + (y - x) * k;
        const both = (x, y) => { const p = hexColor(x), q = hexColor(y); return p.map((v, i) => mix(v, q[i])); }, own = (v, i) => v.map((x, j) => x + (palette[i][j] - x) * c.palette);
        return { uInkTexel: this.key ? [1 / this.inks[0].width, 1 / this.inks[0].height] : [0.001, 0.001], uPathMix: 1 - Math.abs(2 * this.path - 1) < 0 ? 0 : 0.5 + 0.5 * Math.cos(2 * Math.PI * this.path),
            uInk0: own(both(a.inks[0], b.inks[0]), 1), uInk1: own(both(a.inks[1], b.inks[1]), 2), uInk2: own(both(a.inks[2], b.inks[2]), 3), uUnder: both(a.under, b.under),
            uLook: [mix(a.feather, b.feather), mix(a.marble, b.marble), mix(a.glitter, b.glitter), 0], uGloss: c.gloss, uWash: c.wash, uDetail: c.detail, uCrystalSize: c.crystal_size, uCrystalInk: c.crystal_ink, uBeatRing: this.beatRings(c, c.ring_bend), uView: [this.view[0] + 0.10 * Math.sin(this.moveAt * 0.5), this.view[1], this.view[2], this.view[3]] };
    }
}

// Carves the Door to Narnia scene's doors (door_paint.glsl), a new one for every world: a little each frame, while no door
// can be seen. `size` pixels a side. Until the first is done, or where it can't, the painted one in door_art.js stands in.
class DoorPainter {
    constructor(gl, pass, size) {
        this.gl = gl; this.pass = pass; this.id = null; this.at = 0; this.done = false;
        const full = !!gl.getExtension('EXT_color_buffer_float'); this.ok = full || !!gl.getExtension('EXT_color_buffer_half_float');
        const make = (n, format, type, smooth) => {
            const texture = gl.createTexture(), framebuffer = gl.createFramebuffer();
            gl.bindTexture(gl.TEXTURE_2D, texture); gl.texImage2D(gl.TEXTURE_2D, 0, format, n, n, 0, gl.RGBA, type, null);
            for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
            gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
            if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.ok = false;
            return { texture, framebuffer, n };
        };
        this.cut = make(size, full ? gl.RGBA32F : gl.RGBA16F, full ? gl.FLOAT : gl.HALF_FLOAT, false);
        this.face = make(size, gl.RGBA8, gl.UNSIGNED_BYTE, true); this.fit = make(size / 2, gl.RGBA8, gl.UNSIGNED_BYTE, true);
    }
    style(id) { return id % 6; }
    // One of the 36 tiles it takes, for world `id`'s door.
    step(id) {
        if (!this.ok || !this.pass.ready()) return;
        if (id !== this.id) { this.id = id; this.at = 0; this.done = false; }
        if (this.done) return;
        const gl = this.gl, k = this.at++, what = k < 16 ? 0 : k < 32 ? 1 : 2, to = [this.cut, this.face, this.fit][what], tile = to.n / (what === 2 ? 2 : 4), across = to.n / tile, i = k - 16 * what;
        const blend = gl.isEnabled(gl.BLEND); if (blend) gl.disable(gl.BLEND);
        gl.enable(gl.SCISSOR_TEST); gl.scissor((i % across) * tile, Math.floor(i / across) * tile, tile, tile);
        this.pass.draw(to.framebuffer, to.n, to.n, { uRes: [to.n, to.n], uWhat: what, uStyle: this.style(id), uSeed: (id * 7.31) % 97 + 1 }, what ? { uCut: this.cut.texture } : {});
        gl.disable(gl.SCISSOR_TEST); if (blend) gl.enable(gl.BLEND);
        if (this.at < 36) return;
        for (const t of [this.face, this.fit]) { gl.bindTexture(gl.TEXTURE_2D, t.texture); gl.generateMipmap(gl.TEXTURE_2D); }
        this.done = true;
    }
}

// The Door to Narnia scene's doors as rendered in Blender (pictures/door_0.js to door_5.js, made by tools/blender/door_leaf.py):
// each is fetched a world ahead and kept, as pictures on the graphics chip, for this door and the next only. Until one
// is here, or where it can't be, the carved one above stands in.
class DoorShelf {
    constructor(gl, set = { store: 'QRTZ_DOORS', file: 'pictures/door_', parts: [['light', 'uDoorLit'], ['face', 'uDoor'], ['fit', 'uFit']] }) { this.gl = gl; this.set = set; this.have = {}; this.jobs = []; this.ok = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= (set.need || 2048) && typeof createImageBitmap === 'function'; }
    // Ask for these designs; let go of the others.
    want(list) {
        if (!this.ok) return;
        for (const k of Object.keys(this.have)) if (!list.some((w) => String(w) === k)) { const d = this.have[k]; d.gone = true; for (const t of Object.values(d.textures)) this.gl.deleteTexture(t); delete this.have[k]; }
        for (const k of list) if (!this.have[k]) this.fetch(k);
    }
    fetch(k) {
        const d = this.have[k] = { textures: {}, left: this.set.parts.length }, fail = () => { d.failed = true; if (!this.told) console.warn('pictures did not load: ' + this.set.file + k); this.told = true; };
        const load = (art) => {
            if (!art) return fail();
            for (const [name, uniform, repeat] of this.set.parts) {
                // Unpacked away from the drawing: from a file's bytes the browser does it on another thread. (From an <img> it
                // does it right here, and the movement stops for a fifth of a second at every new world; that is the fallback.)
                const how = { imageOrientation: 'flipY', colorSpaceConversion: 'none' }, done = (bitmap) => { if (!d.gone) this.jobs.push({ d, uniform, bitmap, repeat, row: 0 }); else bitmap.close(); };
                const plain = () => { const image = new Image(); image.onload = () => createImageBitmap(image, how).then(done, fail); image.onerror = fail; image.src = art[name]; };
                fetch(art[name]).then((r) => r.blob()).then((blob) => createImageBitmap(blob, how)).then(done, plain);
            }
        };
        const store = () => window[this.set.store] && window[this.set.store][k];
        if (store()) return load(store());
        const tag = document.createElement('script');
        tag.onload = () => load(store()); tag.onerror = fail; tag.src = this.set.file + k + '.js'; document.head.appendChild(tag);
    }
    // A strip of one picture a frame goes to the graphics chip, so a large one never holds a frame up.
    step() {
        const job = this.jobs[0], gl = this.gl;
        if (!job) return;
        const { d, uniform, bitmap, repeat } = job, w = bitmap.width, h = bitmap.height, rows = Math.min(256, h - job.row);
        if (d.gone) { bitmap.close(); this.jobs.shift(); return; }
        gl.activeTexture(gl.TEXTURE0);
        if (!job.texture) {
            job.texture = d.textures[uniform] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, job.texture); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
            for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        }
        gl.bindTexture(gl.TEXTURE_2D, job.texture);
        if (rows > 0) { gl.pixelStorei(gl.UNPACK_SKIP_ROWS, job.row); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, job.row, w, rows, gl.RGBA, gl.UNSIGNED_BYTE, bitmap); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); job.row += rows; return; }
        gl.generateMipmap(gl.TEXTURE_2D); bitmap.close(); this.jobs.shift(); d.left--;
    }
    get(k) { const d = this.have[k]; return d && d.left === 0 ? d.textures : null; }
    settled(k) { const d = this.have[k]; return !this.ok || !!d && (d.left === 0 || !!d.failed); }      // here, or not coming
}

// The Drip scene's paint (D42): a thick liquid on a carved wall (drip_sim.glsl), a few steps a frame. It keeps how thick the
// paint lies, how much crosses from each place to the next, and its colour; here is what pours, when, and the walls' turns.
class PaintWall {
    constructor(gl, pass) {
        this.gl = gl; this.pass = pass; this.ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
        this.last = null; this.beat = null; this.flow = 0; this.kick = 0; this.run = 0; this.lean = 0; this.leanAt = 0; this.time = 0; this.sheet = 0; this.dropped = false;
        this.bass = 0; this.mids = 0; this.viewAt = Math.random() * 100; this.push = 0; this.at = 0; this.to = 0; this.mix = 0; this.bar = null; this.fresh = true; this.eyeAt = Math.random() * 100;
        const flat = (r, g, b) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); return t; };
        this.plain = { uWallShape: flat(128, 128, 30), uWallLight: flat(200, 150, 200), uStudio: flat(90, 92, 100) };      // until the pictures are in: a flat wall
        this.shelf = new DoorShelf(gl, { store: 'QRTZ_DRIP', file: 'pictures/drip_', parts: [['light', 'uWallLight'], ['shape', 'uWallShape']] });
        this.studio = new DoorShelf(gl, { store: 'QRTZ_DRIP', file: 'pictures/drip_', parts: [['light', 'uStudio']] });
    }
    size(aspect, c) {
        const key = aspect.toFixed(3) + ' ' + c.sim_tall;
        if (this.key === key) return;
        this.key = key; this.fresh = true;
        const gl = this.gl, h = Math.max(Math.round(c.sim_tall), 90), w = Math.max(Math.round(h * aspect), 16);
        for (const t of this.all || []) { gl.deleteTexture(t.texture); gl.deleteFramebuffer(t.framebuffer); }
        const make = () => {
            const texture = gl.createTexture(), framebuffer = gl.createFramebuffer();
            gl.bindTexture(gl.TEXTURE_2D, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
            for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
            gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
            if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.ok = false;
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
            return { texture, framebuffer, width: w, height: h };
        };
        this.paint = [make(), make()]; this.dye = [make(), make()]; this.flux = make(); this.all = [...this.paint, ...this.dye, this.flux];
    }
    wallTextures(c) {
        const a = this.shelf.get(c.walls[this.at % c.walls.length]) || this.plain, b = this.mix > 0 ? this.shelf.get(c.walls[this.to % c.walls.length]) || a : a, st = this.studio.get('studio') || this.plain;
        return { uWallShapeA: a.uWallShape, uWallLightA: a.uWallLight, uWallShapeB: b.uWallShape, uWallLightB: b.uWallLight, uStudio: st.uStudio };
    }
    step(now, aspect, c, sound, scene, palette, textures, pictured, beatsPerBar) {
        if (now === this.last || !this.pass.ready()) return;
        const dt = this.last === null || now < this.last ? 1 / 60 : Math.min(now - this.last, 1 / 24), away = this.last !== null && now - this.last > 5; this.last = now;
        this.size(aspect, c); if (!this.ok) return;
        const n = c.walls.length; this.shelf.want([c.walls[this.at % n], c.walls[(this.at + 1) % n]]); this.shelf.step(); this.studio.want(['studio']); this.studio.step();
        this.time += dt; this.bass = follow(this.bass, sound.levels.bass, dt, 0.12); this.mids = follow(this.mids, sound.levels.mids, dt, 0.35);
        const beat = Math.floor(sound.beats.barPhase * beatsPerBar + 1e-6), hit = this.beat !== null && beat !== this.beat; this.beat = beat;
        if (hit) { this.kickTo = 0.4 + 0.6 * this.bass; }
        this.kickTo = (this.kickTo || 0) * Math.exp(-dt / Math.max(c.kick_sec, 0.05)); this.kick = follow(this.kick, this.kickTo, dt, 0.07); this.push = follow(this.push, this.bass * 0.5 + this.kick * 0.5, dt, 0.10);
        // It leans one way and the other, as far as the mids are loud.
        this.leanAt += dt * 2 * Math.PI / Math.max(c.lean_sec, 0.5) * (0.4 + this.mids); this.lean = c.lean * (0.25 + this.mids) * Math.sin(this.leanAt);
        this.viewAt += dt * 2 * Math.PI / Math.max(c.view_sec, 1) * (0.5 + this.mids);
        this.flow = follow(this.flow, this.bass, dt, 0.5); this.eyeAt += dt * 2 * Math.PI / Math.max(c.eye_sec, 1) * (0.6 + 0.8 * this.mids);
        // A drop, or a wall's turn: a pouring over everything. The wall changes under it.
        const drop = (scene.burst || 0) > 0.5; if (drop && !this.dropped) this.sheet = c.sheet_sec; this.dropped = drop;
        if (this.bar === null || away) this.bar = scene.bar;
        if (scene.bar - this.bar >= c.wall_bars && this.mix === 0 && n > 1 && this.shelf.get(c.walls[(this.at + 1) % n])) { this.bar = scene.bar; this.to = this.at + 1; this.mix = 1e-4; this.sheet = c.sheet_sec; }
        if (this.mix > 0) { this.mix += dt / Math.max(c.wall_sec, 0.1); if (this.mix >= 1) { this.at = this.to % n; this.mix = 0; } }
        // The first time, let it run in before it is seen.
        const still = this.fresh ? 70 : 1;
        this.fresh = false;
        const steps = Math.max(Math.round(c.sim_steps), 1), x = {};
        this.view = [c.view_pan * Math.sin(this.viewAt * 0.7), c.view_pan * 0.5 * Math.sin(this.viewAt * 0.43 + 1), 1 + (c.view_close - 1) * (0.5 + 0.5 * Math.sin(this.viewAt * 0.31)) + c.bass_view * this.push, c.view_lean * Math.sin(this.viewAt * 0.23 + 2)];
        for (let k = 0; k < still; k++) for (let i = 0; i < steps; i++) {
            const one = dt * 60 / steps, sheet = this.sheet > 0 ? c.sheet * one / 60 / Math.max(c.sheet_sec, 0.1) : 0; this.sheet -= dt / steps;
            x.uPourRow = [c.pour_gap, c.pour_wide[0], c.pour_wide[1], c.pour_share]; x.uPourBrim = [c.brim, c.brim_reach, c.brim_hold, c.hold_down]; x.uPourNow = [c.pour * (c.pour_still + (1 - c.pour_still) * this.flow + c.beat_pour * this.kick) * one / 10, c.pour_sec]; for (let j = 0; j < 3; j++) x['uPourInk' + j] = palette[j + 1];
            const u = Object.assign({ uPaintTexel: [1 / this.flux.width, 1 / this.flux.height], uPaintAspect: aspect, uWallMix: this.mixed(), uPaintStep: one, uPaintRun: c.run * (0.35 + c.bass_run * this.bass + c.beat_run * this.kick), uPaintLean: this.lean, uPaintLevel: c.level_out, uPaintPool: [c.pool, 1 / (Math.max(c.deep, 0.01) * Math.max(c.pool_lean, 0.05)), c.pool_deep, c.pool_back], uPaintFill: [c.pool_fill, c.pool_drain, i === steps - 1 ? dt : 0], uPaintHold: c.hold, uPaintCoat: c.coat, uPaintDry: c.dry, uPaintSoak: c.soak, uPaintSheet: sheet, uPaintTime: this.time, uPourKeep: c.pour_keep, uPourPicture: c.picture * pictured * 0.8, uPaintGem: c.crystal_size, uDripView: this.view }, x);
            const t = Object.assign({}, textures, this.wallTextures(c), { uPaint: this.paint[0].texture, uPaintDye: this.dye[0].texture, uPaintFlux: this.dye[0].texture }), draw = (stage, to) => this.pass.draw(to.framebuffer, to.width, to.height, Object.assign(u, { uStage: stage, uRes: [to.width, to.height] }), t);
            draw(0, this.flux); t.uPaintFlux = this.flux.texture; draw(1, this.paint[1]); draw(2, this.dye[1]); this.paint.reverse(); this.dye.reverse();
        }
    }
    mixed() { const m = Math.min(this.mix, 1); return m * m * (3 - 2 * m); }
    uniforms(c) {
        return { uPaintTexel: [1 / this.flux.width, 1 / this.flux.height], uWallMix: this.mixed(), uDripView: this.view, uDripEye: [c.eye_step * Math.sin(this.eyeAt), c.eye_step * 0.6 * Math.sin(this.eyeAt * 0.73 + 1.3)], uDripDeep: c.deep, uDripLamp: [1.0 * Math.sin(this.eyeAt * 0.61 + 2), 0.15 + 0.42 * Math.sin(this.eyeAt * 0.37), c.lamp_near], uDripThick: c.thick, uDripGloss: c.gloss, uDripPaint: [c.bright, c.rich, c.relief], uDripFilm: c.film, uDripBody: c.body, uDripStone: hexColor(c.stone).map((v) => v * v),
                 uDripKey: hexColor(c.lamp), uDripFill: hexColor(c.fill), uDripRoom: hexColor(c.room), uPaintGem: c.crystal_size, uDripWet: c.crystal_wet };
    }
    textures(c) { return Object.assign(this.wallTextures(c), { uPaint: this.paint[0].texture, uPaintDye: this.dye[0].texture }); }
}

// The Particles scene's points (D29): a small texture holds each point's offset from its place
// in the picture and its speed (particle_sim.glsl steps it), and the points are drawn from it
// (particle_points.glsl). Needs render-to-float textures; `ok` is false where the graphics chip
// has none, and the scene then shows the plain crystal over the picture.
class ParticleCloud {
    constructor(gl, cfg, C) {
        this.gl = gl; this.cfg = cfg;
        this.ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
        if (!this.ok) return;
        this.columns = Math.max(Math.round(cfg.columns), 16); this.rows = Math.max(Math.round(this.columns * 9 / 16), 9);
        this.state = [0, 1].map(() => {
            const texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, this.columns, this.rows, 0, gl.RGBA, gl.HALF_FLOAT, null);
            for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
            const framebuffer = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
            if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.ok = false;
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
            return { texture, framebuffer };
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (!this.ok) return;
        this.flip = 0;
        this.simPass = new Pass(gl, C.PARTICLE_SIM);
        this.program = gl.createProgram();
        for (const [kind, source] of [[gl.VERTEX_SHADER, C.PARTICLE_VERTEX], [gl.FRAGMENT_SHADER, C.PARTICLE_FRAGMENT]]) {
            const shader = gl.createShader(kind);
            gl.shaderSource(shader, source); gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(shader));
            gl.attachShader(this.program, shader);
        }
        gl.linkProgram(this.program);
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(this.program));
        this.vertices = gl.createVertexArray();   // empty: the points need no data, only their number
    }
    // One step of the points, pushed by the touch points and blown by the music's wind.
    // music: { bass, mids, drop }, each 0 to 1; picture: the picture's texture.
    step(dt, time, touch, aspect, music, picture) {
        const c = this.cfg, from = this.state[this.flip], to = this.state[1 - this.flip];
        const level = (v) => Math.min(Math.max(v || 0, 0), 1), step = Math.min(Math.max(dt, 0), 0.1);
        const want = c.wind_rest + c.wind_bass * level(music.bass) + c.wind_drop * level(music.drop);
        this.gust = follow(this.gust || 0, want, step, want > (this.gust || 0) ? c.wind_rise_sec : c.wind_fall_sec);
        const breeze = time * 6.2831853 / Math.max(c.breeze_turn_sec, 1);
        this.simPass.draw(to.framebuffer, this.columns, this.rows, {
            uRes: [this.columns, this.rows], uTouch0: touch.uniform(0), uTouch1: touch.uniform(1), uTouch2: touch.uniform(2), uTouch3: touch.uniform(3),
            uAspect: aspect, uDt: Math.min(Math.max(dt, 0), 1 / 30), uTime: time, uRadius: c.radius, uForce: c.force, uSpring: c.spring,
            uDrag: c.drag, uSwirl: c.swirl, uReach: c.reach, uFlow: c.flow, uFlowScale: c.flow_scale, uFray: c.fray,
            uGust: this.gust, uLoose: c.loose, uWind: c.wind, uCurl: Math.min(c.curl + c.curl_mids * level(music.mids), 1),
            uWindDir: [Math.cos(breeze), 0.6 * Math.sin(breeze) + 0.4], uFuzz: c.fuzz, uEdgeFirst: c.edge_first, uSlack: c.slack, uBlast: c.blast,
        }, { sIn0: from.texture, uPicture: picture });
        this.flip = 1 - this.flip;
    }
    // The points, coloured from `picture`, as a cloud seen by a slowly turning camera at `time`
    // seconds. Returns the texture they were drawn into: light added up per pixel, alpha how
    // much of the ground the points cover. It holds more than 8 bits a colour, because a
    // soft point adds very little light to each pixel it touches.
    draw(width, height, picture, time) {
        const gl = this.gl, c = this.cfg;
        if (!this.out || this.out.width !== width || this.out.height !== height) {
            if (this.out) { gl.deleteTexture(this.out.texture); gl.deleteFramebuffer(this.out.framebuffer); }
            const texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
            for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
            const framebuffer = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
            this.out = { texture, framebuffer, width, height };
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.out.framebuffer);
        gl.viewport(0, 0, width, height);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(this.program);
        const at = (name) => gl.getUniformLocation(this.program, name);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.state[this.flip].texture); gl.uniform1i(at('uState'), 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, picture); gl.uniform1i(at('uPicture'), 1);
        const gust = this.gust || 0, tall = height / 1080, rad = Math.PI / 180, turn = time * 2 * Math.PI / Math.max(c.sway_sec, 1);
        gl.uniform2f(at('uGrid'), this.columns, this.rows);
        gl.uniform2f(at('uRes'), width, height);
        gl.uniform1f(at('uAspect'), width / Math.max(height, 1));
        gl.uniform1f(at('uPointPx'), Math.max(width / this.columns, height / this.rows) * c.point_size);
        gl.uniform1f(at('uSpeckPx'), Math.max(c.speck_px * tall, 1));
        gl.uniform1f(at('uMaxPx'), Math.max(c.max_px * tall, 2));
        // In a hard gust or a drop nearly every point is a speck: each is fainter then, so the picture does not brighten.
        gl.uniform1f(at('uGlow'), c.glow / (1 + c.gust_dim * Math.max(gust - 0.3, 0)));
        const cut = this.cut || c.cut;   // the Demo sets it for the open picture (particles.keep)
        gl.uniform2f(at('uCut'), cut[0], cut[1]);
        gl.uniform1f(at('uSpeedDim'), c.streak_dim * c.trail_sec * height / Math.max(c.speck_px * tall, 1));
        // The bass deepens the relief: the picture breathes toward the viewer with the music.
        gl.uniform1f(at('uRelief'), c.relief * (1 + c.relief_gust * Math.min(gust, 1.5)));
        gl.uniform1f(at('uThick'), c.thick);
        gl.uniform1f(at('uShimmer'), c.shimmer);
        gl.uniform1f(at('uFly'), c.fly);
        gl.uniform2f(at('uTurn'), c.sway_deg[0] * rad * Math.sin(turn), c.sway_deg[1] * rad * Math.sin(turn * 0.73 + 1));
        gl.uniform1f(at('uCamera'), c.camera);
        gl.uniform1f(at('uZoom'), c.zoom);
        gl.uniform1f(at('uBlur'), c.focus_blur);
        gl.uniform1f(at('uTime'), time);
        gl.uniform1f(at('uStars'), c.stars);
        gl.uniform1f(at('uStarLight'), c.star_light);
        gl.uniform1f(at('uFloor'), c.speck_floor);
        gl.bindVertexArray(this.vertices);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.drawArrays(gl.POINTS, 0, this.columns * this.rows);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
        return this.out.texture;
    }
}

// The Layers crystal's land (crystal_topo.glsl): which form it holds, the morph into the next
// one, and where the wave of gaps and the slabs' slide are.
// (mountain, crater and peaks: the first build's names, kept so an older settings file still works.)
const LAND_NUMBERS = { range: 0, valley: 1, volcano: 2, massif: 3, canyon: 4, islands: 5, atoll: 6, spires: 7, peaks: 0, crater: 2, mountain: 3 };
// The mood (D36): one number for the kind of music, 0 (slow and loose) to 1 (fast and hard), from
// the tempo and how hard the music hits, followed over bars. Anything can read `value`, or
// `between([at0, at1])` for a setting given as a pair. `hold(name)` pins it to a band by hand;
// `hold(null)` lets it follow the music again.
class Mood {
    constructor(cfg) {
        this.cfg = cfg; this.value = 0.5; this.band = cfg.bands[0].name; this.bpm = 0; this.started = false;
        this.held = cfg.bands.some((b) => b.name === cfg.mode) ? cfg.mode : null;
    }
    hold(name) { this.held = this.cfg.bands.some((b) => b.name === name) ? name : null; return this.held || 'auto'; }
    bandAt(bpm) { return this.cfg.bands.find((b) => bpm < b.max_bpm) || this.cfg.bands[this.cfg.bands.length - 1]; }
    // dt: seconds; bpm: the tempo; energy: how hard the music is hitting, 0 to 1.
    update(dt, bpm, energy) {
        const c = this.cfg, step = Math.min(dt, MAX_STEP_SEC), hit = Math.min(Math.max(energy || 0, 0), 1);
        let target, sec;
        if (this.held) {
            const band = c.bands.find((b) => b.name === this.held);
            this.band = band.name; target = band.mood; sec = c.hold_follow_sec;
        } else {
            // A fast tempo with little going on is felt at half time.
            const felt = bpm >= c.half_time_bpm && hit < c.half_time_energy ? bpm / 2 : bpm;
            // The band's name changes only once the tempo is clearly past its edge.
            const low = this.bandAt(felt - c.band_margin_bpm).name, high = this.bandAt(felt + c.band_margin_bpm).name;
            if (!this.started || (this.band !== low && this.band !== high)) this.band = this.bandAt(felt).name;
            const tempo = Math.min(Math.max((felt - c.slow_bpm) / Math.max(c.fast_bpm - c.slow_bpm, 1), 0), 1);
            target = Math.min(Math.max(tempo * (1 - c.energy_weight) + hit * c.energy_weight, 0), 1);
            sec = c.follow_bars * SETTINGS.beats_per_bar * 60 / Math.max(bpm, 30);
        }
        this.value = this.started ? follow(this.value, target, step, sec) : target;
        this.started = true; this.bpm = bpm;
        return this.value;
    }
    between(pair) { return pair[0] + (pair[1] - pair[0]) * this.value; }
}

class Terrain {
    constructor(cfg) { this.cfg = cfg; this.at = 0; this.morph = null; this.held = 0; this.wave = 0; this.slide = 0; this.tide = 0; this.lastPhase = null;
                       this.order = []; this.mood = 0.5; this.pace = 1; this.spread = 0; this.seen = null; }
    // The next land after `last`: any other, likelier the nearer its sharpness is to the mood
    // (D36), so slow music gets the round lands and hard music the sharp ones.
    pick(last) {
        const all = this.cfg.lands.filter((name) => name in LAND_NUMBERS);
        const lands = all.length > 1 ? all.filter((name) => name !== last) : all;
        if (!lands.length) return 'range';
        const sharp = this.cfg.sharpness || {}, spread = Math.max(SETTINGS.mood.land_spread, 0.05);
        const weights = lands.map((name) => { const far = ((name in sharp ? sharp[name] : 0.5) - this.mood) / spread; return Math.exp(-far * far) + 1e-4; });
        let at = Math.random() * weights.reduce((sum, w) => sum + w, 0);
        for (let i = 0; i < lands.length; i++) { at -= weights[i]; if (at <= 0) return lands[i]; }
        return lands[lands.length - 1];
    }
    // The land at a place in the order it shows them; the order grows as it goes.
    land(index) {
        while (this.order.length <= index) this.order.push(this.pick(this.order[this.order.length - 1]));
        return LAND_NUMBERS[this.order[index]] || 0;
    }
    // dt: seconds; bpm and barPhase: the tempo; mids: 0 to 1; mood: 0 to 1; pace: times its holds and morphs.
    // now: the clock, seconds: when the Layers crystal has been away the map starts small again.
    update(dt, bpm, barPhase, mids, mood = 0.5, pace = 1, now = null) {
        this.mood = mood; this.pace = pace;
        const c = this.cfg, bars = dt * bpm / 60 / SETTINGS.beats_per_bar;
        if (now !== null) { if (this.seen !== null && now - this.seen > 0.5) this.spread = 0; this.seen = now; }
        this.spread = Math.min(this.spread + bars / Math.max(c.spread_bars, 0.05), 1);
        const newBar = this.lastPhase !== null && this.lastPhase - barPhase > 0.5;
        this.lastPhase = barPhase;
        this.wave = (this.wave + bars * c.wave_per_bar) % 1;
        this.tide = (this.tide + bars / Math.max(c.tide_bars, 0.25)) % 1;
        this.slide = follow(this.slide, c.slide_rest + c.slide_mids * Math.min(Math.max(mids, 0), 1), dt, 0.4);
        if (this.morph !== null) {
            this.morph += bars / Math.max(c.morph_bars * pace, 0.05);
            if (this.morph >= 1) { this.at++; this.morph = null; this.held = 0; }
        } else {
            this.held += bars;
            if (newBar && this.held >= c.hold_bars * pace) {
                // The land it morphs into is picked now, by the mood as it is now.
                this.land(this.at); this.order.length = this.at + 1;
                this.morph = 0;
            }
        }
    }
    uniforms() {
        return { uLandA: this.land(this.at), uLandB: this.land(this.at + 1), uMorph: this.morph === null ? 0 : ease(Math.min(this.morph, 1)),
                 uWave: this.wave, uSlide: this.slide,
                 // The sea rises and falls a little, so every slab's outline grows and shrinks.
                 uSea: Math.min(Math.max(this.cfg.sea + this.cfg.tide * Math.sin(2 * Math.PI * this.tide), 0), 0.9) };
    }
}

// The Cymatics scene's numbers (D27): which standing pattern the plate shows, from the music's
// strongest pitch, and how tall it stands, from the bass.
// The Sound terrain scene's land (D20): an image with a row for each moment of music and a column
// for each place across the land. The land slides toward the viewer; whenever it has slid a row's
// worth, the row that has just come into view at the far edge is written from the sound as it is
// now: the bass lifts broad mountains, the mids ridges, the treble fine crags, each along slow
// wandering lines so the ranges are never the same. Quiet music writes flat rows.
class SoundLand {
    constructor(gl, cfg) {
        this.gl = gl; this.cfg = cfg; this.rows = 256; this.columns = Math.min(Math.max(Math.round(cfg.columns), 8), 512);
        this.scroll = 0; this.written = null; this.levels = { bass: 0, mids: 0, treble: 0 };
        this.row = new Uint8Array(this.columns * 4);
        this.texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.columns, this.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(this.columns * this.rows * 4));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    }
    // A smooth random line: 0 to 1, the same for the same place.
    static wander(x, y) {
        const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
        const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
        const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
        return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    }
    update(dt, levels, burst) {
        const c = this.cfg, gl = this.gl;
        for (const band of ['bass', 'mids', 'treble']) this.levels[band] = follow(this.levels[band], Math.min(Math.max(levels[band] || 0, 0), 1), dt, c.smooth_sec);
        this.scroll += dt * c.speed;
        // The row now at the far edge, counted from the start; every row passed since the last frame is written.
        const edge = Math.floor((this.scroll + c.far) * c.history_rows);
        if (this.written === null) this.written = edge - 1;
        if (edge - this.written > this.rows) this.written = edge - this.rows;
        if (edge === this.written) return;
        const flipped = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        const l = this.levels, lift = (v, full) => Math.pow(Math.min(Math.max(v / Math.max(full, 0.01), 0), 1.2), c.power);
        for (let r = this.written + 1; r <= edge; r++) {
            for (let i = 0; i < this.columns; i++) {
                const x = i / (this.columns - 1), y = r / c.history_rows;
                // (Dec 18, 2026, richer land) A valley winds through the middle, which the camera follows; the country
                // changes slowly from rolling hills to sharp ridges to flat-topped mesas, and is stepped in places.
                const W = SoundLand.wander, smooth = (a, b, v) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
                const path = 0.5 + c.valley_wander * (W(y * 0.13, 3.5) - 0.5), valley = smooth(c.valley_wide * 0.15, c.valley_wide, Math.abs(x - path));
                const form = W(y * 0.08, 9.5), sharp = smooth(0.3, 0.55, form), mesa = smooth(0.62, 0.8, form) * c.mesa;
                const rolling = W(x * 3 + 5, y * 0.35), ridged = Math.pow(1 - Math.abs(2 * W(x * 4 + 5, y * 0.5) - 1), 2);
                const crags = Math.pow(1 - Math.abs(2 * W(x * 26 + 77, y * 2.2) - 1), 1.5);
                let h = c.gain * (c.bass * lift(l.bass, c.full.bass) * (rolling + (ridged * 1.15 - rolling) * sharp * c.ridges) * (0.2 + 0.8 * valley)
                                  + c.mids * lift(l.mids, c.full.mids) * W(x * 9 + 31, y * 0.9) * (0.4 + 0.6 * valley)
                                  + c.treble * lift(l.treble, c.full.treble) * crags);
                h = h + (smooth(0.22, 0.4, h) * 0.6 + 0.12 * h - h) * mesa;            // mesas: flat tops over steep sides
                h += c.rest * W(x * 5 + 11, y * 0.6) * (0.3 + 0.7 * valley);          // low dunes, so quiet music is not dead flat
                h += c.drop_wall * (burst || 0) * valley;                             // a drop raises a wall, with the valley as its gate
                const v = Math.round(Math.min(Math.max(h, 0), 1) * 255);
                const stepped = Math.round(smooth(0.45, 0.7, W(y * 0.11 + 40, 2.5)) * 255);
                this.row[i * 4] = v; this.row[i * 4 + 1] = stepped; this.row[i * 4 + 2] = v; this.row[i * 4 + 3] = 255;
            }
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, ((r % this.rows) + this.rows) % this.rows, this.columns, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.row);
        }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipped);
        this.written = edge;
    }
}
class Cymatics {
    constructor(cfg) {
        this.cfg = cfg; this.pitch = 0.3; this.height = cfg.height; this.held = 0; this.melt = 1;
        this.a = this.pattern(this.pitch); this.b = this.a;
    }
    // A pitch from 0 (lo_hz) to 1 (hi_hz) as a pattern: an even number of petals, and rings.
    pattern(pitch) {
        const c = this.cfg, x = Math.min(Math.max(pitch, 0), 1);
        return { petals: 2 * Math.round((c.petals[0] + (c.petals[1] - c.petals[0]) * x) / 2), rings: Math.round(c.rings[0] + (c.rings[1] - c.rings[0]) * x) };
    }
    // bins: the spectrum in decibels, hzPerBin wide each (null before any sound); bars: this
    // frame's length in bars; newBar: a bar starts now; bass: 0 to 1.
    update(dt, bins, hzPerBin, bars, newBar, bass) {
        const c = this.cfg;
        if (bins && hzPerBin > 0) {
            const lo = Math.max(Math.round(c.lo_hz / hzPerBin), 1), hi = Math.min(Math.round(c.hi_hz / hzPerBin), bins.length - 1);
            let best = -Infinity, at = lo, loudest = -Infinity;
            for (let i = lo; i <= hi; i++) {
                const score = bins[i] + c.tilt_db * Math.log2(i / lo);
                if (score > best) { best = score; at = i; }
                if (bins[i] > loudest) loudest = bins[i];
            }
            // Silence keeps the last pitch.
            if (loudest > -70) this.pitch = follow(this.pitch, Math.log2(at / lo) / Math.log2(Math.max(hi / lo, 2)), dt, c.pitch_sec);
        }
        this.height = follow(this.height, c.height + c.bass_height * Math.min(Math.max(bass, 0), 1), dt, c.height_sec);
        this.held += bars;
        if (this.melt < 1) {
            this.melt = Math.min(this.melt + bars / Math.max(c.melt_bars, 1e-3), 1);
            if (this.melt >= 1) this.a = this.b;
        } else if (newBar && this.held >= c.hold_bars) {
            const next = this.pattern(this.pitch);
            if (next.petals !== this.a.petals || next.rings !== this.a.rings) { this.b = next; this.melt = 0; this.held = 0; }
        }
    }
    uniforms() {
        const c = this.cfg;
        return { uPetalsA: this.a.petals, uRingsA: this.a.rings, uPetalsB: this.b.petals, uRingsB: this.b.rings, uMelt: ease(Math.min(this.melt, 1)),
                 uHeight: this.height, uRelief: c.relief, uSand: c.sand, uBend: c.bend, uCrystalShow: c.crystal, uInner: c.inner, uInnerSand: c.inner_sand, uInnerPlate: c.inner_plate, uTurnRate: c.turn_rate, uBrightness: c.brightness,
                 uTravel: c.travel || 0, uSwirl: (c.swirl_deg || 0) * Math.PI / 180, uSwirlRate: c.swirl_rate || 0 };
    }
}

// The show that runs by itself (D18, settings.json "night"): from the clock and the silence it
// says what should be on now: { part, idle, scene ('auto' or a name), palette, intensity }. It
// only decides; the panel applies it, the way an operator's clicks would.
function clockMinutes(text) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(text)); return m ? (+m[1] * 60 + +m[2]) % 1440 : 0; }
class NightShow {
    constructor(cfg) { this.cfg = cfg; this.on = false; this.setOn(!!cfg.on, Date.now()); }
    setOn(on, nowMs) {
        this.on = !!on; this.startedMs = nowMs; this.partIndex = -1; this.turns = { palette: 0, scene: 0 }; this.turnMs = { palette: nowMs, scene: nowMs };
        this.idle = false; this.heardMs = 0; this.lastMs = nowMs;
        return this.on;
    }
    // The night's length on the clock, first part to `ends`, in minutes.
    get span() { const c = this.cfg; return ((clockMinutes(c.ends) - clockMinutes(c.parts[0].from) + 1440) % 1440) || 1440; }
    // How many of the schedule's minutes pass in one real minute (1, or more in a test night).
    get speed() { return this.cfg.test_minutes > 0 ? this.span / this.cfg.test_minutes : 1; }
    // Minutes since the first part began.
    minute(nowMs) {
        const c = this.cfg;
        if (c.test_minutes > 0) return ((nowMs - this.startedMs) / 60000 / c.test_minutes % 1) * this.span;
        const d = new Date(nowMs);
        return (d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 - clockMinutes(c.parts[0].from) + 1440) % 1440;
    }
    // nowMs: the clock, in milliseconds; silentSec: how long no sound has come in.
    update(nowMs, silentSec) {
        if (!this.on) return null;
        const c = this.cfg, first = clockMinutes(c.parts[0].from), minute = this.minute(nowMs);
        let index = 0;
        c.parts.forEach((p, i) => { if ((clockMinutes(p.from) - first + 1440) % 1440 <= minute) index = i; });
        if (index !== this.partIndex) { this.partIndex = index; this.turns = { palette: 0, scene: 0 }; this.turnMs = { palette: nowMs, scene: nowMs }; }
        const part = c.parts[index];
        const turn = (kind, everyMin) => {
            if (everyMin > 0 && nowMs - this.turnMs[kind] >= everyMin * 60000 / this.speed) { this.turns[kind]++; this.turnMs[kind] = nowMs; }
            return this.turns[kind];
        };
        const pick = (list, n) => list[n % list.length];
        const palette = pick(part.palettes, turn('palette', part.palette_every_min));
        const scene = Array.isArray(part.scenes) ? pick(part.scenes, turn('scene', part.scene_every_min)) : 'auto';
        // Idle after idle_after_sec of silence; back once sound has lasted wake_sec.
        const step = Math.max(nowMs - this.lastMs, 0); this.lastMs = nowMs;
        this.heardMs = silentSec > 0 ? 0 : this.heardMs + step;
        if (!this.idle && silentSec >= c.idle_after_sec) this.idle = true;
        else if (this.idle && this.heardMs >= c.wake_sec * 1000) this.idle = false;
        const pace = { pictureBars: part.picture_every_bars || 0, shapeSec: part.shape_change_sec || 0 };
        if (this.idle) return Object.assign(pace, { part: part.name, idle: true, scene: c.idle.scene, palette: c.idle.palette, intensity: c.idle.intensity });
        return Object.assign(pace, { part: part.name, idle: false, scene, palette, intensity: part.intensity });
    }
}

// The Particle ball crystal (D30): a dim glass sphere, then points on its surface drawn on top
// (particle_ball.glsl). The points come from their number alone, so it needs no float textures.
const BALL_FIGURES = ['ball', 'ring', 'cube', 'galaxy', 'star', 'hourglass', 'knot', 'helix', 'saturn', 'wave', 'twins', 'cage', 'tornado', 'daisy', 'tulip', 'lily', 'rose', 'lotus', 'dandelion', 'fern', 'tree', 'mushroom', 'cactus'];   // their numbers in particle_ball.glsl
class ParticleBall {
    constructor(gl, cfg, C) {
        this.gl = gl; this.cfg = cfg;
        this.body = new Pass(gl, C.BALL_BODY);
        this.program = gl.createProgram();
        // (Dec 23, 2026) The points' shader is the slowest of all to build (five seconds of the page's start-up, alone),
        // so the page no longer waits for it: it is built in the background, and until it is ready (pointsReady) the
        // Particle ball shows its glass body without the points.
        this.pointShaders = [];
        for (const [kind, source] of [[gl.VERTEX_SHADER, C.BALL_VERTEX], [gl.FRAGMENT_SHADER, C.BALL_FRAGMENT]]) {
            const shader = gl.createShader(kind);
            gl.shaderSource(shader, source); gl.compileShader(shader);
            gl.attachShader(this.program, shader); this.pointShaders.push(shader);
        }
        gl.linkProgram(this.program);
        this.parallel = gl.getExtension('KHR_parallel_shader_compile');
        this.built = false; this.failed = false;
        this.vertices = gl.createVertexArray();
        this.locations = {};
        this.shapeA = 0; this.shapeB = 0; this.shapeMix = 0; this.shapeBars = 0; this.changing = false; this.lastBurst = 0;
        // Model figures (Dec 18, 2026): points scattered over real 3D models, from models/ball_points.js. They are
        // figures 100 and up, in the order the file lists them; with no file there are none, and the drawn figures go on.
        this.modelNames = Object.keys((typeof window !== 'undefined' && window.QRTZ_POINTS) || {});
        this.modelTextures = {};
    }
    // Is the points' shader built? Never waits where the graphics driver can say (KHR_parallel_shader_compile).
    // A shader that failed says so once, in the console, and the ball keeps its glass body alone.
    pointsReady() {
        if (this.built) return true;
        if (this.failed) return false;
        const gl = this.gl;
        if (this.parallel && !gl.getProgramParameter(this.program, this.parallel.COMPLETION_STATUS_KHR)) return false;
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            this.failed = true;
            console.error('particle ball shader: ' + this.pointShaders.map((shader) => gl.getShaderInfoLog(shader) || '').join(' ') + ' ' + gl.getProgramInfoLog(this.program));
            return false;
        }
        return this.built = true;
    }
    // A figure's number from its name: a drawn figure (BALL_FIGURES), a model figure (100 and up), or -1.
    figureNumber(name) {
        const drawn = BALL_FIGURES.indexOf(name), model = this.modelNames.indexOf(name);
        return model >= 0 ? 100 + model : drawn;
    }
    // A model figure's points as a 256 by 256 picture of numbers the points shader reads; null if they can't be read.
    pointsTexture(index) {
        if (index in this.modelTextures) return this.modelTextures[index];
        const gl = this.gl, packed = window.QRTZ_POINTS[this.modelNames[index]];
        let texture = null;
        try {
            const bytes = Uint8Array.from(atob(packed.xyz), (ch) => ch.charCodeAt(0)), whole = new Int16Array(bytes.buffer);
            const values = new Float32Array(256 * 256 * 4);
            for (let i = 0; i < 256 * 256; i++) for (let k = 0; k < 3; k++) values[i * 4 + k] = (whole[i * 3 + k] || 0) / 32767;
            texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 256, 256, 0, gl.RGBA, gl.FLOAT, values);
            for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        } catch (e) { console.warn('particle ball model points:', e); texture = null; }
        return (this.modelTextures[index] = texture);
    }
    // The figure the points form (the cfg's `shapes`): it holds, then changes to another one.
    // bars: bars since the last frame; mood: 0 calm to 1 hard; burst: the drop, 1 falling to 0.
    step(bars, mood, burst) {
        const c = this.cfg, all = BALL_FIGURES, list = (c.shapes || ['ball']).map((n) => this.figureNumber(n)).filter((n) => n >= 0);
        if (!list.length) list.push(0);
        const next = () => { const others = list.filter((n) => n !== this.shapeA); return others.length ? others[Math.floor(Math.random() * others.length)] : this.shapeA; };
        const dropped = burst > 0.5 && this.lastBurst <= 0.5;
        this.lastBurst = burst;
        this.shapeBars += bars;
        if (this.changing) {
            this.shapeMix = Math.min(this.shapeBars / Math.max(c.shape_morph_bars, 0.01), 1);
            if (this.shapeMix >= 1) { this.shapeA = this.shapeB; this.shapeMix = 0; this.changing = false; this.shapeBars = 0; }
        } else if (this.shapeBars >= c.shape_bars[0] + (c.shape_bars[1] - c.shape_bars[0]) * mood || (dropped && c.shape_on_drop) || !list.includes(this.shapeA)) {
            this.shapeB = next(); this.changing = this.shapeB !== this.shapeA; this.shapeBars = 0;
        }
    }
    // The figure's motion with the music. step: seconds since the last frame; bass, mids: 0 to 1.
    live(step, bass, mids) {
        const c = this.cfg, unit = (v) => Math.min(Math.max(v || 0, 0), 1);
        this.pulse = follow(this.pulse || 0, unit(bass), step, c.pulse_sec);
        this.wring = follow(this.wring || 0, unit(mids), step, c.twist_sec);
    }
    // The ball into `target` (the gem's image). u: radius, offsetX, cameraDistance, lens, ior,
    // refraction, angle, tilt, time, toSphere (1 while the crystal changes shape: plain glass,
    // no points). touch: the touch points; picture: what the glass bends.
    draw(target, width, height, u, touch, picture) {
        const gl = this.gl, c = this.cfg, toSphere = Math.min(Math.max(u.toSphere, 0), 1);
        this.body.draw(target.framebuffer, width, height, {
            uRes: [width, height], uRadius: u.radius, uOffsetX: u.offsetX, uCameraDistance: u.cameraDistance, uLens: u.lens,
            uIor: u.ior, uRefraction: u.refraction, uGlass: c.glass + (1 - c.glass) * toSphere, uShade: c.shade + (1 - c.shade) * toSphere,
            uRim: c.rim * (1 - toSphere), uHalo: c.halo * (1 - toSphere), uHaloWidth: c.halo_width, uShine: c.shine * (1 - toSphere),
            uAngle: u.angle, uTilt: u.tilt, uTime: u.time, uBare: c.bare, uBareScale: c.bare_scale, uCreep: c.creep,
            uBareGlass: c.bare_glass + (1 - c.bare_glass) * toSphere, uBareShine: c.bare_shine * (1 - toSphere), uBody: c.body * (1 - toSphere),
            uSphere: c.sphere + (1 - c.sphere) * toSphere,      // the plain glass ball only while the crystal changes shape
        }, { uPicture: picture });
        if (toSphere >= 1 || !this.pointsReady()) return;
        gl.useProgram(this.program);
        const set = (name, ...v) => {
            if (!(name in this.locations)) this.locations[name] = gl.getUniformLocation(this.program, name);
            const at = this.locations[name];
            if (at !== null) gl['uniform' + v.length + 'f'](at, ...v);
        };
        const count = Math.max(Math.round(c.points), 1);
        set('uCount', count); set('uAspect', width / Math.max(height, 1)); set('uHeightPx', height);
        set('uPointSize', c.point_size); set('uAngle', u.angle); set('uTilt', u.tilt); set('uTime', u.time);
        set('uShapeA', this.shapeA); set('uShapeB', this.shapeB); set('uShapeMix', this.shapeMix); set('uLoose', c.loose);
        set('uPulse', c.pulse * (this.pulse || 0)); set('uWring', c.twist * (this.wring || 0)); set('uRipple', c.ripple);
        set('uRippleWaves', c.ripple_waves); set('uRippleSpeed', c.ripple_speed); set('uMorphTurn', c.morph_turn);
        set('uShow', 1 - toSphere); set('uBack', c.back); set('uBright', c.bright); set('uTint', c.picture_color);
        // A model figure's points, for the figure held and the one it is changing to (the picture stands in where neither is a model).
        [['uPointsA', 1, this.shapeA], ['uPointsB', 2, this.shapeB]].forEach(([name, unit, shape]) => {
            const points = shape >= 100 ? this.pointsTexture(shape - 100) : null;
            gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, points || picture);
            if (!(name in this.locations)) this.locations[name] = gl.getUniformLocation(this.program, name);
            if (this.locations[name] !== null) gl.uniform1i(this.locations[name], unit);
        });
        set('uModelSize', c.model_size);
        set('uFormColor', c.form_color || 0); set('uGrowUp', c.grow || 0);
        [1, 2, 3].forEach((n) => set('uPal' + n, ...((u.palette && u.palette[n]) || [1, 1, 1])));
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, picture);
        if (!('uPicture' in this.locations)) this.locations.uPicture = gl.getUniformLocation(this.program, 'uPicture');
        if (this.locations.uPicture !== null) gl.uniform1i(this.locations.uPicture, 0);
        set('uRadius', u.radius); set('uOffsetX', u.offsetX); set('uCameraDistance', u.cameraDistance); set('uLens', u.lens);
        for (let i = 0; i < 4; i++) set('uTouch' + i, ...touch.uniform(i));
        set('uTouchRadius', c.touch_radius); set('uLift', c.lift); set('uPush', c.push); set('uSwirl', c.swirl); set('uSwirlSpeed', c.swirl_speed);
        set('uClump', c.clump); set('uClumpScale', c.clump_scale); set('uBare', c.bare); set('uBareScale', c.bare_scale); set('uCreep', c.creep);
        set('uSparkle', u.sparkle || 0); set('uShiver', c.shiver); set('uExplode', u.explode || 0); set('uBurst', c.burst);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);   // the points add their light
        gl.bindVertexArray(this.vertices);
        gl.drawArrays(gl.POINTS, 0, count);
        gl.bindVertexArray(null);
        gl.disable(gl.BLEND);
    }
}

// Fibre optics as real strands (Dec 28, 2026; fibre_spray_vertex.glsl, fibre_spray.glsl, fibre_back.glsl): hundreds of
// ribbons and points that the graphics chip draws, where the first build worked every strand out for every pixel. Its
// shaders are built in the background; until they are ready (ready()), or if one can't be built on this chip, the scene
// draws the first build's tree instead.
class FibreSpray {
    // `own`: another scene's points drawn the same way (the Garden's plants): its vertex and fragment shaders, points only.
    constructor(gl, C, own) {
        this.gl = gl;
        const cutAs = (source, name) => source.replace('#version 300 es', '#version 300 es\n#define ' + name);
        this.parallel = gl.getExtension('KHR_parallel_shader_compile');
        if (own) { this.tips = this.build(own.vertex, own.fragment); this.parts = [this.tips]; }
        else {
            this.strands = this.build(C.FIBRE_SPRAY_VERTEX, C.FIBRE_SPRAY);
            this.tips = this.build(cutAs(C.FIBRE_SPRAY_VERTEX, 'TIPS'), cutAs(C.FIBRE_SPRAY, 'TIPS'));
            this.parts = [this.strands, this.tips];
        }
        this.back = new Pass(gl, C.FIBRE_BACK, true);
        this.crystal = new Pass(gl, cutAs(C.FIBRE_BACK, 'CRYSTAL'), true);
        this.vertices = gl.createVertexArray();
        this.maxPoint = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
    }
    build(vertex, fragment) {
        const gl = this.gl, program = gl.createProgram(), shaders = [];
        for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
            const shader = gl.createShader(kind);
            gl.shaderSource(shader, source); gl.compileShader(shader);
            gl.attachShader(program, shader); shaders.push(shader);
        }
        gl.linkProgram(program);
        return { program, shaders, built: false, failed: false, locations: {} };
    }
    // Is this part's shader built? Never waits where the graphics driver can say; one that failed says so once.
    builtPart(part) {
        if (part.built) return true;
        if (part.failed) return false;
        const gl = this.gl;
        if (this.parallel && !gl.getProgramParameter(part.program, this.parallel.COMPLETION_STATUS_KHR)) return false;
        if (!gl.getProgramParameter(part.program, gl.LINK_STATUS)) {
            part.failed = true;
            console.error('fibre optics shader: ' + part.shaders.map((shader) => gl.getShaderInfoLog(shader) || '').join(' ') + ' ' + gl.getProgramInfoLog(part.program));
            return false;
        }
        return part.built = true;
    }
    ready() { return this.parts.every((part) => this.builtPart(part)) && this.back.ready() && this.crystal.ready(); }
    // The strands' light is added up in a picture of its own that can hold more than white (half-float numbers), so the
    // back pass can bring it into range softly (fibre_back.glsl, toned). Null where the graphics chip can't draw into one.
    lightTarget(width, height) {
        const gl = this.gl;
        if (this.floats === undefined) this.floats = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
        if (!this.floats) return null;
        if (this.light && this.light.width === width && this.light.height === height) return this.light;
        if (this.light) { gl.deleteFramebuffer(this.light.framebuffer); gl.deleteTexture(this.light.texture); }
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        const framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            gl.deleteFramebuffer(framebuffer); gl.deleteTexture(texture); this.floats = false; this.light = null;
            return null;
        }
        return this.light = { texture, framebuffer, width, height };
    }
    // The strands and tips on one side of the crystal (front 0: behind it, 1: in front), added onto whatever is bound.
    lights(front, u, textures) {
        const gl = this.gl;
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindVertexArray(this.vertices);
        for (const part of this.parts) {
            gl.useProgram(part.program);
            const at = (name) => { if (!(name in part.locations)) part.locations[name] = gl.getUniformLocation(part.program, name); return part.locations[name]; };
            for (const name in u) {
                const where = at(name), value = u[name];
                if (where === null) continue;
                if (Array.isArray(value)) (value.length === 2 ? gl.uniform2fv : value.length === 4 ? gl.uniform4fv : gl.uniform3fv).call(gl, where, value);
                else gl.uniform1f(where, value);
            }
            if (at('uFront') !== null) gl.uniform1f(at('uFront'), front);
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textures.uPicture);
            if (at('uPicture') !== null) gl.uniform1i(at('uPicture'), 0);
            if (part === this.tips) gl.drawArrays(gl.POINTS, 0, u.uPoints !== undefined ? u.uPoints : u.uCount + u.uMotes);
            else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * u.uSegs, u.uCount);
        }
        gl.bindVertexArray(null);
        gl.disable(gl.BLEND);
    }
    // The picture behind with the light of the strands behind the crystal, then the crystal over it with the light of the
    // ones in front. Without a light picture (lightTarget) the strands are added straight on, as the first cut of this did.
    draw(fb, width, height, u, textures) {
        const gl = this.gl, was = gl.isEnabled(gl.BLEND), light = this.lightTarget(width, height);
        if (was) gl.disable(gl.BLEND);
        const tone = u.uTone || [1, 1, 0];
        const gather = (front) => {
            gl.bindFramebuffer(gl.FRAMEBUFFER, light.framebuffer); gl.viewport(0, 0, width, height);
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
            this.lights(front, u, textures);
        };
        const lit = Object.assign({}, textures, { uLight: light ? light.texture : textures.uPicture });
        const toned = Object.assign({}, u, { uTone: [light ? 1 : 0, tone[1], tone[2]] });
        if (light) gather(0);
        this.back.draw(fb, width, height, toned, lit);
        if (!light) this.lights(0, u, textures);
        if (light) gather(1);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);       // the crystal over what is behind it
        this.crystal.draw(fb, width, height, toned, lit);
        gl.disable(gl.BLEND);
        if (!light) this.lights(1, u, textures);
        if (was) gl.enable(gl.BLEND);
    }
}

// touch_out (D28): where a hand, or the music standing in for one, pushes the picture. Four
// points, each { x, y, speed, strength } with x and y from 0 to 1 (y up): 0 is the hand (the
// pointer on the picture; a camera's or a LiDAR's hand writes the same point later), 1 to 3 are
// the sound's. `mode` picks who pushes: 'hand', 'sound', 'both' or 'off' (nobody). Whoever writes them, the
// picture only sees the points.
const TOUCH_MODES = ['hand', 'sound', 'both', 'off'];   // off: nothing pushes the picture, not even the pointer
class TouchField {
    constructor(cfg) {
        this.cfg = cfg;
        this.mode = TOUCH_MODES.includes(cfg.mode) ? cfg.mode : 'both';
        this.points = [0, 1, 2, 3].map(() => ({ x: 0.5, y: 0.5, speed: 0, strength: 0 }));
        this.hand = null;      // the pointer now: { x, y, held (seconds on the picture), moved (picture heights since the last frame) }, or null off the picture
        this.dropLeft = 0;     // seconds left of a drop's push
        this.sweep = 0;        // the sweep's phase, in bars
        // Installation mode (D32): with nobody there, point 0 drifts on its own.
        this.install = SETTINGS.installation; this.installOn = !!this.install.on;
        this.away = 0;         // seconds since the hand last moved
        this.owner = 'hand';   // who places point 0 now: 'hand' or 'drift'
        this.wander = Math.random() * 100;   // the drift's own clock, seconds
        // The picture itself is stirred by ripples: rings that leave where the hand (or the music) was
        // and spread. Each { x, y, age (seconds), power }; at most 6, the oldest gives way.
        this.ripples = [];
        this.rippleRun = 0;    // picture heights the hand has moved since its last ring
        this.rippleWait = 0;   // seconds since the last ring
        this.kickUp = false;   // the roaming point's kick is up (so each kick sends one ring)
    }
    setInstallation(on) { this.installOn = !!on; this.away = 0; if (!this.handOn) this.hand = null; return this.installOn; }
    // 'off', or who the picture follows in installation mode: 'visitor' or 'drifting'.
    get installState() { return !this.installOn ? 'off' : this.owner === 'drift' ? 'drifting' : 'visitor'; }
    setMode(mode) { if (TOUCH_MODES.includes(mode)) this.mode = mode; if (!this.handOn) this.hand = null; return this.mode; }
    // Whether a hand counts at all: only with Push on Hand or Both, or in installation mode. Otherwise no scene ever sees the pointer.
    get handOn() { return this.mode === 'hand' || this.mode === 'both' || this.installOn; }
    // The pointer is at x, y (0 to 1, y up) on a picture `aspect` wide for 1 high.
    handAt(x, y, aspect) {
        if (!this.handOn) { this.hand = null; return; }
        const was = this.hand;
        const moved = was ? Math.hypot((x - was.x) * aspect, y - was.y) : 0;
        this.hand = { x, y, held: was ? was.held : 0, moved: (was ? was.moved : 0) + moved };
    }
    handGone() { this.hand = null; }
    get active() { return this.ripples.length > 0; }
    // A new ring from x, y. With six already spreading, the oldest gives way.
    ring(x, y, power) {
        if (power <= 0.01) return;
        if (this.ripples.length >= 6) this.ripples.shift();
        this.ripples.push({ x, y, age: 0, power: Math.min(power, 2) });
        this.rippleWait = 0;
    }
    // Ripple i for the shader: x, y, age, and its strength faded smoothly to nothing over its life.
    ripple(i) {
        const r = this.ripples[i];
        if (!r) return [0.5, 0.5, 0, 0];
        const left = Math.max(1 - r.age / Math.max(this.cfg.ripple_life_sec, 0.05), 0);
        return [r.x, r.y, r.age, r.power * left * left];
    }
    // One frame: the levels are the sound's, 0 to 1; barPhase 0 to 1 through the bar.
    update(dt, bpm, barPhase, bass, mids, drop, beatsPerBar) {
        const c = this.cfg, s = c.sound, step = Math.min(dt, MAX_STEP_SEC);
        const targets = [0, 0, 0, 0];
        const inst = this.install, handOn = this.handOn, soundOn = this.mode === 'sound' || this.mode === 'both';
        // Installation: nobody has moved for idle_sec, so the drift wants point 0; a movement gives it back.
        this.away = this.hand && this.hand.moved > 0 ? 0 : this.away + step;
        const wants = this.installOn && this.away >= inst.idle_sec ? 'drift' : 'hand';
        this.wander += step;
        // 0, the hand: it counts once it has stayed hold_sec, and pushes harder the faster it moves.
        const h = this.hand, hand = this.points[0];
        if (this.owner === 'drift') {
            if (h) { h.moved = 0; h.held += step; }
            const turn = this.wander / Math.max(inst.drift_period_sec, 1) * 2 * Math.PI;
            hand.x = 0.5 + Math.sin(turn) * inst.drift_span / 2; hand.y = 0.5 + Math.sin(turn * 1.7 + 1) * inst.drift_span / 2;
            hand.speed = 0;
            targets[0] = inst.drift_strength;
            if (this.rippleWait >= inst.drift_ring_sec) this.ring(hand.x, hand.y, inst.drift_strength);
        } else if (h) {
            const speed = step > 0 ? h.moved / step : 0;
            // A ring leaves the hand each time it has moved `ripple_every` picture heights (and when it first counts).
            if (handOn && h.held >= c.hold_sec) {
                const first = h.held - step < c.hold_sec;
                this.rippleRun += h.moved;
                if (first || (this.rippleRun >= c.ripple_every && this.rippleWait >= c.ripple_gap_sec)) {
                    this.ring(h.x, h.y, first ? c.hand_rest : c.hand_rest + (1 - c.hand_rest) * Math.min(speed / Math.max(c.hand_speed, 1e-3), 1));
                    this.rippleRun = 0;
                }
            }
            h.moved = 0; h.held += step;
            hand.speed = follow(hand.speed, speed, step, 0.1);
            hand.x = h.x; hand.y = h.y;
            if (handOn && h.held >= c.hold_sec) targets[0] = Math.min(c.hand_rest + (1 - c.hand_rest) * hand.speed / Math.max(c.hand_speed, 1e-3), 1);
        } else hand.speed = 0;
        if (soundOn) {
            // 1: roams the whole picture on a long looping path that never quite repeats, pushing
            // on the kicks (it used to circle the middle once a bar, which read as a ring around the crystal).
            this.roam = (this.roam || 0) + step * bpm / 60 / beatsPerBar / Math.max(s.roam_bars, 0.25);
            const roamer = this.points[1], turn = this.roam * 2 * Math.PI;
            roamer.x = 0.5 + Math.sin(turn) * s.roam_span / 2; roamer.y = 0.5 + Math.sin(turn * 1.618 + 1) * s.roam_span / 2;
            targets[1] = Math.min(s.kick_base * Math.min(bass * 4, 1) + s.kick_strength * bass, 1);
            // Each kick sends one ring from where the roaming point is.
            if (!this.kickUp && targets[1] > 0.5) { this.kickUp = true; this.ring(roamer.x, roamer.y, targets[1]); }
            else if (this.kickUp && targets[1] < 0.3) this.kickUp = false;
            // 2: sweeps side to side with the mids.
            this.sweep += step * bpm / 60 / beatsPerBar / Math.max(s.sweep_bars, 0.25);
            const sweep = this.points[2];
            sweep.x = 0.5 + Math.sin(this.sweep * 2 * Math.PI) * s.sweep_span / 2; sweep.y = 0.5 + Math.sin(this.sweep * 4 * Math.PI) * 0.12;
            targets[2] = Math.min(s.sweep_mids * mids, 1);
            // 3: a drop pushes out from the middle and fades.
            if (drop && this.dropLeft <= 0) this.ring(0.5, 0.5, s.drop_strength);
            if (drop) this.dropLeft = s.drop_sec;
            this.dropLeft = Math.max(this.dropLeft - step, 0);
            this.points[3].x = 0.5; this.points[3].y = 0.5;
            targets[3] = s.drop_strength * this.dropLeft / Math.max(s.drop_sec, 1e-3);
        } else this.dropLeft = 0;
        // The rings spread and fade.
        this.rippleWait += step;
        for (const r of this.ripples) r.age += step;
        this.ripples = this.ripples.filter((r) => r.age < c.ripple_life_sec);
        // Every push rises and settles smoothly: motion, never a jump.
        // Point 0 changes hands only once its push has faded, so the picture never jumps.
        const handing = wants !== this.owner;
        if (handing) {
            targets[0] = 0;
            if (hand.strength < 0.01) { this.owner = wants; hand.strength = 0; }
        }
        this.points.forEach((p, i) => {
            const fast = i === 0 && handing;
            p.strength = smoothStep(p.strength, targets[i], step, c.attack_sec, fast ? inst.handover_sec : c.release_sec);
        });
    }
    uniform(i) { const p = this.points[i]; return [p.x, p.y, p.strength]; }
}

class Demo {
    // options.program: make this a Preview of another Demo (the operator panel's Preview
    // monitor). It shares that Demo's sound (one analysis), takes its beats from it rather than
    // claiming them from the beat tracker, which hands each beat out once, and shows
    // `fixedScene` instead of letting the scene brain pick.
    constructor(canvas, options = {}) {
        this.canvas = canvas;
        this.program = options.program || null;
        this.ownDropUntil = -1;      // a drop of its own is up until then (tryDrop)
        this.fixedScene = null;
        this.paused = false;      // a paused Demo draws nothing (Preview with nothing staged)
        this.beatCount = 0;       // beats this Demo has taken, for a Preview to follow
        this.seenBeats = 0;
        const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
        // If the graphics chip drops the picture, the page starts again by itself (lostContext, below).
        canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lostContext(); });
        if (!gl) throw new Error('This browser has no WebGL 2, which the demo needs.');
        this.gl = gl;
        const S = window.QRTZ_SHADERS;
        const quad = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        this.picturePass = new Pass(gl, S.PICTURE);
        this.copyPass = new Pass(gl, S.COPY);
        this.photoPass = new Pass(gl, S.PHOTO);
        this.photoMotion = new PhotoMotion();
        this.gemPass = new Pass(gl, S.GEM, true);            // built in the background (see Pass)
        // While the crystal is in pieces, a table of them (17 by 17 numbers: each one's place and size) is drawn first, and the picture
        // reads it: without it every pixel worked out every piece, which was most of a frame on a laptop chip during a drop
        // (measured Dec 28, 2026). It needs a picture that holds fractions; where the graphics chip has none, the old way runs.
        const cutAs = (define) => new Pass(gl, S.SHATTER.replace('#version 300 es', '#version 300 es\n#define ' + define));
        this.shardTable = null;
        if (gl.getExtension('EXT_color_buffer_float')) {
            const texture = gl.createTexture(), framebuffer = gl.createFramebuffer();
            gl.bindTexture(gl.TEXTURE_2D, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 17, 17, 0, gl.RGBA, gl.FLOAT, null);
            for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.NEAREST);
            for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
            gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
            if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) this.shardTable = { texture, framebuffer };
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }
        this.tablePass = this.shardTable ? cutAs('TABLE') : null;
        // (later the same day) Each piece drawn as a rectangle of its own (crystal.shard_quads): the picture without the pieces
        // first (BASE), then the 289 rectangles over it, so a pixel works only on the pieces that cover it; the weakest chip
        // tested drew a broken crystal in about 50 ms a frame the old way. These two are not waited for at start-up, and a chip
        // that cannot build them keeps the way above.
        this.shardQuads = null;
        if (SETTINGS.crystal.shard_quads) {
            const cutSource = (define) => S.SHATTER.replace('#version 300 es', '#version 300 es\n#define ' + define);
            const base = new Pass(gl, cutSource('BASE'), true), piece = new Pass(gl, cutSource('PIECE'), true, cutSource('PIECE_VERTEX'));
            Pass.waitingList = Pass.waitingList.filter((pass) => pass !== base && pass !== piece);
            this.shardQuads = { base, piece, vertices: gl.createVertexArray() };
        }
        this.shatterPass = this.shardTable ? cutAs('SHARD_TABLE') : new Pass(gl, S.SHATTER);
        // The same pass for a crystal that is whole: without the shards' arithmetic, which was most of a frame on a laptop chip.
        this.wholePass = cutAs('WHOLE');
        this.structurePass = new Pass(gl, S.STRUCTURE, true);
        this.modelDist = null; this.modelNormal = null;  // the cast model's grid, once loaded
        this.models = {};  // each carved crystal's grid, by the shape's name: { dist, normal }
        for (const [name, file] of Object.entries(SETTINGS.crystal.models)) this.loadModel(Object.assign({}, SETTINGS.crystal.model, { file }), name);
        const C = window.QRTZ_SCENES;
        this.lensPass = new Pass(gl, C.LENS);
        this.mixPass = new Pass(gl, C.MIX);
        // (Dec 29, 2026) No scene's shader is waited for at start-up any more: the scene on screen gets its own first, the rest follow
        // in the background, and a scene that is not built yet is not changed to (sceneReady).
        this.scenePasses = { flow: new Pass(gl, C.FLOW, true), mandala: new Pass(gl, C.MANDALA, true), prism: new Pass(gl, C.PRISM_SCENE, true), cymatics: new Pass(gl, C.CYMATICS, true),
                             topography: new Pass(gl, C.TOPOGRAPHY, true), drip: new Pass(gl, C.DRIP, true), liquid: new Pass(gl, C.LIQUID, true), terrain: new Pass(gl, C.TERRAIN, true), vortex: new Pass(gl, C.VORTEX, true), city: new Pass(gl, C.CITY, true), door: new Pass(gl, C.DOOR, true), pipes: new Pass(gl, C.FIBRE, true), shadows: new Pass(gl, C.SHADOWS, true), funhouse: new Pass(gl, C.FUNHOUSE, true), supernova: new Pass(gl, C.SUPERNOVA, true), ink: new Pass(gl, C.INK, true), doodle: new Pass(gl, C.DOODLE, true) };
        this.inkSimPass = new Pass(gl, C.INK_SIM, true);   // the Ink scene's fluid (D54); made when the scene is first wanted
        this.fibreSpray = new FibreSpray(gl, C);           // Fibre optics as real strands (Dec 28, 2026); its shaders build in the background
        // The Garden (D89): its plants are points of light drawn the same way; its clock, its camera and the kick on its way up the stems.
        this.gardenSpray = new FibreSpray(gl, C, { vertex: C.GARDEN_VERTEX, fragment: C.GARDEN_POINT });
        this.scenePasses.garden = new Pass(gl, C.FIBRE_BACK, true);
        this.gardenState = { clock: 0, target: 0, sinceBeat: 0, beats: 0, lastBurst: 0, burst: 0, mids: 0, colorTurn: 0, yaw: 0, way: 1, wayTo: 1, kick: new KickWind(), flex: [0, 0, 0, 0],
                             to: { pitch: 0.3, dist: 2.6, zoom: 0.85, focus: 0 }, mid: { pitch: 0.3, dist: 2.6, zoom: 0.85, focus: 0 }, cam: { pitch: 0.3, dist: 2.6, zoom: 0.85, focus: 0 } };
        this.ink = null; this.inkBare = null;
        this.doodle = null;                                // the Doodle eye scene's pages and eyes (D55); made when the scene is first wanted
        this.dripSimPass = new Pass(gl, C.DRIP_SIM, true); this.paintWall = null; this.dripBare = null;   // the Drip scene's paint (D42)
        this.doorPaintPass = new Pass(gl, C.DOOR_PAINT, true); this.doorPainter = null; this.doorShelf = null; this.doorLandPass = new Pass(gl, C.DOOR_LAND, true); this.doorFrontPass = new Pass(gl, C.DOOR_FRONT, true); this.doorRidePass = new Pass(gl, C.DOOR_RIDE, true); this.doorSkyPass = new Pass(gl, C.DOOR_SKY, true); this.doorCardsPass = new Pass(gl, C.DOOR_CARDS, true); this.doorLand = null;   // the Door to Narnia scene's doors (D50)
        // The Sound city's buildings (D48): sixteen bands of the sound, and which band a building takes.
        // What is shown (the Scene and Crystal cards' Show buttons): the scene without the crystal, or the crystal by itself.
        this.show = { crystal: true, scene: true };
        this.alonePass = new Pass(gl, C.CRYSTAL_ALONE);
        this.clear = gl.createTexture();   // one clear pixel: the crystal's picture while the crystal is hidden
        gl.bindTexture(gl.TEXTURE_2D, this.clear);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        this.shadowState = { clock: 0, form: 0, bass: 0, mids: 0, energy: 0, jump: 0, bx: 1, by: 0 };
        // The Supernova scene's flight (D84): how far it has flown, its speed, the charge, and the beats since the detonation.
        this.novaState = { on: false, seed: Math.random() * 90, dir: 1, since: 1e4, barsSince: 0, charge: 0, armedFor: 0, own: false, dropped: false, lastBar: null,
                           travel: 0, speed: 0, roll: 0, rollRate: 0, clock: 0, bass: 0, mids: 0, bloom: 0 };
        // The Funhouse scene's walk (D81): where the camera is, its head, and which funhouse this is.
        this.funState = { on: false, seedA: Math.random() * 90, seedB: 0, melt: 0, melting: false, dropped: false, clock: 0, bass: 0, mids: 0, bow: 0, at: 0, panel: 0, aside: 0, yaw: 0, tip: 0, roll: 0 };
        this.fibreState = { travel: 0, travelTo: 0, turn: 0, bass: 0, mids: 0, energy: 0, beats: 0, lastBurst: 0,
                            // the spray (Dec 28, 2026): the kick on its way along the strands, the drop, the colours' turn, the form held and the one it melts into
                            kick: new KickWind(), flex: [0, 0, 0, 0], burstNow: 0, colorTurn: 0, form: null, formFrom: null, formTo: null, formNow: null, formMix: 1, formBeats: 0,
                            to: { pitch: 0.25, roll: 0, zoom: 1, px: 0, py: 0, focus: 0 }, mid: { pitch: 0.25, roll: 0, zoom: 1, px: 0, py: 0, focus: 0 }, cam: { pitch: 0.25, roll: 0, zoom: 1, px: 0, py: 0, focus: 0 } };
        this.pipesState = { grow: 0, growTo: 0, tail: 0, seed: 0, phase: 'grow', hold: 0, turn: 0, bass: 0, mids: 0, lastBurst: 0 };
        this.live = { bass: 0, mids: 0, treble: 0 }; this.livePeak = { bass: 0, mids: 0, treble: 0 };
        this.doorState = { energy: 0, rush: 0, swell: 0, kick: 0, punch: 0, lean: 0, leanTo: 0, side: 1,  star: 0, hop: 0, hopTo: 0, zoom: -1, away: 99, seen: -99, spin: 0, spinTo: 0, bass: 0, mids: 0, drift: 0, walls: 0, stream: 0, waveAt: 99, ring: 9, beats: 0, art: null, own: false, levels: [0, 0, 0], land: 0, pulse: 99 };
        this.cityState = { bands: new Array(16).fill(0), peak: 0.2, a: 0, b: 0, morph: 1, at: 0, bar: null, travel: 0, bass: 0 };
        // Topo lines and Sound terrain: how the picture behind moves and how the lines are drawn, changing every few bars.
        this.landShow = { a: 0, b: 0, morph: 1, at: 0, look: 0, bar: null, slide: 0, time: 0, side: 0, levels: [0, 0, 0], width: 1, dash: 0, sweep: 0, waveAt: 99, wave: 0, roll: 0, rollPhase: 0 };
        this.liquidState = { a: 0, b: 0, morph: 1, at: 0, bar: null, bass: 0, dropped: false };    // the Liquid glass scene's form (D25)
        this.vortexState = { spin: 0, last: null, bass: 0, from: [0, 0], to: [0, 0], morphs: [1, 1], spins: [0, 0], rates: [1, -1], move: 0, turns: 0, bar: null, moveBar: null,
                             breath: 0, sway: 0, rush: 0, twist: 0, dropped: false };     // the Twin vortex scene's rings (D24)
        this.soundLand = new SoundLand(gl, SETTINGS.terrain);     // the Sound terrain scene's land (D20)
        this.movePass = new Pass(gl, C.PICTURE_MOVE);               // the Dive and Orbit moves (D39)
        this.moves = { dive: { on: false, z: 0, bars: 0, to: null, speed: 0 }, orbit: { t: null, hurry: false } };
        this.cymatics = new Cymatics(SETTINGS.cymatics);
        this.scenePasses.grid = this.scenePasses.mandala;   // one shader, scene_grid.glsl, for both
        this.levelHoldPass = new Pass(gl, C.LEVEL_HOLD);    // the Shaders scene's brightness hold (deck.hold)
        this.gridLevelPass = new Pass(gl, C.GRID_LEVEL);    // the Grid's brightness hold (level_hold)
        this.organicPass = new Pass(gl, C.ORGANIC);
        this.shardsPass = new Pass(gl, C.SHARDS);
        this.shardsGlassPass = new Pass(gl, C.SHARDS_GLASS);
        this.shardsFloatPass = new Pass(gl, C.SHARDS_FLOAT);
        this.shardsSolidPass = new Pass(gl, C.SHARDS_SOLID);    // the fourth look: thick pieces of real glass (D60)
        this.floatState = { a: 0, b: 0, morph: 1, at: 0, bar: null, tumble: 0, dropped: false };      // the floating Shards' arrangement
        this.glass = new GlassBreak();
        this.cellLinesPass = new Pass(gl, C.CELL_LINES);
        this.blurPass = new Pass(gl, C.BLUR);
        this.hangingPass = new Pass(gl, C.HANGING);
        this.skinPass = new Pass(gl, C.SKIN);
        // A name or a logo through the crystal (D11).
        this.namePass = new Pass(gl, C.NAME);
        this.nameText = ''; this.nameLogo = null; this.nameBars = null; this.nameDrawn = '';
        this.nameTexture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.nameTexture);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        // The Particles scene (D29). Without it (no float textures), the scene shows the plain crystal.
        this.particleOver = new Pass(gl, C.PARTICLE_OVER);
        try { this.particles = new ParticleCloud(gl, SETTINGS.particles, C); } catch (e) { this.particles = { ok: false }; console.warn('particles: ' + e.message); }
        this.cloudFlip = 0;
        // Touch (D28): the pointer on this picture is the hand; the sound's points join it.
        this.ball = new ParticleBall(gl, SETTINGS.ball, C);
        // The Layers crystal: land cut into stacked contour slabs of glass. The land's height is
        // drawn into a small square image once a frame (topoLandPass), and the slabs read it.
        this.topoLandPass = new Pass(gl, C.TOPO_LAND);
        this.topoPass = new Pass(gl, C.TOPO, true);
        this.mood = new Mood(SETTINGS.mood);
        this.terrain = new Terrain(SETTINGS.topo);
        this.land = this.makeLand(Math.min(Math.max(Math.round(SETTINGS.topo.land_size), 64), 2048));
        // The Topography scene (D41): its own run of lands and its own land image.
        this.topoScene = { terrain: new Terrain(Object.assign({}, SETTINGS.topo, { hold_bars: SETTINGS.topography.hold_bars, morph_bars: SETTINGS.topography.morph_bars })),
                           land: this.makeLand(Math.min(Math.max(Math.round(SETTINGS.topography.land_size), 64), 2048)), scroll: 0, bass: 0 };
        this.touchPass = new Pass(gl, C.TOUCH);
        this.footPass = new Pass(gl, C.CRYSTAL_FOOT);
        this.roomPass = new Pass(gl, C.CRYSTAL_ROOM);   // the Crystal scene's room
        this.finishGlowPass = new Pass(gl, C.FINISH_GLOW); this.finishPass = new Pass(gl, C.FINISH);   // the finishing pass
        this.touch = new TouchField(SETTINGS.touch);
        const pointerAt = (e) => {
            const box = canvas.getBoundingClientRect();
            if (box.width < 1 || box.height < 1) return;
            this.touch.handAt((e.clientX - box.left) / box.width, 1 - (e.clientY - box.top) / box.height, box.width / box.height);
        };
        canvas.addEventListener('pointermove', pointerAt);
        canvas.addEventListener('pointerdown', pointerAt);
        for (const gone of ['pointerleave', 'pointercancel']) canvas.addEventListener(gone, () => this.touch.handGone());
        // A finger lifted is gone; a mouse button released is still over the picture.
        canvas.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') this.touch.handGone(); });
        // Crystal skins (crystal_images in settings.json): off at the start; on, the skin fills
        // amount of what the crystal refracts, fading over fade_sec.
        this.skin = null; this.skinSize = [1, 1]; this.skinsOn = false; this.skinMix = 0;
        // The hanging light (scene_clock.py's HangingLight): asked for, it switches on the next
        // bar and fades over crossfade_bars.
        this.hangingOn = false; this.hangingWanted = null; this.hangMix = 0;
        this.organicFlip = 0;   // which of the two Organic frames is the last one (its trail)
        this.brain = new SceneBrain();
        this.brain.isReady = (name) => this.sceneReady(name);
        this.sceneState = { from: 'crystal', to: 'crystal', fade: 0, held: null, tempoPick: null, waiting: null };
        this.deckPasses = { oil_slick: new Pass(gl, C.OIL_SLICK), prism_rays: new Pass(gl, C.PRISM_RAYS), kaleidoscope: new Pass(gl, C.KALEIDOSCOPE), fluted: new Pass(gl, C.FLUTED), cut_glass: new Pass(gl, C.CUT_GLASS), infinity: new Pass(gl, C.INFINITY), ripples: new Pass(gl, C.RIPPLES) };
        this.sound = this.program ? this.program.sound : new Sound();
        this.motion = new CrystalMotion();
        this.clock = new SceneClock();
        this.deck = new Deck();
        this.paint = SETTINGS.mandala.paint_colors.map(hexColor);
        this.image = null; this.imageSize = [1, 1];
        // The colors the scenes read, fading toward the chosen palette or the picture's own
        // over palette_fade_sec, so a change never jumps the colors (as photo_deck does).
        this.paletteName = 'dusk';
        this.palette = SETTINGS.palettes.dusk.map(hexColor);   // what's on screen now
        this.paletteTarget = this.palette.map((c) => c.slice());
        this.imagePalette = null;                               // the open picture's four colors
        this.recolor = 0;   // how far the picture is recolored to the palette: up when a fixed palette is chosen over a picture
        this.photosOn = true;      // the O key: off, the crystal refracts the built-in picture instead of the photo
        // The Controls card's sliders (operator_screen.controls), multipliers from 0 to
        // control_max, 1 as set: Warp and Ripple scale the picture's bend and ripple; Intensity,
        // Bass, Mids and Treble scale the levels everything reads (audio_bands.py's _control).
        this.controls = { warp: 1, ripple: 1, intensity: 1, bass: 1, mids: 1, treble: 1 };
        // The sound scales its levels by Program's sliders; a Preview shares that sound and
        // mustn't take it over (its own Warp and Ripple still apply to its picture).
        if (!this.program) this.sound.controls = this.controls;
        this.blackoutOn = false;   // the B key
        this.blackout = 0;         // how far the picture has faded to black, 0 to 1, over blackout_fade_sec
        this.black = gl.createTexture();   // one black pixel, to fade the picture into
        gl.bindTexture(gl.TEXTURE_2D, this.black);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        // The light setting (settings.json "lite"): which of lite.steps the picture is drawn at, and what
        // lightWatch() has learnt. A Preview has no watch of its own: it follows its Program's step.
        this.lightStep = Math.min(Math.max(SETTINGS.lite.step, 0), SETTINGS.lite.steps.length - 1);
        this.lite = { slowFor: 0, fastFor: 0, check: null, base: null, scene: null, known: {}, failed: 0, stuck: false };
        this.onLight = null;   // the panel hears of each change of step here: { step, was, why, fps, size }
        if (!this.program) this.lightRecall();
        this.resize();
        this.start = performance.now() / 1000;
        this.lastFrame = null;
        this.fps = 0;
        this.frameAt = null; this.late = { count: 0, worst: 0 };   // late frames since the panel last asked (frame())
        this.onFrame = null;
        // The sound is analyzed on its own steady clock, not per drawn frame: the beat tracker
        // wants even readings, and a slow or throttled frame rate would starve it.
        // While the video recorder (recorder.js) runs, it steps the sound and draws the frames itself.
        this.recording = false;
        if (!this.program) setInterval(() => { if (!this.recording) this.sound.update(performance.now() / 1000 - this.start); }, 10);
        else this.start = this.program.start;
        if (!this.program) performance.mark('qrtz:shaders-sent');
        // Wait for them all here, once. (Tried Dec 23, 2026: waiting for each only when first drawn. The page opened in
        // 1.5 s, but Preview's engine then built the same shaders a second time beside Program's, and the first picture
        // came later than before, 11 s against 8.5 s.)
        Pass.finishAll();
        // Doodle eye's own drawing shaders (Dec 29, 2026). They were first handed to the graphics driver when the scene was first
        // clicked, and a laptop chip takes 8 to 17 seconds over them, with the old scene standing there meanwhile (measured on
        // the weak test chip). Now Program has them built ahead, in the background, once the held shaders are through (see
        // render, at Pass.beginHeld). Preview makes its own when it first shows the scene; by then the driver has them built.
        this.doodleInk = null;
        // A window that is not showing draws no frame, so there the held shaders go to the driver now, all together.
        if (document.hidden) setTimeout(() => Pass.beginHeld(), 0);
    }
    // The light setting (settings.json "lite"; D82 in PLAN.md). Once a frame, Program looks at its own frame
    // rate and picks how small the picture is drawn (lightStep; resize() does the drawing smaller).
    get lightOn() { return (this.program || this).lightStep > 0; }
    lightWatch(dt) {
        const L = SETTINGS.lite, W = this.lite;
        if (!L.auto || this.program || this.recording || this.paused || dt <= 0) return;
        const top = L.steps.length - 1;
        // A scene costs what it costs: each one keeps the step it needed, and gets it back when it returns.
        const scene = this.sceneState.to;
        if (scene !== W.scene) {
            if (W.scene !== null && !W.check) W.known[W.scene] = { step: this.lightStep, failed: W.failed, stuck: W.stuck };
            const known = W.known[scene];
            Object.assign(W, { scene, slowFor: 0, fastFor: 0, check: null, base: null, failed: known ? known.failed : 0, stuck: known ? known.stuck : false });
            if (known && known.step !== this.lightStep) this.lightSet(known.step, 'scene');
        }
        // Nothing is learnt while the page can't be seen or the screen sleeps (the browser then draws about
        // once a second, which says nothing about the graphics chip), nor while Program renders bigger for
        // clips (the clip recorder steps that down itself, index.html).
        if (document.visibilityState !== 'visible' || this.fps < 2 || this.clipRaised) { W.slowFor = W.fastFor = 0; W.check = null; return; }
        const fps = this.fps, step = Math.min(dt, 0.25);
        // One step smaller; two at once under half of slow_fps, where one step never gets there.
        const down = (at) => {
            if (!W.base) W.base = { step: this.lightStep, fps: at };
            W.check = { down: true, from: this.lightStep, left: L.settle_sec };
            this.lightSet(this.lightStep + (at < L.slow_fps / 2 ? 2 : 1), 'slow', at);
        };
        if (W.check) {   // a step was just taken: give the frame rate settle_sec, then see what it did
            W.check.left -= step;
            if (W.check.left > 0) return;
            const check = W.check;
            W.check = null;
            if (!check.down) {   // a try at a bigger picture
                if (fps < L.slow_fps) { W.failed++; this.lightSet(check.from, 'try-failed', fps); }
            } else if (fps >= L.slow_fps) W.base = null;
            else if ((this.lightStep - W.base.step >= 2 || this.lightStep === top) && fps < W.base.fps * (1 + L.gain)) {
                // Two steps smaller and no faster: the picture's size isn't what holds it back.
                const back = W.base.step;
                W.stuck = true; W.base = null;
                this.lightSet(back, 'no-gain', fps);
            } else if (this.lightStep < top) down(fps);   // faster, but not enough yet: the next step at once
            return;
        }
        W.slowFor = fps < L.slow_fps ? W.slowFor + step : 0;
        W.fastFor = fps >= L.fast_fps ? W.fastFor + step : 0;
        if (W.slowFor >= L.slow_sec && this.lightStep < top && !W.stuck) down(fps);
        else if (W.fastFor >= L.fast_sec && this.lightStep > 0 && W.failed < L.tries) {
            W.check = { down: false, from: this.lightStep, left: L.settle_sec };
            this.lightSet(this.lightStep - 1, 'try', fps);
        }
    }
    lightSet(step, why, fps) {
        const was = this.lightStep, size = [this.canvas.width, this.canvas.height];
        this.lightStep = Math.min(Math.max(step, 0), SETTINGS.lite.steps.length - 1);
        this.lite.slowFor = this.lite.fastFor = 0;
        if (this.lightStep === was) return;
        if (this.lite.scene !== null && why !== 'try' && why !== 'slow') this.lite.known[this.lite.scene] = { step: this.lightStep, failed: this.lite.failed, stuck: this.lite.stuck };
        this.lightKeep();
        if (this.onLight) this.onLight({ step: this.lightStep, was, why, fps: fps === undefined ? this.fps : fps, size });
    }
    // The steps the scenes needed, kept for the next run (lite.remember). Only the steps: the next run may
    // try a bigger picture once more in each scene, so a bad day (on battery, say) doesn't stick for good.
    // The graphics chip can drop the picture altogether (a "lost context": seen Dec 28, 2026 on a small Intel chip when Ink came
    // in; nothing was drawn after it). The page then starts again by itself after lite.lost_wait_sec, with the scene that did it
    // at the lightest setting; at most lite.lost_max times in lite.lost_within_sec, so a chip that can't hold it at all doesn't
    // start over for ever. onLost(again) tells the page: again is false when it has given up.
    lostContext() {
        if (this.lost) return;
        this.lost = true;
        const L = SETTINGS.lite; let again = false;
        try {
            if (this.lite && this.lite.scene !== null) { this.lite.known[this.lite.scene] = { step: L.steps.length - 1, failed: L.tries, stuck: false }; this.lite.check = null; this.lightStep = L.steps.length - 1; this.lightKeep(); }
            const now = Date.now(), seen = JSON.parse(sessionStorage.getItem('qrtz.lost') || '[]').filter((t) => now - t < L.lost_within_sec * 1000);
            again = seen.length < L.lost_max;
            if (again) { seen.push(now); sessionStorage.setItem('qrtz.lost', JSON.stringify(seen)); }
        } catch (e) { /* a private window keeps nothing: it starts again once */ again = !this.program; }
        if (this.onLost) this.onLost(again);
        if (again && !this.program) setTimeout(() => location.reload(), Math.max(L.lost_wait_sec, 0.5) * 1000);
    }
    lightKeep() {
        if (!SETTINGS.lite.remember) return;
        const steps = {};
        for (const [scene, known] of Object.entries(this.lite.known)) steps[scene] = known.step;
        if (this.lite.scene !== null && !this.lite.check) steps[this.lite.scene] = this.lightStep;
        try { localStorage.setItem('qrtz.lite', JSON.stringify(steps)); } catch (e) { /* private window */ }
    }
    lightRecall() {
        if (!SETTINGS.lite.remember || !SETTINGS.lite.auto) return;
        try {
            const top = SETTINGS.lite.steps.length - 1;
            for (const [scene, step] of Object.entries(JSON.parse(localStorage.getItem('qrtz.lite') || '{}'))) {
                if (Number.isInteger(step) && step >= 0) this.lite.known[scene] = { step: Math.min(step, top), failed: 0, stuck: false };
            }
        } catch (e) { /* private window, or nothing kept yet */ }
    }
    // The Layers crystal's land image, `side` pixels square: half-float where the graphics chip
    // can draw into one, so the contour lines are smooth; 8-bit otherwise (256 heights, a little stepped).
    makeLand(side) {
        const gl = this.gl;
        const floats = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
        const make = (float) => {
            const texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, side, side, 0, gl.RGBA, gl.HALF_FLOAT, null);
            else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, side, side, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
            const framebuffer = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
            const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            return ok ? { texture, framebuffer, side } : null;
        };
        return (floats && make(true)) || make(false);
    }
    resize() {
        const gl = this.gl;
        // At most 1920 pixels across, so full screen on a big or high-DPI screen doesn't ask an
        // integrated GPU for four times the pixels; the browser scales the picture up.
        const scale = Math.min(window.devicePixelRatio || 1, 1.5, 1920 / Math.max(this.canvas.clientWidth, 1));
        let width = Math.round(this.canvas.clientWidth * scale), height = Math.round(this.canvas.clientHeight * scale);
        // While an output window shows this picture, it renders at that window's size instead
        // (outputSize, at most 1920 across), and the panel shows it letterboxed.
        if (this.outputSize) [width, height] = this.outputSize;
        // The light setting: the picture is drawn at a share of that size and the screen scales it up
        // (lightWatch picks the step; never under min_height pixels tall; the video recorder sets its own size).
        const lite = SETTINGS.lite, lightStep = Math.min((this.program || this).lightStep, lite.steps.length - 1);
        if (lightStep > 0 && !this.recording && height > 0) {
            const share = Math.min(Math.max(lite.steps[lightStep], lite.min_height / height), 1);
            width = Math.max(Math.round(width * share), 1); height = Math.max(Math.round(height * share), 1);
        }
        // While the clip recorder runs (clips.js), the panel sets clipFloor ({ aspect, height,
        // samples }): Program renders big enough that the widest box of the clip's shape in it is
        // at least `height` pixels tall, keeping its own shape (the panel shows it scaled down), so
        // a clip isn't the small view's picture blown up; the crystal then takes `samples` per
        // pixel instead of render_samples. The video recorder sets its own size. (Not with the light
        // setting on: a computer that can't keep up at its view's size won't at a bigger one.)
        const floor = this.clipFloor;
        this.clipRaised = false;
        if (floor && floor.height > 0 && !this.recording && width > 0 && height > 0 && lightStep === 0) {
            const shown = Math.min(height, width / floor.aspect);
            if (shown < floor.height) {
                const up = Math.max(Math.min(floor.height / shown, 4096 / Math.max(width, height)), 1);
                width = Math.round(width * up); height = Math.round(height * up);
                this.clipRaised = up > 1;
            }
        }
        // While the two screens share the graphics chip and one is full screen, the panel holds the other to this width.
        if (this.mostAcross && !this.outputSize && width > this.mostAcross) { height = Math.round(height * this.mostAcross / width); width = this.mostAcross; }
        if (width === this.canvas.width && height === this.canvas.height && this.picture) return;
        this.canvas.width = width; this.canvas.height = height;
        // Each new target starts with its old picture, scaled to the new size (a quick copy on the
        // graphics chip), and the old one is let go at once. Empty targets would flash black for a
        // frame wherever a pass reads one before drawing it (Organic and the Mandala's paint build
        // on their last frame, the fades on theirs): measured, a size change jumped the Crystal
        // scene's brightness by 0.16 in one frame. Clips change Program's size while it plays.
        const remake = (was, mipmaps) => {
            const target = makeTarget(gl, width, height, mipmaps);
            if (!was) return target;
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was.framebuffer);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.framebuffer);
            gl.blitFramebuffer(0, 0, was.width, was.height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
            if (mipmaps) { gl.bindTexture(gl.TEXTURE_2D, target.texture); gl.generateMipmap(gl.TEXTURE_2D); }
            gl.deleteFramebuffer(was.framebuffer); gl.deleteTexture(was.texture);
            return target;
        };
        this.picture = remake(this.picture, true);  // with mipmaps, for the Mandala's paint
        this.gem = remake(this.gem);
        this.crystal = remake(this.crystal);
        this.lens = remake(this.lens);
        this.sceneA = remake(this.sceneA);
        this.sceneB = remake(this.sceneB);
        this.deckA = remake(this.deckA);
        this.deckB = remake(this.deckB);
        for (const hold of Object.values(this.holds || {})) hold.picture = remake(hold.picture, true);   // held pictures (drawHeld), with mipmaps for their small meter drawings
        this.output = remake(this.output);     // the finished picture, while it fades to black
        this.sceneOut = remake(this.sceneOut); // the scene, while the hanging light draws over it
        this.refract = remake(this.refract);   // what the crystal refracts, with a skin on
        this.pictureA = remake(this.pictureA);   // the two pictures while one crossfades into the next
        this.pictureB = remake(this.pictureB);
        this.organicFrames = (this.organicFrames || [null, null]).map((frame) => remake(frame));
        this.shards = remake(this.shards, true);   // mipmapped: the lines' glow reads it blurred
        this.blurA = remake(this.blurA);
        this.blurB = remake(this.blurB);
        this.cloudFrames = (this.cloudFrames || [null, null]).map((frame) => remake(frame));   // the Particles scene: the cloud with its trails
        this.moved = remake(this.moved, true);   // the picture with a Dive or an Orbit applied (D39); it swaps places with `picture`
        this.named = remake(this.named, true);   // the picture with a name laid into it (D11); it swaps places with `picture`
        this.touched = remake(this.touched);   // the finished picture, before a touch pushes it
        this.unfinished = remake(this.unfinished);   // the picture before the finishing pass (glow, darker corners, grain)
        // The glow is made at a quarter of the size: it is blurred anyway, and it costs a sixteenth.
        for (const old of [this.glowA, this.glowB]) if (old) { gl.deleteFramebuffer(old.framebuffer); gl.deleteTexture(old.texture); }
        this.glowA = makeTarget(gl, Math.max(width >> 2, 1), Math.max(height >> 2, 1));
        // The crystal blurred, for the Crystal scene's floor: also a quarter of the size.
        for (const old of [this.roomA, this.roomB]) if (old) { gl.deleteFramebuffer(old.framebuffer); gl.deleteTexture(old.texture); }
        this.roomA = makeTarget(gl, Math.max(width >> 2, 1), Math.max(height >> 2, 1));
        this.roomB = makeTarget(gl, Math.max(width >> 2, 1), Math.max(height >> 2, 1));
        this.glowB = makeTarget(gl, Math.max(width >> 2, 1), Math.max(height >> 2, 1));
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    // 1 while a photo is open and the photos are on (photo_numbers_out's has_photos).
    // A name through the crystal (D11). setName: the line of text (it replaces a logo); setLogo:
    // an image, best a PNG with a clear background (null takes it away); showName: fade it in
    // now, for name.show_bars; hideName: fade it out now. False from showName with nothing to show.
    setName(text) { this.nameText = String(text || '').trim().slice(0, 60); this.nameLogo = null; this.nameDrawn = ''; return this.nameText; }
    setLogo(image) { this.nameLogo = image || null; this.nameDrawn = ''; }
    showName() {
        if (!this.nameText && !this.nameLogo) return false;
        const n = SETTINGS.name;
        // Already up: stay up from here; fading out: come back from the same strength.
        this.nameBars = this.nameBars === null ? 0 : Math.min(this.nameBars, n.fade_bars, Math.max(n.show_bars - this.nameBars, 0));
        return true;
    }
    hideName() { const n = SETTINGS.name; if (this.nameBars !== null) this.nameBars = Math.max(this.nameBars, n.show_bars - Math.min(this.nameBars, n.fade_bars)); }
    get nameShowing() { return this.nameBars !== null; }
    // The name or logo, drawn for a picture this size and sent to the graphics chip (only when it changed).
    drawName(width, height) {
        const n = SETTINGS.name, key = [this.nameText, this.nameLogo ? this.nameLogo.src || 'logo' : '', width, height].join('|');
        if (key === this.nameDrawn) return;
        this.nameDrawn = key;
        const scale = Math.min(1, 1920 / Math.max(width, 1)), w = Math.max(Math.round(width * scale), 2), h = Math.max(Math.round(height * scale), 2);
        const canvas = this.nameCanvas || (this.nameCanvas = document.createElement('canvas'));
        canvas.width = w; canvas.height = h;
        const c = canvas.getContext('2d');
        c.clearRect(0, 0, w, h);
        c.globalAlpha = n.opacity;
        if (this.nameLogo) {
            const iw = this.nameLogo.naturalWidth || this.nameLogo.width, ih = this.nameLogo.naturalHeight || this.nameLogo.height;
            const fit = Math.min(w * n.max_width / Math.max(iw, 1), h * n.logo_height / Math.max(ih, 1));
            c.drawImage(this.nameLogo, (w - iw * fit) / 2, (h - ih * fit) / 2, iw * fit, ih * fit);
        } else {
            let px = n.size * h;
            c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = n.color;
            c.font = n.weight + ' ' + px + 'px ' + n.font;
            const wide = c.measureText(this.nameText).width;
            if (wide > w * n.max_width) { px *= w * n.max_width / wide; c.font = n.weight + ' ' + px + 'px ' + n.font; }
            c.fillText(this.nameText, w / 2, h / 2);
        }
        const gl = this.gl;
        gl.bindTexture(gl.TEXTURE_2D, this.nameTexture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    }
    // The Door to Narnia scene's artwork (pictures/door_art.js), as textures. Each starts as one plain pixel and is
    // filled in when its picture is unpacked; without the file the scene still draws, plainer.
    // Where the door scene's star is when the camera has come `zoom` (or `less` metres short of that), in the metres
    // of the world the camera is in. It leads down the passage, weaving; flies out into the next world and up to the
    // place where its door will stand (and turns into it there); and slips out of the diamond in the door as that
    // opens, to lead the way in. middle and swing are the shader's own (scene_door.glsl: middle, swingAt).
    // The door scene's way: how many metres down its world the camera is at `zoom` (under 0: before the door). A
    // steady pace up to the door; down the passage it gathers speed, like a coaster let go, and slows for the end.
    doorWay(zoom) {
        const c = SETTINGS.door, s = zoom - Math.floor(zoom), k = (s - c.share) / (1 - c.share);
        return s < c.share ? -c.far * (1 - s / c.share) : c.long * (k - c.launch * Math.sin(2 * Math.PI * k) / (2 * Math.PI));
    }
    // What a world is made of. Every world is dealt afresh, at random, the first time it is asked for: its land, sky, door
    // and passage each come out of their own shuffled set (so all of them are met, in no order, never one twice running);
    // its colours, the size and place of its galaxy, the lie of its land and its mist are anything within bounds.
    doorDeal(world) {
        const dc = SETTINGS.door, dn = this.doorState; if (!dn.deals) { dn.deals = new Map(); dn.bags = {}; dn.hues = []; }
        let d = dn.deals.get(world); if (d) return d;
        const any = (a, b) => a + (b - a) * Math.random();
        const draw = (name, count) => {
            const bag = dn.bags[name] || (dn.bags[name] = { left: [], last: -1 });
            if (!bag.left.length) {
                bag.left = Array.from({ length: count }, (_, i) => i);
                for (let i = count - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag.left[i], bag.left[j]] = [bag.left[j], bag.left[i]]; }
                if (bag.left[count - 1] === bag.last) bag.left.unshift(bag.left.pop());
            }
            return bag.last = bag.left.pop();
        };
        // A colour of its own, well away from the last two worlds' (and never an acid green: hue_from to hue_to).
        const tint = () => (dc.hue_from + (dc.hue_to - dc.hue_from) * Math.random()) % 1; let hue = tint(); const near = (h) => dn.hues.some((o) => { const k = Math.abs(h - o) % 1; return Math.min(k, 1 - k) < dc.hue_apart; });
        for (let i = 0; i < 40 && near(hue); i++) hue = tint();
        dn.hues = [hue, ...dn.hues].slice(0, 2);
        // One passage in five is the mandala, from end to end; the rest change from one pattern into another half way.
        const first = draw('tunnel', 5); let second = first; while (first !== 4 && second === first) second = Math.floor(Math.random() * 4);
        const mandala = first === 4, calm = mandala ? dc.mandala_calm : 1;
        d = { land: draw('land', 5), sky: draw('sky', 4), door: draw('door', 6), stain: draw('stain', 8), hue, seed: Math.random(), mist: any(0.6, 1.35),
            galaxy: [any(0.72, 1.3), any(-0.34, 0.34), any(-0.05, 0.12)], tunnel: [first, second, 6 + 2 * Math.floor(Math.random() * 5)],
            phase: any(0, 6.28), curve: any(0.7, 1.2) * calm, hills: any(0.6, 1.2) * calm, twist: mandala ? 0 : any(0.6, 1.3) * (Math.random() < 0.5 ? -1 : 1), walls: mandala ? 0.45 : any(0.75, 1.3), rolls: mandala || Math.random() < 0.5 ? (Math.random() < 0.5 ? -1 : 1) : 0 };
        dn.deals.set(world, d); if (dn.deals.size > 12) dn.deals.delete(dn.deals.keys().next().value);
        return d;
    }
    // The passage's middle line (scene_door.glsl: middle).
    doorMiddle(z, id) {
        const c = SETTINGS.door, e = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * t * (t * (t * 6 - 15) + 10); };
        const deal = this.doorDeal(Math.floor(id)), k = e(0, 10, z) * e(c.long, c.long - 12, z), ph = deal.phase;
        return [c.curve * deal.curve * (Math.sin(z * 0.23 + ph) + 0.35 * Math.sin(z * 0.41 + ph * 1.7)) * k, c.hills * deal.hills * (Math.sin(z * 0.29 + ph * 2.3) + 0.30 * Math.sin(z * 0.50 + ph)) * k + 1.08];
    }
    // Which way the camera faces: along the line ahead of it, leaning into each turn; in some worlds it rolls over once.
    doorTurn(z, id) {
        const c = SETTINGS.door, e = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * t * (t * (t * 6 - 15) + 10); };
        if (z <= 0 || z >= c.long) return { uRight: [1, 0, 0], uUp: [0, 1, 0], uAhead: [0, 0, 1] };
        const ease0 = e(0, 6, z) * e(c.long, c.long - 7, z), at = this.doorMiddle(z, id), on = this.doorMiddle(z + 5, id), m = this.doorMiddle(z + 5, id), was = this.doorMiddle(z - 5, id);   // over ten metres, so every lean is gentle
        const f = [(on[0] - at[0]) / 5 * ease0, (on[1] - at[1]) / 5 * ease0, 1], fl = Math.hypot(...f), ahead = f.map((v) => v / fl);
        const roll = c.bank * (m[0] - 2 * at[0] + was[0]) / 25 * ease0 + c.beat_lean * this.doorState.lean * ease0 + c.roll * this.doorDeal(Math.floor(id)).rolls * 2 * Math.PI * e(c.long * 0.08, c.long * 0.92, z);
        const rl = Math.hypot(ahead[2], ahead[0]), r0 = [ahead[2] / rl, 0, -ahead[0] / rl];
        const u0 = [ahead[1] * r0[2] - ahead[2] * r0[1], ahead[2] * r0[0] - ahead[0] * r0[2], ahead[0] * r0[1] - ahead[1] * r0[0]], co = Math.cos(roll), si = Math.sin(roll);
        return { uRight: r0.map((v, i) => v * co - u0[i] * si), uUp: u0.map((v, i) => v * co + r0[i] * si), uAhead: ahead };
    }
    starPath(zoom, less, now) {
        const c = SETTINGS.door, dn = this.doorState, far = c.far, long = c.long, lead = c.star_lead + c.star_hop * dn.hop;
        const step = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
        const middle = (z) => this.doorMiddle(z, Math.floor(zoom));
        let z = this.doorWay(zoom) - less, back = 0;
        if (z < -far) { back = long + far; z += back; }
        const a = dn.star, weave = [c.star_weave * (Math.sin(a) + 0.45 * Math.sin(2 * a + 1)), c.star_weave * (0.45 * Math.sin(2 * a) + 0.25 * Math.cos(3 * a))];
        if (z >= -c.open_from && z < long - 5) {
            const swing = mix(106, c.ajar_deg, step(c.open_by, c.open_from, -z)) * Math.PI / 180, k = step(-c.open_from + 0.8, -1, z), ahead = z + lead, m = middle(ahead);
            const gem = [-0.47 + Math.cos(swing) * 0.47 + Math.sin(swing) * 0.09, 1.50, Math.sin(swing) * 0.47 - Math.cos(swing) * 0.09];
            return [mix(gem[0], m[0] + weave[0], k), mix(gem[1], m[1] + weave[1], k), mix(gem[2], ahead, k) - back];
        }
        const k = step(0, 1, (z < 0 ? z + far + 5 : z - long + 5) / (5 + 0.1 * far)), up = Math.sin(Math.PI * k);
        const at = k >= 1 ? (z < 0 ? 0 : long + far) : z + mix(lead, 0.9 * far, k), m = middle(at);
        return [mix(m[0] + weave[0], 0, k) + 0.9 * up * Math.sin(k * 2 * Math.PI), mix(m[1] + weave[1], 1.2, k) + 1.3 * up, at - back];
    }
    // Is a scene ready to be shown? One whose shader is still being built in the background is not, nor is the
    // Wheel door before its artwork is in; the scene on screen stays until it is. (One that failed to build doesn't hold up the rest.)
    sceneReady(name) {
        // A scene that is asked for has its shaders built next (they may still be held back in the first seconds after opening).
        Pass.sooner(name === 'door' ? [this.scenePasses.door, this.doorLandPass, this.doorRidePass, this.doorFrontPass, this.doorSkyPass, this.doorCardsPass] : [this.scenePasses[name], name === 'ink' ? this.inkSimPass : null, name === 'drip' ? this.dripSimPass : null]);
        if (name === 'door' && !this.doorState.art) this.doorState.art = this.doorArt();
        if (name === 'ink' && !this.inkSimPass.ready() && !this.inkSimPass.failed) return false;
        if (name === 'drip' && !this.dripSimPass.ready() && !this.dripSimPass.failed) return false;
        if (name === 'doodle') { if (!this.doodle) this.doodle = new DoodlePage(this.gl, this.doodleInk); if (!this.doodle.settled) return false; }
        const pass = this.scenePasses[name];
        return !pass || pass.failed || (pass.ready() && (name !== 'door' || (this.doorPictures() && this.doorState.art.waiting <= 0 && [this.doorLandPass, this.doorRidePass, this.doorFrontPass, this.doorSkyPass, this.doorCardsPass].every((p) => p.ready() || p.failed))));
    }
    // The pictures of a world: its door and its land. They are fetched before the scene first shows (the old scene stays up
    // meanwhile, for ten seconds at most), then always a world ahead.
    doorShelves(world) {
        const dc = SETTINGS.door, gl = this.gl;
        if (!this.doorShelf) this.doorShelf = new DoorShelf(gl);
        if (!this.landShelf) this.landShelf = new DoorShelf(gl, { store: 'QRTZ_DOOR_LANDS', file: 'pictures/door_land_', parts: [['light', 'uRangeLight'], ['shape', 'uRangeShape'], ['ground', 'uRangeGround', true]], need: 4096 });
        if (dc.doors > 0) { this.doorShelf.want([this.doorDeal(world).door, this.doorDeal(world + 1).door]); this.doorShelf.step(); }
        if (dc.ranges > 0) { this.landShelf.want([this.doorDeal(world).land, this.doorDeal(world + 1).land]); this.landShelf.step(); }
    }
    doorPictures() {
        const dn = this.doorState, dc = SETTINGS.door;
        if (dn.shown) return true;
        if (dn.zoom < 0) dn.zoom = Math.floor(Math.random() * 400);
        const world = (Math.floor(dn.zoom) + 1) % 4096, t = performance.now(); if (!dn.asked) dn.asked = t;
        this.doorShelves(world);
        return t - dn.asked > 10000 || ((dc.doors <= 0 || this.doorShelf.settled(this.doorDeal(world).door)) && (dc.ranges <= 0 || this.landShelf.settled(this.doorDeal(world).land)));
    }
    doorArt() {
        const gl = this.gl, made = { waiting: 0 }, fill = [];   // waiting: how many pictures are still to come
        for (const [name, uniform, blank] of [['clouds', 'uClouds', [0, 0, 0, 255]], ['galaxy', 'uGalaxy', [0, 0, 0, 255]], ['ground', 'uGround', [128, 128, 128, 255]], 
            ['door', 'uDoor', [128, 128, 110, 255]], ['fit', 'uFit', [0, 255, 0, 255]], ['planets', 'uPlanets', [0, 0, 0, 255]]]) {
            const texture = made[uniform] = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(blank));
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            made.waiting++;
            fill.push((art) => {
            if (!art[name]) { made.waiting--; console.warn('door artwork missing: ' + name); return; }
            const image = new Image();
            image.onload = () => {
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
                gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
                gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
                gl.generateMipmap(gl.TEXTURE_2D);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
                made.waiting--;
            };
            image.onerror = () => { made.waiting--; console.warn('door artwork did not load: ' + name); };
            image.src = art[name];
            });
        }
        // Several megabytes, so the script with the pictures is fetched only when the scene is first drawn.
        const ready = () => fill.forEach((f) => f(window.QRTZ_DOOR_ART || {}));
        if (window.QRTZ_DOOR_ART) ready();
        else {
            const tag = document.createElement('script');
            tag.src = 'pictures/door_art.js'; tag.onload = ready; tag.onerror = () => { made.waiting = 0; console.warn('door artwork did not load'); };
            document.head.appendChild(tag);
        }
        return made;
    }
    get hasPhotos() { return this.image && this.photosOn ? 1 : 0; }
    // B: fade the picture to black, or back. True when it is now going to black.
    toggleBlackout() { this.blackoutOn = !this.blackoutOn; return this.blackoutOn; }
    // A crystal skin: the image the crystal refracts instead of the picture. Turns skins on.
    setSkin(image) {
        const gl = this.gl;
        if (!this.skin) this.skin = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.skin);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
        this.skinSize = [image.naturalWidth || image.width, image.naturalHeight || image.height];
        this.skinsOn = true;
    }
    // H: the hanging light on or off, from the next bar. True when it's going on.
    toggleHanging() {
        this.hangingWanted = !(this.hangingWanted === null ? this.hangingOn : this.hangingWanted);
        return this.hangingWanted;
    }
    // O: the photo on and off. Off, the crystal refracts the built-in picture. True when on.
    togglePhotos() { this.photosOn = !this.photosOn; return this.photosOn; }
    // The scene on screen (the one being left, while a crossfade runs), and the one coming in.
    get scene() { return this.sceneState.from; }
    get sceneComing() { const s = this.sceneState; return s.from !== s.to ? s.to : s.waiting; }
    // Hold a scene: it comes in on the next bar and stays until another one or followTempo().
    // False if there's no such scene, or it's already held.
    // now: start the crossfade at once instead of on the next bar (a click straight to Program);
    // fadeBars: its length (a Take's take_fade_bars), or null for the usual crossfade_bars.
    goToScene(name, now = false, fadeBars = null) {
        if (!SETTINGS.bpm_bands.some((b) => b.name === name) || this.brain.held === this.brain.names.indexOf(name)) return false;
        this.brain.pressKey(name, fadeBars, !now);
        return true;
    }
    // Back to automatic: the tempo picks the scene. False if it already does.
    followTempo() {
        if (this.brain.held === null) return false;
        this.brain.pressKey('auto');
        return true;
    }
    // The shared uniforms the deck's shaders and the scenes read, from this frame's numbers.
    sharedUniforms(now, values, scene) {
        const s = this.sound, res = [this.canvas.width, this.canvas.height];
        return {
            uRes: res, uTime: now, uPulse: scene.pulse, uBar: scene.bar, uBarPhase: s.beats.barPhase,
            uBass: s.levels.bass, uMids: s.levels.mids, uTreble: s.levels.treble, uDrop: scene.burst, uFlow: scene.flow,
            uTurn: scene.turn, uSparkle: values.sparkle, uEnergy: scene.energy, uMood: this.mood.value,
            uColor0: this.palette[0], uColor1: this.palette[1], uColor2: this.palette[2], uColor3: this.palette[3],
            // Each scene's own answer to a drop (D45).
            uDropWhip: SETTINGS.drops.flow_whip, uDropBend: SETTINGS.drops.flow_bend, uDropTumble: SETTINGS.drops.grid_tumble,
            uDropSwirl: SETTINGS.drops.mandala_swirl, uDropRings: SETTINGS.drops.mandala_rings, uDropPush: SETTINGS.drops.push,
            uDropFlat: SETTINGS.drops.cymatics_flat, uDropRidge: SETTINGS.drops.cymatics_ridge, uDropBloom: SETTINGS.drops.organic_bloom,
        };
    }
    // One deck shader's own controls: fixed numbers, or a sound input mapped into a range,
    // the way the sidecars' "audio" does.
    // A picture held to a steady brightness (level_hold.glsl): drawn first as it is (drawRaw), then small
    // (the meter, whose blurriest levels are its average brightness), then again brightened or dimmed so
    // that average stays at a goal which one pixel follows slowly (cfg.level_sec; at once on the first
    // frame after the picture was away). The goal is the plain picture's brightness (the crystal over the
    // picture), or with `own` the held picture's own: its slow changes stay, its quick ones go.
    // What the Topo lines and Sound terrain shaders need to move the picture behind and draw their lines (land_show).
    landShowUniforms() {
        const c = SETTINGS.land_show, ls = this.landShow;
        return { uBackA: ls.a, uBackB: ls.b, uBackMorph: ease(Math.min(Math.max(ls.morph, 0), 1)), uBackSlide: ls.slide,
                 uBackWave: c.wave + c.bass_wave * ls.levels[0], uBackZoom: c.zoom * ls.levels[0], uBackStrips: c.strips, uBackStrip: c.strip,
                 uBackLevels: ls.levels, uBackTime: ls.time, uDash: ls.dash, uSweep: ls.sweep, uSide: ls.side,
                 uWaveAt: ls.waveAt, uWaveHigh: c.wave_high * ls.wave, uWaveWide: c.wave_wide, uQuiver: c.quiver * ls.levels[2], uRoll: ls.roll };
    }

    drawHeld(key, cfg, own, into, width, height, now, drawRaw) {
        const gl = this.gl, blend = gl.isEnabled(gl.BLEND), size = GRID_METER;
        this.holds = this.holds || {};
        let h = this.holds[key];
        if (!h) h = this.holds[key] = { picture: makeTarget(gl, width, height, true), meter: makeTarget(gl, size[0], size[1], true),
            meterB: makeTarget(gl, size[0], size[1], true), levels: [makeTarget(gl, 1, 1), makeTarget(gl, 1, 1)], at: -Infinity };
        if (h.picture.width !== width || h.picture.height !== height) {
            gl.deleteFramebuffer(h.picture.framebuffer); gl.deleteTexture(h.picture.texture); h.picture = makeTarget(gl, width, height, true);
        }
        if (blend) gl.disable(gl.BLEND);
        drawRaw(h.picture.framebuffer);
        gl.bindTexture(gl.TEXTURE_2D, h.picture.texture); gl.generateMipmap(gl.TEXTURE_2D);
        const since = now - h.at;
        if (since !== 0) {
            this.levelHoldPass.draw(h.meter.framebuffer, size[0], size[1], { uMeterPass: 1, uOwn: own ? 1 : 0 }, { uIn: h.picture.texture, uLens: this.lens.texture });
            gl.bindTexture(gl.TEXTURE_2D, h.meter.texture); gl.generateMipmap(gl.TEXTURE_2D);
            const rate = since < 0 || since > GRID_LEVEL_AWAY_SEC ? 1 : 1 - Math.exp(-since / Math.max(cfg.level_sec, 0.001));
            h.levels.reverse();
            this.gridLevelPass.draw(h.levels[0].framebuffer, 1, 1, { uRate: rate }, { uMeter: h.meter.texture, uLast: h.levels[1].texture });
            h.at = now;
        }
        // The second small drawing: the picture as brightened so far; what it still lacks is made up in the last.
        const level = { uLevelHold: cfg.level_hold === undefined ? 1 : cfg.level_hold, uLevel: cfg.level, uLevelGain: cfg.level_gain, uOwn: own ? 1 : 0 };
        const held = { uIn: h.picture.texture, uMeter: h.meter.texture, uLevelRef: h.levels[0].texture, uLens: this.lens.texture };
        this.levelHoldPass.draw(h.meterB.framebuffer, size[0], size[1], Object.assign({ uMeterPass: 2 }, level), held);
        gl.bindTexture(gl.TEXTURE_2D, h.meterB.texture); gl.generateMipmap(gl.TEXTURE_2D);
        if (blend) gl.enable(gl.BLEND);
        this.levelHoldPass.draw(into, width, height, Object.assign({ uMeterPass: 0 }, level), Object.assign({ uMeterB: h.meterB.texture }, held));
    }
    deckControls(name, shared) {
        const inputs = { bass: shared.uBass, mids: shared.uMids, treble: shared.uTreble, energy: shared.uEnergy, flow: shared.uFlow,
                         turn: shared.uTurn, pulse: shared.uPulse, drop: shared.uDrop, sparkle: shared.uSparkle };
        // `swing` (Dec 28, 2026): a movement in time with the beat that never jerks. From each beat it eases out over
        // `swing_rise` of the beat and eases back before the next (0 to 1 and back), and it is smaller in quiet music
        // (`swing_quiet`: the share left at no energy). For things that should move on the beat; it brightens nothing.
        { const dk = SETTINGS.deck, at = (shared.uBarPhase || 0) * SETTINGS.beats_per_bar, b = at - Math.floor(at);
          const ease = (lo, hi, v) => { const t = Math.min(Math.max((v - lo) / Math.max(hi - lo, 1e-6), 0), 1); return t * t * (3 - 2 * t); };
          inputs.swing = ease(0, dk.swing_rise, b) * (1 - ease(dk.swing_rise, 1, b)) * (dk.swing_quiet + (1 - dk.swing_quiet) * Math.min(Math.max(shared.uEnergy || 0, 0), 1)); }
        const out = {};
        for (const [control, rule] of Object.entries(SETTINGS.deck.shaders[name])) {
            if (!Array.isArray(rule) || typeof rule[0] !== 'string') { out[control] = rule; continue; }
            const source = inputs[rule[0]] || 0;
            if (rule[2] === 'wrap') { const v = source * rule[1]; out[control] = v - Math.floor(v); }
            else if (rule[2] === 'run') out[control] = source * rule[1];          // it runs on, never wrapping
            else out[control] = rule[1] + (rule[2] - rule[1]) * Math.min(Math.max(source, 0), 1);
        }
        return out;
    }
    // The Dive button (D39): starts the endless zoom; pressed while it runs, ends it early. True while diving.
    pressDive() {
        const dive = this.moves.dive;
        if (dive.on) { this.endDive(); return false; }
        dive.on = true; dive.bars = 0; dive.to = null;
        return true;
    }
    endDive() {
        const dive = this.moves.dive;
        dive.on = false; dive.from = dive.z; dive.to = Math.ceil(dive.z + 0.1); dive.settled = 0;
        // Slowing evenly from its speed to a stop covers the way left in twice the time the speed alone would take.
        dive.settle = Math.min(Math.max(2 * (dive.to - dive.z) / Math.max(dive.speed || 0, 0.02), 0.3), SETTINGS.moves.dive.settle_max_sec);
    }
    // The Orbit button (D39): the camera goes round the crystal and returns; pressed while it runs, it hurries home.
    pressOrbit() {
        const orbit = this.moves.orbit;
        if (orbit.t !== null) { orbit.hurry = true; return false; }
        orbit.t = 0; orbit.hurry = false;
        return true;
    }
    // The room's helpers, shared by the Crystal and Prism scenes: the crystal blurred (roomA) and
    // the line it stands on (roomFeet[0]). Returns where the crystal is across the picture.
    prepareRoom(now, values) {
        const room = SETTINGS.crystal_room;
        const gw = this.roomA.width, gh = this.roomA.height, sigma = room.soft_size * gh;
        this.blurPass.draw(this.roomB.framebuffer, gw, gh, { uRes: [gw, gh], uStep: [1 / gw, 0], uSigma: sigma }, { sIn0: this.crystalShown() });
        this.blurPass.draw(this.roomA.framebuffer, gw, gh, { uRes: [gw, gh], uStep: [0, 1 / gh], uSigma: sigma }, { sIn0: this.roomB.texture });
        // Where the crystal's foot is: one pixel that follows it (as Grid's brightness hold does).
        if (!this.roomFeet) { this.roomFeet = [makeTarget(this.gl, 1, 1), makeTarget(this.gl, 1, 1)]; this.roomFootAt = -Infinity; }
        const centreX = this.crystalAt === undefined ? 0.5 : this.crystalAt, since = now - this.roomFootAt;
        if (since !== 0) {
            const whole = !(values.explode > 0.01);
            const rate = since < 0 || since > GRID_LEVEL_AWAY_SEC ? 1 : whole ? 1 - Math.exp(-since / Math.max(room.foot_sec, 0.001)) : 0;
            this.roomFeet.reverse();
            this.footPass.draw(this.roomFeet[0].framebuffer, 1, 1, { uRate: rate, uLow: room.foot_low + room.foot_gap, uHigh: room.horizon - 0.03, uCentreX: centreX },
                               { uSoft: this.roomA.texture, uLast: this.roomFeet[1].texture });
            this.roomFootAt = now;
        }
        return centreX;
    }
    // Draws one scene into a target (null for the canvas).
    // The crystal's picture as the scenes see it: clear while the Crystal card's Show button is off.
    crystalShown() { return this.show.crystal ? this.crystal.texture : this.clear; }
    drawScene(name, target, width, height, now, values, scene) {
        const shared = this.sharedUniforms(now, values, scene);
        const textures = { uCrystal: this.show.crystal ? this.crystal.texture : this.clear, uPicture: this.picture.texture, uLens: this.lens.texture };
        const fb = target ? target.framebuffer : null;
        // The scene hidden: the crystal by itself on black.
        if (!this.show.scene) { this.alonePass.draw(fb, width, height, { uRes: [width, height] }, textures); return; }
        if (name === 'crystal' || (name === 'particles' && !this.particles.ok)) {
            const room = SETTINGS.crystal_room;
            // The Layers land fills the picture, so it keeps the flat scene; it gets the room only
            // while it is melted into the ball between shapes.
            const amount = !room.on ? 0 : values.shapeA === SHAPE_NUMBERS.layers ? (values.toSphere || 0) : 1;
            if (amount <= 0) {
                this.mixPass.draw(fb, width, height, { uMix: 0 }, { uA: this.lens.texture, uB: this.lens.texture });
            } else {
                const rad = Math.PI / 180, centreX = this.prepareRoom(now, values);
                const swing = 2 * Math.PI * now / Math.max(room.drift_sec, 1);
                this.roomPass.draw(fb, width, height, {
                    uRes: [width, height], uRoom: amount, uPhotoDim: SETTINGS.crystal.background_dim, uHorizon: room.horizon, uGap: room.foot_gap, uFloorDark: room.floor_dark, uMirror: room.mirror,
                    uMirrorFade: room.mirror_fade, uRough: room.rough, uWall: room.wall, uWallSoft: room.wall_soft, uPool: room.pool,
                    uRays: room.rays, uRayCount: room.ray_count, uHaze: room.haze,
                    uSpots: room.spots, uSpotCells: room.spot_cells, uSpotRainbow: room.spot_rainbow, uSpotFloor: room.spot_floor, uSpotWall: room.spot_wall,
                    uDrift: [Math.sin(swing) * room.drift, Math.sin(swing * 0.73) * room.drift * 0.4],
                    uCentreX: centreX, uAngle: ((values.angle || 0) + (values.twist || 0)) * rad,
                }, { uCrystal: this.crystalShown(), uPicture: this.picture.texture, uLens: this.lens.texture, uSoft: this.roomA.texture, uFoot: this.roomFeet[0].texture });
            }
        } else if (name === 'particles') {
            // The picture as a cloud of points (D29, D37): step them, draw them in depth, keep a
            // fading trail, then the crystal whole on top.
            const p = SETTINGS.particles, dt = this.frameDt || 0;
            // Only the brighter `keep` of the open picture is points (particles.keep): from its four colours,
            // which are the averages of its darkest to its brightest quarter, the brightness that share
            // starts at; eased over keep_sec so a new picture's points don't pop.
            let cut = p.cut;
            if (this.imagePalette && p.keep < 1) {
                const L = this.imagePalette.map((c) => c[0] * LUMINANCE[0] + c[1] * LUMINANCE[1] + c[2] * LUMINANCE[2]);
                const at = (share) => { const x = Math.min(Math.max((share - 0.125) / 0.25, 0), 3), i = Math.min(Math.floor(x), 2); return L[i] + (L[i + 1] - L[i]) * (x - i); };
                cut = [Math.max(p.cut[0], at(1 - p.keep - p.keep_soft)), Math.max(p.cut[1], at(1 - p.keep + p.keep_soft))];
            }
            const was = this.particles.cut || cut;
            this.particles.cut = [follow(was[0], cut[0], dt, p.keep_sec), follow(was[1], cut[1], dt, p.keep_sec)];
            this.particles.step(dt, now, this.touch, width / Math.max(height, 1),
                { bass: this.sound.levels.bass, mids: this.sound.levels.mids, drop: scene.burst }, this.picture.texture);
            const points = this.particles.draw(width, height, this.picture.texture, now);
            const last = this.cloudFrames[this.cloudFlip], out = this.cloudFrames[1 - this.cloudFlip];
            this.particleOver.draw(out.framebuffer, width, height, { uRes: [width, height], uPass: 0, uTrail: Math.exp(-Math.min(dt, 0.1) / Math.max(p.trail_sec, 1e-3)), uHole: p.hole, uHoleSoft: p.hole_soft },
                { sIn0: points, sIn1: last.texture, sIn2: this.picture.texture });
            this.cloudFlip = 1 - this.cloudFlip; this.cloudDrawn = true;
            this.particleOver.draw(fb, width, height, { uRes: [width, height], uPass: 1, uTrail: 0, uHand: this.touch.uniform(0), uBurst: p.burst,
                uBurstRadius: p.burst_radius, uBurstLines: p.burst_lines, uColorA: this.palette[2], uColorB: this.palette[3], uTime: now,
                uBloom: p.bloom, uBloomRadius: p.bloom_radius },
                { sIn0: out.texture, sIn1: last.texture, sIn2: this.crystalShown() });
        } else if (name === 'topography' && this.topoScene.land) {
            const tg = SETTINGS.topography, tp = SETTINGS.topo, ts = this.topoScene, gl = this.gl, terrain = ts.terrain.uniforms();
            const blending = gl.isEnabled(gl.BLEND);
            gl.disable(gl.BLEND);
            this.topoLandPass.draw(ts.land.framebuffer, ts.land.side, ts.land.side, {
                uLandA: terrain.uLandA, uLandB: terrain.uLandB, uMorph: terrain.uMorph, uFreq: tp.freq, uDetail: tp.detail,
                uShift: [now * tp.drift, now * tp.drift * 0.6], uSea: terrain.uSea, uCoast: tp.coast, uZoom: tg.land_zoom, uSurround: tg.surround }, {});
            if (blending) gl.enable(gl.BLEND);
            // The camera drifts between the low view and the high one.
            const high = 0.5 - 0.5 * Math.cos(2 * Math.PI * now / Math.max(tg.view_sec, 1));
            const camera = tg.camera[0] + (tg.camera[1] - tg.camera[0]) * high;
            this.scenePasses.topography.draw(fb, width, height, Object.assign(shared, { uPhotoDim: SETTINGS.crystal.background_dim,
                uGem: [SETTINGS.topography.crystal_world * (1 - Math.min(Math.max(values.explode || 0, 0), 1)), SETTINGS.topography.crystal_far, SETTINGS.topography.crystal_above, SETTINGS.topography.crystal_radius],
                uGemDrift: SETTINGS.topography.crystal_drift, uGemGlow: SETTINGS.topography.crystal_light,
                uHorizon: tg.horizon[0] + (tg.horizon[1] - tg.horizon[0]) * high, uCamera: camera,
                uLift: camera * Math.min(tg.lift * (1 + tg.bass_lift * ts.bass), 0.95), uRows: tg.rows, uScroll: ts.scroll % (2 * tg.span), uSpan: tg.span,
                uFar: tg.far, uLineWidth: tg.line_width * height / 1080 * this.landShow.width, uLineLight: tg.line_light, uPictureShow: tg.picture, uBend: tg.bend,
                uSky: tg.sky, uSkySoft: tg.sky_soft, uHaze: tg.haze, uRelief: tg.relief, uBands: tg.bands, uSea: tg.sea, uStars: tg.stars, uBold: tg.bold, uAurora: tg.aurora, uCrag: tg.crag * (0.4 + 0.6 * this.landShow.levels[2]), uFlat: Math.min(Math.max(scene.burst || 0, 0), 1),
            }, this.landShowUniforms()), Object.assign({ uLand: ts.land.texture }, textures));
        } else if (name === 'drip') {
            const dr = SETTINGS.drip, gl = this.gl;
            if (!this.paintWall) this.paintWall = new PaintWall(gl, this.dripSimPass);
            const pw = this.paintWall;
            if (!pw.ok) { this.mixPass.draw(fb, width, height, { uMix: 0 }, { uA: this.lens.texture, uB: this.lens.texture }); return; }
            const blend = gl.isEnabled(gl.BLEND); if (blend) gl.disable(gl.BLEND);
            pw.step(now, width / height, dr, { levels: this.live, beats: this.sound.beats }, scene, this.palette, textures, this.hasPhotos, SETTINGS.beats_per_bar);
            if (blend) gl.enable(gl.BLEND);
            if (!pw.ok || !pw.view) { this.mixPass.draw(fb, width, height, { uMix: 0 }, { uA: this.lens.texture, uB: this.lens.texture }); return; }
            const uniforms = Object.assign(shared, pw.uniforms(dr), { uPhotoDim: SETTINGS.crystal.background_dim }); Object.assign(textures, pw.textures(dr));
            // First the wall and its paint, then the crystal laid into it: the glass bends the wall, never a picture of itself.
            if (this.dripBare && (this.dripBare.width !== width || this.dripBare.height !== height)) { gl.deleteFramebuffer(this.dripBare.framebuffer); gl.deleteTexture(this.dripBare.texture); this.dripBare = null; }
            if (!this.dripBare) this.dripBare = makeTarget(gl, width, height, true);
            if (blend) gl.disable(gl.BLEND);
            this.scenePasses.drip.draw(this.dripBare.framebuffer, width, height, Object.assign({}, uniforms, { uDripPart: 0 }), Object.assign({}, textures, { uDripBare: this.lens.texture }));
            if (blend) gl.enable(gl.BLEND);
            gl.bindTexture(gl.TEXTURE_2D, this.dripBare.texture); gl.generateMipmap(gl.TEXTURE_2D);
            uniforms.uDripPart = 1; textures.uDripBare = this.dripBare.texture;
            if (dr.level_hold > 0) this.drawHeld('drip', dr, true, fb, width, height, now, (to) => this.scenePasses.drip.draw(to, width, height, uniforms, textures));
            else this.scenePasses.drip.draw(fb, width, height, uniforms, textures);
        } else if (name === 'liquid') {
            const lq = SETTINGS.liquid, ls = this.liquidState;
            const liquidUniforms = Object.assign(shared, { uPhotoDim: SETTINGS.crystal.background_dim,
                uFormA: ls.a, uFormB: ls.b, uMorph: ease(Math.min(Math.max(ls.morph, 0), 1)), uSwell: ls.bass, uBassSwell: lq.bass_swell,
                uDrops: lq.drops, uDropSize: lq.drop_size, uRings: lq.rings, uRim: lq.rim, uTint: lq.tint, uOutside: lq.outside,
                uRibbons: lq.ribbons, uWave: lq.wave, uMidsWave: lq.mids_wave, uSpeed: lq.speed, uTwist: lq.twist, uWhirl: lq.whirl,
                uShadow: lq.shadow, uShadowFar: lq.shadow_far, uCaustic: lq.caustic, uMeander: lq.meander, uBend: lq.bend, uSplit: lq.split, uShade: lq.shade, uGloss: lq.gloss, uShine: lq.shine, uPictureShow: lq.picture,
                uCentreX: this.crystalAt === undefined ? 0.5 : this.crystalAt,
            });
            // Held to its own slow brightness (Dec 26, 2026): a change of form measured 0.086 in a third of a second, near the 0.1 limit.
            if (lq.level_hold > 0) this.drawHeld('liquid', lq, true, fb, width, height, now, (to) => this.scenePasses.liquid.draw(to, width, height, liquidUniforms, textures));
            else this.scenePasses.liquid.draw(fb, width, height, liquidUniforms, textures);
        } else if (name === 'terrain') {
            const tr = SETTINGS.terrain, land = this.soundLand;
            const uniforms = Object.assign(shared, {
                uGem: [tr.crystal_world * (1 - Math.min(Math.max(values.explode || 0, 0), 1)), tr.crystal_far, tr.crystal_above, tr.crystal_radius], uGemDrift: tr.crystal_drift, uGemGlow: tr.crystal_light,
                uHistoryRows: tr.history_rows / land.rows, uTerraces: tr.terraces, uBody: tr.body, uHorizon: tr.horizon, uCamera: tr.camera,
                uLift: tr.camera * Math.min(tr.lift * (1 + tr.bass_lift * this.landShow.levels[0]), 0.95), uRows: tr.rows, uScroll: land.scroll, uSpan: tr.span, uFar: tr.far,
                uLineWidth: tr.line_width * height / 1080 * this.landShow.width, uLineLight: tr.line_light, uPictureShow: tr.picture, uBend: tr.bend,
                uSky: tr.sky, uSkySoft: tr.sky_soft, uHaze: tr.haze, uFarHills: tr.far_hills, uShade: tr.shade, uStars: tr.stars, uSun: tr.sun, uMist: tr.mist, uWater: tr.water, uPeak: tr.peak, uPhotoDim: SETTINGS.crystal.background_dim,
            }, this.landShowUniforms());
            Object.assign(textures, { uHistory: land.texture });
            if (tr.level_hold > 0) this.drawHeld('terrain', tr, true, fb, width, height, now, (to) => this.scenePasses.terrain.draw(to, width, height, uniforms, textures));
            else this.scenePasses.terrain.draw(fb, width, height, uniforms, textures);
        } else if (name === 'city') {
            const ct = SETTINGS.city, cs = this.cityState, b = cs.bands;
            const uniforms = Object.assign(shared, {
                uBandsA: b.slice(0, 4), uBandsB: b.slice(4, 8), uBandsC: b.slice(8, 12), uBandsD: b.slice(12, 16),
                // The crystal's place in the street (crystal_world): nearer when the music is fuller; a drop gives its picture the whole frame back.
                uGem: [ct.crystal_world * (1 - Math.min(Math.max(values.explode || 0, 0), 1)), ct.crystal_ahead + (ct.crystal_ahead_close - ct.crystal_ahead) * (cs.near || 0), ct.crystal_high, ct.crystal_radius],
                uGemLight: [ct.crystal_mirror, ct.crystal_light, ct.crystal_drift],
                uOrderA: cs.a, uOrderB: cs.b, uMorph: ease(Math.min(Math.max(cs.morph, 0), 1)), uTravel: cs.travel, uWide: cs.bass, uBassWide: ct.bass_wide,
                uEye: ct.eye, uLook: ct.look, uSway: ct.sway, uLensLong: ct.lens, uReach: ct.reach, uCross: ct.cross, uTall: ct.tall, uFloor: ct.floor, uWindows: ct.windows, uLit: ct.lit, uWindowLight: ct.window_light,
                uWall: ct.wall, uRoof: ct.roof, uHaze: ct.haze, uMirror: ct.mirror, uSky: ct.sky, uSkySoft: ct.sky_soft, uLamps: ct.lamps, uNeon: ct.neon, uMeter: ct.meter, uPuddles: ct.puddles, uStars: ct.stars, uPhotoDim: SETTINGS.crystal.background_dim,
            });
            if (ct.level_hold > 0) this.drawHeld('city', ct, true, fb, width, height, now, (to) => this.scenePasses.city.draw(to, width, height, uniforms, textures));
            else this.scenePasses.city.draw(fb, width, height, uniforms, textures);
        } else if (name === 'door') {
            const dc = SETTINGS.door, dn = this.doorState, gl = this.gl;
            if (!dn.art) dn.art = this.doorArt();
            // Coming on after being away, it begins in the open air, at the start of a world (the next one each time).
            if (dn.away > 2 || Math.abs(now - dn.seen) > 5) dn.zoom = dn.zoom < 0 ? Math.floor(Math.random() * 400) : (Math.floor(dn.zoom) + 1) % 4096;      // (the first time, any world)
            dn.away = 0; dn.seen = now;
            // The next door is carved while none is in view: deep in the passage, and when a world has just begun.
            const came = this.doorWay(dn.zoom);
            if (!this.doorPainter) this.doorPainter = new DoorPainter(gl, this.doorPaintPass, dc.door_size);
            if (came > 4 || came < -0.86 * dc.far) { const id = Math.floor(dn.zoom) + (came > 4 ? 1 : 0); this.doorPainter.step(id); dn.own = this.doorPainter.done && this.doorPainter.id === id; }
            // The rendered door, if it is here when a world's door first shows; it never changes while it can be seen.
            const world = Math.floor(dn.zoom) + (came > 4 ? 1 : 0);
            const dealt = this.doorDeal(world), w0 = Math.floor(dn.zoom), deals = [0, 1, 2].map((k) => this.doorDeal(w0 + k));
            dn.shown = true; this.doorShelves(world); const shelf = this.doorShelf;
            if (came > 4 || came < -0.86 * dc.far || dn.doorWorld !== world) { dn.doorWorld = world; dn.rendered = dc.doors > 0 && !!shelf.get(dealt.door); }
            const made = dn.rendered ? shelf.get(dealt.door) : null;
            // The land's pictures come and go as the door does: never while the land can be seen change under one's eyes.
            if (came > 4 || dn.landWorld !== world) { dn.landWorld = world; dn.pictured = dc.ranges > 0 && !!this.landShelf.get(dealt.land); }
            const ranges = dn.pictured ? this.landShelf.get(dealt.land) : null;
            const pics = this.hasPhotos, ofDeal = (d) => [d.land, d.sky, d.hue, d.seed];
            const uniforms = Object.assign(shared, {
                uDoorsOn: made ? 1 : 0, uLevels: dn.moved || dn.levels, uLandAt: dn.land, uPulse: [dn.pulse, Math.max(1 - dn.pulse / dc.pulse_far, 0)], uLandMoves: dc.land_moves, uLandSteps: dc.land_steps, uLandOn: 0, uRangesOn: ranges ? 1 : 0, uShadows: dc.shadows, uDetail: dc.detail, uBounce: dc.land_bounce, uLandSway: dc.land_sway, uFog: dc.fog, uLandDepth: dc.land_depth, uLandContact: dc.land_contact, uDoorFinish: dc.door_finish, uCloudDepth: dc.cloud_depth, uCloudRoll: dc.cloud_roll, uGroundLights: dc.ground_lights, uPlanetAir: dc.planet_air, uAurora: dc.aurora,
                uDoorStyle: made ? dealt.door : dn.own ? this.doorPainter.style(this.doorPainter.id) : 0, uPicDoor: dc.picture_door * pics, uPicWalls: dc.picture_walls * pics,
                uZoom: dn.zoom, uSpin: dn.spin, uSway: dc.sway * (0.4 + dn.energy), uDrift: dn.drift, uSwirl: dc.swirl, uWalls: dc.walls * deals[0].walls, uWallsAt: dn.walls, uFar: dc.far, uLong: dc.long, uWide: dc.wide + dc.bass_wide * dn.energy, uCurve: dc.curve * deals[0].curve, uHills: dc.hills * deals[0].hills, uTwist: dc.twist * deals[0].twist, uPattern: dc.pattern, uRing: dn.ring, uComets: dc.comets, uEvents: dc.events,
                uCame: this.doorWay(dn.zoom), uStream: dn.stream, uWaveAt: dn.waveAt, uWave: dc.wave, uRoll: dc.wall_roll * (1 + dc.bass_wall_roll * (dn.wallRoll || 0)), uPunch: 1 - dc.punch * dn.punch, uRingPush: dc.ring_push, uWind: dc.wind * dn.mids, uRideMoves: dc.ride_moves, uBeatRing: dc.beat_ring, uRings: [0, 1, 2, 3].map((i) => (dn.rings && i < dn.rings.length ? dn.rings[i] * dc.floor_ring_speed : 0)), uRingLife: [0, 1, 2, 3].map((i) => (dn.rings && i < dn.rings.length ? Math.pow(Math.max(1 - dn.rings[i] / Math.max(dc.floor_ring_sec, 0.2), 0), 2) : 0)), uVeins: dc.floor_veins, uVeinSize: dc.floor_vein_size, uProps: dc.front_props, uWaterMoves: dc.water_moves, uSparks: dc.sparks, uAjar: dc.ajar_deg, uOpenFrom: dc.open_from, uOpenBy: dc.open_by,
                uDealA: ofDeal(deals[0]), uDealB: ofDeal(deals[1]), uDealC: ofDeal(deals[2]), uSkyA: [...deals[0].galaxy, deals[0].mist], uSkyB: [...deals[1].galaxy, deals[1].mist],
                uRidePhase: deals[0].phase, uTunnel: deals[0].tunnel, uDoorStain: dealt.stain, uFront: dc.front, uFrontClouds: dc.front_clouds, uPalette: dc.palette, uPictureShow: dc.picture * pics, uSun: dc.sun, uGas: dc.gas, uFire: dc.fire, uStars: dc.stars, uCloudLight: dc.clouds, uFan: dc.fan, uRough: dc.craters, uMist: dc.mist,
                uWet: dc.wet, uRidge: dc.ridge, uSteps: dc.steps, uStarSize: dc.star_size, uStar: this.starPath(dn.zoom, 0, now), uStarWas: this.starPath(dn.zoom, 1, now), uStarWas2: this.starPath(dn.zoom, 2, now), uStarAt: dn.star, uStarRays: dc.star_rays, uStarLight: dc.star_light, uStarTrail: dc.star_trail, uDoorGlass: dc.door_glass, uGemOn: this.show.crystal ? 1 : 0, uGemSize: dc.gem_size, uPhotoDim: SETTINGS.crystal.background_dim, uBrass: dc.brass,
            }, this.doorTurn(this.doorWay(dn.zoom), Math.floor(dn.zoom)));
            const art = dn.art;
            Object.assign(textures, { uClouds: art.uClouds, uGalaxy: art.uGalaxy, uPlanets: art.uPlanets, uGround: art.uGround, uDoor: dn.own ? this.doorPainter.face.texture : art.uDoor, uFit: dn.own ? this.doorPainter.fit.texture : art.uFit, uDoorLit: art.uGround }, made || {});
            // Two parts are drawn first, each with a small shader of its own: where each pixel's ray meets the land (exact
            // numbers; without them the ground is flat), and the passage.
            if (!this.doorLand || this.doorLand.width !== width || this.doorLand.height !== height) {
                if (this.doorLand) for (const t of [this.doorLand.land, this.doorLand.ride, this.doorLand.front, this.doorLand.sky, this.doorLand.cards, this.doorLand.over]) { gl.deleteTexture(t.texture); gl.deleteFramebuffer(t.framebuffer); }
                const full = !!gl.getExtension('EXT_color_buffer_float'), half = full || !!gl.getExtension('EXT_color_buffer_half_float');
                const make = (format, type) => {
                    const texture = gl.createTexture(), framebuffer = gl.createFramebuffer();
                    gl.bindTexture(gl.TEXTURE_2D, texture); gl.texImage2D(gl.TEXTURE_2D, 0, format, width, height, 0, gl.RGBA, type, null);
                    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
                    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
                    return { texture, framebuffer, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
                };
                this.doorLand = { width, height, land: full ? make(gl.RGBA32F, gl.FLOAT) : Object.assign(make(gl.RGBA8, gl.UNSIGNED_BYTE), { ok: false }), ride: half ? make(gl.RGBA16F, gl.HALF_FLOAT) : make(gl.RGBA8, gl.UNSIGNED_BYTE), front: half ? make(gl.RGBA16F, gl.HALF_FLOAT) : make(gl.RGBA8, gl.UNSIGNED_BYTE), sky: half ? make(gl.RGBA16F, gl.HALF_FLOAT) : make(gl.RGBA8, gl.UNSIGNED_BYTE), cards: half ? make(gl.RGBA16F, gl.HALF_FLOAT) : make(gl.RGBA8, gl.UNSIGNED_BYTE), over: half ? make(gl.RGBA16F, gl.HALF_FLOAT) : make(gl.RGBA8, gl.UNSIGNED_BYTE) };
            }
            {
                const { land, ride, front, sky, cards, over } = this.doorLand, blend = gl.isEnabled(gl.BLEND), own = Object.assign({}, uniforms, { uRes: [width, height] }); if (blend) gl.disable(gl.BLEND);
                if (land.ok && this.doorLandPass.ready()) { if (came < 0 || came > 0.3 * dc.long) this.doorLandPass.draw(land.framebuffer, width, height, own, {}); uniforms.uLandOn = 1; }
                if (came > -12.5) this.doorRidePass.draw(ride.framebuffer, width, height, own, { uPicture: this.picture.texture });
                // (Seen before the door, or out of the passage's far end; in between the picture is left empty.)
                const pages = { uClouds: art.uClouds, uGround: art.uGround, uRangeLight: ranges ? ranges.uRangeLight : art.uGround, uRangeShape: ranges ? ranges.uRangeShape : art.uGround };
                // (Dec 22, 2026) The sky, and what stands on the land, each with a shader of its own as well: in the one big shader
                // they made the first build take over a minute. Both follow the same rays as the main shader, so they need the
                // land's and the passage's pictures, drawn just above.
                if (came < 0 || came > 0.3 * dc.long) {
                    const seen = Object.assign({}, own, { uLandOn: uniforms.uLandOn }), into = { uLandIn: land.texture, uRideIn: ride.texture };
                    this.doorSkyPass.draw(sky.framebuffer, width, height, seen, Object.assign({ uPicture: this.picture.texture, uGalaxy: art.uGalaxy, uPlanets: art.uPlanets }, pages, into));
                    const cardPages = Object.assign({ uGround: art.uGround, uRangeLight: pages.uRangeLight, uRangeShape: pages.uRangeShape }, into);
                    this.doorCardsPass.draw(cards.framebuffer, width, height, Object.assign({}, seen, { uDirect: 0 }), cardPages);
                    // Over water (the world of spikes): once more, for what stands in the water as it is seen itself.
                    uniforms.uCardsOverOn = deals[0].land === 2 || deals[1].land === 2 ? 1 : 0;
                    if (uniforms.uCardsOverOn) this.doorCardsPass.draw(over.framebuffer, width, height, Object.assign({}, seen, { uDirect: 1 }), cardPages);
                } else uniforms.uCardsOverOn = 0;
                uniforms.uSkyOn = this.doorSkyPass.failed ? 0 : 1; textures.uSkyIn = sky.texture; textures.uCardsIn = cards.texture; textures.uCardsOverIn = over.texture;
                if ((came < -1.5 || came > 0.3 * dc.long) && this.doorFrontPass.ready()) this.doorFrontPass.draw(front.framebuffer, width, height, own, pages);
                else { gl.bindFramebuffer(gl.FRAMEBUFFER, front.framebuffer); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
                if (blend) gl.enable(gl.BLEND);
                textures.uFrontIn = front.texture; textures.uLandIn = land.texture; textures.uRangeLight = ranges ? ranges.uRangeLight : art.uGround; textures.uRangeShape = ranges ? ranges.uRangeShape : art.uGround; textures.uRangeGround = ranges ? ranges.uRangeGround : art.uGround; textures.uRideIn = ride.texture;
            }
            if (dc.level_hold > 0) this.drawHeld('door', dc, true, fb, width, height, now, (to) => this.scenePasses.door.draw(to, width, height, uniforms, textures));
            else this.scenePasses.door.draw(fb, width, height, uniforms, textures);
        } else if (name === 'ink') {
            const ic = SETTINGS.ink, gl = this.gl;
            if (!this.ink) this.ink = new InkFluid(gl, this.inkSimPass, (stage) => window.QRTZ_SCENES.INK_SIM.replace('#version 300 es', '#version 300 es\n#define STAGE ' + stage));
            if (!this.ink.ok) { this.mixPass.draw(fb, width, height, { uMix: 0 }, { uA: this.lens.texture, uB: this.lens.texture }); return; }
            const blend = gl.isEnabled(gl.BLEND); if (blend) gl.disable(gl.BLEND);
            this.ink.step(now, width / height, ic, { levels: this.live, beats: this.sound.beats }, scene, values, SETTINGS.beats_per_bar);
            if (blend) gl.enable(gl.BLEND);
            const uniforms = Object.assign(shared, this.ink.uniforms(ic, this.palette), { uPhotoDim: SETTINGS.crystal.background_dim, uPictureShow: ic.picture * this.hasPhotos, uPictureMelt: ic.picture_melt });
            Object.assign(textures, this.ink.textures());
            // First the bare ink, then the crystal laid into it: the glass bends the ink, never a picture of itself.
            if (this.inkBare && (this.inkBare.width !== width || this.inkBare.height !== height)) { gl.deleteFramebuffer(this.inkBare.framebuffer); gl.deleteTexture(this.inkBare.texture); this.inkBare = null; }
            if (!this.inkBare) this.inkBare = makeTarget(gl, width, height, true);
            if (blend) gl.disable(gl.BLEND);
            this.scenePasses.ink.draw(this.inkBare.framebuffer, width, height, Object.assign({}, uniforms, { uBareOut: 1 }), Object.assign({}, textures, { uInkBare: this.lens.texture }));
            if (blend) gl.enable(gl.BLEND);
            gl.bindTexture(gl.TEXTURE_2D, this.inkBare.texture); gl.generateMipmap(gl.TEXTURE_2D);
            uniforms.uBareOut = 0; textures.uInkBare = this.inkBare.texture;
            if (ic.level_hold > 0) this.drawHeld('ink', ic, true, fb, width, height, now, (to) => this.scenePasses.ink.draw(to, width, height, uniforms, textures));
            else this.scenePasses.ink.draw(fb, width, height, uniforms, textures);
        } else if (name === 'doodle') {
            const dc = SETTINGS.doodle;
            if (!this.doodle) this.doodle = new DoodlePage(this.gl, this.doodleInk);
            // The eyes look at the hand once it has stayed `hold_sec` (TouchField keeps none unless Push is on Hand or Both).
            const h = this.touch.hand, point = this.touch.points[0], hand = h && h.held >= SETTINGS.touch.hold_sec ? { x: h.x, y: h.y, strength: 1 } : this.touch.installOn ? point : { x: point.x, y: point.y, strength: 0 };
            this.doodle.high = height;
            this.doodle.step(now, width / height, dc, { levels: this.live, beats: this.sound.beats }, scene, { x: hand.x, y: hand.y, strength: hand.strength }, this.palette, this.picture.texture, dc.picture_page * this.hasPhotos, this.cityState.bands);
            const uniforms = Object.assign(shared, this.doodle.uniforms(dc), { uPhotoClear: dc.picture_clear * this.hasPhotos, uPhotoShow: dc.picture * this.hasPhotos, uPhotoRing: dc.picture_ring * this.hasPhotos });
            Object.assign(textures, this.doodle.textures());
            if (dc.level_hold > 0) this.drawHeld('doodle', dc, true, fb, width, height, now, (to) => this.scenePasses.doodle.draw(to, width, height, uniforms, textures));
            else this.scenePasses.doodle.draw(fb, width, height, uniforms, textures);
        } else if (name === 'supernova') {
            // The Supernova scene (D84, scene_supernova.glsl): the drop's own scene.
            const nc = SETTINGS.supernova, ns = this.novaState, ringAt = nc.ring_speed * ns.since, a = 2 * Math.PI * ns.clock / Math.max(nc.lean_sec, 1);
            this.scenePasses.supernova.draw(fb, width, height, Object.assign(shared, {
                uPhotoDim: SETTINGS.crystal.background_dim,
                uNova: [ns.travel, Math.max(Math.min(ns.speed / Math.max(nc.ride * 2, 0.1), 1), -1), ns.charge, Math.min(ns.since, 9999)],
                uNovaCam: [ns.roll, nc.lean * Math.sin(a), nc.lean * 0.7 * Math.sin(a * 0.63 + 1), ns.seed],
                uNovaField: [nc.density, nc.shard, nc.streak, nc.hole],
                uNovaRing: [ringAt, ringAt < nc.ring_reach ? nc.ring * (1 - ringAt / nc.ring_reach) : 0, nc.ring_width, nc.bloom * ns.bloom],
                uNovaLook: [nc.picture, nc.haze, nc.exposure, nc.bend], uNovaLayers: this.lightStep > 0 ? [nc.layers_light, nc.places_light] : [nc.layers, nc.places], uNovaLines: nc.lines, uNovaStreakDim: nc.streak_dim, uNovaBeat: [this.aliveBeat || 0, nc.beat],
            }), textures);
        } else if (name === 'funhouse') {
            // The Funhouse (D81): a walk down a hall of bending mirrors that all show the crystal.
            const fc = SETTINGS.funhouse, fs = this.funState, melt = fs.melt * fs.melt * (3 - 2 * fs.melt);
            this.scenePasses.funhouse.draw(fb, width, height, Object.assign(shared, {
                uWalk: [fs.at, fs.panel], uHead: [fs.aside, fs.yaw, fs.tip, fs.roll], uSeed: [fs.seedA, fs.seedB, melt],
                uBend: [fc.bend * (1 + fc.bass_bend * fs.bass), fc.bow * fs.bow], uHall: [fc.wide, fc.tall, fc.mirror_long, fc.mirror_share],
                uGem: [fc.crystal_ahead, fc.crystal_size, fc.crystal_frame, 1], uLook: [fc.lens, fc.haze, fc.floor_gloss, fc.lamps],
                uGlow: [fc.neon, fc.lamp_size, fc.mirror_keep, fc.tiles], uFinish: [fc.exposure, fc.samples],
            }), textures);
        } else if (name === 'shadows') {
            const sc = SETTINGS.shadows, ss = this.shadowState;
            const uniforms = Object.assign(shared, {
                uClock: ss.clock, uBob: [ss.bx, ss.by], uBounce: sc.bounce * ss.bass, uArms: Math.min(sc.arms + sc.arms_energy * ss.energy + ss.jump, 1),
                uForm: ss.form, uForms: sc.forms, uJump: sc.drop_jump * ss.jump, uDancers: sc.dancers, uSize: sc.size, uBlurNear: sc.blur_near, uBlurFar: sc.blur_far,
                uDark: sc.dark, uRibs: sc.ribs, uRibCount: sc.rib_count, uGrain: sc.grain, uPictureIn: sc.picture, uGlow: sc.glow, uPress: sc.press, uSheen: sc.sheen, uSplit: sc.split, uFloor: [sc.floor, sc.floor_dark], uBeams: sc.beams, uMirror: sc.mirror,
            });
            if (sc.level_hold > 0) this.drawHeld('shadows', sc, true, fb, width, height, now, (to) => this.scenePasses.shadows.draw(to, width, height, uniforms, textures));
            else this.scenePasses.shadows.draw(fb, width, height, uniforms, textures);
        } else if (name === 'pipes') {
            // Fibre optics (D71) took the Glass pipes scene's place; the scene keeps its name.
            const fc = SETTINGS.fibre, fs = this.fibreState, sp = fc.spray || {};
            const uniforms = Object.assign(shared, {
                uTravel: fs.travel, uYaw: fs.turn, uPitch: fs.cam.pitch, uRoll: fs.cam.roll, uZoom: fs.cam.zoom * (1 + fc.zoom_drift * Math.sin(2 * Math.PI * now / Math.max(fc.zoom_drift_sec, 1))), uStar: fc.star, uPan: [fs.cam.px, fs.cam.py], uDist: fc.camera_dist,
                uSpread: fs.bass, uTrunks: fc.trunks, uReach: fc.reach, uFork: fc.fork, uBend: fc.bend, uDroop: fc.droop, uSway: fc.sway, uWidth: fc.width,
                uStrand: fc.strand, uPulses: fc.pulses, uPulseLen: fc.pulse_len, uPulse: fc.pulse, uGlow: fc.glow, uTip: fc.tip, uTipSize: fc.tip_size,
                uFromPicture: fc.from_picture, uBack: fc.back, uFog: fc.fog, uPhotoDim: SETTINGS.crystal.background_dim,
            });
            let raw = (to) => this.scenePasses.pipes.draw(to, width, height, uniforms, textures);    // the first build's tree
            if (sp.on > 0 && fs.formNow && this.fibreSpray.ready()) {
                // The spray: real strands. A close shot also brings the camera nearer (a wider lens, more depth), and the
                // lens is in focus at the crystal's distance, give or take what the shot dealt.
                const close = Math.min(Math.max((fs.cam.zoom - fc.zoom_min) / Math.max(fc.zoom_max - fc.zoom_min, 1e-3), 0), 1);
                const dist = fc.camera_dist * (1 - sp.close_dolly * close);
                Object.assign(uniforms, {
                    // A flat form (the whirl) is looked at from above or below, never edge-on, where it was one white band.
                    uPitch: fs.cam.pitch + ((fs.cam.pitch < 0 ? -1 : 1) * (sp.flat_pitch + (1 - sp.flat_pitch) * Math.min(Math.abs(fs.cam.pitch), 1)) - fs.cam.pitch) * Math.min(Math.max(fs.formNow[1], 0), 1) * Math.min(Math.abs(fs.cam.pitch) * 8, 1),
                    uView: [width, height], uCount: Math.max(Math.round(sp.strands), 1), uSegs: Math.max(Math.round(sp.segs), 2), uMotes: Math.max(Math.round(sp.motes), 0),
                    uDist: dist, uForm: fs.formNow.slice(0, 4), uForm2: fs.formNow.slice(4, 8), uFlex: fs.flex, uMove: [sp.kick_bow, sp.wind, sp.kick_long], uBurst: fs.burstNow,
                    uWidth: sp.fine, uCables: sp.cables, uTipSize: sp.tip_size, uFocus: [dist + (fs.cam.focus || 0), sp.blur, sp.bokeh_keep], uBokeh: sp.bokeh, uColorTurn: fs.colorTurn, uBands: sp.bands,
                    uFromPicture: sp.from_picture, uTip: sp.tip, uMote: sp.mote, uStrand: sp.strand, uPulse: sp.pulse, uHot: sp.hot, uFrontLight: sp.front, uAir: sp.air,
                    uTone: [1, sp.tone, sp.tone_white],
                    uMaxPoint: this.fibreSpray.maxPoint,
                });
                raw = (to) => this.fibreSpray.draw(to, width, height, uniforms, textures);
            }
            if (fc.level_hold > 0) this.drawHeld('pipes', fc, true, fb, width, height, now, raw);
            else raw(fb);
        } else if (name === 'garden') {
            // The Garden (D89, Dec 28, 2026): plants of light round the crystal, each living its life from seed to seed, on the beat.
            const gc = SETTINGS.garden, gs = this.gardenState;
            const plants = Math.max(Math.round(gc.plants), 1), per = Math.max(Math.round(gc.points), 50), motes = Math.max(Math.round(gc.motes), 0);
            const uniforms = Object.assign(shared, {
                uCentre: [((this.crystalAt === undefined ? 0.5 : this.crystalAt) - 0.5) * width / Math.max(height, 1), 0],
                uZoom: gs.cam.zoom, uRoll: 0, uPan: [0, 0], uReach: gc.radius, uYaw: gs.yaw, uPitch: gs.cam.pitch, uDist: gs.cam.dist, uView: [width, height],
                uPlants: plants, uPer: per, uMotes: motes, uPoints: plants * per + motes, uClock: gs.clock, uFlex: gs.flex, uBurst: gs.burst,
                uLife: [gc.life_beats[0], gc.life_beats[1], gc.radius, gc.ground], uSize: [gc.height, gc.leaf, gc.flower, gc.root],
                uMove: [gc.kick_sway, gc.wind, gc.lean, gc.seed_drift], uGlow: [gc.stem, gc.leaf_light, gc.flower_light, gc.seed_light],
                uFocus: [gs.cam.dist + gs.cam.focus, gc.blur, gc.bokeh_keep], uBokeh: gc.bokeh, uPointSize: gc.point, uMaxPoint: this.gardenSpray.maxPoint,
                uColorTurn: gs.colorTurn, uFrontLight: gc.front, uAir: gc.air, uTone: [1, gc.tone, gc.tone_white], uBack: gc.back, uPhotoDim: SETTINGS.crystal.background_dim,
            });
            // Until the plants' shader is built (or if it can't be), the picture behind with its glow: the output never stops.
            const raw = (to) => this.gardenSpray.ready() ? this.gardenSpray.draw(to, width, height, uniforms, textures)
                : this.scenePasses.garden.draw(to, width, height, Object.assign({}, uniforms, { uTone: [0, 1, 0] }), textures);
            if (gc.level_hold > 0) this.drawHeld('garden', gc, true, fb, width, height, now, raw);
            else raw(fb);
        } else if (name === 'vortex') {
            const vx = SETTINGS.vortex, vs = this.vortexState, rad = Math.PI / 180;
            this.scenePasses.vortex.draw(fb, width, height, Object.assign(shared, { uPhotoDim: SETTINGS.crystal.background_dim,
                uSpin: vs.spin, uWiden: vs.wind || 0, uRadius: vx.radius, uBassWiden: vx.bass_widen, uThick: vx.thick, uTilt: vx.tilt_deg * rad,
                uCross: vx.cross_deg * rad, uLayers: vx.layers, uCount: vx.count, uSize: vx.size, uStreak: vx.streak, uLight: vx.light, uTrail: vx.trail, uHalo: vx.halo, uDust: vx.dust, uCore: vx.core, uBand: vx.band,
                uTremble: vx.tremble, uPictureShow: vx.picture, uPictureSoft: vx.picture_soft,
                uFigFrom: vs.from, uFigTo: vs.to, uMorph: vs.morphs.map((m) => ease(Math.min(Math.max(m, 0), 1))), uSpin2: vs.spins,
                uBreath: vx.breath * (0.3 + 0.7 * vs.breath), uSway: vs.sway, uRush: vs.rush,
                uRushStreak: vx.rush_streak, uTwist: vs.twist, uTwistReach: vx.twist_reach, uPool: vx.pool, uPoolReach: vx.pool_reach,
                uWind2: vs.rates.map((r) => vx.kick_wind * (vs.wind || 0) * Math.max(-1, Math.min(1, r))), uCam: 1 + vx.cam_push * (vs.cam || 0) + vx.cam_kick * (vs.wind || 0),
                uClear: vx.clear, uBothSides: vx.both_sides, uGlass: vx.glass, uGlassLens: vx.glass_lens, uFace: vx.face, uDropMove: [vx.drop_pull, vx.drop_open],
                uCentreX: this.crystalAt === undefined ? 0.5 : this.crystalAt,
            }), textures);
        } else if (name === 'cymatics') {
            // The camera leans slowly there and back. Kept here, so drawing the same moment twice gives the same picture.
            const cy = SETTINGS.cymatics, cam = this.cymCam || (this.cymCam = { at: now, phase: 0.3 });
            cam.phase = (cam.phase + Math.min(Math.max(now - cam.at, 0), 0.1) / Math.max(cy.cam_lean_sec, 1)) % 1; cam.at = now;
            const lean = cy.cam_lean > 0 ? cy.cam_lean_min + (cy.cam_lean - cy.cam_lean_min) * (0.5 - 0.5 * Math.cos(cam.phase * 2 * Math.PI)) : 0;
            this.scenePasses.cymatics.draw(fb, width, height, Object.assign(shared, this.cymatics.uniforms(), { uCymCam: [lean, cy.cam_haze, cy.cam_haze_light, 0],
                uCymSand: [cy.sand_light, cy.sand_grains, cy.sand_still, cy.fine], uCymGloss: cy.gloss }), textures);
        } else if (name === 'prism') {
            const r = SETTINGS.prism, room = SETTINGS.crystal_room, pr = r.room || {};
            // The room (as the Crystal scene's): the Layers land fills the picture, so it keeps the flat scene.
            const amount = !pr.on ? 0 : values.shapeA === SHAPE_NUMBERS.layers ? (values.toSphere || 0) : 1;
            const centreX = amount > 0 ? this.prepareRoom(now, values) : 0.5;
            const swing = 2 * Math.PI * now / Math.max(room.drift_sec, 1);
            if (amount > 0) Object.assign(textures, { uSoft: this.roomA.texture, uFoot: this.roomFeet[0].texture });
            this.scenePasses.prism.draw(fb, width, height, Object.assign(shared, {
                uRoom: amount, uPhotoDim: SETTINGS.crystal.background_dim, uHorizon: room.horizon, uGap: room.foot_gap, uWall: pr.wall, uWallSoft: pr.wall_soft, uLit: pr.lit, uAir: pr.air,
                uDust: pr.dust, uDustSize: pr.dust_size, uDustDrift: pr.dust_drift, uFloorDark: pr.floor_dark, uMirror: pr.mirror,
                uMirrorFade: pr.mirror_fade, uRough: room.rough, uSplash: pr.splash, uCentreX: centreX,
                uDrift: [Math.sin(swing) * room.drift, Math.sin(swing * 0.73) * room.drift * 0.4],
                uRays: r.rays, uSpread: r.spread, uBeamWidth: r.beam_width, uBassWiden: r.bass_widen, uRayWidth: r.ray_width,
                uShimmer: r.shimmer, uStrength: r.strength, uBurst: r.burst, uPictureShow: r.picture, uTurnRate: r.turn_rate, uStart: r.start,
                uOpen: r.open || 0, uSway: (r.sway_deg || 0) * Math.PI / 180, uSwayRate: r.sway_rate || 0, uBands: r.bands || 0, uBandDepth: r.band_depth || 0,
                uTravel: r.travel || 0, uSideFans: r.side_fans || 0, uApart: values.explode || 0, uApartDim: r.apart_dim || 0,
            }), textures);
        } else if (name === 'flow') {
            const f = SETTINGS.flow;
            // The camera leans slowly there and back; the tunnel look (style 5) is a view down a tunnel already and keeps the flat one.
            const cam = this.flowCam || (this.flowCam = { at: now, phase: 0.35 });
            cam.phase = (cam.phase + Math.min(Math.max(now - cam.at, 0), 0.1) / Math.max(f.cam_lean_sec, 1)) % 1; cam.at = now;
            const tunnel = (Math.round(scene.flowStyleA) === 5 ? 1 - scene.flowMix : 0) + (Math.round(scene.flowStyleB) === 5 ? scene.flowMix : 0);
            const lean = f.cam_lean > 0 ? (f.cam_lean_min + (f.cam_lean - f.cam_lean_min) * (0.5 - 0.5 * Math.cos(cam.phase * 2 * Math.PI))) * (1 - Math.min(Math.max(tunnel, 0), 1)) : 0;
            shared.uFlowCam = [lean, f.cam_haze, f.cam_haze_light];
            this.scenePasses.flow.draw(fb, width, height, Object.assign(shared, {
                uStyleA: scene.flowStyleA, uStyleB: scene.flowStyleB, uStyleMix: scene.flowMix, uInvert: scene.flowInvert,
                uRibbons: f.ribbons, uWidth: scene.flowWidth, uBend: f.bend, uPictureShow: f.picture, uCrystalShow: f.crystal,
            }), textures);
        } else if (name === 'mandala') {
            const m = SETTINGS.mandala;
            const uniforms = Object.assign(shared, {
                // As the project's mandala node (Nov 15, 2026, read from the running project): one
                // radial cell (mandala_cells), never opening to the plain crystal, and paint made
                // from the picture only while a photo is on.
                uCells: m.cells, uShape: 4, uWedges: scene.wedges, uCellsB: m.cells, uShapeB: 4, uWedgesB: scene.wedgesB,
                uLookMix: scene.lookMix, uKick: scene.kick, uKickTwist: m.kick_twist, uKickOpen: m.kick_open,
                uLineWidth: SETTINGS.grid.line_width, uLineDark: SETTINGS.grid.line_dark, uLineShow: 0, uStep: scene.step, uViewTurn: m.view_turn,
                uSparkleGlow: m.sparkle_glow, uFacetView: m.facet_view, uFacetFloor: m.facet_floor, uFacetWander: m.facet_wander,
                uPlain: 0, uMandala: 1, uPaintZoom: m.paint_zoom, uPaintBands: m.paint_bands, uPaintDrift: m.paint_drift,
                uLevelHold: 0, uMeterPass: 0,   // the Grid's brightness hold, off here (one shader for both, and it remembers)
                uPaintLines: m.paint_lines, uPaintPicture: m.paint_picture * this.hasPhotos, uPaintBlur: m.paint_blur, uPaintRich: m.paint_rich,
                uPaintLift: m.paint_lift, uPaintShards: m.paint_shards,
                uPaint0: this.paint[0], uPaint1: this.paint[1], uPaint2: this.paint[2], uPaint3: this.paint[3], uPaint4: this.paint[4], uPaint5: this.paint[5],
            });
            // Its mirrors show one wedge all over the picture, so a kick's twist or a drop changed the whole
            // picture's brightness at once. level_hold keeps it at its own brightness, followed slowly.
            if (m.level_hold > 0) this.drawHeld('mandala', m, true, fb, width, height, now, (to) => this.scenePasses.mandala.draw(to, width, height, uniforms, textures));
            else this.scenePasses.mandala.draw(fb, width, height, uniforms, textures);
        } else if (name === 'grid') {
            // The Grid, as the project's grid node wires scene_grid.glsl.
            const m = SETTINGS.mandala, g = SETTINGS.grid;
            const wedged = (scene.gridWedges > 0.5 ? 1 : 0) * (1 - scene.gridLookMix) + (scene.gridWedgesB > 0.5 ? 1 : 0) * scene.gridLookMix;
            const hold = g.level_hold * wedged * (1 - scene.plain);
            Object.assign(shared, {
                uCells: scene.gridCells, uShape: scene.gridShape, uWedges: scene.gridWedges,
                uCellsB: scene.gridCellsB, uShapeB: scene.gridShapeB, uWedgesB: scene.gridWedgesB, uLookMix: scene.gridLookMix,
                uKick: scene.kick, uKickTwist: m.kick_twist, uKickOpen: m.kick_open,
                uLineWidth: g.line_width, uLineDark: g.line_dark, uLineShow: scene.gridLines, uStep: scene.step, uViewTurn: m.view_turn,
                uSparkleGlow: m.sparkle_glow, uFacetView: m.facet_view, uFacetFloor: m.facet_floor, uFacetWander: m.facet_wander,
                // The Grid shows the crystal's own picture in its tiles, no marbled paint: the
                // project's grid node holds uMandala and uPaintPicture at 0 (fixed values; the
                // expressions left in those parameters are switched off).
                uPlain: scene.plain, uMandala: 0, uPaintZoom: m.paint_zoom, uPaintBands: m.paint_bands, uPaintDrift: m.paint_drift,
                uPaintLines: m.paint_lines, uPaintPicture: 0, uPaintBlur: m.paint_blur, uPaintRich: m.paint_rich,
                uPaintLift: m.paint_lift, uPaintShards: m.paint_shards,
                uPaint0: this.paint[0], uPaint1: this.paint[1], uPaint2: this.paint[2], uPaint3: this.paint[3], uPaint4: this.paint[4], uPaint5: this.paint[5],
                uLevel: g.level, uLevelGain: g.level_gain,
            });
            // The camera over the tiles: it leans slowly there and back, and glides forward (up the picture) over the turning floor,
            // quicker in busy music. Kept here, so drawing the same moment twice gives the same picture.
            const cam = this.gridCam || (this.gridCam = { at: now, x: 0, y: 0, phase: 0.25 });
            const camStep = Math.min(Math.max(now - cam.at, 0), 0.1); cam.at = now;
            const camSpeed = g.cam_travel + g.cam_travel_music * (this.aliveMusic || 0);
            cam.x = (cam.x - Math.sin(shared.uTurn) * camSpeed * camStep) % 64; cam.y = (cam.y + Math.cos(shared.uTurn) * camSpeed * camStep) % 64;
            cam.phase = (cam.phase + camStep / Math.max(g.cam_lean_sec, 1)) % 1;
            const lean = g.cam_lean > 0 ? g.cam_lean_min + (g.cam_lean - g.cam_lean_min) * (0.5 - 0.5 * Math.cos(cam.phase * 2 * Math.PI)) : 0;
            const hazeOf = (k) => (this.paint[0][k] * 0.5 + this.paint[3][k] * 0.5) * g.cam_haze_light;
            Object.assign(shared, { uGridCam: [lean, 0, 0, g.cam_haze], uGridTravel: g.cam_lean > 0 ? [cam.x, cam.y] : [0, 0], uGridHaze: [hazeOf(0), hazeOf(1), hazeOf(2)],
                uGridGlass: [g.glass_rim, g.glass_light, g.glass_rich, g.glass_lift], uGridTint: [g.tint, g.tint_bands, g.tint_flow, g.tint_light] });
            // A kaleidoscope look is held to a steady brightness (level_hold). Every Grid frame the same
            // picture is drawn first into a very small target, whose blurriest level is its average
            // brightness, and one pixel follows the plain crystal picture's brightness slowly
            // (level_sec; at once on the first frame after the Grid was away). The full-size draw
            // reads both and evens itself out. Costs next to nothing.
            const gl = this.gl, blend = gl.isEnabled(gl.BLEND);
            if (!this.gridMeter) {
                this.gridMeter = makeTarget(gl, GRID_METER[0], GRID_METER[1], true);
                this.gridLevels = [makeTarget(gl, 1, 1), makeTarget(gl, 1, 1)]; this.gridLevelAt = -Infinity;
            }
            if (blend) gl.disable(gl.BLEND);
            this.scenePasses.grid.draw(this.gridMeter.framebuffer, GRID_METER[0], GRID_METER[1],
                Object.assign({}, shared, { uLevelHold: 0, uMeterPass: 1 }), Object.assign({ uMeter: this.crystalShown(), uLevelRef: this.crystalShown() }, textures));
            gl.bindTexture(gl.TEXTURE_2D, this.gridMeter.texture); gl.generateMipmap(gl.TEXTURE_2D);
            const since = now - this.gridLevelAt;
            if (since !== 0) {
                const rate = since < 0 || since > GRID_LEVEL_AWAY_SEC ? 1 : 1 - Math.exp(-since / Math.max(g.level_sec, 0.001));
                this.gridLevels.reverse();
                this.gridLevelPass.draw(this.gridLevels[0].framebuffer, 1, 1, { uRate: rate }, { uMeter: this.gridMeter.texture, uLast: this.gridLevels[1].texture });
                this.gridLevelAt = now;
            }
            if (blend) gl.enable(gl.BLEND);
            this.scenePasses.grid.draw(fb, width, height, Object.assign(shared, { uLevelHold: hold, uMeterPass: 0 }),
                Object.assign({ uMeter: this.gridMeter.texture, uLevelRef: this.gridLevels[0].texture }, textures));
        } else if (name === 'organic') {
            // Slow paint with long trails: it reads its own last frame, so it always draws into
            // one of its two frames, then onto the target.
            const o = SETTINGS.organic, last = this.organicFrames[this.organicFlip], out = this.organicFrames[1 - this.organicFlip];
            this.organicPass.draw(out.framebuffer, width, height, Object.assign(shared, {
                uWashScale: scene.organicScale, uWashWarp: scene.organicWarp, uBend: o.bend, uCrystal: o.crystal,
                uTrail: o.trail, uTrailZoom: o.trail_zoom, uStyleA: scene.organicStyleA, uStyleB: scene.organicStyleB,
                uStyleMix: scene.organicMix, uInvert: scene.organicInvert, uPicture: o.picture * this.hasPhotos,
                uRelief: [o.relief || 0, o.relief_shine || 0, o.relief_tight || 1, o.relief_shade || 0],
            }), { sIn0: this.crystalShown(), sIn1: last.texture, sIn2: this.picture.texture });
            this.organicFlip = 1 - this.organicFlip;
            this.mixPass.draw(fb, width, height, { uMix: 0 }, { uA: out.texture, uB: out.texture });
        } else if (name === 'shards' && SETTINGS.shards.look === 'solid') {
            // Thick pieces of real glass round the crystal (D60, the fourth look). The arrangements and the
            // music's part are the floating look's (shards.float); the glass itself is shards.solid.
            const f = SETTINGS.shards.float, g = SETTINGS.shards.solid, fs = this.floatState;
            const uniforms = Object.assign(shared, {
                uArrA: fs.a, uArrB: fs.b, uMorph: ease(Math.min(Math.max(fs.morph, 0), 1)), uJolt: Math.min(Math.max(scene.kick || 0, 0), 1), uJoltReach: f.jolt,
                uTumbleNow: fs.tumble, uCount: f.count, uSize: g.size, uSpeed: f.speed, uShift: f.shift, uZoom: f.zoom, uBevel: g.bevel, uPhotoDim: SETTINGS.crystal.background_dim, uTileBevel: g.tile_bevel, uTileEdge: g.tile_edge, uTileSheen: g.tile_sheen,
                uEdge: g.edge, uGlint: g.glint, uShadow: g.shadow, uShadowWide: g.shadow_wide, uFront: f.front,
                uBehind: g.behind, uBehindSoft: g.behind_soft, uPieceLight: g.piece_light,
                uThick: g.thick, uBend: g.bend, uSplit: g.split, uReflect: g.reflect, uLean: g.lean, uFocal: g.focal, uFarDim: g.far_dim, uFarSoft: g.far_soft, uClear: g.clear,
                uCentreX: this.crystalAt === undefined ? 0.5 : this.crystalAt,
            });
            if (f.level_hold > 0) this.drawHeld('shards', f, true, fb, width, height, now, (to) => this.shardsSolidPass.draw(to, width, height, uniforms, textures));
            else this.shardsSolidPass.draw(fb, width, height, uniforms, textures);
        } else if (name === 'shards' && SETTINGS.shards.look === 'float') {
            // Loose pieces of a broken mirror round the crystal (D38, the third look).
            const f = SETTINGS.shards.float, fs = this.floatState;
            const uniforms = Object.assign(shared, {
                uArrA: fs.a, uArrB: fs.b, uMorph: ease(Math.min(Math.max(fs.morph, 0), 1)), uJolt: Math.min(Math.max(scene.kick || 0, 0), 1), uJoltReach: f.jolt,
                uTumbleNow: fs.tumble, uCount: f.count, uSize: f.size, uSpeed: f.speed, uShift: f.shift, uZoom: f.zoom, uBevel: f.bevel,
                uBevelLight: f.bevel_light, uEdge: f.edge, uGlint: f.glint, uShadow: f.shadow, uShadowWide: f.shadow_wide, uFront: f.front,
                uBehind: f.behind, uBehindSoft: f.behind_soft, uPieceLight: f.piece_light,
                uCentreX: this.crystalAt === undefined ? 0.5 : this.crystalAt,
            });
            if (f.level_hold > 0) this.drawHeld('shards', f, true, fb, width, height, now, (to) => this.shardsFloatPass.draw(to, width, height, uniforms, textures));
            else this.shardsFloatPass.draw(fb, width, height, uniforms, textures);
        } else if (name === 'shards' && SETTINGS.shards.look === 'glass') {
            // Breaking glass (D38): one large crystal seen through a sheet that cracks, splits into
            // smaller pieces and falls away, on the glass clock (GlassBreak).
            const g = SETTINGS.shards.glass, cl = scene.shards, gs = this.glassState;
            this.shardsGlassPass.draw(fb, width, height, Object.assign(shared, {
                uCut: gs.cut, uBreak: gs.breaks, uAway: gs.away, uImpact: gs.impact, uCells: gs.cells, uSplitBy: g.split_by, uFiner: g.finer,
                uPattern: g.pattern === 'web' ? 1 : 0, uSpokes: gs.spokes, uRingFirst: g.ring_first, uRingRatio: g.ring_ratio,
                uCrystalScale: g.crystal_scale,
                uPictureGain: g.picture_gain, uContrast: g.contrast, uTint: g.tint, uLean: g.lean, uSway: g.sway, uKick: g.kick, uWave: g.wave,
                uBend: g.bend, uTurnDeg: g.turn_deg, uDepthZoom: g.depth_zoom, uFar: g.far, uBevel: g.bevel, uBevelBend: g.bevel_bend,
                uShadow: g.shadow || 0, uShadowWide: g.shadow_wide || 0.05, uBehind: g.behind || 0, uBehindSoft: g.behind_soft || 0, uFarSoft: g.far_soft || 0,
                uParallax: [(g.parallax || 0) * Math.sin(2 * Math.PI * now / Math.max(g.parallax_sec || 30, 1)), (g.parallax || 0) * 0.6 * Math.sin(2 * Math.PI * now * 0.73 / Math.max(g.parallax_sec || 30, 1) + 1)],
                uBevelLight: g.bevel_light, uBevelDark: g.bevel_dark, uGap: g.gap, uSplit: g.split, uSheen: g.sheen, uTumble: g.tumble,
                uSpread: g.spread, uDropGap: g.drop_gap, uEdgeColor: cl.lineColor, uEdgeTint: g.edge_tint,
            }), { uCrystal: this.crystalShown(), uPicture: this.picture.texture, uLens: this.lens.texture, uGem: this.gem.texture });
        } else if (name === 'shards') {
            // The pieces, then their lines drawn over them as crystal lit like neon.
            const s = SETTINGS.shards, cl = scene.shards;
            this.shardsPass.draw(this.shards.framebuffer, width, height, Object.assign(shared, {
                uCut: cl.cut, uBurst: scene.burst, uShow: cl.show, uLinesIn: cl.linesIn, uCells: s.cells, uSnapDeg: s.snap_deg,
                uTurnRange: s.turn_range_deg, uSpread: s.spread, uPictureGain: s.picture_gain, uContrast: s.contrast, uTint: s.tint,
                uEdgeWidth: s.edge_width, uCrystalShare: cl.crystalShare, uCrystalFill: s.crystal_fill, uCrystalReach: s.crystal_reach,
                uCellPop: s.cell_pop, uCellSpin: s.cell_spin,
            }), { sIn0: this.crystalShown(), sIn1: this.picture.texture, sIn2: this.gem.texture });
            const gl = this.gl;
            gl.bindTexture(gl.TEXTURE_2D, this.shards.texture);
            gl.generateMipmap(gl.TEXTURE_2D);
            // lines_soft: the pieces blurred line_facet_px wide (at the project's 540-pixel height).
            const sigma = s.line_facet_px * height / s.design_height / 2;
            this.blurPass.draw(this.blurA.framebuffer, width, height, { uRes: [width, height], uStep: [1 / width, 0], uSigma: sigma }, { sIn0: this.shards.texture });
            this.blurPass.draw(this.blurB.framebuffer, width, height, { uRes: [width, height], uStep: [0, 1 / height], uSigma: sigma }, { sIn0: this.blurA.texture });
            this.cellLinesPass.draw(fb, width, height, {
                uRes: [width, height], uLineRound: s.line_round, uLineFacets: s.line_facets, uLineBend: s.line_bend,
                uLineSplit: s.line_split, uLineGlint: s.line_glint, uLineEdge: s.line_edge, uLineNeon: s.line_neon,
                uLineGlow: s.line_glow, uLineFloor: s.line_floor, uLineHue: cl.lineHue, uLineColor: cl.lineColor,
            }, { sIn0: this.shards.texture, sIn1: this.blurB.texture });
        } else if (name === 'deck') {
            const deck = this.deck;
            const drawShader = (index, into) => {
                if (index === -1) { this.mixPass.draw(into, width, height, { uMix: 0 }, { uA: this.lens.texture, uB: this.lens.texture }); return; }
                const shaderName = deck.names[index];
                const uniforms = Object.assign({}, shared, this.deckControls(shaderName, shared));
                if (!SETTINGS.deck.hold.includes(shaderName)) { this.deckPasses[shaderName].draw(into, width, height, uniforms, textures); return; }
                // A held shader (deck.hold, the Kaleidoscope) is kept at the plain picture's brightness.
                this.drawHeld('deck', SETTINGS.deck, false, into, width, height, now, (to) => this.deckPasses[shaderName].draw(to, width, height, uniforms, textures));
            };
            if (deck.going === null) drawShader(deck.showing, fb);
            else {
                drawShader(deck.showing, this.deckA.framebuffer);
                drawShader(deck.going, this.deckB.framebuffer);
                this.mixPass.draw(fb, width, height, { uMix: deck.mix }, { uA: this.deckA.texture, uB: this.deckB.texture });
            }
        }
    }
    // The cast model's distance grid: half floats in a .dist file (R16F, which WebGL 2 filters
    // like any texture) and the folded normal as an 8-bit image, both from the project's atlas.
    loadModel(model, name = 'model') {
        const gl = this.gl, slot = (this.models[name] = this.models[name] || {});
        // The grid comes in models/<name>.js (loaded by a script tag, which a page opened from a
        // plain file can do where fetch can't), zlib-compressed and base64-encoded.
        const packed = (window.QRTZ_MODELS || {})[model.file.split('/').pop()];
        const unpack = async () => {
            if (!packed) throw new Error('no model data');
            const bytes = Uint8Array.from(atob(packed.dist), c => c.charCodeAt(0));
            const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
            return new Response(stream).arrayBuffer();
        };
        this.modelState = 'loading';
        unpack().then(buffer => {
            const halves = new Uint16Array(buffer);
            if (halves.length !== packed.side * packed.side) throw new Error('grid is ' + halves.length + ' values, expected ' + packed.side * packed.side);
            // (A sculpted crystal brings its own, finer grid; a cast one uses the settings'.)
            const grid = packed.grid || model.grid, side = Math.ceil(Math.sqrt(grid)) * grid;
            slot.grid = grid; slot.span = packed.span || model.span;
            // The file's rows run top to bottom; the shader counts rows from the bottom, as the
            // project's image does, so flip them.
            const flipped = new Uint16Array(halves.length);
            for (let y = 0; y < side; y++) flipped.set(halves.subarray(y * side, (y + 1) * side), (side - 1 - y) * side);
            const texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, side, side, 0, gl.RED, gl.HALF_FLOAT, flipped);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            slot.dist = texture; if (name === 'model') this.modelDist = texture;
            this.modelState = slot.normal ? 'ready' : 'loading';
        }).catch(e => { this.modelState = 'failed: ' + e.message; console.warn('model distance grid:', e); });
        const image = new Image();
        image.onload = () => {
            const texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            slot.normal = texture; if (name === 'model') this.modelNormal = texture;
            if (slot.dist) this.modelState = 'ready';
        };
        image.onerror = () => { this.modelState = 'failed: the normal image did not load'; };
        // A data URL counts as the page's own, so WebGL accepts it; an image file beside a page
        // opened from a plain file is "cross-origin" to WebGL and refused.
        if (packed) image.src = 'data:image/png;base64,' + packed.normal;
    }
    // A new picture. With one already on screen (and the photos on), the old one stays as
    // imageOld and the new one crossfades in over crossfade_bars, as the project's deck does;
    // `fade` false swaps at once.
    // keepPalette: don't switch the colours to the picture's own (a Take that also brings colours).
    setImage(image, fade = true, fadeBars = null, keepPalette = false) {
        const gl = this.gl;
        if (this.imageOld) gl.deleteTexture(this.imageOld.texture);
        this.imageOld = null;
        if (this.image && fade && this.photosOn) {
            this.imageOld = { texture: this.image, size: this.imageSize };
            this.imageFade = 0;
            this.imageFadeBars = fadeBars || SETTINGS.photo.crossfade_bars;
        } else if (this.image) {
            gl.deleteTexture(this.image);
        }
        this.image = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.image);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.imageSize = [image.naturalWidth || image.width, image.naturalHeight || image.height];
        this.imagePalette = imagePalette(image);
        this.photoMotion.newPicture(SETTINGS.photo);
        if (SETTINGS.palette_from_photos && !keepPalette) this.setPalette('picture');
    }
    // Choose a palette by name ('ember', 'tide', ...), or 'picture' for the open picture's own
    // colors. The colors on screen fade to it. False if that palette isn't there.
    setPalette(name) {
        let colors;
        if (name === 'picture') {
            colors = this.picturePalette();
            if (!colors) return false;
        } else if (SETTINGS.palettes[name]) {
            colors = SETTINGS.palettes[name].map(hexColor);
        } else return false;
        this.paletteName = name;
        this.paletteTarget = colors;
        return true;
    }
    // The open picture's four colors, pushed apart as the project does; null with no picture.
    picturePalette() {
        return this.imagePalette && this.imagePalette.map((c) => lively(c, SETTINGS.palette_saturation, SETTINGS.palette_contrast));
    }
    fadePalette(dt) {
        const change = Math.min(dt, 0.1) / SETTINGS.palette_fade_sec;
        for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
            const d = this.paletteTarget[i][k] - this.palette[i][k];
            this.palette[i][k] += Math.max(Math.min(d, change), -change);
        }
        // With a picture open and a fixed palette chosen, the picture itself takes the palette's
        // colors (its brightness through the palette), as the project's photo recolor does;
        // otherwise the scenes already match the picture and it shows as it is.
        const want = this.image && this.paletteName !== 'picture' ? 1 : 0;
        const step = Math.min(dt, 0.1) / SETTINGS.recolor_fade_sec;
        this.recolor += Math.max(Math.min(want - this.recolor, step), -step);
    }
    // A drop, for this picture. One fired by the Drop button is for Program alone: Preview (which
    // shares Program's sound) sits it out, and still follows the drops in the music.
    dropNow(sound) {
        if (this.lastFrame !== null && this.lastFrame < this.ownDropUntil) return true;
        return sound.drop > 0 && !(this.program && sound.drops && sound.drops.reason === 'button');
    }
    // A drop for this picture alone (Preview's own Drop button): Program and the sound never hear of it.
    tryDrop() { this.ownDropUntil = (this.lastFrame === null ? 0 : this.lastFrame) + SETTINGS.audio.drop_flag_hold_sec; }
    // How much of the crystal shows in its own place, 0 to 1, across the scenes fading now (st,
    // the scene state; scene, the clock's numbers): light_modes.hanging.caustic_scenes, with Grid
    // counting while it shows the plain crystal.
    crystalInPlace(st, scene) {
        const shares = SETTINGS.light.hanging.caustic_scenes;
        const share = (name) => { let a = shares[name] ?? 1; if (name === 'grid') a = Math.max(a, scene.plain); return a; };
        return share(st.from) + (share(st.to) - share(st.from)) * st.fade;
    }
    // How much of the rich backdrop (backdrop.glsl) shows while there is no photo, 0 to 1, across the scenes
    // fading now: photo.backdrop.scenes (any scene not named: 1).
    backdropRich() {
        const shares = SETTINGS.photo.backdrop.scenes, st = this.sceneState, share = (name) => shares[name] ?? 1;
        return share(st.from) + (share(st.to) - share(st.from)) * st.fade;
    }
    frame() {
        // Late frames, counted for the panel's log (operator.late_frame_ms): a frame is late when
        // the screen called for it this long after the one before. Not while paused, recording
        // or out of sight (the browser slows a page it can't show).
        const at = performance.now();
        if (this.frameAt !== null && !this.paused && !this.recording && document.visibilityState === 'visible') {
            const gap = at - this.frameAt;
            if (gap > SETTINGS.operator.late_frame_ms) { this.late.count++; this.late.worst = Math.max(this.late.worst, gap); }
        }
        this.frameAt = this.paused || this.recording ? null : at;
        if (this.recording) { /* recorder.js draws the frames */ }
        else if (this.lost) { /* the graphics chip dropped the picture: lostContext() starts the page again */ }
        else if (!this.paused) {
            // (An error in one scene is told once and never stops the output: the next frame, and any other scene, still comes.)
            try { this.render(performance.now() / 1000 - this.start); if (!this.program && !this.firstPicture) { this.firstPicture = true; performance.mark('qrtz:first-picture'); } }
            catch (e) { if (this.toldError !== e.message) console.error('scene ' + this.scene + ': ' + (e.stack || e.message)); this.toldError = e.message; }
        }
        else this.lastFrame = null;   // so the first frame back doesn't count the pause as one long step
        requestAnimationFrame(() => this.frame());
    }
    render(now) {
        const dt = this.lastFrame === null ? 0 : now - this.lastFrame;
        this.lastFrame = now;
        if (dt > 0) this.fps = follow(this.fps, 1 / dt, dt, 1);
        this.lightWatch(dt);
        this.resize();
        this.fadePalette(dt);
        const sound = this.sound, cfg = SETTINGS.crystal;
        const beats = sound.beats;
        let beat;
        if (this.program) {
            beat = this.program.beatCount > this.seenBeats;
            this.seenBeats = this.program.beatCount;
        } else {
            beat = beats.takeBeat();
            if (beat) this.beatCount++;
        }
        this.motion.explosion.mood = this.mood.value;
        // The scene this drop will play in: the held one, or on Auto the drop's own scene.
        const keeps = this.brain.held !== null && SETTINGS.scene_change.drop_keeps_held_scene, dropScenes = SETTINGS.scene_change.drop_scenes;
        this.motion.explosion.scene = this.fixedScene || (keeps ? this.sceneState.to : dropScenes[this.brain.dropTurn % dropScenes.length]);
        // (D79) Outside the scenes that keep the crystal's full movement, most of it is taken out: there the camera moves instead.
        { const st = this.sceneState, keep = cfg.calm_keep || [], of = (n) => (keep.includes(n) ? 0 : cfg.calm || 0);
          const want = this.fixedScene ? of(this.fixedScene) : st ? of(st.from) + (of(st.to) - of(st.from)) * Math.min(Math.max(st.fade || 0, 0), 1) : 0;
          this.motion.calm = follow(this.motion.calm || 0, want, dt, cfg.calm_sec || 2); }
        const values = this.motion.update(dt, beats.bpm, beats.barPhase, sound.levels.bass, sound.levels.mids, sound.levels.treble,
                                          beat, this.dropNow(sound), cfg);
        const gl = this.gl, width = this.canvas.width, height = this.canvas.height, res = [width, height];
        const rad = Math.PI / 180;
        // The picture bends and waves with the music (photo_fx.glsl), as photos do in the project.
        // The mood (D36) sets how far it bends: liquid for slow music, tight for hard.
        this.mood.update(dt, beats.bpm, this.clock.energy);
        const moodControls = Object.assign({}, this.controls, { warp: this.controls.warp * this.mood.between(SETTINGS.mood.warp) });
        const bass = Math.max(sound.levels.bass, 0);
        // The same levels counted against how loud each part has lately been (settings.json "live"), so a scene moves as far
        // to a quiet recording as to a loud one; under `floor` it stays quiet.
        for (const band of ['bass', 'mids', 'treble']) {
            const lc = SETTINGS.live, v = Math.max(sound.levels[band], 0), peak = this.livePeak;
            peak[band] = Math.max(v, peak[band] * Math.exp(-Math.min(dt, MAX_STEP_SEC) / lc.peak_sec), lc.floor);
            this.live[band] = Math.min(v / peak[band], 1);
        }
        this.photoMotion.update(dt, beats.bpm, beat, this.dropNow(sound), bass, Math.max(sound.levels.mids, 0), Math.max(sound.levels.treble, 0), this.clock.energy, SETTINGS.photo);
        if (this.image && this.photosOn) {
            const r = this.recolor, e = r * r * (3 - 2 * r);
            const photo = (target, texture, size) => this.photoPass.draw(target.framebuffer, width, height,
                Object.assign(this.photoMotion.uniforms(bass, SETTINGS.photo, moodControls),
                { uRes: res, uImageSize: size, uRecolor: e,
                  uColor0: this.palette[0], uColor1: this.palette[1], uColor2: this.palette[2], uColor3: this.palette[3] }), { uPicture: texture });
            if (this.imageOld) {
                // The crossfade from the last picture, over crossfade_bars at the tempo.
                this.imageFade += Math.min(dt, MAX_STEP_SEC) * beats.bpm / 60 / SETTINGS.beats_per_bar / this.imageFadeBars;
                photo(this.pictureA, this.imageOld.texture, this.imageOld.size);
                photo(this.pictureB, this.image, this.imageSize);
                this.mixPass.draw(this.picture.framebuffer, width, height, { uMix: ease(Math.min(this.imageFade, 1)) },
                                  { uA: this.pictureA.texture, uB: this.pictureB.texture });
                if (this.imageFade >= 1) { gl.deleteTexture(this.imageOld.texture); this.imageOld = null; }
            } else {
                photo(this.picture, this.image, this.imageSize);
            }
        } else {
            this.picturePass.draw(this.picture.framebuffer, width, height,
                { uRes: res, uTime: now, uRich: this.backdropRich(), uRichLight: SETTINGS.photo.backdrop.light, uRichDetail: SETTINGS.photo.backdrop.detail, uRichSpeed: SETTINGS.photo.backdrop.speed,
                  uColor0: this.palette[0], uColor1: this.palette[1], uColor2: this.palette[2], uColor3: this.palette[3] }, {});
        }
        // The Dive and Orbit moves (D39): the picture zooms in without end, or slides behind the
        // crystal while the camera circles it. Both ease back to the picture as it was.
        {
            const mv = SETTINGS.moves, dive = this.moves.dive, orbit = this.moves.orbit, step = Math.min(dt, MAX_STEP_SEC);
            const bars = step * beats.bpm / 60 / SETTINGS.beats_per_bar;
            if (dive.on) {
                dive.bars += bars;
                const grown = bars / Math.max(mv.dive.bars_per_doubling, 0.05) * ease(Math.min(dive.bars / Math.max(mv.dive.ease_bars, 0.05), 1));
                dive.z += grown; dive.speed = step > 0 ? grown / step : dive.speed;       // doublings a second
                if (dive.bars >= mv.dive.bars) this.endDive();
            } else if (dive.to !== null) {
                // Settling: on to the next whole doubling, where the picture is itself again,
                // slowing evenly from the speed it had, so nothing lurches.
                dive.settled += step;
                const f = Math.min(dive.settled / dive.settle, 1);
                dive.z = dive.from + (dive.to - dive.from) * (2 * f - f * f);
                if (f >= 1) { dive.z = 0; dive.to = null; }
            }
            let slide = 0;
            this.orbitNow = { turn: 0, rise: 0, closer: 0 };
            if (orbit.t !== null) {
                orbit.t += bars / Math.max(mv.orbit.bars, 0.05) * (orbit.hurry ? mv.orbit.hurry : 1);
                if (orbit.t >= 1) { orbit.t = null; orbit.hurry = false; }
                else {
                    const e = ease(orbit.t), bump = Math.sin(Math.PI * orbit.t) ** 2;
                    this.orbitNow = { turn: 360 * mv.orbit.turns * e, rise: mv.orbit.rise_deg * bump, closer: mv.orbit.closer * bump };
                    slide = mv.orbit.slide * e;
                }
            }
            if (dive.z > 0 || slide !== 0) {
                this.movePass.draw(this.moved.framebuffer, width, height, { uRes: res, uDive: dive.z, uSlide: slide, uCentre: mv.dive.centre }, { sIn0: this.picture.texture });
                const plain = this.picture; this.picture = this.moved; this.moved = plain;
            }
            values.angle += this.orbitNow.turn;
            values.swayTilt = (values.swayTilt || 0) + this.orbitNow.rise;
        }
        // A name or a logo through the crystal (D11): laid into the picture here, so the crystal
        // bends it and every scene takes it. It fades in and out over bars of the music.
        if (this.nameBars !== null) {
            const n = SETTINGS.name;
            this.nameBars += Math.min(dt, MAX_STEP_SEC) * beats.bpm / 60 / SETTINGS.beats_per_bar;
            const fade = Math.max(n.fade_bars, 1e-3);
            const shown = ease(Math.min(Math.max(Math.min(this.nameBars / fade, (n.show_bars - this.nameBars) / fade), 0), 1));
            if (this.nameBars >= n.show_bars) this.nameBars = null;
            else if (shown > 0) {
                this.drawName(width, height);
                this.namePass.draw(this.named.framebuffer, width, height, { uMix: shown, uSwell: n.swell * Math.min(bass, 1) },
                                   { sIn0: this.picture.texture, sIn1: this.nameTexture });
                const plain = this.picture; this.picture = this.named; this.named = plain;
            }
        }
        // The Layers shape's gap follows the bass kick (the bass against its own recent peak, so a
        // quiet track opens it as far as a loud one), and closes up while the gem melts through the sphere.
        const sliceBass = Math.min(Math.max(values.bassKick || 0, 0), 1);
        this.sliceOpen = this.sliceOpen || 0;
        const sliceSec = sliceBass > this.sliceOpen ? cfg.layer_open_sec : cfg.layer_close_sec;
        this.sliceOpen += (sliceBass - this.sliceOpen) * (1 - Math.exp(-Math.min(dt, 0.1) / Math.max(sliceSec, 1e-3)));
        const sliced = values.shapeA === SHAPE_NUMBERS.layers;
        const sliceGap = (cfg.layer_gap_min + (cfg.layer_gap_max - cfg.layer_gap_min) * this.sliceOpen) * (1 - values.toSphere);
        const common = {
            uRes: res,
            uAngle: (values.angle + values.twist) * rad,
            uFacetBase: cfg.facet_base, uFacetContrast: cfg.facet_contrast, uGlintGain: cfg.glint_gain,
            uSize: cfg.gem_size, uIor: cfg.ior, uRefraction: cfg.refraction, uDispersion: cfg.dispersion,
            uBreathe: values.breathe, uSparkle: values.sparkle,
            uShapeA: values.shapeA, uScale: 1, uOffsetX: values.offsetX || 0, uOffsetY: 0,
            uCameraDistance: cfg.camera_distance * (1 - this.orbitNow.closer), uLens: cfg.camera_lens,
            // Fewer samples while Program renders bigger only for clips: the extra pixels smooth
            // the crystal's edges already, and it halves the crystal's cost (clipFloor.samples).
            uSamples: this.clipRaised && this.clipFloor.samples > 0 ? this.clipFloor.samples
                : this.lightOn ? Math.min(cfg.render_samples, SETTINGS.lite.samples) : cfg.render_samples,
            uToSphere: values.toSphere, uSphereSize: cfg.sphere_size,
            uReal: cfg.real.amount, uRealDark: cfg.real.room, uRealLamps: cfg.real.lamps, uRealLampSize: cfg.real.lamp_size,
            uRealMirror: cfg.real.mirror, uRealReach: cfg.real.reach, uRealGlow: cfg.real.glow, uRealStone: cfg.real.stone,
        };
        // A crystal skin fills `amount` of what the crystal refracts; the background stays the picture.
        const skinStep = Math.min(dt, 0.1) / Math.max(SETTINGS.skins.fade_sec, 1e-3);
        this.skinMix = Math.min(Math.max(this.skinMix + (this.skinsOn && this.skin ? skinStep : -skinStep), 0), 1);
        let refracted = this.picture.texture;
        // In the Wheel door and Ink scenes the crystal is part of the place: it bends that scene's own picture
        // (as it was a frame ago), not the photo.
        const inside = [this.sceneState.to, this.sceneState.from].find((n) => (n === 'door' || n === 'ink' || n === 'drip' || (n === 'doodle' && !this.hasPhotos)) && this.holds && this.holds[n] && now - this.holds[n].at < 1 && now >= this.holds[n].at);
        if (inside) refracted = inside === 'ink' && this.inkBare ? this.inkBare.texture : inside === 'drip' && this.dripBare ? this.dripBare.texture : this.holds[inside].picture.texture;
        if (this.skinMix > 0 && this.skin) {
            this.skinPass.draw(this.refract.framebuffer, width, height, { uRes: res, uImageSize: this.skinSize, uMix: ease(this.skinMix) * SETTINGS.skins.amount },
                               { sIn0: this.picture.texture, sIn1: this.skin });
            refracted = this.refract.texture;
        }
        // In the Particles scene the crystal bends the scattered cloud, not the plain picture:
        // the cloud as it was drawn last frame (at rest the two are the same picture).
        const showing = this.sceneState;
        if (this.skinMix <= 0 && this.cloudDrawn && showing && showing.from === 'particles' && showing.to === 'particles')
            refracted = this.cloudFrames[this.cloudFlip].texture;
        const structure = values.shapeA >= 10;  // the eye or a model: a surface marched into, not facets
        const carved = this.models[values.shapeName] || this.models.model || {};  // which grid: the cluster, the skull or the bust
        const glass = Object.assign({}, cfg.statue, (cfg.statue_by || {})[values.shapeName]);  // its glass: the statue's, with this crystal's own numbers over it
        if (sliced) {
            // The Layers crystal: a hill of stacked contour slabs (crystal_topo.glsl). While the
            // crystal changes shape, the plain glass sphere is drawn first and the hill fades over it.
            const tp = SETTINGS.topo, fadeOut = Math.min(Math.max((values.toSphere - 0.25) / 0.75, 0), 1), opacity = 1 - ease(fadeOut);
            if (opacity < 1) {
                this.gemPass.draw(this.gem.framebuffer, width, height, Object.assign({}, common, {
                    uShapeA: 0, uShapeB: 0, uMorph: 0, uToSphere: 1, uTilt: cfg.gem_tilt_deg * rad, uRoll: 0, uGemEdge: cfg.gem_edge_glow,
                    uDiscoRows: cfg.disco_rows, uDiscoSize: cfg.disco_size, uDiscoGrout: cfg.disco_grout,
                    uDiscoScatter: cfg.disco_scatter, uDiscoTwinkle: cfg.disco_twinkle, uDiscoBubble: cfg.disco_bubble, uSlices: 0, uSliceGap: 0,
                }), { uPicture: refracted });
                gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            }
            this.terrain.update(Math.min(dt, MAX_STEP_SEC), beats.bpm, beats.barPhase, sound.levels.mids, this.mood.value, this.mood.between(SETTINGS.mood.pace), now);
            if (opacity > 0 && this.land) {
                // The model holds its view; the slabs move one by one (lift, turn, slide), and the land morphs.
                // It arrives the size of a crystal and spreads out into a map wider than the picture
                // (and gathers again as it leaves, with its fade).
                // In the scenes of `spread_scenes` it spreads only that share (0: it stays the size of a crystal), so the
                // scene's own pieces and particles show round it; eased over `spread_scene_sec` as the scene changes.
                const shares = tp.spread_scenes || {}, state = this.sceneState, share = (name) => shares[name] ?? 1;
                const wanted = share(state.from) + (share(state.to) - share(state.from)) * state.fade;
                this.layersShare = follow(this.layersShare === undefined ? wanted : this.layersShare, wanted, Math.min(dt, MAX_STEP_SEC), tp.spread_scene_sec);
                const sp = ease(this.terrain.spread) * ease(Math.min(Math.max(opacity, 0), 1)) * Math.min(Math.max(tp.spread, 0), 1) * (1 - values.toSphere) * this.layersShare;
                const along = (a, b) => a + (b - a) * sp;
                const small = cfg.gem_size * tp.size * (1 - 0.4 * values.toSphere);
                const size = along(small, cfg.gem_size * tp.spread_size), turning = (values.angle + values.twist) * rad;
                const still = along(1, tp.spread_twist * small / size);     // the slabs turn and slide less on a wide map
                const shade = hexColor(tp.shade).map((v, i) => v + (this.palette[1][i] - v) * tp.palette);
                const terrain = this.terrain.uniforms(), blending = gl.isEnabled(gl.BLEND);
                // The land's height, into its small image (never blended), for the slabs to read.
                gl.disable(gl.BLEND);
                this.topoLandPass.draw(this.land.framebuffer, this.land.side, this.land.side, {
                    uLandA: terrain.uLandA, uLandB: terrain.uLandB, uMorph: terrain.uMorph,
                    uFreq: tp.freq, uDetail: tp.detail, uShift: [now * tp.drift, now * tp.drift * 0.6], uSea: terrain.uSea, uCoast: tp.coast,
                    uZoom: along(1, tp.spread_zoom), uSurround: tp.surround * sp }, {});
                if (blending) gl.enable(gl.BLEND);
                this.topoPass.draw(this.gem.framebuffer, width, height, {
                    uWave: terrain.uWave, uSlide: terrain.uSlide * still,
                    uRes: res, uView: tp.view_deg * rad + tp.turn * turning, uTilt: along(tp.tilt_deg, tp.spread_tilt_deg) * rad,
                    uRadius: size, uHeight: along(small * tp.height, size * tp.spread_height), uLayers: Math.min(Math.max(Math.round(tp.layers), 2), 24),
                    uGap: (tp.gap_min + (tp.gap_max - tp.gap_min) * this.sliceOpen) * (1 - values.toSphere),
                    uWaves: tp.waves, uWaveAmount: tp.wave_amount,
                    uTwist: tp.twist_deg * rad * (1 - values.toSphere) * still, uTwistPhase: turning * tp.twist_swings, uTwistLag: tp.twist_lag_deg * rad,
                    uTime: now, uOffsetX: values.offsetX || 0, uCameraDistance: cfg.camera_distance * (1 - this.orbitNow.closer), uLens: cfg.camera_lens,
                    uSteps: along(tp.steps, tp.spread_steps), uSamples: this.clipRaised || this.lightOn ? 1 : tp.samples, uGlass: tp.glass, uTint: hexColor(tp.tint), uTintTop: hexColor(tp.tint).map((v, i) => v + (this.palette[3][i] - v) * tp.top_tint), uShade: shade,
                    uIor: cfg.ior, uRefraction: cfg.refraction * tp.bend, uDispersion: cfg.dispersion * tp.fire, uFacetBase: cfg.facet_base, uFacetContrast: cfg.facet_contrast,
                    uBreathe: values.breathe, uSparkle: values.sparkle, uDepth: tp.depth, uRim: tp.rim,
                    uEdgeColor: this.palette[3], uEdge: tp.edge, uShadow: tp.shadow, uOpacity: opacity,
                }, { uPicture: refracted, uLand: this.land.texture });
            }
            gl.disable(gl.BLEND);
        } else if (values.shapeA === SHAPE_NUMBERS.ball) {
            // The Particle ball (D30): glass and points. It reads the touch points as they were
            // last frame (they move on further down). Its points change figure every few bars.
            this.ball.step(Math.min(dt, MAX_STEP_SEC) * beats.bpm / 60 / SETTINGS.beats_per_bar, this.mood.value, values.explode);
            this.ball.live(Math.min(dt, MAX_STEP_SEC), bass, this.sound.levels.mids);
            this.ball.draw(this.gem, width, height, { palette: this.palette,
                radius: cfg.gem_size * (SETTINGS.ball.size + (cfg.sphere_size - SETTINGS.ball.size) * values.toSphere) * (1 + values.breathe),
                offsetX: values.offsetX || 0, cameraDistance: cfg.camera_distance * (1 - this.orbitNow.closer), lens: cfg.camera_lens, ior: cfg.ior,
                refraction: cfg.refraction, angle: (values.angle + values.twist) * rad, tilt: (cfg.gem_tilt_deg + values.swayTilt) * rad,
                time: now, toSphere: values.toSphere, sparkle: values.sparkle, explode: values.explode,
            }, this.touch, refracted);
        } else if (structure && (values.shapeA !== 11 || (carved.dist && carved.normal))) {
            this.structurePass.draw(this.gem.framebuffer, width, height, Object.assign(common, {
                uEdgeGlow: 0, uEyeIris: cfg.eye_iris, uEyePupil: cfg.eye_pupil,
                uEyeSclera: cfg.eye_sclera, uEyeVeins: cfg.eye_veins, uEyeIrisColor: cfg.eye_iris_color,
                uEyeIrisTint: cfg.eye_iris_tint, uEyeCatchlight: cfg.eye_catchlight,
                uEyeX: values.eyeX * rad, uEyeY: values.eyeY * rad, uEyeBlink: values.eyeBlink,
                uStructureSize: cfg.structure_size * (values.shapeA === SHAPE_NUMBERS.model ? glass.size : 1),
                uStatueFire: glass.fire, uStatueBody: glass.body, uStatueTint: glass.tint, uStatueSheen: glass.sheen,
                uStatueCalm: glass.calm, uStatueFrost: glass.frost, uEyeWet: cfg.eye_wet, uStructureLean: cfg.structure_lean_deg * rad, uStructureEdge: cfg.structure_edge_glow,
                uModelGrid: carved.grid || cfg.model.grid, uModelSpan: carved.span || cfg.model.span, uModelTilt: cfg.model_tilt_deg * rad,
            }), { uPicture: refracted, uModelDist: carved.dist || this.picture.texture, uModelNormal: carved.normal || this.picture.texture });
        } else {
            this.gemPass.draw(this.gem.framebuffer, width, height, Object.assign(common, {
                // A model still loading stands in as a brilliant.
                uShapeA: structure ? 0 : values.shapeA, uShapeB: values.shapeB, uMorph: 0,
                // Real glass bends further and splits colour less (the Disco ball keeps its own numbers).
                uRefraction: cfg.refraction * (values.shapeA === SHAPE_NUMBERS.disco ? 1 : 1 + (cfg.real.bend - 1) * cfg.real.amount),
                uDispersion: cfg.dispersion * (values.shapeA === SHAPE_NUMBERS.disco ? 1 : 1 + (cfg.real.fire - 1) * cfg.real.amount),
                uTilt: (cfg.gem_tilt_deg + values.swayTilt) * rad, uRoll: values.swayRoll * rad, uGemEdge: cfg.gem_edge_glow,
                uDiscoRows: cfg.disco_rows, uDiscoSize: cfg.disco_size, uDiscoGrout: cfg.disco_grout,
                uDiscoScatter: cfg.disco_scatter, uDiscoTwinkle: cfg.disco_twinkle, uDiscoBubble: cfg.disco_bubble,
                uSlices: sliced ? cfg.layer_count : 0, uSliceGap: sliceGap,
            }), { uPicture: refracted });
        }
        const breaking = values.shapeA !== SHAPE_NUMBERS.ball && values.explode > 0.001;
        const cut = [this.crystal.framebuffer, width, height, {
            uRes: res,
            // The Particle ball scatters its own points on a drop, so it isn't cut into shards.
            uExplode: values.shapeA === SHAPE_NUMBERS.ball ? 0 : values.explode, uGemShrink: cfg.gem_size / cfg.shard_gem_size, uShardSpread: cfg.shard_spread,
            uShardSize: values.shardSize,
            // Slices keep the crystal's own size, so each slab stays whole.
            uShardGrow: values.shardWay === 2 ? cfg.gem_size / cfg.shard_gem_size : cfg.shard_grow * SHARD_WAY_GROW[values.shardWay], uShardSpin: cfg.shard_spin * SHARD_WAY_ASKEW[values.shardWay],
            uShardTurn: values.shardTurn * SHARD_WAY_SPIN[values.shardWay], uCloudTurn: values.shardTurn * SHARD_WAY_TURN[values.shardWay],
            uShardWay: values.shardWay, uShardSeed: values.shardSeed, uShardClock: values.shardClock, uShardWind: cfg.shard_wind,
            uShardSlide: cfg.shard_slide, uShardRing: cfg.shard_ring, uShardFall: cfg.shard_fall_per_bar,
            uShardSpinMax: cfg.shard_spin_max, uShardPulse: values.shardPulse, uShardPulseSize: cfg.shard_pulse_size,
            uShardLife: [cfg.shard_stagger, cfg.shard_float, cfg.shard_drift, cfg.shard_pulse_push], uShardTumble: [cfg.shard_tumble, cfg.shard_flip_max, cfg.shard_crack],
            uShardDepth: cfg.shard_depth * SHARD_WAY_DEPTH[values.shardWay], uShardLean: cfg.shard_lean, uShardFlash: cfg.shard_flash, uShardClear: cfg.shard_clear,
            uShardBend: cfg.shard_bend, uShardBevel: cfg.shard_bevel,
            uBackgroundDim: cfg.background_dim, uShadow: cfg.halo_shadow, uWhiteKnee: cfg.white_knee, uWhiteMax: cfg.white_max,
        }, { uGem: this.gem.texture, uPicture: this.picture.texture }];
        const table = () => { if (this.shardTable) this.tablePass.draw(this.shardTable.framebuffer, 17, 17, cut[3], cut[4]); };
        const withTable = this.shardTable ? [...cut.slice(0, 4), Object.assign({ uShardTable: this.shardTable.texture }, cut[4])] : cut;
        // The breaking pass is drawn once at the start, so the first drop doesn't wait while the graphics chip builds it.
        const quads = this.shardQuads && SETTINGS.crystal.shard_quads && this.shardQuads.base.ready() && this.shardQuads.piece.ready() ? this.shardQuads : null;
        const pieces = () => {
            if (!quads) { table(); this.shatterPass.draw(...withTable); return; }
            const blended = gl.isEnabled(gl.BLEND);
            if (blended) gl.disable(gl.BLEND);
            quads.base.draw(...cut);
            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);          // each piece over what is under it
            quads.piece.strips(...cut, quads.vertices, 289);
            if (!blended) gl.disable(gl.BLEND);
        };
        if (!this.shatterWarm && (!this.shardQuads || quads || this.shardQuads.base.failed || this.shardQuads.piece.failed)) { this.shatterWarm = true; pieces(); }
        if (breaking) pieces(); else this.wholePass.draw(...cut);
        // The Mandala's paint reads blurred copies of the picture.
        gl.bindTexture(gl.TEXTURE_2D, this.picture.texture);
        gl.generateMipmap(gl.TEXTURE_2D);
        // The crystal over the picture at full brightness, which the scenes and the deck read.
        this.lensPass.draw(this.lens.framebuffer, width, height, { uRes: res, uBackgroundDim: cfg.background_dim },
                           { uCrystal: this.crystal.texture, uPicture: this.picture.texture });
        // The scene on top of it all, crossfading when it changes.
        const scene = this.clock.update(dt, beats.bpm, beat, beats.barPhase, values.angle,
                                        sound.levels.bass, sound.levels.mids, sound.levels.treble, this.dropNow(sound));
        // (Dec 22, 2026, the owner: the Mandala's "music and movements flow so much more eloquently ... than others"; "identify what
        // it is and apply to the rest".) What the Mandala and the Grid move on is the scene clock's kick: the bass against the song's
        // own loudest bass of late, up in kick_rise_sec and down in kick_fall_sec, so every kick drum is one full, soft push in any
        // song. Topo lines, Sound city, Glass pipes, Liquid glass, Twin vortex and Shadow dancers took the plain bass level,
        // smoothed over 0.2 to 0.5 s: measured on the demo track, a tenth of that movement. They now take the kick (`kick_share`
        // of it; 0: the plain bass as before), with next to none of their own smoothing left on top.
        const kickShare = Math.min(Math.max(SETTINGS.scenes.kick_share, 0), 1);
        const kickIn = (plain) => Math.min(Math.max(plain, 0), 1) * (1 - kickShare) + Math.min(Math.max(scene.kick || 0, 0), 1) * kickShare;
        const kickSec = (sec) => sec * (1 - kickShare) + 0.03 * kickShare;
        // The Shards glass breaks a step on each beat (D38).
        this.glassState = this.glass.update(dt, Math.min(dt, MAX_STEP_SEC) * beats.bpm / 60 / SETTINGS.beats_per_bar, beat, scene.burst,
                                            this.mood, SETTINGS.shards.glass, this.canvas.width / Math.max(this.canvas.height, 1));
        // When the music changes section, the crystal melts into its next shape, as in the project
        // (crystal_motion.py reads the scene clock's music_section); it takes effect next frame.
        if (this.lastSection !== undefined && scene.section !== this.lastSection) this.motion.autoChange(cfg);
        this.motion.sceneNow = this.sceneState.to;
        this.lastSection = scene.section;
        this.deck.update(scene.bar, Math.min(dt, MAX_STEP_SEC) * beats.bpm / 60 / SETTINGS.beats_per_bar);
        // The Topography scene's land: it morphs, slides toward the viewer with the mids and rises with the bass (D41).
        {
            const tg = SETTINGS.topography, ts = this.topoScene, step = Math.min(dt, MAX_STEP_SEC);
            ts.terrain.update(step, beats.bpm, beats.barPhase, sound.levels.mids, this.mood.value, this.mood.between(SETTINGS.mood.pace), null);
            ts.scroll += step * (tg.speed + tg.mids_speed * Math.min(Math.max(sound.levels.mids, 0), 1));
            ts.bass = follow(ts.bass, kickIn(bass), step, kickSec(tg.bass_sec));
        }
        // The Sound terrain's land: this moment's sound becomes a new ridge at the far edge (D20).
        this.soundLand.update(Math.min(dt, MAX_STEP_SEC), sound.levels, Math.min(Math.max(scene.burst || 0, 0), 1));
        // The Sound city (D48): sixteen bands of the sound, each smoothed, are the buildings' heights.
        {
            const ct = SETTINGS.city, cs = this.cityState, step = Math.min(dt, MAX_STEP_SEC), count = cs.bands.length;
            const bins = sound.playing && sound.bins && sound.context && sound.analyser ? sound.bins : null;
            const raw = new Array(count).fill(0);
            if (bins) {
                // Each band is a slice of the spectrum, evenly spaced by pitch from `from_hz` to `to_hz`; its level is how
                // far its loudest part stands above `floor_db`, with `tilt_db` more for the highest band (highs are quieter).
                const perBin = sound.context.sampleRate / sound.analyser.fftSize, ratio = Math.pow(ct.to_hz / ct.from_hz, 1 / count);
                for (let i = 0; i < count; i++) {
                    const lo = Math.max(Math.floor(ct.from_hz * Math.pow(ratio, i) / perBin), 1);
                    const hi = Math.min(Math.max(Math.ceil(ct.from_hz * Math.pow(ratio, i + 1) / perBin), lo + 1), bins.length);
                    let top = -200;
                    for (let k = lo; k < hi; k++) if (bins[k] > top) top = bins[k];
                    raw[i] = Math.min(Math.max((top + ct.tilt_db * i / (count - 1) - ct.floor_db) / Math.max(-ct.floor_db - ct.top_db, 1), 0), 1);
                }
            } else {
                // No spectrum (no sound yet): the three bands the rest of the page reads, spread across the sixteen.
                const l = [bass, sound.levels.mids, sound.levels.treble].map((v) => Math.min(Math.max(v || 0, 0), 1));
                for (let i = 0; i < count; i++) { const f = i / (count - 1) * 2; raw[i] = f < 1 ? l[0] + (l[1] - l[0]) * f : l[1] + (l[2] - l[1]) * (f - 1); }
            }
            // The loudest band lately fills the tallest building (so quiet and loud music both fill the skyline).
            cs.peak = Math.max(follow(cs.peak, 0.15, step, ct.peak_sec), ...raw, 0.15);
            for (let i = 0; i < count; i++) {
                const want = Math.pow(raw[i] / cs.peak, ct.power);
                cs.bands[i] = follow(cs.bands[i], want, step, want > cs.bands[i] ? ct.rise_sec : ct.fall_sec);
            }
            cs.bass = follow(cs.bass, kickIn(bass), step, kickSec(ct.bass_sec));
            // Down the street: `speed` blocks a second, `bass_speed` times faster at full bass (2400 blocks: 16 bands x the cross streets).
            cs.travel = (cs.travel + step * ct.speed * (1 + (ct.bass_speed - 1) * cs.bass)) % 2400;
            cs.near = follow(cs.near || 0, Math.min(Math.max(scene.energy || 0, 0), 1), step, ct.crystal_near_sec);       // the camera closes on the crystal as the music fills
            // Which band a building takes changes every `order_bars` bars.
            const orders = ct.orders && ct.orders.length ? ct.orders : [0];
            if (cs.bar === null) cs.bar = scene.bar;
            if (scene.bar - cs.bar >= ct.order_bars) {
                cs.bar = scene.bar; cs.at = (cs.at + 1) % orders.length;
                cs.a = cs.morph > 0.5 ? cs.b : cs.a; cs.b = orders[cs.at]; cs.morph = 0;
            }
            cs.morph = Math.min(cs.morph + step / Math.max(ct.morph_sec, 0.05), 1);
        }
        // The Funhouse scene (D81): the music's flow walks the camera down the hall, the mids turn its head, the bass bends
        // the mirrors and each beat bows them, all eased. Every visit is another funhouse; a drop melts every mirror into another shape.
        {
            const fc = SETTINGS.funhouse, fs = this.funState, step = Math.min(dt, MAX_STEP_SEC), unit = (v) => Math.min(Math.max(v || 0, 0), 1);
            const st = this.sceneState, on = this.fixedScene === 'funhouse' || (st && (st.from === 'funhouse' || st.to === 'funhouse'));
            if (on && !fs.on) { fs.seedA = Math.random() * 90; fs.melt = 0; fs.melting = false; }
            fs.on = on;
            const drop = (scene.burst || 0) > 0.5;
            if (drop && !fs.dropped && !fs.melting) { fs.seedB = Math.random() * 90; fs.melting = true; fs.melt = 0; }
            fs.dropped = drop;
            if (fs.melting) { fs.melt += step / Math.max(fc.melt_sec, 0.1); if (fs.melt >= 1) { fs.seedA = fs.seedB; fs.melt = 0; fs.melting = false; } }
            fs.bass = follow(fs.bass, kickIn(bass), step, kickSec(0.3));
            fs.mids = follow(fs.mids, unit(sound.levels.mids), step, 0.5);
            fs.clock += step * (0.5 + fs.mids);
            const far = (scene.flow || 0) * fc.walk, long = Math.max(fc.mirror_long, 0.1), passed = Math.floor(far / long);
            fs.at = far - passed * long; fs.panel = passed % 4096;
            const a = 2 * Math.PI * fs.clock / Math.max(fc.look_sec, 1);
            fs.yaw = fc.look * Math.sin(a); fs.aside = fc.aside * Math.sin(a * 0.5 + 1); fs.tip = fc.tip * Math.sin(a * 0.73 + 2); fs.roll = fc.roll * Math.sin(a * 0.5 + 0.4);
            const beatAt = (sound.beats ? sound.beats.barPhase || 0 : 0) * SETTINGS.beats_per_bar, b = beatAt - Math.floor(beatAt);
            const ease = (lo, hi, v) => { const t = Math.min(Math.max((v - lo) / Math.max(hi - lo, 1e-6), 0), 1); return t * t * (3 - 2 * t); };
            fs.bow = follow(fs.bow, ease(0, fc.bow_rise, b) * (1 - ease(fc.bow_rise, 1, b)) * (0.35 + 0.65 * unit(scene.energy)), step, 0.05);
        }
        // The Supernova scene (D84): the charge before a drop, the detonation on it, the ride after it. A drop it can see coming
        // (one marked in the track, or a breakdown the drop detector has heard) charges it; held by hand with none in sight, it
        // charges and sets itself off every `every_bars`. Every number is eased, so the flight turns and surges but never jumps.
        {
            const nc = SETTINGS.supernova, ns = this.novaState, step = Math.min(dt, MAX_STEP_SEC), unit = (v) => Math.min(Math.max(v || 0, 0), 1);
            const st = this.sceneState, on = this.fixedScene === 'supernova' || (st && (st.from === 'supernova' || st.to === 'supernova'));
            const beatSec = 60 / Math.max(beats.bpm || 120, 30), bpb = SETTINGS.beats_per_bar, barSec = beatSec * bpb;
            const drop = (scene.burst || 0) > 0.5;
            if (on && !ns.on) {
                ns.seed = Math.random() * 90; ns.dir = Math.random() < 0.5 ? -1 : 1; ns.charge = 0; ns.own = false; ns.armedFor = 0;
                ns.since = drop ? 0 : 1e4; ns.barsSince = drop ? 0 : Math.max(nc.every_bars - nc.enter_bars, 0);
            }
            ns.on = on;
            if (on) {
                if (drop && !ns.dropped) { ns.since = 0; ns.barsSince = 0; ns.dir = -ns.dir; ns.own = false; }   // the detonation
                ns.since = Math.min(ns.since + step / beatSec, 1e4); ns.barsSince += step / barSec;
                const barAt = beats.barPhase || 0, newBar = ns.lastBar !== null && ns.lastBar - barAt > 0.5; ns.lastBar = barAt;
                // How near the next drop is, 0 to 1, as far as anyone can tell.
                let want = 0, known = false;
                const at = sound.markedDrops && sound.markedDrops.length && sound.trackTime ? sound.trackTime() : null;
                if (at !== null) for (const mark of sound.markedDrops) if (mark > at) {
                    const bars = (mark - at) / barSec;
                    if (bars < nc.charge_bars + 8) known = true;
                    want = Math.max(want, 1 - bars / Math.max(nc.charge_bars, 0.5));
                }
                if (sound.drops && sound.drops.armed) { ns.armedFor += step; known = true; want = Math.max(want, ns.armedFor / Math.max(nc.build_sec, 0.5)); } else ns.armedFor = 0;
                const held = this.fixedScene === 'supernova' || (this.brain && this.brain.held !== null);
                if (!known && held) {
                    want = Math.max(want, (ns.barsSince - (nc.every_bars - nc.charge_bars)) / Math.max(nc.charge_bars, 0.5));
                    if (ns.barsSince >= nc.every_bars && newBar && !ns.own) { ns.own = true; this.tryDrop(); }
                }
                want = ns.since > 2 * bpb ? unit(want) : 0;                 // nothing charges in the first bars after a detonation
                ns.charge = follow(ns.charge, want, step, want > ns.charge ? 0.8 : 0.15);
                ns.bass = follow(ns.bass, kickIn(bass), step, kickSec(0.25));
                ns.mids = follow(ns.mids, unit(sound.levels.mids), step, 0.5);
                const blast = Math.exp(-ns.since / Math.max(nc.blast_beats, 0.1)), ride = 1 - ease(Math.min(ns.since / Math.max(nc.ride_bars * bpb, 1), 1));
                const flight = (nc.cruise + (nc.ride - nc.cruise) * ride + nc.blast * blast) * (1 + nc.bass_surge * ns.bass);
                ns.speed = follow(ns.speed, flight * (1 - ns.charge) - nc.charge_pull * ns.charge, step, nc.accel_sec);
                ns.travel = ((ns.travel + ns.speed * step) % 4096 + 4096) % 4096;
                ns.rollRate = follow(ns.rollRate, ns.dir * (nc.roll + nc.roll_mids * ns.mids + nc.roll_blast * blast) * (1 - ns.charge), step, 0.25);
                ns.roll = ((ns.roll + ns.rollRate * step) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
                ns.clock += step * (0.5 + ns.mids);
                const lit = ns.since < nc.bloom_beats ? 1 : 0;
                ns.bloom = follow(ns.bloom, lit, step, lit ? nc.bloom_rise : nc.bloom_beats * beatSec * 0.5);
            }
            ns.dropped = drop;
        }
        // The Shadow dancers scene (D56): the dance's clock runs faster the fuller the mids; everything eased, so it stays fluid.
        {
            const sc = SETTINGS.shadows, ss = this.shadowState, step = Math.min(dt, MAX_STEP_SEC), unit = (v) => Math.min(Math.max(v || 0, 0), 1);
            ss.bass = follow(ss.bass, kickIn(bass), step, kickSec(0.35));
            ss.mids = follow(ss.mids, unit(sound.levels.mids), step, 0.5);
            ss.energy = follow(ss.energy, unit(scene.energy), step, 1.5);
            ss.jump = follow(ss.jump, unit(scene.burst), step, 0.35);
            ss.clock += step * (sc.speed + sc.mids_speed * ss.mids);
            ss.form += step / Math.max(sc.form_sec, 1) * (0.5 + ss.energy);
            const phase = 2 * Math.PI * (sound.beats ? sound.beats.barPhase || 0 : 0) * SETTINGS.beats_per_bar;
            ss.bx = follow(ss.bx, Math.cos(phase), step, 0.07); ss.by = follow(ss.by, Math.sin(phase), step, 0.07);
        }
        // The Garden (D89): its clock leaps one step on every beat (and creeps on by itself when no beat is heard), and every
        // plant grows, flowers and seeds by it. A drop sends the garden a few beats ahead and lets every open flower's seeds go.
        {
            const gc = SETTINGS.garden, gs = this.gardenState, step = Math.min(dt, MAX_STEP_SEC), unit = (v) => Math.min(Math.max(v || 0, 0), 1);
            const burst = unit(scene.burst), dropped = burst > 0.5 && gs.lastBurst <= 0.5;
            gs.lastBurst = burst;
            gs.sinceBeat += step;
            if (beat) { gs.target += gc.beat_step; gs.sinceBeat = 0; gs.beats += 1; }
            else if (gs.sinceBeat > gc.idle_after_sec) gs.target += step * gc.idle_steps_per_sec;
            if (dropped) gs.target += gc.drop_steps;
            gs.clock = follow(gs.clock, gs.target, step, gc.grow_sec);
            gs.flex[0] = gs.kick.update(step, scene.kick, gc.hit_drift, gc.hit_span, gc.flex_rise_sec, gc.flex_fall_sec);
            for (let k = 1; k < 4; k++) gs.flex[k] = follow(gs.flex[k], gs.flex[k - 1], step, gc.flex_lag_sec);
            gs.burst = follow(gs.burst, burst, step, burst > gs.burst ? gc.burst_rise_sec : gc.burst_fall_sec);
            gs.mids = follow(gs.mids, unit(sound.levels.mids), step, 0.4);
            gs.colorTurn = (gs.colorTurn + step * (gc.color_speed + gc.color_mids * gs.mids)) % 64;
            // The camera goes round the garden; every `shot_beats` beats and on a drop it is dealt another height, distance and lens, and glides there.
            if (gs.beats >= gc.shot_beats || dropped) {
                gs.beats = 0;
                const close = Math.random() < gc.close_chance;
                gs.to = { pitch: gc.pitch_min + (gc.pitch_max - gc.pitch_min) * Math.random(), dist: close ? gc.dist_close : gc.dist_min + (gc.dist_max - gc.dist_min) * Math.random(),
                          zoom: close ? gc.zoom_close : gc.zoom_min + (gc.zoom_max - gc.zoom_min) * Math.random(), focus: (Math.random() * 2 - 1) * gc.focus_range };
                if (Math.random() < gc.turn_back_chance) gs.wayTo = -gs.wayTo;
            }
            gs.way = follow(gs.way, gs.wayTo, step, gc.shot_glide_sec);
            gs.yaw = (gs.yaw + step * (gc.orbit + gc.orbit_mids * gs.mids) * gs.way + Math.PI * 2) % (Math.PI * 2);
            for (const key in gs.to) {
                gs.mid[key] = follow(gs.mid[key], gs.to[key], step, gc.shot_glide_sec);
                gs.cam[key] = follow(gs.cam[key], gs.mid[key], step, gc.shot_glide_sec);
            }
        }
        // Fibre optics (D71): the music moves the pulses along the strands, the bass opens the bundle, the mids turn it.
        {
            const fc = SETTINGS.fibre, fs = this.fibreState, step = Math.min(dt, MAX_STEP_SEC), unit = (v) => Math.min(Math.max(v || 0, 0), 1);
            fs.bass = follow(fs.bass, kickIn(bass), step, kickSec(fc.spread_sec));
            fs.mids = follow(fs.mids, unit(sound.levels.mids), step, 0.4);
            fs.energy = follow(fs.energy, unit(scene.energy), step, 1);
            fs.turn = (fs.turn + step * (fc.spin + fc.mids_spin * fs.mids)) % (Math.PI * 2);
            fs.travelTo += step * (fc.speed + fc.energy_speed * fs.energy) + (beat ? fc.beat_push : 0);
            fs.travel = follow(fs.travel, fs.travelTo, step, fc.glide_sec);
            // The camera (D74): a new shot is dealt every `shot_beats` beats and on a drop; the camera glides to it, easing out and in.
            const burst = unit(scene.burst), dropped = burst > 0.5 && fs.lastBurst <= 0.5;
            fs.lastBurst = burst;
            if (beat) fs.beats += 1;
            if (fs.beats >= fc.shot_beats || dropped) {
                fs.beats = 0;
                const both = () => Math.random() * 2 - 1, close = Math.random() < fc.close_chance;
                const zoom = close ? fc.zoom_max - (fc.zoom_max - fc.zoom_min) * 0.35 * Math.random() : fc.zoom_min + (fc.zoom_max - fc.zoom_min) * 0.45 * Math.random();
                fs.to = { pitch: both() * fc.pitch_max, roll: both() * fc.roll_max, zoom, px: both() * fc.pan_max * zoom, py: both() * fc.pan_max * 0.6 * zoom,
                          focus: both() * ((fc.spray && fc.spray.focus_range) || 0) };
            }
            for (const key in fs.to) {
                fs.mid[key] = follow(fs.mid[key], fs.to[key], step, fc.shot_glide_sec);
                fs.cam[key] = follow(fs.cam[key], fs.mid[key], step, fc.shot_glide_sec);
            }
            // The spray (Dec 28, 2026). Each kick is handed along the strand, root to tip, every place a moment after the last;
            // a drop blows the strands out straight; the colours go round the bundle; the forms take turns, melting into each other.
            const sp = fc.spray || {};
            fs.flex[0] = fs.kick.update(step, scene.kick, sp.hit_drift, sp.hit_span, sp.flex_rise_sec, sp.flex_fall_sec);
            for (let k = 1; k < 4; k++) fs.flex[k] = follow(fs.flex[k], fs.flex[k - 1], step, sp.flex_lag_sec);
            fs.burstNow = follow(fs.burstNow, burst, step, burst > fs.burstNow ? sp.burst_rise_sec : sp.burst_fall_sec);
            fs.colorTurn = (fs.colorTurn + step * ((sp.color_speed || 0) + (sp.color_mids || 0) * fs.mids)) % 64;
            const formNames = Object.keys(sp.forms || {});
            if (beat) fs.formBeats += 1;
            if (formNames.length && (fs.form === null || fs.formBeats >= sp.form_bars * SETTINGS.beats_per_bar || dropped)) {
                const first = fs.form === null, others = formNames.filter((n) => n !== fs.form);
                fs.form = first ? formNames[0] : others.length ? choice(others) : formNames[0];
                const to = FIBRE_FORM_KEYS.map((key) => Number(sp.forms[fs.form][key]) || 0);
                fs.formFrom = first ? to : fs.formNow.slice(); fs.formTo = to; fs.formMix = first ? 1 : 0; fs.formBeats = 0;
            }
            if (fs.formTo) {
                fs.formMix = Math.min(fs.formMix + step / Math.max(sp.form_sec, 0.1), 1);
                const e = ease(fs.formMix);
                fs.formNow = fs.formFrom.map((a, k) => a + (fs.formTo[k] - a) * e);
            }
        }
        // The Glass pipes scene (D51): the tubes grow with the beat; full, they stay, draw back, and a new set starts.
        {
            const pc = SETTINGS.pipes, ps = this.pipesState, step = Math.min(dt, MAX_STEP_SEC), unit = (v) => Math.min(Math.max(v || 0, 0), 1);
            ps.bass = follow(ps.bass, kickIn(bass), step, kickSec(0.2));
            ps.mids = follow(ps.mids, unit(sound.levels.mids), step, 0.4);
            ps.turn = (ps.turn + step * (pc.spin + pc.mids_spin * ps.mids)) % (Math.PI * 2);
            const burst = unit(scene.burst), dropped = burst > 0.5 && ps.lastBurst <= 0.5;
            ps.lastBurst = burst;
            if (ps.phase === 'grow') {
                ps.growTo = Math.min(ps.growTo + step * pc.speed + (beat ? pc.beat_pieces : 0), pc.steps);
                ps.grow = follow(ps.grow, ps.growTo, step, 0.12);
                if (ps.grow >= pc.steps - 0.02) { ps.grow = pc.steps; ps.phase = 'hold'; ps.hold = 0; }
                if (dropped && ps.grow > 2) ps.phase = 'clear';
            } else if (ps.phase === 'hold') {
                ps.hold += step;
                if (ps.hold >= pc.hold_sec || dropped) ps.phase = 'clear';
            } else {
                ps.tail += step * pc.steps / Math.max(pc.clear_sec, 0.1);
                if (ps.tail >= Math.min(ps.grow, pc.steps)) { ps.seed = (ps.seed + 1) % 500; ps.grow = 0; ps.growTo = 0; ps.tail = 0; ps.phase = 'grow'; }
            }
        }
        // The Wheel and door scene (D50): the way in and the wheels' turn, both moved on by the music.
        {
            const dc = SETTINGS.door, dn = this.doorState, step = Math.min(dt, MAX_STEP_SEC), unit = (v) => Math.min(Math.max(v || 0, 0), 1);
            dn.bass = follow(dn.bass, this.live.bass, step, 0.12);
            dn.mids = follow(dn.mids, this.live.mids, step, 0.3);
            // The camera glides: it takes its speed from how full the music has been over the last `glide_sec`, never from a beat
            // (the owner, Dec 19, 2026: the pulse made the ride look jerky). The beat moves the world round it instead, in a
            // rounded swell. (punch, beat_speed and beat_lean still push the camera itself on a beat; 0 now.)
            dn.energy = follow(dn.energy, 0.7 * dn.bass + 0.3 * dn.mids, step, Math.max(dc.glide_sec, 0.1)); dn.rush = follow(dn.rush, unit(scene.burst), step, 0.8);
            dn.swell = follow(dn.swell, dn.kick, step, 0.18);
            if (beat) { dn.kick = 0.4 + 0.6 * this.live.bass; dn.side = -dn.side; dn.leanTo = dn.side * dn.kick; }
            dn.kick *= Math.exp(-step / Math.max(dc.kick_sec, 0.05)); dn.leanTo *= Math.exp(-step / 0.6);
            dn.punch = follow(dn.punch, dn.kick, step, 0.12); dn.lean = follow(dn.lean, dn.leanTo, step, 0.16);
            dn.away++;
            // The star that leads the way: the mids swing it, and it glides farther ahead the fuller the music is.
            // (Dec 22, 2026, the owner: "the star should move smoothly, it sort has a jagged back and fourth movment now": the beat used
            // to make it dart ahead and settle back, four times in every bar.)
            dn.star = (dn.star + step * 2 * Math.PI / Math.max(dc.star_weave_sec, 0.5) * (0.6 + 1.2 * dn.mids)) % (2 * Math.PI);
            dn.hop = follow(dn.hop, unit(dn.energy * 1.6), step, Math.max(dc.star_glide_sec, 0.1));
            // While it fades in over another scene the camera barely moves, so the open air is seen in full.
            const coming = this.sceneState.to === 'door' && this.sceneState.from !== 'door' ? dc.arrive : 1;
            // Nor does it set off before the shader is built and the artwork is in.
            const set = dn.art && dn.art.waiting <= 0 && this.scenePasses.door.ready();
            if (dn.away < 3 && set) dn.zoom = (dn.zoom + step * coming * (dc.speed * (1 + (dc.bass_speed - 1) * dn.energy + dc.beat_speed * dn.punch) + dc.rush * dn.rush)) % 4096;
            dn.spinTo += step * (dc.turns + dc.mids_turns * dn.mids) + (beat ? dc.beat_step : 0);
            dn.spin = follow(dn.spin, dn.spinTo, step, 0.25);
            // The open air: each part of the sound has its own part of the land, and a beat sends a wave out over it from the door.
            [this.live.bass, this.live.mids, this.live.treble].forEach((v, i) => { dn.levels[i] = follow(dn.levels[i], v, step, dc.land_sec); });
            // One swing for the whole scene (the owner, Dec 21, 2026: "move with the beat and more cohesively"): it swells on each beat and
            // sinks between, as a smooth curve, as strong as the bass has lately been, and nothing in silence. Land, water, patterns
            // and all else that read the three levels get `beat_swing` of it in place of their own level, so they move together.
            { const ph = (((beats.barPhase || 0) * SETTINGS.beats_per_bar) % 1 + 1) % 1, k = Math.min(Math.max(dc.beat_swing, 0), 1);
              dn.swing = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * ph), 1.5) * (0.3 + 0.7 * (dn.wallRoll || 0)) * Math.min(dn.energy * 4, 1);
              dn.moved = dn.levels.map((v) => v * (1 - k) + dn.swing * k); }
            dn.land = (dn.land + step * (dc.land_speed + dc.mids_land * dn.mids)) % 6283.1853;
            // (Dec 22, 2026, the owner: the rings on the floor "closer to the beat".) A ring of light leaves the door on every beat;
            // the last four are kept, each with its age in seconds. Never more than three a second.
            if (!dn.rings) dn.rings = [];
            for (let i = 0; i < dn.rings.length; i++) dn.rings[i] += step;
            if (beat && (!dn.rings.length || dn.rings[0] > 0.34)) dn.rings.unshift(0);
            if (dn.rings.length > 4) dn.rings.length = 4;
            dn.pulse += step * dc.pulse_far / Math.max(dc.pulse_sec, 0.2);
            if (beat && dn.pulse > 0.45 * dc.pulse_far) dn.pulse = 0;
            dn.drift = (dn.drift + step * dc.drift * (0.4 + 2.6 * dn.energy + 0.8 * dn.swell)) % 1e5;
            dn.wallRoll = follow(dn.wallRoll || 0, dn.bass, step, Math.max(dc.wall_roll_sec, 0.05));
            dn.walls = (dn.walls + step * dc.walls_speed * (0.45 + 0.9 * dn.mids)) % (Math.PI * 200);   // slowly, and never faster on a beat (every wave in the walls comes round there, so nothing jumps)
            dn.stream = (dn.stream + step * dc.stream * (0.5 + 2.4 * dn.energy)) % 1250;   // the cave's wall repeats there, so nothing jumps
            dn.waveAt += step * dc.long / Math.max(dc.wave_sec, 0.2);
            if (beat && dn.waveAt > this.doorWay(Math.max(dn.zoom, 0)) + 22) dn.waveAt = Math.max(this.doorWay(Math.max(dn.zoom, 0)) - 2, 0);   // from just behind the camera
            // A wave through the galaxy: on a drop, and every `ring_beats` beats.
            dn.ring += step * 1.6 / Math.max(dc.ring_sec, 0.2);
            if (beat) dn.beats++;
            if (dn.ring > 1.6 && ((beat && dn.beats % dc.ring_beats === 0) || scene.burst > 0.5)) dn.ring = 0;
        }
        // Topo lines and Sound terrain (Dec 17, 2026): the picture behind moves with the music in one of `backs` ways and
        // the lines take one of `looks`; the two change in turn, one of them every `change_bars` bars.
        {
            const c = SETTINGS.land_show, ls = this.landShow, step = Math.min(dt, MAX_STEP_SEC);
            const lv = [bass, sound.levels.mids, sound.levels.treble].map((v) => Math.min(Math.max(v || 0, 0), 1));
            for (let i = 0; i < 3; i++) ls.levels[i] = follow(ls.levels[i], lv[i], step, c.level_sec);
            ls.slide = (ls.slide + step * (c.slide + c.mids_slide * ls.levels[1])) % 2;
            ls.time = (ls.time + step) % (Math.PI * 2000);
            ls.side = c.side * Math.sin(2 * Math.PI * now / Math.max(c.side_sec, 1));
            // (Dec 18, 2026) A beat sends a wave through the land, away from the viewer, fading as it goes; a new one
            // starts only once the last is well on its way. The camera leans from side to side, further with the mids.
            ls.waveAt += step * c.wave_far / Math.max(c.wave_sec, 0.1);
            ls.wave = Math.max(1 - ls.waveAt / Math.max(c.wave_far, 0.1), 0) * ease(Math.min(Math.max((ls.waveAt - 0.2) / 0.9, 0), 1));     // (it rises out of the land as it sets off, never all at once)
            if (beat && ls.waveAt > c.wave_far * 0.35) ls.waveAt = 0.2;
            ls.rollPhase = (ls.rollPhase + step * (0.25 + 1.2 * ls.levels[1])) % (Math.PI * 2);
            ls.roll = c.roll * (0.3 + 0.7 * ls.levels[1]) * Math.sin(ls.rollPhase);
            if (ls.bar === null) ls.bar = scene.bar;
            if (scene.bar - ls.bar >= c.change_bars) {
                ls.bar = scene.bar; ls.turn = !ls.turn;
                if (ls.turn) { ls.at = (ls.at + 1) % c.backs.length; ls.a = ls.morph > 0.5 ? ls.b : ls.a; ls.b = c.backs[ls.at]; ls.morph = 0; }
                else ls.look = (ls.look + 1) % c.looks.length;
            }
            ls.morph = Math.min(ls.morph + step / Math.max(c.morph_sec, 0.05), 1);
            const look = c.looks[ls.look % c.looks.length];
            ls.width = follow(ls.width, look.width, step, c.look_sec);
            ls.dash = follow(ls.dash, look.dash, step, c.look_sec);
            ls.sweep = follow(ls.sweep, look.sweep, step, c.look_sec);
        }
        // The floating Shards take a new arrangement every `arrange_bars` bars and after a drop; the mids make them tumble.
        {
            const f = SETTINGS.shards.float, fs = this.floatState, step = Math.min(dt, MAX_STEP_SEC);
            const list = f.arrangements && f.arrangements.length ? f.arrangements : [0];
            fs.tumble = (fs.tumble + step * f.tumble * (1 + (f.mids_tumble - 1) * Math.min(Math.max(sound.levels.mids, 0), 1))) % (Math.PI * 200);
            if (fs.bar === null) fs.bar = scene.bar;
            const dropping = this.motion.explosion.amount > 0.5;
            if (scene.bar - fs.bar >= f.arrange_bars || (dropping && !fs.dropped)) {
                fs.bar = scene.bar; fs.at = (fs.at + 1) % list.length;
                fs.a = fs.morph > 0.5 ? fs.b : fs.a; fs.b = list[fs.at]; fs.morph = 0;
            }
            fs.dropped = dropping;
            fs.morph = Math.min(fs.morph + step / Math.max(f.morph_sec, 0.05), 1);
        }
        // The Liquid glass takes a new form every `form_bars` bars and after a drop, and swells with the bass (D25).
        {
            const lq = SETTINGS.liquid, ls = this.liquidState, step = Math.min(dt, MAX_STEP_SEC);
            const forms = lq.forms && lq.forms.length ? lq.forms : [0];
            ls.bass = follow(ls.bass, kickIn(bass), step, kickSec(lq.bass_sec));
            if (ls.bar === null) ls.bar = scene.bar;
            const dropping = this.motion.explosion.amount > 0.5;
            if (scene.bar - ls.bar >= lq.form_bars || (dropping && !ls.dropped)) {
                ls.bar = scene.bar; ls.at = (ls.at + 1) % forms.length;
                ls.a = ls.morph > 0.5 ? ls.b : ls.a; ls.b = forms[ls.at]; ls.morph = 0;
            }
            ls.dropped = dropping;
            ls.morph = Math.min(ls.morph + step / Math.max(lq.morph_sec, 0.05), 1);
        }
        // The Twin vortex's rings step round on every beat and widen with the bass (D24).
        {
            const vx = SETTINGS.vortex, vs = this.vortexState, step = Math.min(dt, MAX_STEP_SEC);
            const beat = (((beats.barPhase || 0) * SETTINGS.beats_per_bar) % 1 + 1) % 1;      // 0 to 1 through the beat
            const eased = ease(Math.min(beat / Math.max(vx.step_share, 0.05), 1));
            // Only forward: how much further through its step this beat has gone since the last frame.
            const gone = vs.last === null ? 0 : eased >= vs.last ? eased - vs.last : eased;
            // It flows at the music's pace and a kick winds it up (see settings); the beat's own step is only a small part now.
            // The kick as the scenes get it stays high between kicks while a bass line plays (measured on the demo track: it
            // only swings between 0.55 and 0.9), so here each kick is taken by itself: where it stands between its own latest
            // low and high (which drift together `hit_drift` a second), counting in full once it swings `hit_span`. No kick
            // drum, no hit. `drive`: whether a kick is playing at all, eased; with it the vortex slows right down in a breakdown.
            const raw = Math.min(Math.max(scene.kick || 0, 0), 1);
            vs.lo = Math.min(raw, (vs.lo === undefined ? raw : vs.lo) + step * vx.hit_drift); vs.hi = Math.max(raw, (vs.hi === undefined ? raw : vs.hi) - step * vx.hit_drift);
            const span = vs.hi - vs.lo, there = Math.min(span / Math.max(vx.hit_span, 1e-3), 1), hit = span > 1e-3 ? Math.pow((raw - vs.lo) / span, 2) * there : 0;
            vs.wind = follow(vs.wind || 0, hit, step, hit > (vs.wind || 0) ? vx.wind_rise_sec : vx.wind_fall_sec);
            vs.drive = follow(vs.drive || 0, there > 0.5 ? 1 : 0, step, there > 0.5 ? vx.drive_rise_sec : vx.drive_fall_sec);
            const energy = Math.min(Math.max(scene.energy || 0, 0), 1) * vs.drive;
            vs.cam = follow(vs.cam || 0, energy, step, vx.cam_sec);
            const moved = gone * vx.step_turns + step * (vx.pace_quiet + (vx.pace_loud - vx.pace_quiet) * energy + vx.kick_surge * vs.wind);
            vs.last = eased; vs.spin = (vs.spin + moved) % 64;
            vs.bass = follow(vs.bass, kickIn(bass), step, kickSec(vx.bass_sec));
            // While they step the particles stretch into streaks (rush), and the mids turn the whole figure (sway).
            vs.rush = follow(vs.rush, Math.min(step > 0 ? moved / step / Math.max(vx.rush_turns, 1e-3) : 0, 1), step, vx.rush_sec);
            vs.sway = (vs.sway + step * vx.sway * (0.3 + Math.min(Math.max(sound.levels.mids, 0), 1))) % (Math.PI * 2);
            // The picture behind is wound one way and then the other as the rings go round, further with the bass.
            vs.twist = vx.twist * Math.sin(Math.PI * 2 * vs.spin / Math.max(vx.twist_turns, 1e-3)) * (1 + vx.twist_bass * vs.bass);
            // A new figure every `figure_bars` bars, and after a drop: they melt from one into the next.
            // The two sets take turns: every `figure_bars` bars one of them takes another figure, picked by chance
            // (never the one it has); after a drop both do. So one is nearly always melting while the other holds.
            const figures = vx.figures && vx.figures.length ? vx.figures : [0];
            if (vs.bar === null) { vs.bar = scene.bar; vs.moveBar = scene.bar; }
            const dropping = this.motion.explosion.amount > 0.5, dropNow = dropping && !vs.dropped;
            vs.dropped = dropping;
            const retake = (set) => {
                const others = figures.filter((f) => f !== vs.to[set]);
                vs.from[set] = vs.morphs[set] > 0.5 ? vs.to[set] : vs.from[set];
                vs.to[set] = others.length ? others[Math.floor(Math.random() * others.length)] : figures[0];
                vs.morphs[set] = 0;
            };
            if (dropNow) { retake(0); retake(1); vs.bar = scene.bar; }
            else if (scene.bar - vs.bar >= (energy < vx.quiet_below ? vx.figure_bars_quiet : vx.figure_bars)) { vs.bar = scene.bar; retake(vs.turns++ % 2); }
            for (let i = 0; i < 2; i++) vs.morphs[i] = Math.min(vs.morphs[i] + step / Math.max(vx.morph_sec, 0.05), 1);
            // How the sets turn also changes, every `move_bars` bars: each of `moves` is the two sets' paces (a minus
            // sign turns one the other way), eased over `move_sec`. Between beats they glide `glide` turns a second.
            const moves = vx.moves && vx.moves.length ? vx.moves : [[1, -1]];
            if (scene.bar - vs.moveBar >= vx.move_bars || dropNow) { vs.moveBar = scene.bar; vs.move = (vs.move + 1) % moves.length; }
            for (let i = 0; i < 2; i++) {
                vs.rates[i] = follow(vs.rates[i], moves[vs.move % moves.length][i], step, vx.move_sec);
                vs.spins[i] = (vs.spins[i] + (moved + step * vx.glide) * vs.rates[i] + 64) % 64;
            }
            vs.breath = follow(vs.breath, Math.min(Math.max(sound.levels.mids, 0), 1), step, 0.4);
        }
        // The Cymatics scene's pattern, from the strongest pitch (D27).
        this.cymatics.update(Math.min(dt, MAX_STEP_SEC), sound.bins || null, sound.context && sound.analyser ? sound.context.sampleRate / sound.analyser.fftSize : 0,
                             Math.min(dt, MAX_STEP_SEC) * beats.bpm / 60 / SETTINGS.beats_per_bar, scene.newBar, bass);
        // Which scene shows: the tempo's, a held one, or the drop's; crossfading over bars.
        // The hanging light switches on a bar and fades over crossfade_bars.
        const lightCfg = SETTINGS.light;
        if (this.hangingWanted !== null && (scene.newBar || !lightCfg.switch_on_bar)) { this.hangingOn = this.hangingWanted; this.hangingWanted = null; }
        const hangStep = Math.min(dt, MAX_STEP_SEC) * beats.bpm / 60 / SETTINGS.beats_per_bar / Math.max(lightCfg.crossfade_bars, 1e-6);
        this.hangMix = Math.min(Math.max(this.hangMix + (this.hangingOn ? hangStep : -hangStep), 0), 1);
        this.motion.hang = ease(this.hangMix);
        let st = this.sceneState = this.brain.update(dt, beats.bpm, beats.barPhase, this.dropNow(sound), this.mood.value);
        if (Pass.heldList.length) Pass.beginHeld([this.scenePasses[st.from], this.scenePasses[st.to], this.gemPass, this.structurePass], SETTINGS.start_up.shaders_at_once);
        else if (!this.program && !this.doodleInk && !this.doodle && !Pass.building.some((pass) => !pass.ready() && !pass.failed)) this.doodleInk = new DoodleInk(this.gl);   // Doodle eye's own, last
        this.loadingScene = null;
        if (this.fixedScene) {
            // Until a fixed scene is ready, the one before it stays up (the first time, whichever is).
            let show = this.fixedScene;
            if (!this.sceneReady(show)) { this.loadingScene = show; show = [this.fixedShown, st.from].find((name) => name && name !== show && this.sceneReady(name)) || show; } else this.fixedShown = show;
            st = this.sceneState = Object.assign({}, st, { from: show, to: show, fade: 0 });
        }
        const fading = st.from !== st.to && st.fade > 0;
        // How much of the crystal is on screen in its own place, across the scenes fading now
        // (scene_clock.py's _crystal_in_place): all of it in Crystal, none under Grid's mirrors.
        const inPlace = this.crystalInPlace(st, scene);
        // Where the crystal is across the picture, 0 (left edge) to 1 (right edge): the middle,
        // unless the hanging light swings it (the shaders' uOffsetX is in picture heights) where it
        // shows in its own place. A vertical clip (clips.js) follows it.
        this.crystalAt = 0.5 + (values.offsetX || 0) * height / Math.max(width, 1) * inPlace;
        // The blackout fades linearly, so it reads as a fade and never a flash.
        const fadeStep = Math.min(dt, 0.1) / Math.max(SETTINGS.blackout_fade_sec, 1e-3);
        this.blackout = Math.min(Math.max(this.blackout + (this.blackoutOn ? fadeStep : -fadeStep), 0), 1);
        // Straight to the screen, or into `output` first while it fades to black.
        const into = this.blackout > 0 ? this.output : null;
        // With the hanging light on, the scene goes into sceneOut first and light_hanging draws
        // over it (the project's scene_cross, then hanging, then the blackout).
        const hanging = this.motion.hang > 0.001;
        // Touch (D28): a hand or the music pushes the finished picture (touch_push.glsl). While
        // anything pushes, the picture goes into `touched` first; with nothing pushing, the pass is skipped.
        const touch = this.touch;
        this.frameDt = dt;
        touch.aspect = width / Math.max(height, 1);
        touch.update(dt, beats.bpm, beats.barPhase, bass, Math.max(sound.levels.mids, 0), this.dropNow(sound), SETTINGS.beats_per_bar);
        // The crystal bursting sends one ring over the whole picture, whoever else is pushing.
        if (values.explode > 0.02 && !this.burstRang) { this.burstRang = true; touch.ring(0.5, 0.5, cfg.explode_ripple); }
        else if (!(values.explode > 0.001)) this.burstRang = false;
        const pushing = touch.active && this.blackout < 1;
        // The finishing pass comes last, before the blackout: until then the picture goes into `unfinished`.
        const fin = SETTINGS.finish, finishing = !!fin.on && this.blackout < 1;
        const before = finishing ? this.unfinished : into;
        const done = pushing ? this.touched : before;   // where the picture is finished, before the push
        const sceneInto = hanging ? this.sceneOut : done;
        if (this.blackout >= 1) {
            this.mixPass.draw(null, width, height, { uMix: 1 }, { uA: this.black, uB: this.black });
        } else {
            if (!fading) {
                this.drawScene(st.from, sceneInto, width, height, now, values, scene);
            } else {
                this.drawScene(st.from, this.sceneA, width, height, now, values, scene);
                this.drawScene(st.to, this.sceneB, width, height, now, values, scene);
                this.mixPass.draw(sceneInto && sceneInto.framebuffer, width, height, { uMix: st.fade }, { uA: this.sceneA.texture, uB: this.sceneB.texture });
            }
            if (hanging) {
                const h = lightCfg.hanging;
                // crystal_soft: the crystal blurred caustic_blur image heights wide, for the pool of light.
                const sigma = h.caustic_blur * height / 3;
                this.blurPass.draw(this.blurA.framebuffer, width, height, { uRes: res, uStep: [1 / width, 0], uSigma: sigma }, { sIn0: this.crystalShown() });
                this.blurPass.draw(this.blurB.framebuffer, width, height, { uRes: res, uStep: [0, 1 / height], uSigma: sigma }, { sIn0: this.blurA.texture });
                // No pool of light where the crystal isn't in its own place (under a kaleidoscope).
                const causticShow = inPlace;
                this.hangingPass.draw(done && done.framebuffer, width, height, {
                    uRes: res, uHanging: this.motion.hang, uSparkle: values.sparkle, uFlow: scene.flow * h.caustic_speed,
                    uDispersion: h.dispersion, uCaustic: h.caustic_strength * causticShow, uCausticScale: h.caustic_scale, uCausticReach: h.caustic_reach,
                }, { sIn0: this.sceneOut.texture, sIn1: this.crystalShown(), sIn2: this.blurB.texture });
            }
        }
        if (pushing) {
            const t = SETTINGS.touch;
            this.touchPass.draw(before && before.framebuffer, width, height, {
                uRes: res, uRipple0: touch.ripple(0), uRipple1: touch.ripple(1), uRipple2: touch.ripple(2), uRipple3: touch.ripple(3),
                uRipple4: touch.ripple(4), uRipple5: touch.ripple(5),
                uSpeed: t.ripple_speed, uWidth: t.ripple_width, uPush: t.push, uDispersion: t.dispersion,
            }, { sIn0: this.touched.texture });
        }
        if (finishing) {
            // The bright parts, a quarter of the size, blurred across and down; then the picture with
            // that glow over it, darker corners and grain.
            const gw = this.glowA.width, gh = this.glowA.height, sigma = fin.glow_size * gh;
            this.finishGlowPass.draw(this.glowA.framebuffer, gw, gh, { uRes: res, uFrom: fin.glow_from, uKnee: fin.glow_knee }, { sIn0: this.unfinished.texture });
            this.blurPass.draw(this.glowB.framebuffer, gw, gh, { uRes: [gw, gh], uStep: [1 / gw, 0], uSigma: sigma }, { sIn0: this.glowA.texture });
            this.blurPass.draw(this.glowA.framebuffer, gw, gh, { uRes: [gw, gh], uStep: [0, 1 / gh], uSigma: sigma }, { sIn0: this.glowB.texture });
            // The look pass: the whole picture out of focus (for the corners), and the glow blurred much wider (the halo).
            if (!this.softA || this.softA.width !== gw || this.softA.height !== gh) {
                for (const old of [this.softA, this.softB, this.haloA, this.haloB]) if (old) { gl.deleteTexture(old.texture); gl.deleteFramebuffer(old.framebuffer); }
                this.softA = makeTarget(gl, gw, gh); this.softB = makeTarget(gl, gw, gh); this.haloA = makeTarget(gl, gw, gh); this.haloB = makeTarget(gl, gw, gh);
            }
            const soft = Math.max(fin.soft_size * gh, 0.5), wide = sigma * fin.halo_size;
            this.blurPass.draw(this.softB.framebuffer, gw, gh, { uRes: [gw, gh], uStep: [1 / gw, 0], uSigma: soft }, { sIn0: this.unfinished.texture });
            this.blurPass.draw(this.softA.framebuffer, gw, gh, { uRes: [gw, gh], uStep: [0, 1 / gh], uSigma: soft }, { sIn0: this.softB.texture });
            this.blurPass.draw(this.haloB.framebuffer, gw, gh, { uRes: [gw, gh], uStep: [1 / gw, 0], uSigma: wide }, { sIn0: this.glowA.texture });
            this.blurPass.draw(this.haloA.framebuffer, gw, gh, { uRes: [gw, gh], uStep: [0, 1 / gh], uSigma: wide }, { sIn0: this.haloB.texture });
            // The living layer (settings.json "alive"): its clock runs quicker with the music and never stops; a scene's share fades with the scene.
            const al = SETTINGS.alive, aliveShare = (name) => al.scenes[name] ?? 1;
            this.aliveMusic = follow(this.aliveMusic || 0, Math.min(Math.max(sound.levels.bass, sound.levels.mids, sound.levels.treble, 0) * 2, 1), Math.min(dt, 0.1), 0.6);
            this.aliveAt = ((this.aliveAt || 0) + Math.min(dt, 0.1) * al.speed * (al.still + (1 - al.still) * this.aliveMusic) * (1 + al.mids * Math.min(Math.max(sound.levels.mids, 0), 1))) % 4096;
            // Its pulse: the bass, followed smoothly (up in pulse_rise, back slower, so it swells and never jumps), and
            // the slow roll's clock, which only runs at the tempo (in turns; it starts again at a whole turn, so there is no jump).
            const aliveStep = Math.min(dt, 0.1), kick = this.live.bass || 0;
            this.aliveKick = follow(this.aliveKick || 0, kick, aliveStep, kick > (this.aliveKick || 0) ? al.pulse_rise : al.pulse_fall);
            // The swell on its way out: each place further from the crystal follows the one before it, `pulse_lag` s behind and softer (0: all at once).
            this.aliveGo = this.aliveGo || [0, 0, 0, 0]; this.aliveGo[0] = this.aliveKick;
            for (let k = 1; k < 4; k++) this.aliveGo[k] = al.pulse_lag > 0 ? follow(this.aliveGo[k], this.aliveGo[k - 1], aliveStep, al.pulse_lag) : this.aliveKick;
            this.aliveWave = ((this.aliveWave || 0) + aliveStep * (beats.bpm || 120) / 60 / Math.max(al.wave_beats, 0.25)) % 1024;
            // The beat: a gate that opens on the beat and shuts beat_hold later, followed smoothly; the side changes with every beat.
            if (beat) { this.aliveBeatAt = 0; this.aliveSide = -(this.aliveSide || 1); }
            this.aliveBeatAt = (this.aliveBeatAt ?? 9) + aliveStep;
            const gate = this.aliveBeatAt < al.beat_hold ? 1 : 0, heard = Math.min(this.aliveMusic * 3, 1);
            this.aliveBeat = follow(this.aliveBeat || 0, gate, aliveStep, gate ? al.beat_rise : al.beat_fall);
            this.aliveSway = follow(this.aliveSway || 0, this.aliveSide || 1, aliveStep, al.sway_sec);
            const aliveOn = aliveShare(st.from) + (aliveShare(st.to) - aliveShare(st.from)) * st.fade;
            this.finishPass.draw(into && into.framebuffer, width, height, {
                uAlive: al.amount * (1 + al.energy * this.aliveMusic) * aliveOn, uAliveAt: this.aliveAt,
                uPulse: [al.pulse * this.aliveKick * aliveOn, al.wave * this.aliveMusic * aliveOn, this.aliveWave, al.wave_long],
                uPulseGo: this.aliveGo.map((v) => al.pulse * v * aliveOn),
                uBeat: [al.beat * this.aliveBeat * heard * aliveOn, al.sway * this.aliveSway * heard * aliveOn],
                uAliveCell: [al.cell, al.cell * al.fine], uAliveCalm: [this.crystalAt, 0.5, al.crystal_calm * inPlace, al.crystal_reach],
                uRes: res, uContrast: fin.contrast, uRich: fin.rich, uGlow: fin.glow, uHalo: fin.halo, uSoft: fin.soft, uSoftFrom: fin.soft_from, uFringe: fin.fringe,
                uHighlights: fin.highlights, uTone: fin.tone, uWarm: fin.warm || 0, uLift: fin.lift, uEdge: fin.edge, uEdgeFrom: fin.edge_from, uGrain: fin.grain, uTime: now,
            }, { sIn0: this.unfinished.texture, sIn1: this.glowA.texture, sIn2: this.softA.texture, sIn3: this.haloA.texture });
        }
        if (into && this.blackout < 1) {
            this.mixPass.draw(null, width, height, { uMix: this.blackout }, { uA: this.output.texture, uB: this.black });
        }
        if (this.onFrame) this.onFrame(values, now);
    }
}

// ---- A look for each DJ, from their name (D16) ----
// The name, tidied (case, spaces and accents written the same way), is hashed to a number that
// starts a small random-number maker; every choice is drawn from it in a fixed order. Nothing
// else goes in (no clock, no Math.random), so a name gives the same look everywhere. `roll`
// (0, 1, 2, ...) gives the name another look. Returns null for an empty name.
function lookKey(name) {
    return String(name || '').normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
}
function lookFromName(name, roll, cfg) {
    const key = lookKey(name);
    if (!key) return null;
    roll = Math.max(0, Math.floor(roll || 0));
    // FNV-1a over the name's UTF-8 bytes, then mulberry32.
    let seed = 2166136261;
    for (const byte of new TextEncoder().encode(key + '#' + roll)) { seed ^= byte; seed = Math.imul(seed, 16777619); }
    seed >>>= 0;
    const random = () => {
        seed = (seed + 0x6D2B79F5) >>> 0;
        let t = seed;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const pick = (list) => list[Math.floor(random() * list.length)];
    const within = (range) => range[0] + (range[1] - range[0]) * random();
    // Colours first, then the crystal, the sliders and the scenes.
    const p = cfg.palette, hue = random() * 360, scheme = pick(p.schemes);
    const palette = [0, 1, 2, 3].map((i) => {
        const h = (((hue + (i ? scheme[i - 1] : 0)) % 360) + 360) % 360, sat = within(p.sat[i]), light = within(p.light[i]);
        const a = sat * Math.min(light, 1 - light);
        const channel = (n) => { const k = (n + h / 30) % 12; return light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
        return '#' + [channel(0), channel(8), channel(4)].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
    });
    const shape = pick(cfg.shapes);
    const controls = {};
    for (const control of Object.keys(cfg.controls)) controls[control] = Math.round(within(cfg.controls[control]) * 20) / 20;
    const pool = cfg.scenes.slice(), scenes = [];
    while (scenes.length < cfg.scene_count && pool.length) scenes.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
    return { key, roll, palette, shape, controls, scenes };
}

window.QRTZDemo = { lookFromName, lookKey, Demo, TouchField, NightShow, SETTINGS, Sound, CrystalMotion, SceneClock, SceneBrain, Mood, Terrain, BeatTracker, GlassBreak };
})();
