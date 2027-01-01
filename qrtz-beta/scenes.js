// The scenes and the shader deck for the browser demo: shaders/scene_flow.glsl, the Mandala
// side of shaders/scene_grid.glsl, shaders/deck_lens.glsl and three of the library's shaders
// (Oil slick and Prism rays, written for QRTZ, and VIDVOX's Kaleidoscope, MIT), with only the
// plumbing changed for WebGL 2: the inputs as samplers (uCrystal is the crystal over the dimmed
// picture with alpha marking the crystal, uPicture the picture, uLens the crystal over the
// picture at full brightness), the size as uRes, the pixel position as vUV, one output.

const HEAD = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform vec2 uRes;
uniform sampler2D uCrystal;
uniform sampler2D uPicture;
uniform sampler2D uLens;
`;

// deck_lens.glsl: the crystal over the picture at its own brightness.
const LENS = HEAD + `
uniform float uBackgroundDim;
void main() {
    vec4 crystal = texture(uCrystal, vUV);
    vec3 picture = texture(uPicture, vUV).rgb;
    float missing = (1.0 - crystal.a) * (1.0 - clamp(uBackgroundDim, 0.0, 1.0));
    fragColor = vec4(crystal.rgb + picture * missing, 1.0);
}`;

// The Crystal scene's room (shaders/scene_crystal_room.glsl, word for word).
const CRYSTAL_ROOM = HEAD + `
// scene_crystal_room.glsl (D47): the Crystal scene as a place. The crystal used to float on the
// flat picture. Here the picture is a wall behind it, a little out of focus; below the horizon
// lies a dark glossy floor that mirrors the wall and the crystal, sharper close to the crystal and
// softer further off; the crystal's own light lies on the floor as a pool with rays that turn as
// the crystal turns; a soft beam hangs in the air above it; and the wall drifts slowly behind,
// as it would for a camera moving a little. Everything follows the crystal and the picture:
// the music moves it only through them.
//
// Inputs: uCrystal (the crystal, with its own alpha, colour already multiplied by it), uPicture,
// uLens (the old flat scene, shown where uRoom is 0), uSoft (the crystal blurred), uFoot.
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform sampler2D uSoft;
uniform float uRoom;        // 0: the flat scene as it was; 1: the room
uniform float uHorizon;     // where the floor meets the wall, 0 (bottom) to 1 (top)
uniform sampler2D uFoot;    // one pixel: the line the crystal is mirrored about (scene_crystal_foot.glsl)
uniform float uGap;         // how far under the crystal's foot the floor lies
uniform float uFloorDark;   // how much of the wall the floor mirrors
uniform float uMirror;      // how strongly the floor mirrors
uniform float uMirrorFade;  // how fast the crystal's mirror image fades with height
uniform float uRough;       // how fast the mirror image softens with height
uniform float uWall;        // the wall's brightness
uniform float uWallSoft;    // how far out of focus the wall is (0 sharp)
uniform float uPool;        // the pool of light under the crystal
uniform float uRays;        // the rays of light on the floor
uniform float uRayCount;    // how many rays
uniform float uHaze;        // the beam in the air and the mist along the horizon
uniform vec2 uDrift;        // the wall's slow drift, in picture widths and heights
uniform float uCentreX;     // where the crystal is across the picture, 0 to 1
uniform float uAngle;       // the crystal's turn, in radians
uniform float uSpots;       // the patches of light the crystal throws on the wall and the floor (D61)
uniform float uSpotCells;   // how many of them fit once round the crystal
uniform float uSpotRainbow; // the share of them that are split into a rainbow
uniform float uSpotFloor;   // their brightness on the floor, against the wall
uniform float uSpotWall;    // how far behind the crystal the wall is, in picture heights

// The patches of light a crystal throws about a room (D61): each facet sends one, some plain and
// some split into a rainbow, and they travel round the room as the crystal turns. way is the
// direction from the crystal (how far round, how far up, in radians); turn is the crystal's
// turn; cells is how many patches fit once round.
vec2 spotHash(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
vec3 spotLayer(vec2 way, float turn, float cells, float seed) {
    vec2 g = vec2(way.x - turn, way.y) / 6.2831853 * cells;
    vec2 id = floor(g), f = fract(g) - 0.5;
    id.x = mod(id.x, cells);
    vec2 h = spotHash(id + seed), h2 = spotHash(id * 1.7 + seed + 3.1), h3 = spotHash(id * 2.3 + seed + 7.7);
    if (h.x > 0.8) return vec3(0.0);
    float size = 0.09 + 0.1 * h.y, lean = (h2.x - 0.5) * 1.6;
    vec2 q = f - (h2 - 0.5) * 0.3;
    q = vec2(cos(lean) * q.x + sin(lean) * q.y, -sin(lean) * q.x + cos(lean) * q.y) / vec2(size * 1.5, size);
    float d = pow(pow(abs(q.x), 4.0) + pow(abs(q.y), 4.0), 0.25);
    float patch_ = 1.0 - smoothstep(0.2, 1.0, d);
    // A facet catches the light for part of the crystal's turn, coming up and going down slowly.
    float caught = smoothstep(0.15, 0.85, 0.5 + 0.5 * sin(turn * (1.0 + 2.0 * h3.x) + 6.2831853 * h3.y));
    float t = clamp(0.5 + 0.5 * q.x, 0.0, 1.0);
    vec3 rainbow = clamp(vec3(abs(t * 6.0 - 3.0) - 1.0, 2.0 - abs(t * 6.0 - 2.0), 2.0 - abs(t * 6.0 - 4.0)), 0.0, 1.0);
    vec3 tint = mix(vec3(1.0), rainbow * 1.3, step(1.0 - uSpotRainbow, h2.y) * 0.6);
    return tint * patch_ * caught * (0.35 + 0.65 * h.y);
}
vec3 spots(vec2 way, float turn) {
    float cells = max(floor(uSpotCells + 0.5), 3.0);
    // The second set are the ones mirrored off the facets: they travel twice as fast.
    return spotLayer(way, turn, cells, 0.0) + 0.7 * spotLayer(way, turn * 2.0 + 1.3, floor(cells * 1.6) + 1.0, 19.0);
}

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here
// (as in the Ink and Drip scenes). Without this the photo was laid flat over the whole room, floor included.
vec4 crystalOnly(vec2 uv) {
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}
void main() {
    float aspect = uRes.x / uRes.y;
    vec2 kept = texelFetch(uFoot, ivec2(0), 0).rg;
    float uFloorAt = kept.r + kept.g / 255.0 - uGap;
    vec4 crystal = crystalOnly(vUV);
    vec2 wallUV = vUV + uDrift;
    float up = smoothstep(uHorizon, 1.0, vUV.y);
    vec3 back = textureLod(uPicture, wallUV, uWallSoft).rgb * uWall * mix(0.7, 1.0, up);
    // The colour of the crystal's light: its blurred picture around its middle.
    vec3 glowColor = texture(uSoft, vec2(uCentreX, 0.5)).rgb;
    if (vUV.y < uHorizon) {
        float down = (uHorizon - vUV.y) / max(uHorizon, 1e-3);          // 0 at the horizon, 1 at the bottom edge
        // The wall in the floor, softer the nearer the viewer, strongest at a grazing angle.
        vec2 wallMirror = vec2(wallUV.x, 2.0 * uHorizon - vUV.y + uDrift.y);
        vec3 floorColor = textureLod(uPicture, wallMirror, uWallSoft + 2.0 + 3.0 * down).rgb * uWall
                        * uFloorDark * mix(0.35, 1.0, pow(1.0 - down, 3.0));
        // The crystal in the floor, mirrored about its foot.
        vec2 mirrored = vec2(vUV.x, 2.0 * uFloorAt - vUV.y);
        float above = mirrored.y - uFloorAt;
        if (above > 0.0) {
            vec4 image = mix(crystalOnly(mirrored), texture(uSoft, mirrored), clamp(above * uRough, 0.0, 1.0));
            image *= uMirror * exp(-above * uMirrorFade) * smoothstep(0.0, 0.02, above);
            floorColor = floorColor * (1.0 - image.a) + image.rgb;
        }
        // The crystal's light on the floor. The floor in its own flat coordinates, from the foot.
        float depth = 1.0 / (down + 0.08), footDepth = 1.0 / ((uHorizon - uFloorAt) / max(uHorizon, 1e-3) + 0.08);
        vec2 onFloor = vec2((vUV.x - uCentreX) * aspect * depth * 0.5, (depth - footDepth) * 0.35);
        float far = length(onFloor), around = atan(onFloor.y, onFloor.x);
        // Each ray takes its colour from the side of the crystal it leaves.
        vec3 rayColor = texture(uSoft, vec2(uCentreX, 0.5) + 0.1 * vec2(cos(around + uAngle) / aspect, sin(around + uAngle))).rgb;
        float rays = pow(0.5 + 0.5 * sin(around * uRayCount + uAngle * 2.0 + 1.5 * sin(around * 3.0 - uAngle)), 3.0);
        float pool = exp(-far * far * 5.0);
        floorColor += glowColor * uPool * pool + rayColor * uRays * rays * exp(-far * 2.2) * smoothstep(0.02, 0.2, far);
        // The patches of light it throws on the floor round it.
        if (uSpots > 0.0) {
            vec3 lightColor = mix(vec3(1.0), rayColor / max(max(rayColor.r, max(rayColor.g, rayColor.b)), 0.05), 0.55);
            floorColor += spots(vec2(atan(onFloor.x, onFloor.y), atan(-0.3, far)), uAngle) * lightColor
                        * uSpots * uSpotFloor * (0.25 + floorColor * 3.0) * exp(-far * 0.45) * smoothstep(0.05, 0.25, far);
        }
        // Mist where the floor meets the wall.
        floorColor += glowColor * uHaze * 0.5 * pow(1.0 - down, 8.0);
        back = floorColor;
    }
    else if (uSpots > 0.0) {
        // The patches of light it throws on the wall behind it, fainter the further from it.
        vec2 off = vec2((vUV.x - uCentreX) * aspect, vUV.y - 0.5);
        float wallAt = max(uSpotWall, 0.05), flat_ = length(vec2(off.x, wallAt));
        vec3 lightColor = mix(vec3(1.0), glowColor / max(max(glowColor.r, max(glowColor.g, glowColor.b)), 0.05), 0.55);
        back += spots(vec2(atan(off.x, wallAt), atan(off.y, flat_)), uAngle) * lightColor * uSpots * (0.4 + back * 2.5)
              * pow(wallAt / length(vec3(off, wallAt)), 2.0) * smoothstep(uHorizon, uHorizon + 0.05, vUV.y);
    }
    // A soft beam in the air, falling on the crystal from above.
    float width = mix(0.2, 0.07, smoothstep(uFloorAt, 1.0, vUV.y));
    float across = (vUV.x - uCentreX) * aspect / width;
    back += (glowColor * 0.6 + vec3(0.05, 0.06, 0.07)) * uHaze * exp(-across * across) * smoothstep(uFloorAt, 0.6, vUV.y);
    vec3 color = crystal.rgb + back * (1.0 - crystal.a);
    fragColor = vec4(mix(texture(uLens, vUV).rgb, color, uRoom), 1.0);
}`;

// The follower for the crystal's foot (shaders/scene_crystal_foot.glsl, word for word).
const CRYSTAL_FOOT = HEAD + `
// scene_crystal_foot.glsl (D47): one pixel that follows where the crystal's foot is, so the
// Crystal scene's floor mirrors each shape about its own lowest point. It looks up the blurred
// crystal from the bottom of the picture for the first row the crystal covers, keeps that between
// uLow and uHigh, and moves towards it at uRate (0 holds it, while the crystal is in pieces).
// The height is stored as whole 255ths in red and the rest in green.
uniform sampler2D uSoft;
uniform sampler2D uLast;
uniform float uRate;
uniform float uLow;
uniform float uHigh;
uniform float uCentreX;

void main() {
    float foot = uHigh;
    for (int row = 47; row >= 0; row--) {
        float y = (float(row) + 0.5) / 48.0 * 0.6;
        float covered = 0.0;
        for (int col = 0; col < 24; col++) {
            float x = uCentreX + (float(col) + 0.5) / 24.0 * 0.6 - 0.3;
            covered = max(covered, texture(uSoft, vec2(x, y)).a);
        }
        if (covered > 0.3) foot = y;
    }
    vec2 was = texelFetch(uLast, ivec2(0), 0).rg;
    float next = mix(was.r + was.g / 255.0, clamp(foot, uLow, uHigh), uRate);
    float whole = floor(next * 255.0) / 255.0;
    fragColor = vec4(whole, (next - whole) * 255.0, 0.0, 1.0);
}`;

// A crossfade between two pictures.
const MIX = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uMix;
void main() {
    fragColor = mix(texture(uA, vUV), texture(uB, vUV), uMix);
}`;

// scene_flow.glsl.
const FLOW = HEAD + `
uniform float uFlow;
uniform float uTurn;
uniform vec3 uFlowCam;      // the camera over the ribbons: x how far it leans from straight down, radians (0: the flat view); y how fast the far floor fades into haze; z the haze's brightness
uniform float uPulse;
uniform float uSparkle;
uniform float uStyleA;
uniform float uStyleB;
uniform float uStyleMix;
uniform float uInvert;
uniform float uRibbons;
uniform float uWidth;
uniform float uBend;
uniform float uPictureShow;
uniform float uCrystalShow;
uniform float uDrop;        // the drop, fading from 1 to 0
uniform float uDropWhip;    // a drop winds the ribbons into a whirl round the middle, this many radians, and they unwind
uniform float uDropBend;    // and the flying pieces of the crystal bend the ribbons this many times as far
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

const float GRADIENT_STEP = 0.012;

float crystalAt(vec2 uv) {
    return texture(uCrystal, uv).a;
}

vec3 palette(float x) {
    x = clamp(x, 0.0, 1.0) * 2.0;
    return x < 1.0 ? mix(uColor1, uColor2, x) : mix(uColor2, uColor3, x - 1.0);
}

vec3 ribbonsAlong(vec2 q, bool wrap, float wobble) {
    int count = int(uRibbons + 0.5);
    vec3 ribbons = vec3(0.0);
    for (int i = 0; i < 12; i++) {
        if (i >= count) break;
        float n = float(i);
        float along = (n + 0.5) / float(count);
        float center = (along - 0.5) * 1.15
            + wobble * (0.16 * sin(q.x * 1.6 + uFlow * 0.9 + n * 1.3)
                        + 0.06 * sin(q.x * 3.6 - uFlow * 1.4 + n * 2.1));
        float width = uWidth * (0.75 + 0.4 * sin(q.x * 2.0 + uFlow + n));
        float across = q.y - center;
        if (wrap) across = mod(across + 0.575, 1.15) - 0.575;
        float away = across / width;
        ribbons += palette(mix(along, 1.0 - along, uInvert))
            * (0.45 * exp(-away * away) + (0.25 + uSparkle) * exp(-away * away * 9.0));
    }
    return ribbons;
}

vec2 tunnelPosition(vec2 p) {
    return vec2(atan(p.y, p.x) * 5.0, log(max(length(p), 0.01)) * 0.9 - uFlow * 0.5);
}

float tunnelNear(vec2 p) {
    return mix(0.15, 1.0, smoothstep(-3.5, -0.3, log(max(length(p), 0.01))));
}

vec3 tunnelField(vec2 p) {
    return ribbonsAlong(tunnelPosition(p), true, 0.08) * tunnelNear(p);
}

vec3 weaveToTunnel(vec2 p, float t) {
    vec2 rings = tunnelPosition(p);
    float across = mix(p.y, rings.y, t);
    float wobble = mix(1.0, 0.08, t);
    vec3 curling = mix(ribbonsAlong(vec2(p.x, across), t > 0.001, wobble),
                       ribbonsAlong(vec2(rings.x, across), t > 0.001, wobble), t)
        * mix(0.6, 1.0, t) * mix(1.0, tunnelNear(p), t);
    vec3 hanging = ribbonsAlong(p.yx, false, 1.0) * 0.6 * (1.0 - t);
    return curling + hanging;
}

vec3 ribbonField(float style, vec2 p) {
    int kind = int(style + 0.5);
    if (kind == 4) {
        return (ribbonsAlong(p, false, 1.0) + ribbonsAlong(p.yx, false, 1.0)) * 0.6;
    }
    if (kind == 5) {
        return tunnelField(p);
    }
    vec2 q = p;
    if (kind == 1) {
        q = p.yx;
    } else if (kind >= 2) {
        float around = atan(p.y, p.x);
        float outward = length(p) * 1.5 - 0.75;
        if (kind == 3) {
            outward += around / 6.28318 * 2.0 * 1.15 / float(int(uRibbons + 0.5));
        }
        q = vec2(around * 5.0, outward);
    }
    return ribbonsAlong(q, false, 1.0);
}

void main() {
    float aspect = uRes.x / uRes.y;
    vec2 uv = vUV;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    // The camera (settings scene_flow.cam_*): it leans from straight down, so the ribbons and the picture under them lie as a floor that
    // runs away from it, nearer at the bottom of the picture and fading into haze toward the top. The middle stays put, under the
    // crystal. away: how far off this pixel's piece of floor is, 1 in the middle. ground: where on the picture it lies.
    float away = 1.0;
    vec2 ground = uv;
    if (uFlowCam.x > 0.001) {
        float cl = cos(uFlowCam.x), sl = sin(uFlowCam.x);
        vec3 ray = vec3(p.x, p.y * cl + sl, p.y * sl - cl);
        away = cl / max(-ray.z, 0.05);
        p = vec2(ray.x * away, ray.y * away - sl);
        ground = 1.0 - abs(1.0 - mod(0.5 + p / vec2(aspect, 1.0), 2.0));
    }
    float c = cos(uTurn * 0.3), s = sin(uTurn * 0.3);
    p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    // A drop (D45): the ribbons are whipped into a whirl round the crystal, then unwind.
    float whirl = uDrop * uDropWhip * exp(-dot(p, p) * 3.0), wc = cos(whirl), ws = sin(whirl);
    p = vec2(wc * p.x - ws * p.y, ws * p.x + wc * p.y);
    vec2 slope = vec2(crystalAt(uv + vec2(GRADIENT_STEP, 0.0)) - crystalAt(uv - vec2(GRADIENT_STEP, 0.0)),
                      crystalAt(uv + vec2(0.0, GRADIENT_STEP)) - crystalAt(uv - vec2(0.0, GRADIENT_STEP)));
    p += slope * uBend * (1.0 + uDropBend * uDrop);
    int styleA = int(uStyleA + 0.5), styleB = int(uStyleB + 0.5);
    vec3 ribbons;
    if (uStyleMix < 0.001) {
        ribbons = ribbonField(uStyleA, p);
    } else if (styleA == 4 && styleB == 5) {
        ribbons = weaveToTunnel(p, uStyleMix);
    } else if (styleA == 5 && styleB == 4) {
        ribbons = weaveToTunnel(p, 1.0 - uStyleMix);
    } else {
        ribbons = mix(ribbonField(uStyleA, p), ribbonField(uStyleB, p), uStyleMix);
    }
    vec3 color = mix(uColor0, texture(uPicture, ground).rgb, uPictureShow) + ribbons;
    if (uFlowCam.x > 0.001) color = mix(color, uColor0 * uFlowCam.z, 1.0 - exp(-max(away - 1.0, 0.0) * uFlowCam.y));
    vec4 crystal = texture(uCrystal, uv);
    color = mix(color, crystal.rgb, crystal.a * uCrystalShow);
    fragColor = vec4(color, 1.0);
}`;

// scene_grid.glsl, as the Mandala scene uses it (the mirrors filled with marbled paint).
const MANDALA = HEAD + `
uniform float uCells;
uniform float uShape;
uniform float uWedges;
uniform float uCellsB;
uniform float uShapeB;
uniform float uWedgesB;
uniform float uLookMix;
uniform float uKick;
uniform float uKickTwist;
uniform float uKickOpen;
uniform float uDrop;        // the drop, fading from 1 to 0
uniform float uDropTumble;  // Grid: on a drop each tile turns its own way, up to this many turns, and snaps back
uniform float uDropSwirl;   // Mandala: rings of petals turn against each other, this many radians
uniform float uDropRings;   // Mandala: how many such rings from the middle to the top edge
uniform float uDropPush;    // both: one ring runs outward and pushes the pattern this far, in picture heights
uniform vec4 uGridCam;      // Grid, the camera over the tiles: x how far it leans from straight down, radians (0: the flat view); w how fast far tiles fade into the haze
uniform vec2 uGridTravel;   // Grid: how far the camera has glided over the tiles, in picture heights
uniform vec3 uGridHaze;     // Grid: the haze far tiles fade into
uniform vec4 uGridTint;     // Grid, coloured glass where a tile has no crystal in it: x how much (0: the dim picture, as it was); y colour bands across one tile; z how fast the colours run, against the flow; w the glass's brightness
uniform vec4 uGridGlass;    // Grid, the tiles as blocks of glass: x the bevelled rim's width, in tiles; y how strongly its sides are lit and shaded; z colour push (1 leaves it); w lift of the dark parts (1 leaves it, 0 off)
uniform vec4 uGridBlocks;   // Grid, the tiles as blocks that stand up from the floor (Dec 30, 2026): x how tall the tallest stands, in picture heights (0: a flat floor, as before); y the share of its height a block keeps in silence; z how bright a block's sides are, against its top; w how many steps the view takes down through the blocks
uniform vec3 uGridLevels;   // the bass, mids and treble the blocks stand on: quick to rise, slower to fall
uniform vec4 uGridHeart;    // Grid, the whole crystal where the mirrors of a kaleidoscope look meet (Dec 30, 2026): x how much of it shows, 0 to 1 (0: none, as before); y its size, as a share of its size in the other scenes; z how dark the shade behind it is, 0 to 1; w how far that shade reaches, in picture heights
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform sampler2D uMeter;   // Grid: this same picture drawn small just before (rgb), with the plain crystal picture's brightness (a)
uniform sampler2D uLevelRef; // Grid: the plain crystal picture's brightness, followed slowly (GRID_LEVEL below keeps it)
uniform float uMeterPass;   // 1 while that small picture is being drawn
uniform float uLevelHold;   // Grid: how far a kaleidoscope look is held to a steady brightness, 0 to 1
uniform float uLevel;       // the brightness it is held to, as a share of the plain crystal picture's
uniform float uLevelGain;   // the most it may be brightened or dimmed to get there, as a factor
uniform float uLineWidth;
uniform float uLineDark;
uniform float uLineShow;
uniform vec4 uLineStyle;    // Grid (Dec 30, 2026): x the lines' style now, y the one they are changing to, z how far along that change, w how far the lines have run (their movement)
uniform vec2 uLineLook;     // Grid: x how much a moving style darkens the picture, y how much light the lit styles add
uniform float uStep;
uniform float uTurn;
uniform float uViewTurn;
uniform float uSparkle;
uniform float uSparkleGlow;
uniform float uFacetView;
uniform float uFacetFloor;
uniform float uFacetWander;
uniform float uPlain;
uniform float uMandala;
uniform float uFlow;
uniform float uPaintZoom;
uniform float uPaintBands;
uniform float uPaintDrift;
uniform float uPaintLines;
uniform float uPaintPicture;
uniform float uPaintBlur;
uniform float uPaintRich;
uniform float uPaintLift;
uniform float uPaintShards;
uniform vec3 uPaint0;
uniform vec3 uPaint1;
uniform vec3 uPaint2;
uniform vec3 uPaint3;
uniform vec3 uPaint4;
uniform vec3 uPaint5;

const int SHAPE_HEXAGON = 1;
const int SHAPE_TRIANGLE = 2;
const int SHAPE_DIAMOND = 3;
const int SHAPE_RADIAL = 4;
const float TRIANGLE_HEIGHT = 0.8660254;
const float HEXAGON_ROW = 1.7320508;
const float TWO_PI = 6.2831853;
const int PAINT_FOLDS = 9;
const int PICTURE_FOLD = 3;

vec2 hash2(vec2 p) {
    return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}

vec2 squareTile(vec2 grid, out vec2 id, out float edge) {
    vec2 shifted = grid + 0.5;
    vec2 cell = floor(shifted);
    vec2 inTile = shifted - cell - 0.5;
    vec2 fromEdge = 0.5 - abs(inTile);
    edge = min(fromEdge.x, fromEdge.y);
    id = floor(cell / 2.0);
    return inTile * (mod(cell, 2.0) * 2.0 - 1.0);
}

vec2 hexagonTile(vec2 grid, out vec2 id, out float edge) {
    vec2 size = vec2(1.0, HEXAGON_ROW);
    vec2 a = mod(grid, size) - size * 0.5;
    vec2 b = mod(grid - size * 0.5, size) - size * 0.5;
    vec2 inTile = dot(a, a) < dot(b, b) ? a : b;
    id = floor(grid - inTile + 0.5);
    vec2 h = abs(inTile);
    edge = 0.5 - max(h.x, dot(h, vec2(0.5, TRIANGLE_HEIGHT)));
    return inTile;
}

vec2 triangleTile(vec2 grid, out vec2 id, out float edge) {
    float row = floor(grid.y / TRIANGLE_HEIGHT);
    vec2 inRow = vec2(grid.x - 0.5 * mod(row, 2.0), grid.y - row * TRIANGLE_HEIGHT);
    float column = floor(inRow.x);
    vec2 f = vec2(inRow.x - column, inRow.y);
    bool up = abs(f.x - 0.5) < 0.5 * (1.0 - f.y / TRIANGLE_HEIGHT);
    vec2 inTile;
    if (up) {
        inTile = f - vec2(0.5, TRIANGLE_HEIGHT / 3.0);
    } else {
        inTile = f - vec2(f.x < 0.5 ? 0.0 : 1.0, TRIANGLE_HEIGHT * 2.0 / 3.0);
        inTile.y = -inTile.y;
    }
    edge = 0.2886751 - max(-inTile.y, TRIANGLE_HEIGHT * abs(inTile.x) + 0.5 * inTile.y);
    id = vec2(column * 2.0 + (up ? 0.0 : (f.x < 0.5 ? -1.0 : 1.0)), row);
    return vec2(inTile.y, -inTile.x);
}

float keepDetail(float change, float from, float to) {
    return 1.0 - smoothstep(from, to, change);
}

vec3 paintAt(int index) {
    if (index == 0) return uPaint0;
    if (index == 1) return uPaint1;
    if (index == 2) return uPaint2;
    if (index == 3) return uPaint3;
    if (index == 4) return uPaint4;
    return uPaint5;
}

vec3 paintColor(float x, float change) {
    float at = fract(x) * 6.0;
    int index = int(at);
    float part = at - float(index);
    float outline = smoothstep(0.0, 0.07, min(part, 1.0 - part));
    outline = mix(1.0, outline, keepDetail(change, 0.2, 0.7));
    return mix(paintAt(index), paintAt((index + 1) % 6), smoothstep(0.25, 0.75, part)) * mix(0.1, 1.0, outline);
}

vec3 marble(vec2 p) {
    float drift = uFlow * uPaintDrift;
    vec2 bend = vec2(0.56 + 0.05 * sin(drift), 0.47 + 0.05 * cos(drift * 0.73));
    float fromCenter = length(p);
    vec2 q = p / max(fromCenter, 0.001) * log(1.0 + fromCenter * 6.0) * uPaintZoom + vec2(0.31, 0.17);
    float last = length(q);
    float total = 0.0;
    float nearest = 1e9;
    vec2 inPicture = vec2(0.0);
    for (int i = 0; i < PAINT_FOLDS; i++) {
        q = abs(q) / max(dot(q, q), 0.02) - bend;
        if (i == PICTURE_FOLD) inPicture = q;
        float now = length(q);
        total += abs(now - last);
        nearest = min(nearest, abs(now - 0.8));
        last = now;
    }
    float bands = log(1.0 + total) * uPaintBands;
    float change = fwidth(bands * 6.0);
    vec3 color = paintColor(bands, change);
    if (uPaintPicture > 0.001) {
        vec2 inImage = inPicture * 0.3 + 0.5;
        vec2 across = dFdx(inImage) * uRes;
        vec2 down = dFdy(inImage) * uRes;
        float blur = 0.5 * log2(max(max(dot(across, across), dot(down, down)), 1.0));
        vec3 picture = textureLod(uPicture, 1.0 - abs(1.0 - mod(inImage, 2.0)), min(blur, uPaintBlur)).rgb;
        float gray = dot(picture, vec3(0.3, 0.6, 0.1));
        picture = pow(max(mix(vec3(gray), picture, uPaintRich), vec3(0.0)), vec3(1.0 / uPaintLift));
        float part = fract(bands * 6.0);
        float light = mix(0.95, mix(0.65, 1.25, 0.5 + 0.5 * cos(bands * 37.7)), keepDetail(change, 0.08, 0.3));
        float outline = mix(1.0, smoothstep(0.0, 0.07, min(part, 1.0 - part)), keepDetail(change, 0.2, 0.7));
        picture *= light * mix(0.1, 1.0, outline);
        color = mix(color, picture, uPaintPicture);
    }
    color *= mix(1.0, smoothstep(0.0, 0.12, nearest), uPaintLines * keepDetail(fwidth(nearest), 0.05, 0.18));
    return color;
}

vec3 smoothMarble(vec2 p, float pixel) {
    return 0.25 * (marble(p + pixel * vec2(0.125, 0.375)) + marble(p + pixel * vec2(-0.375, 0.125))
                 + marble(p + pixel * vec2(0.375, -0.125)) + marble(p + pixel * vec2(-0.125, -0.375)));
}

vec3 sharpTexture(vec2 uv) {
    vec2 size = uRes;
    vec2 at = uv * size;
    vec2 base = floor(at - 0.5) + 0.5;
    vec2 f = at - base;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
    vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
    vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
    vec2 w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2;
    vec2 p0 = (base - 1.0) / size;
    vec2 p12 = (base + w2 / w12) / size;
    vec2 p3 = (base + 2.0) / size;
    vec3 sum = texture(uCrystal, vec2(p12.x, p0.y)).rgb * w12.x * w0.y
             + texture(uCrystal, vec2(p0.x, p12.y)).rgb * w0.x * w12.y
             + texture(uCrystal, p12).rgb * w12.x * w12.y
             + texture(uCrystal, vec2(p3.x, p12.y)).rgb * w3.x * w12.y
             + texture(uCrystal, vec2(p12.x, p3.y)).rgb * w12.x * w3.y;
    float total = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
    return max(sum / total, vec3(0.0));
}

// A tile's edge alone: how far a place on the grid is from it.
float tileEdge(vec2 grid, int shape) {
    vec2 id; float edge = 1.0;
    if (shape == SHAPE_HEXAGON) hexagonTile(grid, id, edge);
    else if (shape == SHAPE_TRIANGLE) triangleTile(grid, id, edge);
    else if (shape == SHAPE_DIAMOND) squareTile(vec2(grid.x + grid.y, grid.y - grid.x) * 0.7071068, id, edge);
    else squareTile(grid, id, edge);
    return edge;
}
// One style of line (Dec 30, 2026; the owner: "grids lines to change to different line styles and move as well"). d: how far from
// the tile's edge, on its side (sd: the same, with the far side of the edge negative); along: how far along the edge, in tiles;
// w: the line's width. x: how much it darkens, y: how much light it adds. Every style but the first travels along the edge (uLineStyle.w).
vec2 lineStyle(float style, float d, float sd, float along, float w) {
    float run = uLineStyle.w;
    if (style < 0.5) return vec2(1.0 - smoothstep(0.0, w, d), 0.0);                                             // a plain dark line, as it was
    if (style < 1.5) return vec2((1.0 - smoothstep(w * 1.2, w * 1.6, d)) * (1.0 - smoothstep(0.28, 0.33, abs(fract(along * 4.0 - run) - 0.5))), 0.0) * uLineLook.x;     // dashes that march
    if (style < 2.5) {                                                                                          // beads of light
        float bead = 1.0 - smoothstep(w * 1.0, w * 1.6, length(vec2((fract(along * 6.0 - run * 1.5) - 0.5) / 6.0, d)));
        return vec2(0.5 * (1.0 - smoothstep(0.0, w * 0.6, d)) * uLineLook.x, bead);
    }
    if (style < 3.5) {                                                                                          // neon: a lit line with a pulse running along it
        float at = (fract(along * 0.5 - run * 0.5) - 0.5) * 6.0;
        return vec2(0.0, (0.6 * (1.0 - smoothstep(w * 0.4, w * 0.8, d)) + 0.3 * exp(-d / (w * 3.0))) * (1.0 + 1.5 * exp(-at * at)));
    }
    if (style < 4.5) {                                                                                          // rails with sleepers that run past
        float rail = 1.0 - smoothstep(w * 0.3, w * 0.6, abs(d - w * 1.5));
        float sleeper = (1.0 - smoothstep(w * 1.4, w * 1.5, d)) * (1.0 - smoothstep(0.10, 0.16, abs(fract(along * 8.0 - run * 2.0) - 0.5)));
        return vec2(max(rail, 0.8 * sleeper) * uLineLook.x, 0.0);
    }
    return vec2((1.0 - smoothstep(w * 0.5, w * 0.9, abs(sd - w * 2.2 * sin(along * 14.0 - run * 6.28318)))) * uLineLook.x, 0.0);      // a wave that travels
}
vec3 pattern(vec2 p, float aspect, float cells, int shape, float wedges) {
    // The camera glides over a tiled look; a kaleidoscope look keeps its centre.
    vec2 grid = (p + (shape == SHAPE_RADIAL ? vec2(0.0) : uGridTravel)) * cells;
    vec2 id = vec2(0.0);
    float edge = 1.0, radialAlong = 0.0;
    vec2 inTile = grid;
    if (shape == SHAPE_HEXAGON) {
        inTile = hexagonTile(grid, id, edge);
    } else if (shape == SHAPE_TRIANGLE) {
        inTile = triangleTile(grid, id, edge);
    } else if (shape == SHAPE_DIAMOND) {
        inTile = squareTile(vec2(grid.x + grid.y, grid.y - grid.x) * 0.7071068, id, edge);
    } else if (shape != SHAPE_RADIAL) {
        inTile = squareTile(grid, id, edge);
    }
    vec2 tileId = id;
    if (wedges > 0.5) {
        float wedge = TWO_PI / wedges;
        float around = abs(mod(atan(inTile.y, inTile.x), wedge) - wedge * 0.5);
        float fromCenter = length(inTile);
        inTile = fromCenter * vec2(cos(around), sin(around));
        id = vec2(0.0);
        if (shape == SHAPE_RADIAL) {
            edge = fromCenter * min(sin(around), sin(wedge * 0.5 - around));
            radialAlong = fromCenter;
        }
    }
    float viewAngle = uTurn * uViewTurn + uKick * uKickTwist + uDrop * uDropTumble * TWO_PI * (hash2(id + 3.0).x - 0.5) * (1.0 - uMandala);
    float vc = cos(viewAngle), vs = sin(viewAngle);
    inTile = vec2(vc * inTile.x - vs * inTile.y, vs * inTile.x + vc * inTile.y) * (1.0 - uKick * uKickOpen);
    float step_ = floor(uStep);
    vec2 view = mix(hash2(id + step_ * vec2(1.0, 7.0)), hash2(id + (step_ + 1.0) * vec2(1.0, 7.0)), fract(uStep));
    float viewSize = max(uFacetView, uFacetFloor / cells);
    vec2 crystal = 0.5 + (view - 0.5) * uFacetWander + inTile * viewSize * vec2(1.0 / aspect, 1.0);
    crystal = 1.0 - abs(1.0 - mod(crystal, 2.0));
    if (uMandala > 0.001) {
        vec4 seen = texture(uCrystal, crystal);
        return mix(seen.rgb, mix(smoothMarble(inTile, cells * uFacetView / uRes.y), seen.rgb, seen.a * uPaintShards), uMandala);
    }
    vec3 tile = sharpTexture(crystal);
    // Where a tile has no crystal in it, it is coloured glass in the look's colours (settings grid.tint*): each tile its own colour, in
    // bands from its middle that run slowly outward with the music's flow. The dim picture behind the crystal still shows in it.
    if (uGridTint.x > 0.001) {
        float at = hash2(tileId + 11.0).x * 6.0 + length(inTile) * uGridTint.y - uFlow * uGridTint.z;
        float k = fract(at / 6.0) * 6.0;
        int first = int(k);
        vec3 glass = mix(paintAt(first), paintAt((first + 1) % 6), smoothstep(0.0, 1.0, k - float(first)));
        float grey = dot(tile, vec3(0.2126, 0.7152, 0.0722));
        tile = mix(tile, glass * (uGridTint.w + grey * 1.5), uGridTint.x * (1.0 - texture(uCrystal, crystal).a));
    }
    if (uLineShow > 0.001 && edge < uLineWidth * 9.0) {
        // Where along its edge this is: across the edge's slope, turned the same way on both sides of it, so a dash on one
        // tile's side meets its other half on the next tile's. In a round kaleidoscope the lines are spokes: along is outward.
        float along = radialAlong, sd = edge;
        if (shape != SHAPE_RADIAL) {
            vec2 n = vec2(tileEdge(grid + vec2(0.002, 0.0), shape), tileEdge(grid + vec2(0.0, 0.002), shape)) - edge;
            vec2 way = vec2(-n.y, n.x) / max(length(n), 1e-6);
            float flip = (way.x < -0.02 || (abs(way.x) <= 0.02 && way.y < 0.0)) ? -1.0 : 1.0;
            along = dot(grid, way) * flip; sd = edge * flip;
        }
        vec2 line = mix(lineStyle(uLineStyle.x, edge, sd, along, uLineWidth), lineStyle(uLineStyle.y, edge, sd, along, uLineWidth), uLineStyle.z);
        float k = fract(along * 0.15 + uLineStyle.w * 0.05) * 6.0;
        vec3 lit = mix(mix(paintAt(int(k)), paintAt((int(k) + 1) % 6), fract(k)), vec3(1.0), 0.45);
        tile = tile * (1.0 - min(uLineDark * line.x, 1.0) * uLineShow) + lit * line.y * uLineLook.y * uLineShow;
    }
    // A tile is a block of glass with a bevelled rim (settings grid.glass_*): the side of the rim that faces the light,
    // up and to the left, is lit, the far side shaded, so the tiles stand up from the picture. Fixed light: nothing here follows the music.
    if (uGridGlass.y > 0.001) {
        vec2 slope = vec2(dFdx(edge), dFdy(edge));
        float steep = length(slope);
        float facing = steep > 1e-7 ? dot(slope / steep, vec2(0.6, -0.8)) : 0.0;
        float rim = (1.0 - smoothstep(uLineWidth * 0.5, uLineWidth * 0.5 + uGridGlass.x, edge)) * smoothstep(0.0, uLineWidth * 0.5, edge) * mix(0.4, 1.0, uLineShow);
        tile = tile * (1.0 + facing * rim * uGridGlass.y) + vec3(0.06) * max(facing, 0.0) * rim * uGridGlass.y;
    }
    return tile;
}

// The floor a point of the view lies on: the whole pattern turns with the crystal, and on a drop (D45) rings of petals turn
// against each other in the Mandala and one ring runs outward through the pattern and pushes it aside as it passes.
vec2 gTurn = vec2(1.0, 0.0);      // the turn's cosine and sine, worked out once a pixel (the blocks ask for the floor many times)
vec2 gridFloor(vec2 p) {
    p = vec2(gTurn.x * p.x - gTurn.y * p.y, gTurn.y * p.x + gTurn.x * p.y);
    if (uDrop < 0.0005) return p;
    float far = length(p), swirl = uDrop * uDropSwirl * sin(far * uDropRings * 6.28318) * uMandala;
    float sc = cos(swirl), ss = sin(swirl);
    p = vec2(sc * p.x - ss * p.y, ss * p.x + sc * p.y);
    float front = (1.0 - uDrop) * 1.3;
    return p - p / max(far, 1e-4) * uDropPush * uDrop * exp(-pow((far - front) / 0.15, 2.0));
}
// Grid, the blocks (Dec 30, 2026): how tall the block of the tile at a floor point stands. A third of the tiles stand on the
// bass, a third on the mids and a third on the treble, each to its own share: an equaliser laid out as a floor. A kaleidoscope
// look (one mirror over the whole picture) has no blocks.
float blockOf(vec2 q, float cells, int shape) {
    if (shape == SHAPE_RADIAL) return 0.0;
    vec2 id = vec2(0.0), grid = (q + uGridTravel) * cells; float edge = 1.0;
    if (shape == SHAPE_HEXAGON) hexagonTile(grid, id, edge);
    else if (shape == SHAPE_TRIANGLE) triangleTile(grid, id, edge);
    else if (shape == SHAPE_DIAMOND) squareTile(vec2(grid.x + grid.y, grid.y - grid.x) * 0.7071068, id, edge);
    else squareTile(grid, id, edge);
    vec2 r = hash2(id + 3.7);
    float level = r.x < 0.34 ? uGridLevels.x : r.x < 0.67 ? uGridLevels.y : uGridLevels.z;
    return uGridBlocks.x * (0.45 + 0.55 * r.y) * (uGridBlocks.y + (1.0 - uGridBlocks.y) * level);
}
float blockHigh(vec2 at) {
    vec2 q = gridFloor(at);
    float h = blockOf(q, uCells, int(uShape + 0.5));
    if (uLookMix > 0.001) h = mix(h, blockOf(q, uCellsB, int(uShapeB + 0.5)), uLookMix);
    return h;
}

void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUV - 0.5) * vec2(aspect, 1.0);
    // Grid, the camera (settings grid.cam_*): it leans from straight down, so the tiles run away from it as a floor, nearer at the
    // bottom of the picture and smaller toward the top, where they fade into haze. The middle of the picture stays where it was
    // and at its old size, so a kaleidoscope look keeps its centre. away: how far off this pixel's tile is, 1 in the middle.
    gTurn = vec2(cos(uTurn), sin(uTurn));
    float away = 1.0, side = 0.0;        // side: over 0 where the view lands on the side of a block, more the lower down it
    if (uGridCam.x > 0.001) {
        float cl = cos(uGridCam.x), sl = sin(uGridCam.x);
        vec3 ray = vec3(p.x, p.y * cl + sl, p.y * sl - cl);
        float down = max(-ray.z, 0.05);
        away = cl / down;
        p = vec2(ray.x * away, ray.y * away - sl);
        if (uGridBlocks.x > 0.001) {
            // The view's ray is walked down from the tallest block's height to the floor; where it first lies inside a block
            // the place is found finely between the two steps: on the block's top, or part way down its side.
            float tall = min(uGridBlocks.x, cl * 0.8), steps = max(uGridBlocks.w, 4.0), was = tall;
            for (int i = 0; i < 24; i++) {
                if (float(i) >= steps) break;
                float z = tall * (1.0 - (float(i) + 1.0) / steps);
                if (blockHigh(ray.xy * ((cl - z) / down) - vec2(0.0, sl)) >= z) {
                    float lo = z, hi = was;
                    for (int k = 0; k < 6; k++) { float mid = 0.5 * (lo + hi); if (blockHigh(ray.xy * ((cl - mid) / down) - vec2(0.0, sl)) >= mid) lo = mid; else hi = mid; }
                    p = ray.xy * ((cl - lo) / down) - vec2(0.0, sl);
                    float h = blockHigh(p);
                    side = step(tall / steps * 0.05, h - lo) * (1.0 - 0.45 * clamp(lo / max(h, 1e-4), 0.0, 1.0));
                    // a side takes its colour from a little way inside its tile (past the rim and the line between tiles), so it is one clean face
                    if (side > 0.0) p += normalize(ray.xy + vec2(0.0, 1e-5)) * 0.04;
                    away = (cl - lo) / down;
                    break;
                }
                was = z;
            }
        }
    }
    p = gridFloor(p);
    vec3 color = pattern(p, aspect, uCells, int(uShape + 0.5), uWedges);
    if (uLookMix > 0.001) {
        color = mix(color, pattern(p, aspect, uCellsB, int(uShapeB + 0.5), uWedgesB), uLookMix);
    }
    if (uGridGlass.w > 0.001) {
        float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
        color = pow(max(mix(vec3(grey), color, uGridGlass.z), 0.0), vec3(1.0 / uGridGlass.w));
    }
    color *= 1.0 - side * (1.0 - uGridBlocks.z);          // a block's side is darker than its top, darker toward the floor
    if (uGridCam.x > 0.001) color = mix(color, uGridHaze, 1.0 - exp(-max(away - 1.0, 0.0) * uGridCam.w));
    color = mix(color, texture(uCrystal, vUV).rgb, uPlain);
    float bright = dot(color, vec3(0.3, 0.6, 0.1));
    color += color * pow(bright, 3.0) * uSparkle * uSparkleGlow;
    // A kaleidoscope look shows one thin slice of the crystal all over the picture, so whatever
    // moves through that slice (a kick's twist, a new view, the turning, a drop's pieces) used to
    // brighten or darken the whole picture at once. The picture is drawn small first (uMeter);
    // its average against the plain crystal picture's says how far this slice is off, and the
    // look is brightened or dimmed to stay level. The slice still moves; the light stays even.
    // The plain crystal picture's brightness is followed slowly (uLevelRef): the crystal dims in
    // one frame as it breaks on a drop, and the look should not blink with it.
    if (uLevelHold > 0.001) {
        vec3 meter = 0.5 * (textureLod(uMeter, vec2(0.25, 0.5), 4.0).rgb + textureLod(uMeter, vec2(0.75, 0.5), 4.0).rgb);
        float seen = dot(meter, vec3(0.2126, 0.7152, 0.0722));
        vec2 kept = texelFetch(uLevelRef, ivec2(0), 0).rg;
        float gain = mix(1.0, clamp(uLevel * (kept.r + kept.g / 255.0) / max(seen, 0.004), 1.0 / uLevelGain, uLevelGain), uLevelHold);
        // Brightening lifts the dark parts by the whole factor and the bright parts less, so a
        // few bright pieces in a dark slice keep their colour instead of washing out to white.
        float lit = dot(color, vec3(0.2126, 0.7152, 0.0722));
        color *= gain > 1.0 ? gain / (1.0 + lit * (gain - 1.0)) : gain;
    }
    // The whole crystal at the heart of a kaleidoscope look (Dec 30, 2026; the owner: the crystal must be the focal point). One mirror
    // over the picture shows a thin slice of the crystal all round, so the crystal itself was nowhere to be seen. It now stands where
    // the mirrors meet, a soft shade behind it, and the pattern reads as its light thrown outward. It is laid on after the brightness
    // hold, in its own colours, and is left out of the small picture that hold measures.
    if (uGridHeart.x > 0.001 && uMeterPass < 0.5) {
        float size = mix(uGridHeart.y, 1.0, uPlain);
        vec2 at = (vUV - 0.5) / size + 0.5;
        float inside = step(abs(at.x - 0.5), 0.5) * step(abs(at.y - 0.5), 0.5) * uGridHeart.x * (1.0 - uPlain);
        vec4 gem = texture(uCrystal, at);
        vec3 bare = max(gem.rgb - texture(uPicture, at).rgb * uPhotoDim * (1.0 - gem.a), 0.0) * smoothstep(0.0, 0.25, gem.a);
        float far = length((vUV - 0.5) * vec2(aspect, 1.0)) / max(uGridHeart.w, 1e-4);
        color *= 1.0 - uGridHeart.z * uGridHeart.x * (1.0 - uPlain) * exp(-far * far);
        color = mix(color, color * (1.0 - gem.a) + bare, inside);
    }
    float whole = dot(texture(uCrystal, vUV).rgb, vec3(0.2126, 0.7152, 0.0722));
    fragColor = vec4(color, mix(1.0, whole, uMeterPass));
}`;

// The Grid's brightness hold: keeps the plain crystal picture's average brightness, followed
// slowly, in one pixel (two bytes: whole 255ths in red, the rest in green, so slow steps are
// not lost to rounding). uMeter's alpha holds this frame's; uLast is this pixel a frame ago.
const GRID_LEVEL = HEAD + `
uniform sampler2D uMeter;
uniform sampler2D uLast;
uniform float uRate;
void main() {
    float now = 0.5 * (textureLod(uMeter, vec2(0.25, 0.5), 4.0).a + textureLod(uMeter, vec2(0.75, 0.5), 4.0).a);
    vec2 was = texelFetch(uLast, ivec2(0), 0).rg;
    float next = mix(was.r + was.g / 255.0, now, uRate);
    float whole = floor(next * 255.0) / 255.0;
    fragColor = vec4(whole, (next - whole) * 255.0, 0.0, 1.0);
}`;

// The shader deck's shared uniforms, as shader_deck.py declares them.
const DECK_HEAD = HEAD + `
uniform float uTime;
uniform float uPulse;
uniform float uBar;
uniform float uBarPhase;
uniform float uBass;
uniform float uMids;
uniform float uTreble;
uniform float uDrop;
uniform float uFlow;
uniform float uTurn;
uniform float uSparkle;
uniform float uEnergy;
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
`;

// shaders/library/oil_slick.glsl (QRTZ, MIT).
const OIL_SLICK = DECK_HEAD + `
uniform float bands;
uniform float amount;
uniform float swirl;
uniform float flow;
uniform float palette;
uniform float sharp;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const float SOFT_PX = 6.0;
const float CRYSTAL_THIN = 0.5;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

vec3 paletteAt(float x) {
    x = fract(x) * 4.0;
    if (x < 1.0) return mix(uColor0, uColor1, x);
    if (x < 2.0) return mix(uColor1, uColor2, x - 1.0);
    if (x < 3.0) return mix(uColor2, uColor3, x - 2.0);
    return mix(uColor3, uColor0, x - 3.0);
}

void main() {
    vec2 uv = vUV;
    float aspect = uRes.x / uRes.y;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    vec2 drift = vec2(noise(p * 2.5 + uFlow * 0.15), noise(p * 2.5 + 17.0 - uFlow * 0.15)) - 0.5;
    vec2 at = clamp(uv + drift * swirl * (1.0 + 2.0 * uBass) / vec2(aspect, 1.0), 0.0, 1.0);
    vec3 here = texture(uLens, at).rgb;
    float bright = dot(here, LUMA);
    vec2 px = 1.0 / uRes;
    float soft = bright * 0.2;
    for (int i = 0; i < 4; i++) {
        float a = 1.5708 * float(i) + 0.785;
        soft += 0.2 * dot(texture(uLens, at + vec2(cos(a), sin(a)) * SOFT_PX * px).rgb, LUMA);
    }
    float count = bands * (1.0 + uDrop);
    float thickness = soft * count + uFlow * flow + 0.15 * uPulse + 0.6 * noise(p * 1.5 - uFlow * 0.05);
    vec3 film = 0.5 + 0.5 * cos(6.2831 * (thickness * vec3(1.0, 1.12, 1.27)) + vec3(0.0, 2.1, 4.2));
    film = pow(film, vec3(1.0 + 2.0 * sharp * uSparkle));
    film = mix(film, paletteAt(thickness * 0.5), palette);
    film *= bright / max(dot(film, LUMA), 0.03);
    float show = amount * (1.0 - CRYSTAL_THIN * texture(uCrystal, uv).a);
    vec3 c = mix(here, film, show);
    fragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

// shaders/library/prism_rays.glsl (QRTZ, MIT).
const PRISM_RAYS = DECK_HEAD + `
uniform float rays;
uniform float glow;
uniform float spread;
uniform float picture;

const int TAPS = 20;

vec3 palette(float x) {
    x = clamp(x, 0.0, 1.0) * 3.0;
    if (x < 1.0) return mix(uColor0, uColor1, x);
    if (x < 2.0) return mix(uColor1, uColor2, x - 1.0);
    return mix(uColor2, uColor3, x - 2.0);
}

// How bright the crystal's facet is at a point: only the bright ones throw light.
float facet(vec2 p) {
    vec4 c = texture(uCrystal, p);
    return c.a * smoothstep(0.45, 0.95, max(max(c.r, c.g), c.b));
}

void main() {
    vec2 uv = vUV;
    float aspect = uRes.x / uRes.y;
    vec2 fromMiddle = (uv - 0.5) * vec2(aspect, 1.0);
    float away = length(fromMiddle);
    vec2 toMiddle = -fromMiddle / max(away, 1e-4) / vec2(aspect, 1.0);

    // Walk from this pixel back toward the crystal, up to rays picture heights, gathering its bright facets:
    // each throws its light outward along the ray, fainter the farther it has come. The three colours travel a
    // little different distances (spread), so a ray fans into a rainbow toward its end. The bass makes the
    // rays reach farther; nothing in the music changes how bright they are.
    float reach = rays * (0.6 + 0.4 * uBass);
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 light = vec3(0.0);
    for (int i = 0; i < TAPS; i++) {
        float k = (float(i) + grain) / float(TAPS);
        float w = (1.0 - k) * sqrt(1.0 - k);
        vec3 far = min(reach * k * (1.0 + spread * vec3(-0.4, 0.0, 0.4)), vec3(away));
        light += vec3(facet(uv + toMiddle * far.r), facet(uv + toMiddle * far.g), facet(uv + toMiddle * far.b)) * w;
    }
    light *= 3.0 / float(TAPS);
    // The rays take the palette's colour, turning slowly round the crystal with it, and a slow shimmer runs out along them.
    float around = atan(fromMiddle.y, fromMiddle.x);
    vec3 tint = mix(vec3(1.0), palette(abs(fract(0.35 + around / 6.2831853 + uTurn * 0.08) * 2.0 - 1.0)) * 1.6, 0.7);
    // The light comes out in separate streaks, wide and narrow, that turn with the crystal.
    float wide = 0.5 + 0.5 * sin(around * 7.0 + uTurn * 1.1 + 2.0 * sin(around * 3.0 - uTurn * 0.6));
    float fine = 0.5 + 0.5 * sin(around * 23.0 - uTurn * 1.7 + 3.0 * sin(around * 5.0 + uTurn * 0.4));
    float streaks = 0.12 + 0.88 * pow(wide, 3.0) * (0.45 + 0.55 * fine);
    float shimmer = 1.0 + 0.12 * sin(away * 40.0 - uTime * 2.0 + around * 3.0);
    light *= tint * glow * 2.4 * streaks * shimmer * (1.0 - smoothstep(0.6, 1.0, away) * 0.5);

    vec3 color = texture(uPicture, uv).rgb * picture * (1.0 - 0.3 * uDrop) + light;
    // The crystal itself sits on top, sharp.
    vec4 crystal = texture(uCrystal, uv);
    color = mix(color, crystal.rgb, crystal.a);
    fragColor = vec4(color, 1.0);
}`;

// shaders/library/cut_glass.glsl (QRTZ, MIT): Cut glass: the picture and the crystal seen through a pane cut into facets.
const CUT_GLASS = DECK_HEAD + `
uniform float cells;   // = 7      how many facets across the picture's height
uniform float bend;    // = 0.08   how far a facet pushes the picture, in picture heights
uniform float drift;   // = 0.0    the facets drift round their places (0 to 1, then it repeats)
uniform float spin;    // = 0.0    the way each facet pushes turns round (0 to 1, then it repeats)
uniform float split;   // = 0.25   how far red and blue part in a facet
uniform float edge;    // = 0.6    brightness of the light on the facets' edges

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
}

void main() {
    vec2 res = uRes;
    vec2 shape = vec2(res.x / res.y, 1.0);
    vec2 p = (vUV - 0.5) * shape * cells;
    // The facet this place is in: the nearest of the facets' middles, and how near the next one is.
    vec2 g = floor(p), f = fract(p), id = g, toMiddle = vec2(0.0);
    float d1 = 8.0, d2 = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 o = vec2(float(i), float(j));
        vec2 r = o + 0.5 + 0.36 * sin(6.28318 * (hash2(g + o) + drift)) - f;
        float d = dot(r, r);
        if (d < d1) { d2 = d1; d1 = d; id = g + o; toMiddle = r; } else if (d < d2) d2 = d;
    }
    float border = sqrt(d2) - sqrt(d1);          // 0 on an edge between two facets
    vec2 h = hash2(id + 7.3);
    float way = 6.28318 * (h.x + spin);
    // A facet pushes its piece of the picture its own way, and shows a little more than its own size, as a lens does.
    vec2 shift = (vec2(cos(way), sin(way)) * bend * (0.4 + 0.6 * h.y) + toMiddle / cells * 0.3) / shape;
    vec3 color = vec3(texture(uLens, vUV + shift * (1.0 - split)).r,
                      texture(uLens, vUV + shift).g,
                      texture(uLens, vUV + shift * (1.0 + split)).b);
    // Each facet catches the light a little differently; its edges are dark grooves with a bright line beside them.
    color *= 0.86 + 0.28 * (h.y - 0.5) * 2.0 * 0.5 + 0.07;
    float groove = smoothstep(0.0, 0.035, border);
    float line = smoothstep(0.03, 0.06, border) * (1.0 - smoothstep(0.06, 0.14, border));
    color = color * (0.55 + 0.45 * groove) + uColor3 * edge * line * (0.06 + 0.5 * dot(color, LUMA));
    fragColor = vec4(color, 1.0);
}
`;

// shaders/library/infinity.glsl (QRTZ, MIT): Infinity mirror: a hall of panes with the picture on each, the camera flying down it through their openings behind the crystal, the panes sliding in and out on the beat.
const INFINITY = DECK_HEAD + `
uniform float travel;  // = 0.0    how far along the hall, within one pane's spacing (0 to 1, then it repeats)
uniform float along;   // = 0.0    how far along the hall in all, in panes (it runs on): which bend the camera is in
uniform float shrink;  // = 0.72   each pane's opening as a share of the pane
uniform float sway;    // = 0.0    the hall twists one way and the other (0 to 1, then it repeats)
uniform float lean;    // = 0.07   how far each pane is turned from the one before it at the most, in radians
uniform float dimmer;  // = 0.95   each pane's brightness as a share of the pane before it
uniform float bezel;   // = 0.5    brightness of the lit edge of each opening
uniform float gap;     // = 0.55   how far apart the panes stand, in pane heights
uniform float wind;    // = 0.5    how far the hall winds aside, in pane heights
uniform float bank;    // = 0.5    how far the camera rolls into a bend (0: it stays level)
uniform float beat;    // = 0.0    how far the panes have slid just now, in pane spacings: toward the viewer and away again on each beat, every other pane the other way
uniform float gem;     // = 1.0    how much the crystal shows, flying ahead of the camera (0: the hall alone)

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const int WALLS = 28;          // how many panes deep the hall is drawn; beyond, it is lost in the dark
const float LENS = 1.15;       // the camera's lens (larger sees narrower)
const float AHEAD = 2.5;       // how many panes ahead the camera looks
const float GEM_AT = 1.6;      // how many panes ahead of the camera the crystal flies

// Where the middle of the hall is at a place along it (in panes): a slow winding that does not repeat.
vec2 hall(float z) { return wind * vec2(sin(z * 0.37 + 1.3) + 0.6 * sin(z * 0.83), 0.55 * (sin(z * 0.29 + 2.1) + 0.5 * sin(z * 0.71 + 0.4))); }

void main() {
    vec2 res = uRes;
    float aspect = res.x / res.y;
    float first = floor(along - travel + 0.5);   // the pane just passed
    float at = first + travel;                   // where the camera is, in panes
    vec2 cam = hall(at), look = (hall(at + AHEAD) - cam) / (AHEAD * gap);
    // It rolls into a bend: by how sharply the hall turns aside here.
    float roll = bank * 3.0 * (hall(at + 1.0).x - 2.0 * cam.x + hall(at - 1.0).x);
    vec2 p = (vUV - 0.5) * 2.0 * vec2(aspect, 1.0);
    p = mat2(cos(roll), -sin(roll), sin(roll), cos(roll)) * p;
    vec2 ray = p / LENS + look;                  // how far aside the line of sight goes for each pane height of depth
    float twist = lean * sin(sway * 6.28318);
    float deep = float(WALLS), shade = 1.0, m = 0.0, lost = 1.0;
    vec2 q = vec2(0.0);
    for (int i = 0; i <= WALLS; i++) {
        float k = first + float(i);
        float z = k + beat * (mod(k + 0.5, 2.0) < 1.0 ? -1.0 : 1.0);   // where this pane stands: every other one slides the other way
        float far = (z - at) * gap;                               // how far ahead it stands
        if (far < 0.004) continue;                                // it is behind the camera
        vec2 w = cam + ray * far - hall(k);                       // where the line of sight meets it, from its middle
        float a = twist * (z - at) + 0.18 * sin(k * 1.7);          // each pane is turned a little from the one before
        w = mat2(cos(a), -sin(a), sin(a), cos(a)) * w;
        q = w / vec2(aspect, 1.0);                                // inside the pane: -1 to 1
        m = max(abs(q.x), abs(q.y));
        if (m > shrink) { deep = z - at; lost = smoothstep(float(WALLS) - 9.0, float(WALLS) - 1.0, deep); break; }
        // Through its opening: the shadow this pane throws on the next one, beside the opening's edge.
        shade = 1.0 - 0.3 * smoothstep(0.80, 1.0, m / shrink);
    }
    vec2 t = 1.0 - abs(1.0 - mod(q * 0.5 + 0.5, 2.0));           // past a pane's own edge the picture shows mirrored
    float dim = pow(dimmer, deep);
    vec3 color = texture(uPicture, t).rgb * dim;
    // The lit edge of the pane's opening.
    float rim = smoothstep(shrink * 1.05, shrink * 1.012, m);
    color = color * shade * (1.0 - 0.6 * rim) + uColor3 * bezel * rim * dim * (0.25 + 0.5 * dot(color, LUMA));
    // The far end of the hall is lost in the dark, so no pane is ever seen to arrive there.
    color = mix(color, uColor0 * 0.12, lost);
    // The crystal, steady in the middle of the view: the panes behind it are hidden by it, a pane nearer than it passes in front.
    vec4 crystal = texture(uCrystal, vUV);
    color = mix(color, crystal.rgb, crystal.a * gem * smoothstep(GEM_AT - 0.2, GEM_AT + 0.2, deep));
    fragColor = vec4(color, 1.0);
}
`;

// shaders/library/ripples.glsl (QRTZ, MIT): Ripples: the picture and the crystal seen through water, with rings spreading from three places.
const RIPPLES = DECK_HEAD + `
uniform float rings;   // = 9      how many rings across the picture's height
uniform float bend;    // = 0.02   how far a ring bends the picture, in picture heights
uniform float travel;  // = 0.0    how far the rings have spread, in rings (0 to 1, then it repeats)
uniform float split;   // = 0.35   how far red and blue part on a ring
uniform float glint;   // = 0.5    brightness of the light on the crests

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

void main() {
    vec2 res = uRes;
    vec2 shape = vec2(res.x / res.y, 1.0);
    vec2 p = (vUV - 0.5) * shape;
    // Three places the rings spread from, each wandering slowly; their slopes add up where they cross.
    vec2 slope = vec2(0.0);
    float height = 0.0;
    for (int i = 0; i < 3; i++) {
        float k = float(i);
        vec2 from = vec2(0.55 * cos(k * 2.4 + 0.6), 0.28 * sin(k * 1.9 + 0.3)) + 0.12 * vec2(cos(uTime * 0.07 + k * 2.1), sin(uTime * 0.05 + k));
        vec2 away = p - from;
        float d = length(away) + 0.0001;
        float turnOf = 6.28318 * (d * rings * (1.0 + 0.25 * k) - travel * (1.0 + k));
        float weak = exp(-d * 1.1);              // a ring fades as it spreads
        slope += away / d * cos(turnOf) * weak;
        height += sin(turnOf) * weak;
    }
    vec2 shift = slope * bend / shape;
    vec3 color = vec3(texture(uLens, vUV + shift * (1.0 - split)).r,
                      texture(uLens, vUV + shift).g,
                      texture(uLens, vUV + shift * (1.0 + split)).b);
    // Light gathers on the crests and thins in the troughs, a little; the brightest lines are where crests cross.
    float crest = clamp(height * 0.5, -1.0, 1.0);
    color *= 1.0 + 0.1 * crest;
    color += uColor3 * glint * pow(max(crest, 0.0), 4.0) * (0.08 + 0.6 * dot(color, LUMA));
    fragColor = vec4(color, 1.0);
}
`;

// shaders/library/fluted.glsl (QRTZ, MIT): the picture seen through a pane of ribbed glass, each
// rib squeezing and turning over the strip behind it; the bass bends the ribs further.
const FLUTED = DECK_HEAD + `
uniform float ribs;    // = 18     how many ribs of glass across the picture's height
uniform float bend;    // = 1.8    how strongly each rib bends the picture: 0 flat glass, 1 a rib shows one colour, 2 it shows its strip mirrored
uniform float lean;    // = 0.0    the ribs sway from upright, in turns of the sway (0 to 1)
uniform float slide;   // = 0.0    the pane slides sideways, in rib widths (0 to 1, then it repeats)
uniform float split;   // = 0.12   how far red and blue part at a rib's edges
uniform float shine;   // = 0.5    brightness of the light running down each rib
uniform float dim;     // = 0.9    brightness of the picture behind the glass
uniform float through; // = 1.0    how much of the crystal is behind the pane: 0 it stands in front of the glass, 1 it is seen through the ribs

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const float SWAY = 0.4;        // how far the ribs lean either way, in radians
const float UNEVEN = 0.3;      // how much the ribs differ in width

void main() {
    vec2 res = uRes;
    float aspect = res.x / res.y;
    vec2 p = (vUV - 0.5) * vec2(aspect, 1.0);
    float angle = SWAY * sin(lean * 6.28318);
    vec2 across = vec2(cos(angle), sin(angle));
    // Where this place is across the ribs, some ribs wider than others, the whole pane sliding.
    float x = dot(p, across) * ribs;
    float f = fract(x + UNEVEN * sin(x * 0.9 + 1.3) + slide) - 0.5;      // -0.5 to 0.5 across one rib
    // Each rib is a rod of glass: it shows the strip of picture behind it squeezed and turned over.
    vec2 shift = across * (-bend * f / ribs) / vec2(aspect, 1.0);
    vec3 color = vec3(texture(uPicture, vUV + shift * (1.0 - split)).r,
                      texture(uPicture, vUV + shift).g,
                      texture(uPicture, vUV + shift * (1.0 + split)).b) * dim;
    // (Dec 26, 2026) The crystal behind the pane: each rib shows its own squeezed strip of it, as reeded glass does.
    // It is bent less than the picture (a rib squeezes its strip, it does not turn it over), so it still reads as the crystal.
    vec2 less = shift * 0.4;
    vec3 behind = vec3(texture(uLens, vUV + less * (1.0 - split)).r,
                       texture(uLens, vUV + less).g,
                       texture(uLens, vUV + less * (1.0 + split)).b);
    float there = texture(uCrystal, vUV + less).a * clamp(through, 0.0, 1.0);
    color = mix(color, behind, there);
    // A rib is a round rod: it is brightest a little to the lit side of its middle and darkens toward its edges;
    // the grooves between ribs are darker still; light runs down each rib, brighter where the picture is.
    float rod = 0.78 + 0.34 * cos((f + 0.12) * 3.14159);
    float groove = 1.0 - 0.45 * smoothstep(0.38, 0.5, abs(f));
    float light = exp(-pow((f + 0.27) / 0.045, 2.0)) + 0.4 * exp(-pow((f - 0.33) / 0.03, 2.0));
    color = color * rod * groove + uColor3 * shine * light * (0.08 + 0.6 * dot(color, LUMA));
    vec4 crystal = texture(uCrystal, vUV);
    fragColor = vec4(mix(color, crystal.rgb, crystal.a * (1.0 - clamp(through, 0.0, 1.0))), 1.0);
}`;

// shaders/library/Kaleidoscope.fs, by VIDVOX (ISF-Files, MIT): the crystal over the picture
// folded into mirrored wedges.
const KALEIDOSCOPE = DECK_HEAD + `
uniform float sides;
uniform float angle;
uniform float slidex;
uniform float slidey;
uniform vec2 center;

const float tau = 6.28318530718;

void main() {
    vec2 loc = uRes * vUV;
    float r = distance(center * uRes, loc);
    float a = atan((loc.y - center.y * uRes.y), (loc.x - center.x * uRes.x));
    a = mod(a, tau / sides);
    a = abs(a - tau / sides / 2.);
    loc.x = r * cos(a + tau * angle);
    loc.y = r * sin(a + tau * angle);
    loc = (center * uRes + loc) / uRes;
    loc.x = mod(loc.x + slidex, 1.0);
    loc.y = mod(loc.y + slidey, 1.0);
    if (loc.x < 0.0) loc.x = mod(abs(loc.x), 1.0);
    if (loc.y < 0.0) loc.y = mod(abs(loc.y), 1.0);
    if (loc.x > 1.0) loc.x = mod(abs(1.0 - loc.x), 1.0);
    if (loc.y > 1.0) loc.y = mod(abs(1.0 - loc.y), 1.0);
    fragColor = texture(uLens, loc);
}`;

// shaders/level_hold.glsl (word for word): holds a Shaders-scene shader to a steady brightness.
const LEVEL_HOLD = HEAD + `
uniform sampler2D uIn;       // the shader's picture, with mipmaps (the small drawings read it blurred)
uniform sampler2D uMeter;    // the first small drawing: the shader's picture, and the plain picture's brightness in alpha
uniform sampler2D uMeterB;   // the second small drawing: the shader's picture once brightened
uniform sampler2D uLevelRef; // one pixel: the plain picture's brightness, followed slowly
uniform float uMeterPass;    // 1: this is the first small drawing; 2: the second; 0: the full picture
uniform float uOwn;          // 1: the goal is the picture's own brightness, followed slowly (the Mandala), not the plain picture's
uniform float uLevelHold;    // how far the picture is held to a steady brightness, 0 to 1
uniform float uLevel;        // the brightness it is held to, as a share of the plain picture's
uniform float uLevelGain;    // the most it may be brightened or dimmed to get there, as a factor

const vec3 W = vec3(0.2126, 0.7152, 0.0722);

// A small drawing's average brightness: its level 4 is 4 by 2 pixels, read between them.
float average(sampler2D small) {
    return dot(0.5 * (textureLod(small, vec2(0.25, 0.5), 4.0).rgb + textureLod(small, vec2(0.75, 0.5), 4.0).rgb), W);
}

vec3 hold(vec3 color, float gain) {
    float lit = dot(color, W);
    return color * (gain > 1.0 ? gain / (1.0 + lit * (gain - 1.0)) : gain);
}

void main() {
    if (uMeterPass > 0.5 && uMeterPass < 1.5) {
        vec3 small = texture(uIn, vUV).rgb;
        fragColor = vec4(small, mix(dot(texture(uLens, vUV).rgb, W), dot(small, W), uOwn));
        return;
    }
    vec2 kept = texelFetch(uLevelRef, ivec2(0), 0).rg;
    float goal = uLevel * (kept.r + kept.g / 255.0);
    float gain = clamp(goal / max(average(uMeter), 0.004), 1.0 / uLevelGain, uLevelGain);
    if (uMeterPass > 1.5) {
        // Four samples to a pixel, each a 4 by 4 patch of the picture, so its contrast is kept.
        vec2 px = 0.25 / vec2(textureSize(uMeter, 0));
        vec3 sum = hold(textureLod(uIn, vUV + px * vec2(-1.0, -1.0), 2.0).rgb, gain) + hold(textureLod(uIn, vUV + px * vec2(1.0, -1.0), 2.0).rgb, gain)
                 + hold(textureLod(uIn, vUV + px * vec2(-1.0, 1.0), 2.0).rgb, gain) + hold(textureLod(uIn, vUV + px * vec2(1.0, 1.0), 2.0).rgb, gain);
        fragColor = vec4(0.25 * sum, 1.0);
        return;
    }
    if (gain > 1.0) gain = clamp(gain * goal / max(average(uMeterB), 0.004), 1.0, uLevelGain);
    fragColor = vec4(hold(textureLod(uIn, vUV, 0.0).rgb, mix(1.0, gain, uLevelHold)), 1.0);
}`;

// ---- The project's own shaders, converted when the page loads ----
// td_shaders.js holds shaders/*.glsl word for word (tools/pack_td_shaders.py). TouchDesigner
// gives a GLSL TOP its inputs as sTD2DInputs[0], [1], ..., its size as uTDOutputInfo.res.zw,
// the pixel as vUV.st, and wants the output through TDOutputSwizzle. Here the inputs become
// samplers named sIn0, sIn1, ... (Pass.draw binds them by those names), the size uRes, the
// pixel vUV, and the swizzle goes (WebGL's colors are already in order).
function fromTD(source, inputCount) {
    const samplers = [];
    for (let i = 0; i < inputCount; i++) samplers.push('uniform sampler2D sIn' + i + ';');
    const body = source
        .replace(/layout\s*\(\s*location\s*=\s*0\s*\)\s*out\s+vec4\s+fragColor\s*;/, '')
        .replace(/sTD2DInputs\[(\d)\]/g, (m, i) => 'sIn' + i)
        // TouchDesigner's res is (1/width, 1/height, width, height).
        .replace(/uTDOutputInfo\.res\.zw/g, 'uRes')
        .replace(/uTDOutputInfo\.res\.xy/g, '(1.0 / uRes)')
        .replace(/uTDOutputInfo\.res\.z/g, 'uRes.x')
        .replace(/uTDOutputInfo\.res\.w/g, 'uRes.y')
        .replace(/uTDOutputInfo\.res\.x/g, '(1.0 / uRes.x)')
        .replace(/uTDOutputInfo\.res\.y/g, '(1.0 / uRes.y)')
        .replace(/vUV\.st/g, 'vUV')
        .replace(/TDOutputSwizzle\(/g, '(');
    return '#version 300 es\nprecision highp float;\nin vec2 vUV;\nout vec4 fragColor;\nuniform vec2 uRes;\n' + samplers.join('\n') + '\n' + body;
}
const TD = window.QRTZ_TD_GLSL || {};
// scene_organic.glsl: input 0 the crystal, 1 its own last frame (the trail), 2 the picture.
const ORGANIC = TD.scene_organic && fromTD(TD.scene_organic, 3);
// scene_shards.glsl: input 0 the crystal, 1 the picture, 2 the main crystal alone.
const SHARDS = TD.scene_shards && fromTD(TD.scene_shards, 3);
// scene_shards_glass.glsl (D38): the Shards scene as panes of thick broken glass over one large crystal.
const SHARDS_GLASS = HEAD + `
uniform sampler2D uGem;
uniform float uTime;
uniform float uCut;         // picks the pattern of cracks
uniform vec3 uBreak;        // how far the sheet has broken: large panes, their pieces, the pieces' pieces; each 0 to 1
uniform float uAway;        // 0 to 1: the pieces shrink away and leave the whole view
uniform vec2 uImpact;       // where the first crack starts, in picture heights from the middle
uniform float uPattern;     // 1: the spider web, cracks radiating from the impact crossed by rings; 0: scattered panes
uniform float uSpokes;      // the web: how many cracks radiate from the impact at first
uniform float uRingFirst;   // the web: how far out the first ring is, in picture heights
uniform float uRingRatio;   // the web: each ring is this many times further out than the last
uniform float uCells;       // scattered panes: how many large panes fit in the picture's height
uniform float uSplitBy;     // each split makes pieces this many times smaller
uniform float uPulse;       // the beat, fading from 1 to 0
uniform float uBarPhase;    // 0 to 1 through the bar
uniform float uTurn;        // how far the crystal has turned, radians
uniform float uDrop;        // the drop, fading from 1 to 0
uniform float uCrystalScale; // how much larger than itself the crystal is drawn
uniform float uPictureGain; // brightness of the picture behind the crystal
uniform float uContrast;    // above 1, the picture's darks get darker
uniform float uTint;        // how far the picture takes on the palette, 0 to 1
uniform float uLean;        // how far a pane leans from flat, at rest
uniform float uSway;        // how far the crystal's turn rocks each pane
uniform float uKick;        // how far a kick tilts a pane
uniform float uWave;        // how far the wave that runs outward each bar tilts a pane
uniform float uBend;        // how far a pane's lean shifts the view through it, in picture heights for a full lean
uniform float uTurnDeg;     // the most a pane turns its view, degrees
uniform float uDepthZoom;   // how much more a near pane magnifies than a far one
uniform float uFar;         // how much dimmer the farthest pane is, 0 to 1
uniform float uBevel;       // width of a large pane's bevelled edge, in picture heights
uniform float uBevelBend;   // how much further the bevel bends the view
uniform float uBevelLight;  // brightness of the bevel that faces the light
uniform float uBevelDark;   // how dark the bevel is that faces away
uniform float uGap;         // width of the crack between large panes, in picture heights
uniform float uFiner;       // a smaller piece's crack, bevel and lean are this share of its parent's
uniform float uSplit;       // how far red and blue part in the glass
uniform float uSheen;       // brightness of the soft light on a pane's face
uniform float uTumble;      // how far a drop turns a pane, in turns
uniform float uSpread;      // how far a drop slides each pane's view its own way, in picture heights
uniform float uDropGap;     // how many times wider a drop opens the cracks
uniform vec3 uEdgeColor;    // the bevel's light takes this colour
uniform float uEdgeTint;    // how far, 0 (white) to 1
uniform float uShadow;      // depth between the pieces: how dark the shadow a nearer piece throws on a farther one
uniform float uShadowWide;  // how far that shadow reaches into a large pane, in picture heights
uniform vec2 uParallax;     // the camera's slow sway: a near piece's view slides this far one way, a far piece's the other
uniform float uBehind;      // what shows in an open crack: the picture far behind, this bright (0: black)
uniform float uBehindSoft;  // how far out of focus that is
uniform float uFarSoft;     // how far out of focus the picture is through the farthest piece
uniform vec3 uColor1;       // the palette, from its second-darkest to its brightest
uniform vec3 uColor2;
uniform vec3 uColor3;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const vec2 LIGHT = vec2(-0.64, 0.77);       // the light comes from the upper left
const float TAU = 6.2831853;

vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
vec3 palette(float x) {
    x = clamp(x, 0.0, 1.0) * 2.0;
    return x < 1.0 ? mix(uColor1, uColor2, x) : mix(uColor2, uColor3, x - 1.0);
}

// The view the glass breaks up: the picture, and over it the crystal drawn large. q: a place in
// picture heights from the middle.
vec3 view(vec2 q, float aspect, float soft) {
    vec2 uv = q / vec2(aspect, 1.0) + 0.5;
    uv = 1.0 - abs(1.0 - mod(uv, 2.0));                      // past an edge the picture is mirrored
    vec3 color = textureLod(uPicture, uv, soft).rgb * uPictureGain;
    float bright = dot(color, LUMA);
    color = pow(max(color, vec3(0.0)), vec3(uContrast));
    color = mix(color, palette(bright) * (0.3 + bright), uTint);
    vec2 g = q / max(uCrystalScale, 0.1) / vec2(aspect, 1.0) + 0.5;
    if (g.x > 0.0 && g.x < 1.0 && g.y > 0.0 && g.y < 1.0) {
        vec4 gem = texture(uGem, g);
        color = color * (1.0 - gem.a) + gem.rgb;
    }
    return color;
}

// One size of pane at a place: the nearest of a scattered set of points owns it.
struct Pane {
    vec2 center;    // its middle, in picture heights
    float edge;     // how far inside its nearest edge this place is, in picture heights
    vec2 toNext;    // across that edge, toward the next pane
    vec2 r;         // its own random numbers
    vec2 r2;
    float room;     // about half its width: shrinking it this far makes it vanish
};
Pane paneAt(vec2 p, float cells, vec2 seed) {
    // The points sit in the middle 0.6 of their squares, so the owner and every neighbour that
    // shares an edge with it are among the nine squares around this place: one look at each.
    vec2 grid = p * cells, base = floor(grid), owner = vec2(0.0), mine = vec2(0.0);
    vec2 points[9];
    float first = 1e9;
    int at = 0;
    for (int i = 0; i < 9; i++) {
        vec2 cell = base + vec2(float(i % 3 - 1), float(i / 3 - 1));
        points[i] = cell + 0.2 + 0.6 * hash2(cell + seed);
        float d = dot(grid - points[i], grid - points[i]);
        if (d < first) { first = d; mine = points[i]; owner = cell; at = i; }
    }
    // The nearest edge: the least distance to the line halfway to each neighbour.
    Pane o;
    o.edge = 1e9; o.toNext = vec2(1.0, 0.0);
    for (int i = 0; i < 9; i++) {
        if (i == at) continue;
        vec2 over = normalize(points[i] - mine);
        float d = dot(0.5 * (mine + points[i]) - grid, over);
        if (d < o.edge) { o.edge = d; o.toNext = over; }
    }
    o.edge /= cells;
    o.room = 0.75 / cells;
    o.center = mine / cells;
    o.r = hash2(owner + seed);
    o.r2 = hash2(owner + seed * 1.7 + 7.3);
    return o;
}

// How a pane lies at rest: its own lean, rocked slowly by the crystal's turn. This alone lights
// its face, so the beat never changes a pane's brightness.
vec2 restLean(Pane c) {
    return (c.r - 0.5) * 2.0 * uLean + uSway * vec2(sin(uTurn + c.r.x * TAU), cos(uTurn * 0.7 + c.r.y * TAU));
}
vec2 ownWay(Pane c) { return normalize(c.r2 - 0.5 + 1e-4); }
// A place seen through a pane that turns its view by an angle about its middle and magnifies it.
vec2 through(vec2 q, Pane c, float angle, float zoom) {
    float co = cos(angle), si = sin(angle);
    vec2 d = q - c.center;
    return c.center + vec2(co * d.x - si * d.y, si * d.x + co * d.y) / zoom;
}

float hash1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
// Of two edges, each as far as its crack has run, the nearer one.
void nearer(float eA, vec2 nA, float lA, float eB, vec2 nB, float lB, out float edge, out vec2 toNext, out float line) {
    if (mix(1.0, eB, lB) < mix(1.0, eA, lA)) { edge = eB; toNext = nB; line = lB; }
    else { edge = eA; toNext = nA; line = lA; }
}
// The spider-web pattern (pattern 'web'), as glass breaks round a blow: straight cracks radiate
// from the impact (spokes), and short straight cracks cross from spoke to spoke (rings), close
// together near the impact and wider apart further out. Each size of piece halves the last:
// one more spoke between two spokes, one more ring between two rings.
float spokeAt(float k, float n, vec2 seed) { return (k + 0.5 * (hash1(vec2(mod(k, n), 3.1) + seed) - 0.5)) / n * TAU; }
float ringAt(float j, float sector, vec2 seed) { return j + 0.4 * (hash1(vec2(sector, j + 40.0) + seed) - 0.5); }
void web(vec2 p, float reach, vec2 seed, out Pane c1, out Pane c2, out Pane c3, out vec3 line, out vec3 act) {
    float n = max(floor(uSpokes), 5.0);
    vec2 d = p - uImpact;
    float r = max(length(d), 1e-5), a = atan(d.y, d.x);
    // Which two spokes this place lies between.
    float k = floor(a / TAU * n);
    if (a < spokeAt(k, n, seed)) k -= 1.0; else if (a >= spokeAt(k + 1.0, n, seed)) k += 1.0;
    float lo = spokeAt(k, n, seed), hi = spokeAt(k + 1.0, n, seed), km = mod(k, n);
    // The rings cross the wedge as straight lines, square to its middle: u is how far out
    // along the middle of the wedge. Their spacing grows by uRingRatio each ring.
    float bis = 0.5 * (lo + hi), u = r * cos(a - bis), grow = log(uRingRatio);
    vec2 along = vec2(cos(bis), sin(bis));
    float t = log(max(u, 1e-5) / uRingFirst) / grow, j = floor(t);
    if (t < ringAt(j, km, seed)) j -= 1.0; else if (t >= ringAt(j + 1.0, km, seed)) j += 1.0;
    j = max(j, -1.0);                                           // -1: the tip of the wedge, at the impact
    float uLo = j < 0.0 ? 0.0 : uRingFirst * exp(grow * ringAt(j, km, seed));
    float uHi = uRingFirst * exp(grow * ringAt(j + 1.0, km, seed));

    // The first cracks: the spokes run out from the impact, the rings follow behind them.
    float front = uBreak.x * reach * 1.5;
    float sLo = r * sin(min(a - lo, 1.5)), sHi = r * sin(min(hi - a, 1.5));
    float rLo = j < 0.0 ? 1e9 : u - uLo, rHi = uHi - u;
    nearer(min(sLo, sHi), sLo < sHi ? vec2(sin(lo), -cos(lo)) : vec2(-sin(hi), cos(hi)), smoothstep(0.0, 0.06, front - r),
           min(rLo, rHi), rLo < rHi ? -along : along, smoothstep(0.0, 0.06, front * 0.75 - r), c1.edge, c1.toNext, line.x);
    vec2 id1 = vec2(km, j + 20.0);
    float uMid = 0.5 * (uLo + uHi);
    c1.r = hash2(id1 + seed); c1.r2 = hash2(id1 * 1.7 + seed + 7.3);
    c1.center = uImpact + along * uMid;
    c1.room = 0.5 * min(uHi - uLo, 2.0 * uMid * tan(0.5 * (hi - lo))) + 0.01;
    act.x = smoothstep(0.0, 1.0, (front * 0.75 - min(uHi * 1.08, reach)) / 0.12);

    // Each piece splits, the ones near the impact first: a new spoke runs out through it (not in
    // the tip of the wedge, where there is no room) and a new ring crosses it.
    float spokes2 = step(0.0, j);
    float m2 = mix(lo, hi, 0.35 + 0.3 * hash1(id1 + seed + 11.0));
    float side2 = spokes2 * step(m2, a);
    float lo2 = side2 > 0.5 ? m2 : lo, hi2 = (spokes2 > 0.5 && side2 < 0.5) ? m2 : hi;
    float uM2 = mix(uLo, uHi, 0.35 + 0.3 * hash1(id1 * 3.0 + vec2(side2, 5.0) + seed));
    float out2 = step(uM2, u);
    float uLo2 = out2 > 0.5 ? uM2 : uLo, uHi2 = out2 > 0.5 ? uHi : uM2;
    float split2 = clamp((uBreak.y * 1.3 - (0.65 * min(uMid / reach, 1.0) + 0.35 * c1.r2.x)) / 0.3, 0.0, 1.0) * act.x;
    nearer(r * sin(min(abs(a - m2), 1.5)), a < m2 ? vec2(-sin(m2), cos(m2)) : vec2(sin(m2), -cos(m2)),
           spokes2 * smoothstep(0.0, 0.1, split2 * 1.25 - (u - uLo) / max(uHi - uLo, 1e-4)),
           abs(u - uM2), u < uM2 ? along : -along,
           smoothstep(0.0, 0.1, split2 * 1.25 - 0.15 - (a - lo2) / max(hi2 - lo2, 1e-4)), c2.edge, c2.toNext, line.y);
    vec2 id2 = id1 * 2.0 + vec2(side2, out2) + 100.0;
    float mid2 = 0.5 * (lo2 + hi2), uMid2 = 0.5 * (uLo2 + uHi2);
    c2.r = hash2(id2 + seed); c2.r2 = hash2(id2 * 1.7 + seed + 7.3);
    c2.center = uImpact + vec2(cos(mid2), sin(mid2)) * (uMid2 / max(cos(mid2 - bis), 0.3));
    c2.room = 0.5 * min(uHi2 - uLo2, 2.0 * uMid2 * tan(0.5 * (hi2 - lo2))) + 0.01;
    act.y = smoothstep(0.75, 1.0, split2);

    // And those split once more, further out still.
    float spokes3 = step(1.0, j);
    float m3 = mix(lo2, hi2, 0.35 + 0.3 * hash1(id2 + seed + 13.0));
    float side3 = spokes3 * step(m3, a);
    float lo3 = side3 > 0.5 ? m3 : lo2, hi3 = (spokes3 > 0.5 && side3 < 0.5) ? m3 : hi2;
    float uM3 = mix(uLo2, uHi2, 0.35 + 0.3 * hash1(id2 * 3.0 + vec2(side3, 7.0) + seed));
    float out3 = step(uM3, u);
    float uLo3 = out3 > 0.5 ? uM3 : uLo2, uHi3 = out3 > 0.5 ? uHi2 : uM3;
    float split3 = clamp((uBreak.z * 1.3 - (0.6 * min(uMid2 / reach, 1.0) + 0.4 * c2.r2.x)) / 0.3, 0.0, 1.0) * act.y;
    nearer(r * sin(min(abs(a - m3), 1.5)), a < m3 ? vec2(-sin(m3), cos(m3)) : vec2(sin(m3), -cos(m3)),
           spokes3 * smoothstep(0.0, 0.1, split3 * 1.25 - (u - uLo2) / max(uHi2 - uLo2, 1e-4)),
           abs(u - uM3), u < uM3 ? along : -along,
           smoothstep(0.0, 0.1, split3 * 1.25 - 0.15 - (a - lo3) / max(hi3 - lo3, 1e-4)), c3.edge, c3.toNext, line.z);
    vec2 id3 = id2 * 2.0 + vec2(side3, out3) + 300.0;
    float mid3 = 0.5 * (lo3 + hi3), uMid3 = 0.5 * (uLo3 + uHi3);
    c3.r = hash2(id3 + seed); c3.r2 = hash2(id3 * 1.7 + seed + 7.3);
    c3.center = uImpact + vec2(cos(mid3), sin(mid3)) * (uMid3 / max(cos(mid3 - bis), 0.3));
    c3.room = 0.5 * min(uHi3 - uLo3, 2.0 * uMid3 * tan(0.5 * (hi3 - lo3))) + 0.01;
    act.z = smoothstep(0.75, 1.0, split3);
}

// The broken-pane pattern (pattern 'cells'): scattered panes, each size splitting the last.
void cells(vec2 p, float reach, vec2 seed, out Pane c1, out Pane c2, out Pane c3, out vec3 line, out vec3 act) {
    // Three sizes of pane over the same sheet. A piece is where one of each overlap.
    float cells1 = uCells, cells2 = uCells * uSplitBy, cells3 = cells2 * uSplitBy;
    c1 = paneAt(p, cells1, seed);
    // A size that has not started to break is not looked up (it would change nothing).
    c2 = c1; c3 = c1;
    if (uBreak.y > 0.0) c2 = paneAt(p, cells2, seed + 31.7);
    if (uBreak.z > 0.0) c3 = paneAt(p, cells3, seed + 77.1);

    // The first crack runs outward from the impact: a line shows once the front has passed it,
    // and a pane counts as broken off (act) once the front has passed all of it.
    float front1 = uBreak.x * reach;
    float line1 = smoothstep(0.0, 0.05, front1 - length(p - uImpact));
    float act1 = smoothstep(0.0, 1.0, (front1 - length(c1.center - uImpact) - 0.8 / cells1) * cells1 / 0.7);
    // Each large pane splits at its own moment, sooner near the impact; its crack runs across
    // it from a point of its own.
    float when2 = 0.55 * c1.r2.x + 0.45 * length(c1.center - uImpact) / reach;
    float split2 = clamp((uBreak.y * 1.3 - when2) / 0.3, 0.0, 1.0) * act1;
    vec2 from2 = c1.center + (c1.r - 0.5) * 0.7 / cells1;
    float front2 = split2 * 2.6 / cells1;
    float line2 = smoothstep(0.0, 0.04, front2 - length(p - from2));
    float act2 = smoothstep(0.0, 1.0, (front2 - length(c2.center - from2) - 0.8 / cells2) * cells2 / 0.7);
    // And each of those pieces splits again, the same way.
    float when3 = 0.6 * c2.r2.x + 0.4 * c1.r2.y;
    float split3 = clamp((uBreak.z * 1.3 - when3) / 0.3, 0.0, 1.0) * act2;
    vec2 from3 = c2.center + (c2.r - 0.5) * 0.7 / cells2;
    float front3 = split3 * 2.6 / cells2;
    float line3 = smoothstep(0.0, 0.03, front3 - length(p - from3));
    float act3 = smoothstep(0.0, 1.0, (front3 - length(c3.center - from3) - 0.8 / cells3) * cells3 / 0.7);

    line = vec3(line1, line2, line3); act = vec3(act1, act2, act3);
}

void main() {
    float aspect = uRes.x / uRes.y, px = 1.5 / uRes.y;
    vec2 p = (vUV - 0.5) * vec2(aspect, 1.0);
    vec2 seed = floor(uCut) * vec2(3.0, 11.0);

    // Three sizes of piece over the same sheet, in the spider-web pattern or the scattered one.
    Pane c1, c2, c3;
    vec3 line, act;
    float reach = length(vec2(aspect, 1.0)) + 0.3;
    if (uPattern > 0.5) web(p, reach, seed, c1, c2, c3, line, act);
    else cells(p, reach, seed, c1, c2, c3, line, act);
    float line1 = line.x, line2 = line.y, line3 = line.z, act1 = act.x, act2 = act.y, act3 = act.z;

    // How much of each size's own lean, turn and depth this piece has: a smaller piece moves
    // less than its parent, and only as far as it has broken off.
    float k1 = act1, k2 = act2 * uFiner, k3 = act3 * uFiner * uFiner;

    // At the end the pieces shrink away, the upper ones first, and leave the whole view.
    Pane piece = c1;
    if (act2 > 0.5) piece = c2;
    if (act3 > 0.5) piece = c3;
    float room = piece.room;
    float order = 0.5 * piece.r2.y + 0.5 * clamp(0.5 - piece.center.y, 0.0, 1.0);
    float going = smoothstep(0.0, 1.0, clamp((uAway * 1.5 - order) / 0.5, 0.0, 1.0));
    float inset = going * room;
    float e1 = c1.edge - inset, e2 = c2.edge - inset, e3 = c3.edge - inset;
    float within = min(mix(1.0, e1, line1), min(mix(1.0, e2, line2), mix(1.0, e3, line3)));
    float glass = mix(1.0, smoothstep(-px, px, within), smoothstep(0.0, 0.08, going));   // 0 where a piece has gone

    // How the piece lies. What the music adds only moves the view: a kick tilts each size its
    // own way, a wave of tilt passes outward through the panes once a bar, a drop throws them over.
    vec2 rest = restLean(c1) * k1 + restLean(c2) * k2 + restLean(c3) * k3;
    float hit = uPulse * uKick;
    vec2 music = ownWay(c1) * k1 * (hit * (0.4 + c1.r2.y) + uDrop * 0.8)
               + ownWay(c2) * k2 * (hit * (0.4 + c2.r2.y) + uDrop * 0.8)
               + ownWay(c3) * k3 * (hit * (0.4 + c3.r2.y) + uDrop * 0.8);
    float ring = exp(-pow((length(c1.center - uImpact) - uBarPhase * 1.6) / 0.16, 2.0));
    vec2 lean = rest + music + normalize(c1.center - uImpact + 1e-4) * ring * uWave * k1;

    // The view through the piece: turned about each size's middle, magnified by its depth,
    // shifted by its lean, and on a drop slid its own way. The smallest size first, so a piece
    // that has not broken off yet sits exactly in its parent's plane.
    float tumble = uDrop * uTumble * TAU, wide = uTurnDeg * 0.0174533 * 2.0;
    vec2 q = through(p, c3, ((c3.r.y - 0.5) * wide + tumble * (c3.r.x - 0.5)) * k3, 1.0 + (c3.r2.x - 0.5) * uDepthZoom * k3);
    q = through(q, c2, ((c2.r.y - 0.5) * wide + tumble * (c2.r.x - 0.5)) * k2, 1.0 + (c2.r2.x - 0.5) * uDepthZoom * k2);
    q = through(q, c1, ((c1.r.y - 0.5) * wide + tumble * (c1.r.x - 0.5)) * k1, 1.0 + (c1.r2.x - 0.5) * uDepthZoom * k1);
    float depth = clamp(0.5 + (c1.r2.x - 0.5) * k1 + (c2.r2.x - 0.5) * k2 + (c3.r2.x - 0.5) * k3, 0.0, 1.0);

    // The cracks and bevels of each size; a smaller piece's are finer. A drop opens them wide.
    float wider = 1.0 + 1.5 * (1.0 - depth) + uDropGap * uDrop * (0.4 + 0.6 * piece.r2.y);
    float gap1 = uGap * wider * line1, gap2 = uGap * uFiner * wider * line2, gap3 = uGap * uFiner * uFiner * wider * line3;
    float crack = max((1.0 - smoothstep(gap1 * 0.5, gap1 + px, e1)) * line1,
                  max((1.0 - smoothstep(gap2 * 0.5, gap2 + px, e2)) * line2,
                      (1.0 - smoothstep(gap3 * 0.5, gap3 + px, e3)) * line3));
    float b1 = (1.0 - smoothstep(0.0, uBevel, e1 - gap1)) * line1;
    float b2 = (1.0 - smoothstep(0.0, uBevel * uFiner, e2 - gap2)) * line2;
    float b3 = (1.0 - smoothstep(0.0, uBevel * uFiner * uFiner, e3 - gap3)) * line3;
    float bevel = b1, bevelWide = uBevel;
    vec2 over = c1.toNext;
    if (b2 > bevel) { bevel = b2; over = c2.toNext; bevelWide = uBevel * uFiner; }
    if (b3 > bevel) { bevel = b3; over = c3.toNext; bevelWide = uBevel * uFiner * uFiner; }

    vec2 slide = (ownWay(c1) * k1 * (0.5 + c1.r.x) + ownWay(c2) * k2 * (0.5 + c2.r.x) + ownWay(c3) * k3 * (0.5 + c3.r.x)) * uDrop * uSpread;
    // Depth between the pieces: as the camera sways slowly, a near piece's view slides one way
    // and a far piece's the other; the picture is softer through a far piece.
    vec2 shift = lean * uBend - over * bevel * bevel * uBevelBend * bevelWide - slide + (depth - 0.5) * uParallax;
    float soft = uFarSoft * (1.0 - depth) * k1;
    vec3 color = vec3(view(q + shift * (1.0 - uSplit), aspect, soft).r,
                      view(q + shift, aspect, soft).g,
                      view(q + shift * (1.0 + uSplit), aspect, soft).b);

    // Far pieces are dimmer; each face takes a soft light where it leans toward the lamp.
    color *= 1.0 - uFar * (1.0 - depth) * k1;
    // A farther piece lies in the shadow of its nearer neighbour, along the edge toward the light.
    float shade1 = (1.0 - smoothstep(0.0, uShadowWide, e1 - gap1)) * line1 * k1 * (1.0 - c1.r2.x) * max(dot(c1.toNext, LIGHT), 0.0);
    float shade2 = (1.0 - smoothstep(0.0, uShadowWide * uFiner, e2 - gap2)) * line2 * k2 * (1.0 - c2.r2.x) * max(dot(c2.toNext, LIGHT), 0.0);
    color *= 1.0 - uShadow * clamp(shade1 + shade2, 0.0, 1.0);
    vec3 normal = normalize(vec3(rest, 1.0));
    color += vec3(uSheen * k1 * pow(max(dot(normal, normalize(vec3(LIGHT * 0.45, 1.0))), 0.0), 60.0));
    // The bevel: bright where it faces the light, dark where it faces away.
    float facing = dot(over, LIGHT);
    vec3 edgeLight = mix(vec3(1.0), uEdgeColor, uEdgeTint);
    color += edgeLight * bevel * max(facing, 0.0) * uBevelLight * (0.5 + 0.5 * depth);
    color *= 1.0 - bevel * max(-facing, 0.0) * uBevelDark;
    // An open crack shows the picture far behind the glass, dim and out of focus.
    vec2 farUV = (p * 0.85 - (0.5 * uParallax)) / vec2(aspect, 1.0) + 0.5;
    vec3 behind = textureLod(uPicture, 1.0 - abs(1.0 - mod(farUV, 2.0)), uBehindSoft).rgb * uBehind;
    color = color * (1.0 - 0.88 * crack) + behind * crack;

    // Where a piece has gone, the whole view shows.
    if (glass < 1.0) color = mix(view(p, aspect, 0.0), color, glass);
    fragColor = vec4(color, 1.0);
}`;
// scene_cell_lines.glsl: input 0 the shards (mipmapped), 1 the shards blurred (lines_soft).
// scene_city.glsl (D48): the Sound city scene, a skyline whose buildings are the music's levels.
const DOOR_RIDE = HEAD + `
uniform float uCame;            // how far down this world the camera is, in metres: under 0 before its door (worked out in demo.js doorWay)
uniform vec3 uRight;            // which way the camera is turned: its right, its up and straight ahead
uniform vec3 uUp;
uniform vec3 uAhead;
uniform float uCurve;           // how far the passage swings to the sides, in metres
uniform float uHills;           // and up and down
uniform float uTwist;           // how tightly its patterns wind round it
uniform float uPattern;         // the light in the patterns
uniform float uPicWalls;        // and on the passage's walls
uniform float uTime;
uniform float uZoom;            // how far the camera has come: 1 for each world
uniform float uSway;            // how far the camera drifts, in metres
uniform float uWalls;           // how strongly the passage's walls move
uniform float uWallsAt;         // how far that movement has come, moved on by the mids
uniform float uLong;            // the passage's length, in metres
uniform float uWide;            // its radius (with the bass already in it)
uniform float uStream;          // how much further its walls stream past than the camera moves, in metres
uniform float uWaveAt;          // the beat's swelling: how far down the passage it has come
uniform float uPunch;           // the beat opens the view by this much: under 1, wider
uniform float uWind;            // the mids wind the patterns this much tighter
uniform float uWave;            // and how strong it still is
uniform float uRoll;            // how deep the walls' slow rolling is (with the bass already in it)
uniform vec3 uLevels;           // bass, mids and treble, eased
uniform float uRideMoves;       // how strongly the music moves the patterns
uniform float uOpenFrom;        // it starts to swing open this far off, in metres
uniform vec4 uDealA, uDealB, uDealC;       // this world, the next and the one after, as they were dealt (demo.js doorDeal): its land, its sky, how far round the colour circle it is turned, its own number from 0 to 1
uniform vec3 uTunnel;             // the pattern it starts in, the one it ends in (4: the mandala), and how many mirrored wedges a mandala has
uniform float uRidePhase;       // where on its line this world's ride begins: each has its own swoops
uniform float uPalette;         // how much of the DJ's palette is in the colours
uniform float uWet;             // the shine on the cave's walls
uniform float uRidge;           // the glow along its ridges
uniform float uSteps;           // how finely the cave is traced (fewer: lighter work)
uniform vec3 uStar;             // where it is, in metres (its path is worked out once a frame, in demo.js starPath)
uniform float uStarLight;       // the light it throws on what it passes
uniform vec3 uColor0;           // the palette, dark to bright
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

vec3 starIn = vec3(0.0), starTint = vec3(1.0);
float starPower = 0.0, solidAt = 1e9, inGem = 0.0;
vec3 starOn(vec3 at, vec3 n) {
    vec3 l = starIn - at; float far = dot(l, l);
    return starTint * starPower * uStarLight * max(dot(n, l) / sqrt(far + 1e-4) * 0.8 + 0.2, 0.0) / (0.35 + far);
}

vec3 turnHue(vec3 c, float t) {
    float an = t * 6.2831853, co = cos(an), si = sin(an);
    vec3 k = vec3(0.57735);
    return max(c * co + cross(k, c) * si + k * dot(k, c) * (1.0 - co), 0.0);
}

// One world's colours: the night, its haze, its warm light, its fire, its cool gas.
struct World { vec3 night, haze, warm, fire, cool; };
vec4 dealOf(float id) { float k = id - floor(uZoom); return k < 0.5 ? uDealA : k < 1.5 ? uDealB : uDealC; }
World worldOf(float id) {
    vec4 dealt = dealOf(id); float t = dealt.z, t1 = t + 0.20 * (fract(dealt.w * 13.7) - 0.5);      // (the cool side leans its own way, so two worlds of one warm colour still differ)
    World w;
    w.night = turnHue(mix(vec3(0.010, 0.036, 0.052), uColor0 * 0.35, uPalette * 0.6), t);
    w.haze = turnHue(mix(vec3(0.050, 0.110, 0.130), uColor1 * 0.22, uPalette * 0.6), t);
    w.warm = turnHue(mix(vec3(1.00, 0.60, 0.26), uColor3, uPalette), t);
    w.fire = turnHue(mix(vec3(1.00, 0.36, 0.08), uColor2, uPalette), t);
    w.cool = turnHue(mix(vec3(0.26, 0.56, 0.62), uColor1 * 1.3, uPalette), t1);
    return w;
}

float eased(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
// The ride's middle line: swoops, dips and climbs, its own in each world, straight at both ends.
// (demo.js doorMiddle is the same line: the camera and the star follow it.)
vec2 middle(float z, float id) {
    float k = eased(0.0, 10.0, z) * eased(uLong, uLong - 12.0, z), ph = uRidePhase;
    return vec2(uCurve * (sin(z * 0.23 + ph) + 0.35 * sin(z * 0.41 + ph * 1.7)), uHills * (sin(z * 0.29 + ph * 2.3) + 0.30 * sin(z * 0.50 + ph))) * k + vec2(0.0, 1.08);
}
// How much it widens there. The walls roll and change shape slowly (the owner, Dec 21, 2026: "a slow vibration/roll/wall
// morph", not waves): long lobes turn round the passage, two of them melting into three and back, while it breathes
// along its length; the bass makes all of it deeper (uRoll). The beat's swelling (uWave) is kept, but is 0 now.
float wideAt(float an, float z) {
    float w = uWallsAt, swell = uWave * exp(-(z - uWaveAt) * (z - uWaveAt) * 0.35);
    float two = sin(an * 2.0 + z * 0.17 + w * 0.31), three = sin(an * 3.0 - z * 0.24 - w * 0.23), turn = 0.5 + 0.5 * sin(w * 0.11 + z * 0.045);
    float breath = sin(z * 0.29 - w * 0.42) + 0.4 * sin(z * 0.113 + w * 0.19);
    return uWalls * smoothstep(0.0, 4.0, z) * uRoll * (0.085 * breath + 0.15 * mix(two, three, turn)) - 0.20 * swell;
}
// A colour circle of one ride: deep, cool, pale, fire, rose, and round again.
float hueOn = 0.0;      // how far the passing beat has turned the colours here
vec3 rideHue(float x, World a, World b) {
    x += hueOn;
    x = fract(x) * 5.0;
    vec3 deep = turnHue(a.cool, 0.12) * vec3(0.16, 0.13, 0.34), cool = turnHue(a.cool, -0.03) * 1.15, pale = mix(a.warm, vec3(1.0), 0.42), fire = mix(a.fire, b.fire, 0.35) * 1.05, rose = turnHue(b.fire, 0.88) * 0.85;
    vec3 c = x < 1.0 ? mix(deep, cool, smoothstep(0.0, 1.0, x)) : x < 2.0 ? mix(cool, pale, smoothstep(1.0, 2.0, x)) : x < 3.0 ? mix(pale, fire, smoothstep(2.0, 3.0, x)) : x < 4.0 ? mix(fire, rose, smoothstep(3.0, 4.0, x)) : mix(rose, deep, smoothstep(4.0, 5.0, x));
    return c;
}
// The patterns. a: how far round, in turns; v: how far along, in metres; px: a pixel's size there, in metres.
// Returns the colour; line: its bright fine lines; high: how it stands out, for the gloss.
vec3 patternAt(float kind, float a, float v, float px, World wa, World wb, out float line, out float high) {
    float w = uWallsAt, T = 6.2831853;
    if (kind == 0.0) {
        // Boxes within boxes: every tile holds a square turned inside a square turned inside a square, winding up and
        // unwinding; neighbours turn opposite ways, and the bass winds them all tighter.
        vec2 g = vec2(8.0 * a + 0.30 * sin(v * 0.35 + w * 0.3), v * 0.637 + 0.22 * sin(T * 2.0 * a + w * 0.4)), i = floor(g), q = g - i - 0.5;
        float odd = mod(i.x + i.y, 2.0), turn = (0.20 + 0.13 * sin(w * 0.8 + i.y * 0.7 + T * floor(mod(i.x, 8.0)) / 8.0) + 0.30 * uLevels.x) * (odd * 2.0 - 1.0);
        float co = cos(turn), si = sin(turn), shrink = 1.0 / (co + abs(si)), size = 0.5, lev = 0.0, edge0 = 0.0, soft = px * 0.9, side = 0.0; vec2 q0 = q;
        for (int n = 0; n < 9; n++) {
            float m = max(abs(q.x), abs(q.y)); if (m > size || size < soft * 3.0) break;
            edge0 = size - m; side = abs(q.x) > abs(q.y) ? sign(q.x) : 2.0 * sign(q.y); lev += 1.0; q = mat2(co, -si, si, co) * q; size *= shrink;
        }
        float band = mod(lev + odd, 2.0), deep = lev / 9.0; line = smoothstep(0.016 + soft, 0.004, edge0) * smoothstep(0.10, 0.03, soft);
        high = 0.55 + 0.16 * side;
        vec3 c = mix(rideHue(0.55 + 0.07 * lev + 0.02 * v - w / T * 0.25, wa, wb) * 1.05, rideHue(0.24 + 0.05 * lev + 0.02 * v, wa, wb) * 0.62, band);
        return c * (1.10 - 0.25 * deep) * (0.80 + 0.14 * side) * smoothstep(0.0, soft * 1.5, edge0);
    }
    if (kind == 1.0) {
        // A peacock's tail: feather over feather, each with its barbs and its eye. Every row turns against the next, and
        // the mids open the eyes.
        float row = (v + 0.25 * sin(T * 2.0 * a + w * 0.5)) * 0.62, n = 10.0, best = 9.0, at = 0.0; vec2 d = vec2(0.0);
        a += uTwist * 0.010 * v;
        for (int k = 0; k < 3; k++) {
            // The feather nearest the viewer lies on top: three rows reach here.
            float r0 = floor(row) - float(k) + 1.0, sh = 0.5 * mod(r0, 2.0) + 0.45 * sin(w * 0.30 + r0 * 0.6);
            d = vec2((fract(a * n + sh) - 0.5) * 1.25, row - r0);
            float petal = length(vec2(d.x * (1.0 + 0.55 * max(d.y, 0.0)), d.y * 0.86));
            if (petal < 0.80) { best = petal / 0.80; at = r0; break; }
        }
        float x = clamp(best, 0.0, 1.0), soft = px * 1.4, open = 0.30 + 0.20 * uLevels.y, fine = smoothstep(0.10, 0.03, soft * 2.0);
        vec2 o = vec2(d.x * (1.0 + 0.35 * d.y), d.y - 0.10); float an = atan(o.x, o.y + 0.75), e = length(o) / open;
        // The barbs fan out from the foot and wave; between them thin light.
        float barb = abs(fract(an * 7.0 + 0.35 * sin(x * 9.0 - w * 1.2)) - 0.5) * 2.0, rings = fract(e * 2.2 - w / T * 1.9), s0 = soft / open;
        float eye = smoothstep(1.0 + s0, 1.0 - s0, e), iris = smoothstep(0.66 + s0, 0.66 - s0, e), pupil = smoothstep(0.34 + s0, 0.34 - s0, length(o + vec2(0.0, 0.05 * sin(w * 0.5))) / open * (1.0 + 0.35 * cos(an * 2.0)));
        line = smoothstep(0.05 + soft, 0.02, abs(x - 0.96)) + 0.7 * smoothstep(0.07 + 2.0 * s0, 0.02, abs(e - 1.0)) + 0.6 * smoothstep(0.06 + 2.0 * s0, 0.02, abs(e - 0.66)) + 0.35 * (1.0 - eye) * smoothstep(0.35, 0.05, barb) * fine;
        high = mix(1.0 - x * x, 0.75 + 0.25 * iris, eye);
        vec3 c = rideHue(0.05 * at + 0.30 * x + 0.10 * barb * fine - w / T * 0.1, wa, wb) * (0.40 + 0.70 * mix(0.5, barb, fine)) * (0.35 + 0.65 * smoothstep(1.0, 0.45, x));
        c = mix(c, rideHue(0.05 * at + 0.55 + 0.16 * rings, wa, wb) * (0.55 + 0.45 * smoothstep(0.0, 0.3, min(rings, 1.0 - rings))), eye);
        c = mix(c, rideHue(0.05 * at + 0.22 + 0.10 * e, wa, wb) * 1.05, iris);
        return mix(c, rideHue(0.05 * at + 0.02, wa, wb) * 0.22, pupil);
    }
    if (kind == 2.0) {
        // Liquid light: colour folded through colour again and again, every other band combed with fine stripes that
        // flow the other way, as the oil wheels of the sixties did it.
        vec3 p = vec3(1.5 * cos(T * a), 1.5 * sin(T * a), v * 0.42); float s = 1.0;
        for (int n = 0; n < 5; n++) { float fn = float(n); p += (0.78 + 0.30 * uLevels.x * step(fn, 1.5)) / s * sin(p.yzx * 1.25 * s + vec3(0.0, 1.7, 3.1) * (fn + 1.0) + w * (0.35 - 0.50 * mod(fn, 2.0))); s *= 1.55; }
        float f = (sin(p.x * 1.1) + sin(p.y * 1.3 + 1.0) + sin(p.z * 1.2)) * 1.15 + v * 0.05, g = sin(p.y * 1.2 - 0.6) + sin(p.z * 1.4 + 2.0) + sin(p.x * 1.3 + 0.9);
        float fx = f * 2.0 - w / T * 0.6, x = fract(fx), band = mod(floor(fx), 2.0), rim = min(x, 1.0 - x), soft = px * 4.5, comb0 = abs(fract(g * 4.0 + w / T * 2.2) - 0.5) * 2.0, fine = smoothstep(0.5, 0.15, soft * 2.0);
        line = smoothstep(0.07 + soft, 0.02, rim) * fine; high = 0.35 + 0.65 * smoothstep(0.0, 0.40, rim);
        vec3 c = rideHue(f * 0.40 + 0.10 * x, wa, wb) * 1.05, stripe = mix(rideHue(g * 0.22 + 0.60, wa, wb) * 1.05, rideHue(f * 0.40 + 0.05, wa, wb) * 0.18, smoothstep(0.42 - soft * 2.0, 0.58 + soft * 2.0, comb0));
        return mix(c, mix(c * 0.55, stripe, fine), band) * (0.45 + 0.60 * high);
    }
    if (kind == 4.0) {
        // A mandala: one wedge, mirrored all the way round, so looking down the passage is looking into its middle.
        // Ring after ring of pointed petals, each ring folded into its own figure, opening and closing.
        float n = uTunnel.z, m = abs(fract(a * n) - 0.5) * 2.0, tip = 1.0 - m;
        float at = v * 0.48 + 0.34 * tip * tip + 0.06 * cos(T * a * n * 2.0), row = floor(at), y = at - row;
        float h = fract(sin(row * 12.9898) * 43758.55), h1 = fract(h * 91.7), an = 0.45 + 1.1 * h + 0.22 * sin(w * 0.35 + row * 1.3), co = cos(an), si = sin(an), s = 1.0, eye = 9.0, glow = 0.0;
        vec2 p = vec2(m * 0.95, (y - 0.5) * 1.9), shift = vec2(0.50 + 0.16 * h1, 0.42 + 0.07 * sin(w * 0.5 + row));
        for (int k = 0; k < 4; k++) {
            p = abs(p) - shift; p = mat2(co, -si, si, co) * p * 1.26; s *= 1.26;
            float d = length(p) / s; eye = min(eye, d); glow += exp(-7.0 * d); 
        }
        // Contours round contours, each a colour further round the circle; eyes, in shadow, where the folds meet.
        float soft = px * 0.9, f = 1.55 * length(p) + 0.75 * glow, far = smoothstep(0.03, 0.22, soft * 4.0), x = fract(f * 3.0 - w / T * 0.5), rim = min(x, 1.0 - x), e = eye * 46.0;
        float edge0 = min(y, 1.0 - y) / 0.48, shade = 0.50 + 0.50 * clamp(e * 0.28, 0.0, 1.0), ink = smoothstep(0.075 + soft * 4.0, 0.02, rim) * (1.0 - far);
        line = smoothstep(0.050 + soft, 0.020, edge0) + 0.7 * smoothstep(0.018 + soft, 0.005, abs(edge0 - 0.12)) + 0.8 * smoothstep(0.14, 0.04, abs(e - 0.85)) * (1.0 - far);
        high = mix(0.35 + 0.65 * smoothstep(0.0, 0.35, rim), 0.6, far);
        vec3 c = rideHue(f * 0.80 + h + 0.15, wa, wb); c = mix(c, rideHue(f * 0.80 + h + 0.55, wa, wb) * 1.15, smoothstep(0.35, 0.65, fract(f * 1.5 - w / T * 0.25 + 0.25)) * smoothstep(1.0, 0.65, fract(f * 1.5 - w / T * 0.25 + 0.25)));
        c = mix(c, mix(rideHue(h + 0.42, wa, wb) * 1.3, vec3(0.02), smoothstep(0.48, 0.34, e)), smoothstep(1.15, 1.0, e) * (1.0 - far));
        c = mix(c, c * c, 0.65) * 0.80;      // deeper, so the pale rings don't burn out
        return (c + 0.06 * mix(wa.cool, wb.fire, h1)) * (0.40 + 0.85 * high) * shade * (1.0 - 0.70 * ink) * (0.25 + 0.75 * smoothstep(0.0, 0.16, edge0)) * 1.15;
    }
    // Knots without end: strands that weave over and under each other at every crossing of a tiling, and the same again,
    // half as big, behind them. Light runs along the strands, faster as the treble plays.
    vec3 c = rideHue(0.02 + v * 0.015, wa, wb) * 0.10; line = 0.0; high = 0.1;
    vec2 g = vec2(8.0 * a, v * 0.637) + vec2(0.16 * sin(v * 0.5 + w * 0.5), 0.20 * sin(T * 2.0 * a - w * 0.4)); float around = 16.0, soft = px * 1.8, shade = 1.0; g = g * 2.0 + vec2(0.0, 0.5);
    for (int n = 0; n < 2; n++) {
        vec2 i = floor(g), q = g - i - 0.5; i.x = mod(i.x, around);
        float h = fract(sin(dot(i, vec2(12.9898, 78.233)) + float(n) * 4.1) * 43758.5453), flip = step(0.5, h), par = mod(i.x + i.y, 2.0); if (flip > 0.5) q.x = -q.x;
        // Two quarter rings in each tile; the one that lies on top is drawn first.
        vec2 c0 = q + 0.5, c1 = 0.5 - q; float r0 = length(c0), r1 = length(c1), half0 = 0.25 + 0.03 * sin(w * 0.6) + 0.05 * uLevels.x;
        bool first0 = r0 < r1; vec2 cc = first0 ? c0 : c1; float d = abs((first0 ? r0 : r1) - 0.5), along = atan(cc.y, cc.x) / 1.5707963, way = (par + flip == 1.0 ? -1.0 : 1.0), x = d / half0;
        float on = smoothstep(half0 + soft, half0 - soft, d), fine = smoothstep(0.12, 0.04, soft), run = fract(along * 2.0 + way * w / T * 3.45), beads = abs(run - 0.5) * 2.0, lane = floor(x * 3.0), hue0 = v * 0.03 + 0.18 * lane + 0.35 * float(n) + 0.10 * sin(T * a + w * 0.3);
        float rim = abs(fract(x * 3.0) - 0.5) * 2.0;
        vec3 own = mix(rideHue(hue0 + 0.30, wa, wb), rideHue(hue0 + 0.62, wa, wb), lane == 1.0 ? smoothstep(0.35, 0.65, beads) * fine + 0.5 * (1.0 - fine) : 0.0) * (1.12 - 0.62 * x * x);
        own *= 1.0 - 0.75 * smoothstep(0.80 - soft * 6.0, 1.0, rim) * fine;
        c = mix(c * mix(1.0, 0.35, smoothstep(half0 + 0.16, half0, d) * shade), own * (n == 0 ? 0.42 : 1.0), on);
        line = line * (1.0 - on) + (n == 0 ? 0.35 : 0.9) * on * (smoothstep(0.10 + soft * 3.0, 0.02, abs(x - 0.94)) + 0.5 * smoothstep(0.08, 0.02, x) * smoothstep(0.5, 0.1, beads)) * fine;
        high = mix(high, (1.0 - x * x) * (n == 0 ? 0.5 : 1.0), on);
        g = (g - vec2(0.0, 0.5)) * 0.5; around = 8.0; soft = px * 0.9;
    }
    return c;
}

// The passage, from t0 on. outside: 1 where the ray comes out at its other end.
vec3 caveAt(vec3 ro, vec3 rd, float t0, float id, out float outside) {
    World a = worldOf(id), b = worldOf(id + 1.0);
    float t = t0, last = t0;
    vec3 p = ro + rd * t, slope = vec3(0.0, 0.0, 1.0);
    vec2 q = vec2(0.0);
    // Each step aims a little past the wall; once through it, up to three looks between the last two places land on it exactly.
    float before = 0.0, past = 0.0, tPast = 0.0; int landing = 0;
    for (int i = 0; i < 96; i++) {
        if (float(i) >= uSteps || p.z > uLong) break;
        // Square across the tube, however steeply it runs there.
        vec2 m = middle(p.z, id); slope = normalize(vec3((middle(p.z + 0.15, id) - m) / 0.15, 1.0)); q = p.xy - m;
        vec3 side = vec3(q, 0.0) - slope * dot(q, slope.xy);
        float gap = uWide + wideAt(atan(q.y, q.x), p.z) - length(side);
        if (landing == 3 || abs(gap) < 0.0015) break;
        if (gap < 0.0 || landing > 0) {
            if (gap < 0.0) { past = gap; tPast = t; } else { before = gap; last = t; }
            landing++;
            t = mix(last, tPast, clamp(before / max(before - past, 1e-5), 0.02, 0.98)); p = ro + rd * t;
            continue;
        }
        last = t; before = gap;
        t += clamp((gap * 0.85 + 0.012) / max(length(rd - slope * dot(rd, slope)), 0.10), 0.012, 1.1);
        p = ro + rd * t;
    }
    // The far end: the next world's hot light.
    vec3 hot = mix(b.fire, b.warm, 0.25), end = mix(b.warm, vec3(1.0), 0.35);
    outside = p.z >= uLong ? 1.0 : 0.0;
    if (outside > 0.5) {
        vec2 off = rd.xy / max(rd.z, 0.05) - (vec2(0.0, 1.08) - ro.xy) / max(uLong + 6.0 - ro.z, 1.0);
        float r = dot(off, off);
        return (hot * 0.55 + b.warm * 0.45 * exp(-r * 9.0) + end * 0.8 * exp(-r * 60.0)) * (1.0 - 0.55 * smoothstep(0.0, 0.7, ro.z / uLong));
    }
    solidAt = t;
    float an = atan(q.y, q.x), w0 = wideAt(an, p.z), way = clamp(p.z / uLong, 0.0, 1.0);
    vec3 r = normalize(vec3(q, 0.0) - slope * dot(q, slope.xy)), round0 = cross(slope, r);
    vec3 n = normalize(-r + round0 * (wideAt(an + 0.05, p.z) - w0) / (0.05 * uWide) + slope * (wideAt(an, p.z + 0.1) - w0) / 0.1);
    float face = clamp(dot(n, -rd), 0.0, 1.0), px = t / (uRes.y * 1.05) / max(face, 0.12);
    // Each ride starts in its own pattern and turns into another half way, the change itself winding round the tube.
    float first = uTunnel.x, second = uTunnel.y;
    // (One of the two at each place, with a seam of light between: the patterns are built into the shader once.)
    float over = (way - 0.5 + 0.045 * sin(an * 2.0 + p.z * 0.5)) * uLong, line = 0.0, high = 0.0;
    float u = an / 6.2831853 + uTwist * (0.030 * p.z + uWind * sin(p.z * 0.45 - uWallsAt * 0.6) + 0.06 * sin(uWallsAt * 0.4 + p.z * 0.2));
    float kind = over > 0.0 ? second : first, pv = p.z + uStream, pu = u;
    if (kind != 4.0) {
        // The pattern is drawn along the walls and round them as they roll: slowly, in long folds, further with the bass.
        // (The beat's lens, which ran down the tube, is still here for uWave over 0; the treble's ripple is gone.)
        float dz = p.z - uWaveAt, lens0 = min(uWave, 2.0) * exp(-dz * dz * 0.30) * uRideMoves, fold = uRideMoves * uRoll;
        pv -= dz * 0.30 * lens0; pu += 0.030 * lens0 * sin(dz * 1.6);
        pv += 0.34 * fold * sin(an * 2.0 + p.z * 0.21 - uWallsAt * 0.37); pu += 0.016 * fold * sin(p.z * 0.33 + an - uWallsAt * 0.27);
        hueOn = uRideMoves * (0.11 * lens0 + 0.10 * uLevels.y);
    }
    vec3 c = patternAt(kind, pu, pv, px, a, b, line, high);
    if (uPicWalls > 0.0) {
        // The loaded picture lines the tube: twice round, each time mirrored, and again and again along it; the pattern is the light on it.
        float round1 = 6.2831853 * uWide * 0.5, long1 = round1 * uRes.y / uRes.x; vec2 at = vec2(u * 2.0, (p.z + uStream) / long1);
        // In the mandala it is folded into the wedges instead, as a kaleidoscope folds it, the slice turning slowly through the picture.
        if (first == 4.0) { float m = abs(fract(u * uTunnel.z) - 0.5) * 2.0, turn = uWallsAt * 0.05; vec2 k = vec2(m * 0.55, (p.z + uStream) * 0.40 + 0.10 * (1.0 - m) * (1.0 - m)); at = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * vec2(k.x, 1.0 - abs(1.0 - mod(k.y, 2.0)) - 0.5) + 0.5; }
        at = 1.0 - abs(1.0 - mod(at, 2.0));
        vec3 pic = textureLod(uPicture, at, max(log2(px * uRes.x / round1), 0.0)).rgb;
        c = mix(c, pic * (0.46 + 0.68 * high) + c * 0.18, uPicWalls); line *= 1.0 - 0.45 * uPicWalls;
    }
    line = mix(line, 1.2, exp(-over * over * 60.0) * step(0.5, abs(first - second)));
    // Gloss: long soft lamps and the far light lying in the curve of the wall, coloured like a thin film at the edges.
    vec3 rr = reflect(rd, n), film = 0.5 + 0.5 * cos(6.2831853 * (face * 1.2 + p.z * 0.04 + vec3(0.0, 0.33, 0.67)));
    float lamps = pow(0.5 + 0.5 * sin(atan(dot(rr, uUp), dot(rr, uRight)) * 3.0 + p.z * 0.35), 10.0), toEnd = pow(max(dot(rr, slope), 0.0), 8.0), rim = pow(1.0 - face, 3.0);
    vec3 own = max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.25), 0.0);
    c = own * uPattern * (0.62 + 0.45 * high) + (own * 0.8 + mix(a.warm, vec3(1.0), 0.6) * 0.42) * clamp(line, 0.0, 1.5) * uRidge * 0.75;
    c += (mix(film, vec3(1.0), 0.45) * (0.10 * lamps + 0.16 * toEnd) + film * length(own) * 0.22 * rim) * uWet * (0.4 + 0.6 * high);
    c += (own + 0.08) * starOn(p, n) * 1.6;
    // Deeper in it sinks into dusk, and near the end into the next world's light.
    vec3 dusk = turnHue(a.cool, 0.14) * 0.10, dawn = mix(hot, end, 0.5);
    c = mix(c, dusk, 1.0 - exp(-max(t - 3.0, 0.0) * 0.085));
    return mix(c, dawn * (1.0 - 0.62 * smoothstep(0.45, 0.92, ro.z / uLong)), 0.60 * smoothstep(0.80, 1.0, way));
}

void main() {
    // The camera and the star, as in scene_door.glsl.
    float aspect = uRes.x / uRes.y, z = uCame, id = floor(uZoom), inside = smoothstep(-5.0, 0.5, z) * smoothstep(uLong, uLong - 5.5, z);
    float lens = mix(mix(2.2, 1.05, inside), 0.92, smoothstep(2.0, 14.0, z) * smoothstep(uLong - 3.0, uLong - 16.0, z)) * uPunch, shift = mix(0.19, 0.0, inside);
    vec3 ro = vec3(uSway * vec2(sin(uTime * 0.31), 0.4 * sin(uTime * 0.23 + 1.0)) + vec2(0.0, mix(0.62, 1.15, smoothstep(-9.0, -1.8, z) * smoothstep(uLong, uLong - 5.0, z))), z);
    if (z > 0.0) ro.xy += middle(z, id) - vec2(0.0, 1.08);
    vec3 rd = mat3(uRight, uUp, uAhead) * normalize(vec3((vUV - 0.5) * vec2(aspect, 1.0) + vec2(0.0, shift), lens));
    fragColor = vec4(0.0, 0.0, 0.0, -1.0);
    // Before the door, only what is seen through the doorway.
    if (z < 0.0) { vec3 e = ro - rd * (ro.z / rd.z); if (abs(e.x) > 0.49 || e.y < -0.02 || e.y > 2.14) return; }
    World own = worldOf(z < -uOpenFrom ? id : id + 1.0);
    starTint = mix(own.warm, vec3(1.0, 0.94, 0.82), 0.40); starIn = uStar; starPower = z < -uOpenFrom ? 0.0 : smoothstep(-uOpenFrom, -uOpenFrom + 1.2, z);
    float outside = 0.0; vec3 c = caveAt(ro, rd, max(-ro.z / rd.z, 0.0), id, outside);
    fragColor = vec4(c, outside > 0.5 ? -1.0 : solidAt);
}`;

const DOOR_LAND = HEAD + `
uniform float uCame;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uAhead;
uniform float uTime;
uniform float uZoom;
uniform float uSway;
uniform float uFar;
uniform float uLong;
uniform vec3 uLevels;
uniform float uLandAt;
uniform vec2 uPulse;
uniform float uPunch;           // the beat opens the view by this much: under 1, wider
uniform float uLandMoves;
uniform float uLandSteps;
uniform float uRangesOn;

// The land. Five kinds take turns; each world's number lays its own out afresh.
uniform vec4 uDealA, uDealB;       // this world and the next, as they were dealt (demo.js doorDeal): its land, its sky, how far round the colour circle it is turned, its own number from 0 to 1
int landKind = 0; float landSeed = 0.0;
float spot(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33 + landSeed); return fract((q.x + q.y) * q.z); }
float rolling(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(spot(i), spot(i + vec2(1.0, 0.0)), f.x), mix(spot(i + vec2(0.0, 1.0)), spot(i + 1.0), f.x), f.y); }
float levelOf(float h) { return h < 0.34 ? uLevels.x : h < 0.67 ? uLevels.y : uLevels.z; }
// The beat's wave over the land, running out from the door.
float pulseAt(vec2 g) { float d = length(g) - uPulse.x; return uPulse.y * exp(-d * d * 0.22); }
// Basalt columns, an equaliser as wide as the land: each stands as high as its part of the sound. g: anywhere on one.
float columnAt(vec2 g) {
    vec2 c = floor(g / 1.15), m = (c + 0.5) * 1.15; float h = spot(c), big = rolling(m * 0.10 + landSeed), far = max(smoothstep(1.9, 11.0, abs(m.x)), smoothstep(5.0, 40.0, m.y) * 0.25);
    return far * (0.15 + 6.5 * big * big * (0.35 + 0.65 * h) + 2.6 * uLandMoves * levelOf(fract(h * 5.0 + 0.2 * floor(length(m) * 0.2))) * h + 0.6 * uLandMoves * pulseAt(m));
}
// The water's small waves, and the rings that run out from the door on the beat: which way it faces there. far: how far off.
vec3 waterAt(vec3 p, float far) {
    float away = length(p.xz), damp = 1.0 / (1.0 + 0.09 * far), d = away - uPulse.x;
    vec2 tip = 0.020 * vec2(sin(p.x * 3.1 + p.z * 1.7 + uLandAt * 1.9) + sin(p.x * 7.3 - p.z * 4.1 - uLandAt * 2.7), sin(p.z * 4.3 - p.x * 2.2 + uLandAt * 2.3) + sin(p.z * 8.9 + p.x * 5.2 + uLandAt * 3.1)) * (0.45 + 0.9 * uLevels.y * uLandMoves);
    tip += p.xz / max(away, 0.2) * 0.16 * uLandMoves * uPulse.y * sin(d * 5.0) * exp(-d * d * 0.5);
    return normalize(vec3(tip.x * damp, 1.0, tip.y * damp));
}
// Its height at a place, in metres: flat along the way to the door, rising to both sides and beyond it.
float landAt(vec2 g) {
    float side = abs(g.x + 0.8 * sin(g.y * 0.17 + landSeed)), k = smoothstep(1.7, 8.0, side), beyond = smoothstep(4.0, 40.0, g.y) * 0.22, move = uLandMoves;
    k = max(k, beyond); float pulse = pulseAt(g) * move * k;
    if (landKind == 0) {
        // Mountains: ridge on ridge, swelling with the bass.
        vec2 p = g * 0.085 + landSeed * 3.7; float h = 0.0, a = 0.55;
        for (int i = 0; i < 4; i++) { float n = 1.0 - abs(2.0 * rolling(p) - 1.0); h += a * n * n; a *= 0.42; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; }
        if (uRangesOn > 0.5) return k * (0.75 * h * smoothstep(1.8, 5.0, side) + 0.25 * pulse) * smoothstep(9.0, 4.0, g.y);      // the mountains themselves are pictures: only low rocks here
        return k * ((1.0 + 15.0 * smoothstep(3.0, 40.0, side + 0.35 * max(g.y, 0.0))) * h * (0.85 + 0.40 * uLevels.x * move) + 0.7 * pulse);
    }
    // (Where the world's own things are pictures, only the ground between them is worked out here.)
    if (uRangesOn > 0.5) return landKind == 3 ? 0.10 * pulse : k * smoothstep(12.0, 6.0, g.y) * ((landKind == 1 ? 0.10 : 0.22) * rolling(g * 0.22 + landSeed) + 0.22 * pulse);
    if (landKind == 1) {
        // Dunes, long backs and sharp lee sides, wandering slowly as the music plays.
        float v = g.y * 0.11 + g.x * (0.055 + 0.03 * sin(landSeed * 9.0)) + 1.5 * rolling(g * 0.055 + landSeed) - uLandAt * 0.10, x = fract(v);
        float back = x < 0.74 ? x / 0.74 : (1.0 - x) / 0.26; back = back * back * (3.0 - 2.0 * back);
        return k * (3.4 * back * (0.45 + 0.9 * rolling(g * 0.04 + 7.0)) * (0.85 + 0.35 * uLevels.x * move) + 0.9 * pulse);
    }
    return 0.0;
}

// One crystal, or one needle of rock: six sides, each leaning in a little, and a six-sided point. Where the ray enters it
// (under 0: it misses), which face, and edge: how near that is to the next face, in metres.
float shard(vec3 ro, vec3 rd, vec3 foot, vec3 up, float wide, float tall, float turn, float taper, out vec3 n, out float edge) {
    vec3 a = normalize(cross(up, vec3(0.31, 0.17, 0.93))), b = cross(up, a), o = ro - foot; float on = -1e9, next = -1e9, off = 1e9; n = up;
    for (int i = 0; i < 12; i++) {
        float an = turn + float(i) * 1.0471976, odd = i < 6 ? 0.82 + 0.18 * sin(turn * 7.0 + float(i) * 2.4) : 1.0; vec3 u = a * cos(an) + b * sin(an), m = normalize(u + up * (i < 6 ? taper : 0.62 + 0.35 * sin(turn * 5.0 + float(i) * 1.9)));
        float d = i < 6 ? dot(u * wide * odd, m) : dot(up * tall, m), v = dot(rd, m), k = (d - dot(o, m)) / (abs(v) < 1e-5 ? 1e-5 : v);
        if (v < 0.0) { if (k > on) { next = on; on = k; n = m; } else next = max(next, k); } else off = min(off, k);
    }
    edge = min(on - next, off - on);
    return on < off && on > 0.0 ? on : -1.0;
}

void main() {
    // The camera, as in scene_door.glsl.
    float aspect = uRes.x / uRes.y, z = uCame, id = floor(uZoom);
    float inside = smoothstep(-5.0, 0.5, z) * smoothstep(uLong, uLong - 5.5, z);
    float lens = mix(mix(2.2, 1.05, inside), 0.92, smoothstep(2.0, 14.0, z) * smoothstep(uLong - 3.0, uLong - 16.0, z)) * uPunch, shift = mix(0.19, 0.0, inside);
    float eye = mix(0.62, 1.15, smoothstep(-9.0, -1.8, z) * smoothstep(uLong, uLong - 5.0, z));
    vec3 ro = vec3(uSway * vec2(sin(uTime * 0.31), 0.4 * sin(uTime * 0.23 + 1.0)) + vec2(0.0, eye), z);
    vec3 rd = mat3(uRight, uUp, uAhead) * normalize(vec3((vUV - 0.5) * vec2(aspect, 1.0) + vec2(0.0, shift), lens));
    if (z > 0.0) { ro.z -= uLong + uFar; id += 1.0; }
    vec4 dealt = id > floor(uZoom) + 0.5 ? uDealB : uDealA; landKind = int(dealt.x); landSeed = dealt.w;
    bool water = landKind == 2, hit = false;
    float t = 0.0, last = 0.0, mirror = 0.0, peak = landKind == 1 ? 6.5 : landKind == 3 ? 11.0 : landKind == 4 ? 12.0 : 20.0, side = 0.0, shine = 0.0;
    vec3 p = ro, n = vec3(0.0, 1.0, 0.0);
    bool pictured = uRangesOn > 0.5; if (pictured) { shine = 9.0; peak = 1.5; }
    if (landKind == 3 && !pictured) {
        // From column to column, exactly.
        for (int i = 0; i < 110; i++) {
            if (t > 95.0 || (rd.y >= 0.0 && p.y > peak)) break;
            float gap = p.y - columnAt(p.xz);
            if (gap <= 0.002) { hit = true; n = side < 0.5 ? n : side < 1.5 ? vec3(-sign(rd.x), 0.0, 0.0) : vec3(0.0, 0.0, -sign(rd.z)); break; }
            vec2 c = floor(p.xz / 1.15) + step(0.0, rd.xz), e = (c * 1.15 - p.xz) / (rd.xz + vec2(1e-6)); float go = min(e.x, e.y), down = rd.y < 0.0 ? gap / -rd.y : 1e9;
            if (down < go) { t += down; hit = true; break; }
            side = e.x < e.y ? 1.0 : 2.0; t += go + 0.0008; p = ro + rd * t;
        }
    } else if (water || (landKind == 4 && !pictured)) {
        // From plot to plot: in each stand up to three crystals, or one needle.
        float plot = water ? 6.5 : 4.2, best = 1e9; vec2 cell = floor(p.xz / plot);
        for (int i = 0; i < 60; i++) {
            if (mirror + t > 95.0 || (rd.y >= 0.0 && p.y > peak)) break;
            vec2 g = (cell + 0.5 + 0.40 * (vec2(spot(cell), spot(cell + 31.0)) - 0.5)) * plot, e = ((cell + step(0.0, rd.xz)) * plot - ro.xz) / (rd.xz + vec2(1e-6));
            float h = spot(cell + 63.0), go = min(e.x, e.y), ground = rd.y < 0.0 ? ro.y / -rd.y : 1e9; best = 1e9;
            if (!pictured && h > (water ? 0.30 : 0.18) && abs(g.x) > (water ? 3.6 : 3.2)) for (int k = 0; k < 3; k++) {
                if (water && k > 0) break;
                float fk = float(k), a = h * 40.0 + fk * 2.2, lean = k == 0 ? 0.10 : 0.42, lv = levelOf(fract(h * 11.0 + fk * 0.34)) * uLandMoves; vec3 m; float ed;
                float tall = water ? (1.5 + 8.5 * h * h * h) * (0.72 + 0.55 * lv) : (1.1 + 5.2 * h * h) * (k == 0 ? 1.0 : 0.62) * (0.70 + 0.65 * lv), wide = water ? 0.45 + 0.75 * fract(h * 13.0) : (0.26 + 0.42 * h) * (k == 0 ? 1.0 : 0.7);
                float x = shard(ro, rd, vec3(g.x, -0.3, g.y) + (k == 0 ? vec3(0.0) : 0.7 * wide * vec3(cos(a), 0.0, sin(a))), normalize(vec3(lean * cos(a), 1.0, lean * sin(a))), wide, tall + 0.3, a, water ? 0.5 * wide / tall + 0.04 : -0.03, m, ed);
                if (x > 0.0 && x < best) { best = x; n = m; shine = ed; }
            }
            if (best < min(go + 0.6, ground)) { t = best; hit = true; break; }
            if (ground < go) {
                p = ro + rd * ground;
                if (!water) { t = ground; n = vec3(0.0, 1.0, 0.0); shine = 9.0; hit = true; break; }
                rd = reflect(rd, waterAt(p, ground)); rd.y = max(rd.y, 0.004); rd = normalize(rd); mirror = ground; ro = p + vec3(0.0, 0.002, 0.0); t = 0.0; p = ro; continue;
            }
            cell += e.x < e.y ? vec2(sign(rd.x), 0.0) : vec2(0.0, sign(rd.z)); t = go; p = ro + rd * t;
        }
        if (!hit) n = vec3(0.0, 1.0, 0.0);
    } else {
        // Where the world's own hills and rocks are pictures, the ground is flat, and its low banks and the beat's wave show as
        // light and shade alone: as real banks, a hand high, their skylines were cut in steps from pixel to pixel.
        if (pictured) { if (rd.y < -0.0005) { t = ro.y / -rd.y; last = t; hit = true; } }
        else for (int i = 0; i < 96; i++) {
            // Out of steps while skimming a ridge: that close to it, it is the ridge.
            if (float(i) >= uLandSteps - 1.0) { hit = p.y - landAt(p.xz) < 0.012 * (mirror + t); break; }
            if (mirror + t > 95.0 || (rd.y >= 0.0 && p.y > peak)) break;
            float gap = p.y - landAt(p.xz), off = mirror + t;
            if (gap < 0.0015 * off + 0.001) { hit = true; break; }
            last = t; t += max(gap * 0.55, 0.015 + 0.0050 * off);
            float ground = rd.y < 0.0 ? ro.y / -rd.y : 1e9;
            if (t >= ground) {
                t = ground; p = ro + rd * t;
                hit = true; break;
            }
            p = ro + rd * t;
        }
        if (hit) {
            // Between the last two places: half way, and half way again.
            float lo = last, hi = t;
            for (int k = 0; k < 5; k++) { float m = 0.5 * (lo + hi); vec3 q = ro + rd * m; if (q.y < landAt(q.xz)) hi = m; else lo = m; }
            t = hi; p = ro + rd * t;
            float e = 0.012 + 0.0035 * (mirror + t); vec3 h = vec3(0.0);
            for (int k = 0; k < 3; k++) { float v = landAt(p.xz + (k == 1 ? vec2(e, 0.0) : k == 2 ? vec2(0.0, e) : vec2(0.0))); if (k == 0) h.x = v; else if (k == 1) h.y = v; else h.z = v; }
            n = normalize(vec3(h.x - h.y, e, h.x - h.z));
        }
    }
    if (!hit && rd.y < -0.0005 && !water) { t = ro.y / -rd.y; hit = true; n = vec3(0.0, 1.0, 0.0); }
    fragColor = vec4(hit ? t : -1.0, n.x, n.z, landKind == 4 ? -shine : mirror);
}`;

const DOOR_FRONT = HEAD + `
uniform float uTime, uZoom, uCame, uFar, uLong, uSway, uPunch, uDrift, uPalette, uSun, uMist, uCloudLight, uLandMoves, uRangesOn;
uniform float uCurve, uHills, uRidePhase;
uniform vec3 uRight, uUp, uAhead, uLevels, uColor0, uColor1, uColor2, uColor3;
uniform vec2 uPulse;
uniform vec4 uDealA, uDealB, uDealC, uSkyA, uSkyB;
uniform float uLandAt, uSparks;           // the mids' clock, and how bright the rising sparks are
uniform float uLandContact;               // how dark the rocks are where they meet the ground
uniform float uBounce, uLandSway;         // how much of the music's lift the rocks and clouds take, and how far the rocks sway
uniform float uFront, uFrontClouds;       // how tall the rocks stand, and how thick the clouds are
uniform float uProps;                     // how tall the small rocks on the open ground stand (0: none)
uniform sampler2D uClouds, uGround, uRangeLight, uRangeShape;
const float LENS = 2.2;
vec3 turnHue(vec3 c, float t) {
    float an = t * 6.2831853, co = cos(an), si = sin(an);
    vec3 k = vec3(0.57735);
    return max(c * co + cross(k, c) * si + k * dot(k, c) * (1.0 - co), 0.0);
}
// One world's colours: the night, its haze, its warm light, its fire, its cool gas.
struct World { vec3 night, haze, warm, fire, cool; };
vec4 dealOf(float id) { float k = id - floor(uZoom); return k < 0.5 ? uDealA : k < 1.5 ? uDealB : uDealC; }
World worldOf(float id) {
    vec4 dealt = dealOf(id); float t = dealt.z, t1 = t + 0.20 * (fract(dealt.w * 13.7) - 0.5);      // (the cool side leans its own way, so two worlds of one warm colour still differ)
    World w;
    w.night = turnHue(mix(vec3(0.010, 0.036, 0.052), uColor0 * 0.35, uPalette * 0.6), t);
    w.haze = turnHue(mix(vec3(0.050, 0.110, 0.130), uColor1 * 0.22, uPalette * 0.6), t);
    w.warm = turnHue(mix(vec3(1.00, 0.60, 0.26), uColor3, uPalette), t);
    w.fire = turnHue(mix(vec3(1.00, 0.36, 0.08), uColor2, uPalette), t);
    w.cool = turnHue(mix(vec3(0.26, 0.56, 0.62), uColor1 * 1.3, uPalette), t1);
    return w;
}
vec4 skyNow = vec4(1.0); int landKind = 0; float landSeed = 0.0;
float placeOf(int i) { return -8.0 - 4.0 * float(2 - i) - 1.6 * fract(landSeed * 7.3 + float(i) * 0.618); }
float cloudPlace(int i) { return -1.8 - 3.7 * float(4 - i) - 1.2 * fract(landSeed * 23.3 + float(i) * 0.37); }
// Cloud that rolls where it stands: the picture is carried along by the wind and by its own slow curling,
// and before it has gone far a fresh copy fades in over it (two copies, half a turn apart, without end).
vec3 cloudAt(vec2 cu, float layer, float seed) {
    vec2 curl = vec2(sin(cu.y * 23.0 + cu.x * 11.0 + seed), cos(cu.x * 31.0 - cu.y * 9.0 + seed)) * 0.5
              + vec2(cos(cu.x * 57.0 + cu.y * 40.0), sin(cu.y * 61.0 - cu.x * 33.0)) * 0.25;
    vec2 wind = vec2(layer < 0.5 ? 0.012 : 0.030, layer < 0.5 ? 0.010 : 0.020) * (vec2(0.7, 0.9) + curl);
    float a = fract(uDrift / 9.0 + seed * 0.13), b = fract(a + 0.5), k = abs(2.0 * a - 1.0);
    vec2 ua = cu - wind * (a - 0.5) * 1.6, ub = cu - wind * (b - 0.5) * 1.6;
    ua = vec2(1.0 - abs(1.0 - mod(ua.x, 2.0)), clamp(ua.y, 0.004, 0.995) * 0.5 + 0.5 * layer);
    ub = vec2(1.0 - abs(1.0 - mod(ub.x, 2.0)), clamp(ub.y, 0.004, 0.995) * 0.5 + 0.5 * layer);
    k = smoothstep(0.0, 1.0, k);
    return mix(textureLod(uClouds, ua, 0.0).rgb, textureLod(uClouds, ub, 0.0).rgb, k);
}
// Rocks: the close pictures of the land, small, at three places along the way, leaving the middle free.
// The land sways a little, further the higher up: slowly, with the mids' clock.
float swayAt(int i, float y) { return uLandSway * 0.05 * y * sin(uLandAt * 0.55 + float(i) * 1.9 + landSeed * 20.0); }
// (Dec 22, 2026, the owner: "make the open spaces feel less empty, while still remaining true to scale".) Eight small ones stand
// by themselves on the open ground between the camera and the door, to both sides of the way: a slice of the same pictures,
// knee to chest high beside a door of two metres (stones, low mounds of sand, stubs of basalt, small crystals, rocks in the
// water). n: which; z: how far along; x0: where across; span: how wide, in metres.
void propOf(int n, out float z, out float x0, out float span) {
    vec3 hp = fract(sin(vec3(1.0, 2.0, 3.0) * 9.7 + landSeed * vec3(31.3, 77.7, 53.9) + float(n) * 3.3) * 431.5);
    z = n < 4 ? -15.8 + 4.0 * float(n / 2) + (float(n - 2 * (n / 2)) + 0.8 * hp.z) : -7.8 + (float(n - 4) + 0.8 * hp.z) * 1.6;
    x0 = (mod(float(n) + floor(landSeed * 16.0), 2.0) < 0.5 ? -1.0 : 1.0) * (0.95 + 3.4 * hp.y * hp.y); span = 0.6 + 1.1 * hp.x;
}
// The shade under one of them, on the ground.
float propShade(int n, vec3 ro, vec3 rd) {
    if (rd.y > -0.001 || landKind == 2) return 0.0;
    float z, x0, span; propOf(n, z, x0, span); if (z - ro.z < 0.5) return 0.0;
    vec3 g = ro + rd * (ro.y / -rd.y); vec2 d = vec2(g.x - x0, g.z - z) / (span * vec2(0.42, 0.30) * (landKind == 4 ? 0.4 : 1.0));
    return 0.42 * exp(-dot(d, d)) * smoothstep(0.5, 1.6, z - ro.z);
}
// i: 0 to 2 the rocks at the sides; from 3 on the small ones.
vec4 rangeAt(int i, vec3 ro, vec3 rd, World w, float id) {
    float t;
    bool prop = i >= 3; float propZ = 0.0, propX = 0.0, propSpan = 1.0; if (prop) propOf(i - 3, propZ, propX, propSpan);
    float z = prop ? propZ : placeOf(i), wide = prop ? 4.0 * propSpan : 14.0, tall = wide / 6.0;
    t = (z - ro.z) / max(rd.z, 0.02);
    vec3 p = ro + rd * t;
    // (mirrored: seen in the water, from the place on the water where the ray was turned back. Dec 22, 2026: its mirror image used to
    // be left out for half a metre in front of it, so a spike stood on a strip of empty water.)
    bool mirrored = ro.y < 0.01;
    if (ro.z > z - (mirrored ? 0.0 : 0.5) || p.y < 0.0 || p.y > tall * 1.6) return vec4(0.0);
    // Each visit has its own pair, turned about, moved along, taller or lower.
    vec3 h = fract(sin(vec3(1.0, 2.0, 3.0) * 17.3 + landSeed * vec3(61.8, 24.14, 33.03) + float(i) * 5.7) * 431.5);
    float u = 0.5 + (h.x < 0.5 ? -1.0 : 1.0) * (p.x + swayAt(i + 5, p.y) + sign(p.x) * wide * (landKind >= 3 ? 0.06 + 0.05 * h.z : 0.10 + 0.16 * h.z)) / wide;      // (the gap in the picture's middle is left out: the rocks begin at the way's edge)
    float across = prop ? (p.x - propX) / propSpan : 0.0; if (abs(across) > 0.5) return vec4(0.0);
    // (Dec 22, 2026, the owner, of the crystals: they "are clipping through each other".) A small one was a slice of the picture,
    // pressed lower towards its sides: among crystals that gave halves of crystals, leaning. There it is now one whole crystal,
    // the one in the slice's middle, picked out by its own number in the picture (one), with none of the mound it stood in.
    bool gem = prop && landKind == 4; float mid = (h.z < 0.5 ? 0.05 : 0.71) + 0.24 * fract(h.z * 13.7);
    if (prop) u = (gem ? mid : 0.2 + 0.6 * h.z) + 0.25 * across;      // (a quarter of the picture's width)
    u = 1.0 - abs(1.0 - mod(u, 2.0));
    // Bass, mids and treble each lift their own peaks, and the beat's wave passes under them.
    float a = p.x / wide * 14.0 + id, d = length(p.xz) * 0.8 - uPulse.x;
    vec3 part = 0.5 + 0.5 * sin(vec3(a, a * 1.7 + 2.1, a * 2.9 + 4.2));
    float grow = (prop ? (0.55 + 0.55 * h.y) * uProps * (landKind >= 3 ? 1.0 : smoothstep(0.5, 0.12, abs(across))) : (0.85 + 0.80 * h.y) * uFront * (landKind == 4 ? 1.0 : landKind == 3 ? smoothstep(0.6, 1.4, abs(p.x)) : smoothstep(0.9, 2.5, abs(p.x)))) * (1.0 + (landKind > 2 ? 0.7 : 1.0) * uLandMoves * uBounce * (dot(part, uLevels * vec3(0.30, 0.22, 0.15)) + 0.15 * uPulse.y * exp(-d * d * 0.05)));
    float v = p.y / max(tall * grow, 1e-3);
    if (v > 0.995) return vec4(0.0);
    vec2 band = vec2(h.z < 0.5 ? 512.0 : 0.0, 512.0);
    float lod = max(log2(t / (uRes.y * 1.6) * 3072.0 / wide), 0.0), pad; if (!mirrored) lod = max(lod, 1.1 * (3.6 - t));
    // Towards the way the picture is pressed flat, many of its rows in one pixel: there a smaller copy is read, or its edge
    // breaks up into dots; and the last sliver, a few pixels tall, fades out.
    float rows = tall * grow / (t / (uRes.y * 1.6)), thin = smoothstep(3.0, 14.0, rows); if (thin <= 0.0) return vec4(0.0);
    lod = clamp(max(lod, log2(band.y / rows)), 0.0, 6.5); pad = exp2(lod);      // (close to the lens it is out of focus)
    vec2 at = vec2(u, (band.x + clamp((gem ? 0.05 + 0.95 * v : v) * band.y, pad, band.y - pad)) / 4096.0);
    vec3 lit = textureLod(uRangeLight, at, lod).rgb, form = textureLod(uRangeShape, at, lod).rgb; lit *= lit;
    float snow = form.g;
    vec3 c = mix(vec3(1.05, 0.90, 0.80), vec3(0.90, 0.97, 1.06), snow) * (mix(w.warm, vec3(1.0), 0.12) * lit.r * 1.25 + (w.haze * 1.0 + w.cool * 0.30) * lit.g * 0.62 + mix(w.cool, vec3(0.6, 0.7, 1.0), 0.35) * lit.b * 0.62);
    if (landKind == 1) {
        // Sand keeps its own warm colour under any sky; ripples and grain where it is near enough to see them.
        vec3 g0 = textureLod(uGround, vec2(p.x * 0.35, p.y * 0.9) + float(i) * 0.3, max(log2(t / uRes.y * 260.0), 0.0)).rgb; float comb = sin(p.y * 70.0 + p.x * 9.0 + 5.0 * g0.b + 2.0 * sin(p.x * 2.3)) * smoothstep(16.0, 3.0, t);
        vec3 air = w.haze + w.cool * 0.25; air = mix(vec3(dot(air, vec3(0.34))), air, 0.5);      // (the sky's light on the shaded side: half its colour, so sand under a green sky is still sand)
        c = mix(vec3(1.0, 0.80, 0.62), w.warm, 0.22) * (0.92 + 0.16 * g0.b + 0.07 * comb) * (mix(w.warm, vec3(1.0, 0.72, 0.46), 0.50) * lit.r * 1.25 + air * lit.g * 0.46 + mix(w.cool, vec3(0.6, 0.7, 1.0), 0.35) * lit.b * 0.62);      // (more of the side light, so a dune away from the galaxy still has a lit flank and a shaded one)
    }
    if (landKind == 2 || landKind == 3) c *= mix(landKind == 2 ? vec3(0.88, 0.84, 0.90) : vec3(0.74, 0.72, 0.80), mix(vec3(1.0), mix(w.cool, w.warm, 0.4), 0.35) * 1.1, snow);
    if (landKind == 4) {
        // Quartz: each its own colour, deep where it is dark, clear where the light comes through.
        float own = clamp((form.g - 0.4) / 0.6, 0.0, 1.0), all = dot(lit, vec3(0.50, 0.42, 0.40)); vec3 tint = mix(turnHue(w.cool, (own - 0.36) * 0.13), mix(w.fire, w.warm, 0.4), smoothstep(0.80, 0.84, own)); tint /= max(max(tint.r, tint.g), max(tint.b, 0.25)); tint = mix(vec3(dot(tint, vec3(0.3, 0.5, 0.2))), tint, 0.80);
        vec3 gem = pow(max(tint, 0.02), vec3(1.7 - 1.5 * clamp(all, 0.0, 1.0))) * (all * 1.25 + 0.03) + mix(tint, vec3(1.0), 0.7) * lit.r * lit.r * 0.55 * mix(w.warm, vec3(1.0), 0.5);
        c = mix(c, gem, smoothstep(0.20, 0.36, form.g));
    }
    c *= 0.62;      // on this side the light comes from behind it
    if (landKind == 2) {
        // (Dec 22, 2026, the owner: the front spikes should "look like they are coming out of the water".) Where it stands in the
        // water it is dark and wet, with a moving line of foam at the waterline; and on the water in front of it, its shade,
        // foam at its foot and small waves lapping out from it.
        vec3 foam = mix(w.warm, vec3(1.0), 0.6); float gone = max(z - ro.z, 0.0);
        if (!mirrored) { c *= 1.0 - 0.55 * smoothstep(0.50, 0.0, p.y); c += foam * 0.50 * exp(-max(p.y - 0.02 - 0.012 * sin(p.x * 9.0 + uLandAt * 2.0), 0.0) * 45.0); }
        else { float lap = 0.5 + 0.5 * sin(gone * 11.0 - uLandAt * 2.2 + ro.x * 1.3); c *= 1.0 - 0.5 * exp(-gone * 0.7); c += foam * (0.9 * exp(-gone * 5.0) + 0.22 * lap * lap * exp(-gone * 1.1)); }
    }
    if (landKind != 2) c *= 1.0 - uLandContact * (landKind == 1 ? 0.10 : 0.45) * exp(-p.y * 3.0);      // darker where it meets the ground
    // Air: more of it the farther back, and mist that lies in the valleys and drifts.
    float sx = rd.x / max(rd.z, 0.05) * LENS; vec3 haze = w.haze * 1.05 + w.warm * 0.20 * exp(-sx * sx * 4.5) * uSun;
    float puff = textureLod(uGround, vec2(p.x / wide * 1.3 + uDrift * 0.0035 + float(i) * 0.3, v * 0.35 - uDrift * 0.0015), 4.0).b, low = exp(-max(v - 0.10 * (puff - 0.35), 0.0) * 26.0);
    c = mix(c, haze, clamp((1.0 - exp(-(t + form.b * wide * 0.35) * 0.0052) + low * 0.35) * uMist * skyNow.w, 0.0, 0.40));
    // Its foot melts into the ground, and the close ones leave the way to the door free.
    // (Dec 22, 2026: over a hand's height in metres, not a share of the rock's height; see rangeAt in scene_door_cards.glsl.)
    float footM = landKind == 1 ? 0.16 : 0.10;
    footM = min(footM, 0.02 * t);      // (and never a wide band on the screen, however near it is)
    float foot = landKind == 2 ? smoothstep(0.0, 0.025, v) : smoothstep(0.0, footM, p.y - 0.7 * footM * puff - (landKind == 1 ? 1.0 : 0.7) * footM * (0.5 + 0.5 * sin(p.x * 1.3 + float(i + 5) * 2.0 + landSeed * 30.0)) * (0.5 + 0.5 * sin(p.x * 3.1 + 1.7)));
    float one = 1.0;
    if (gem) {
        vec3 m = textureLod(uRangeShape, vec2(mid, (band.x + 0.30 * band.y) / 4096.0), 2.0).rgb;
        if (m.r < 0.6 || m.g < 0.4) m = textureLod(uRangeShape, vec2(mid, (band.x + 0.14 * band.y) / 4096.0), 2.0).rgb;
        if (m.r < 0.6 || m.g < 0.4) return vec4(0.0);
        // (Its number is read from a sharp copy: out of focus, close to the lens, the numbers of neighbours run together, and it went half clear.)
        one = smoothstep(0.045, 0.02, abs(textureLod(uRangeShape, at, min(lod, 1.5)).g - m.g)) * smoothstep(0.7, 0.9, form.r);
    } else if (landKind == 4) one = smoothstep(0.6, 0.9, abs(p.x));      // (nothing stands in the way itself)
    return vec4(c, smoothstep(0.2, 0.7, form.r) * foot * thin * one * (prop ? smoothstep(0.5, 1.6, z - ro.z) : 1.0));      // (solid: no half-clear rock; a small one thins out as the camera passes it)
}
// Clouds on this side of the door: banks lying at the sides and wisps hanging over the way. The camera goes between and
// through them; each thins out as it comes up to the lens.
vec4 cloudOn(int i, vec3 ro, vec3 rd, World w, float id) {
    vec3 h = fract(sin(vec3(1.0, 2.0, 3.0) * 12.7 + landSeed * vec3(47.3, 91.1, 29.7) + float(i) * 7.7) * 431.5);
    float z = cloudPlace(i), t = (z - ro.z) / max(rd.z, 0.02);
    if (z - ro.z < 0.4) return vec4(0.0);
    bool high = h.y < 0.45; if (landKind == 2 && !high) return vec4(0.0);      // (Dec 22, 2026: no bank of cloud lying on the water: it hid where the spikes stand in it)
    float size = (high ? 1.0 + 0.6 * h.z : 1.1 + 1.0 * h.z) * (1.0 + 0.13 * uLandMoves * uBounce * (high ? uLevels.y : uLevels.x)), side = mod(float(i) + floor(landSeed * 8.0), 2.0) < 0.5 ? -1.0 : 1.0;
    vec3 p = ro + rd * t; float x = p.x - side * (high ? 1.2 : 2.6) - 0.9 * sin(uDrift * 0.09 + h.x * 6.3), y = p.y - (high ? 1.25 + 0.7 * h.x : -0.05) - 0.08 * sin(uDrift * 0.21 + h.z * 6.3);
    vec2 cu = vec2(side * x / (3.4 * size) + 0.5, y / size);
    if (cu.x < 0.0 || cu.x > 1.0 || cu.y < 0.0 || cu.y > 0.99) return vec4(0.0);
    vec3 k = cloudAt(vec2((1.0 - cu.x) * 0.34 + 0.03, cu.y * 0.9 + 0.05), 1.0, id + float(i) * 3.0);
    float sx = rd.x / max(rd.z, 0.05) * LENS, sun = exp(-sx * sx * 1.2), here = smoothstep(0.0, 0.22, cu.x) * smoothstep(1.0, 0.78, cu.x) * (high ? smoothstep(0.0, 0.45, cu.y) : 1.0) * smoothstep(0.4, 3.2, z - ro.z);
    vec3 lit = w.warm * k.r * (0.8 + 1.6 * sun) * uCloudLight + mix(w.haze, w.cool, 0.25) * (0.26 + 0.70 * k.g);
    return vec4(lit, smoothstep(0.05, 0.95, k.b) * here * uFrontClouds * (high ? 0.60 : 0.90) * (0.30 + 0.70 * smoothstep(0.15, 1.3, abs(p.x))));
}
float eased(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
// The ride's middle line: swoops, dips and climbs, its own in each world, straight at both ends.
// (demo.js doorMiddle is the same line: the camera and the star follow it.)
vec2 middle(float z, float id) {
    float k = eased(0.0, 10.0, z) * eased(uLong, uLong - 12.0, z), ph = uRidePhase;
    return vec2(uCurve * (sin(z * 0.23 + ph) + 0.35 * sin(z * 0.41 + ph * 1.7)), uHills * (sin(z * 0.29 + ph * 2.3) + 0.30 * sin(z * 0.50 + ph))) * k + vec2(0.0, 1.08);
}

// Sparks that rise from the ground: the mids carry them up, the treble makes them dance, and the beat's wave tosses them.
vec3 sparksOn(vec3 ro, vec3 rd, World w) {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 6; i++) {
        float fi = float(i), z = -1.6 - 2.7 * fi, t = (z - ro.z) / max(rd.z, 0.02); if (t < 0.5) continue;
        vec3 p = ro + rd * t; if (p.y < 0.0 || p.y > 5.0) continue;
        float d = length(vec2(p.x, z)) - uPulse.x, toss = 0.45 * uPulse.y * exp(-d * d * 0.10), cell = 0.85;
        vec2 g = vec2(p.x / cell + fi * 3.7, (p.y - toss) / cell); float col = floor(g.x), h0 = fract(sin(col * 12.9898 + fi * 4.7 + landSeed * 31.0) * 43758.55);
        g.y -= uLandAt * (0.30 + 0.35 * h0); vec2 k = vec2(col, floor(g.y)), f = fract(g) - 0.5; vec3 h = fract(sin(vec3(dot(k, vec2(12.99, 78.23)), dot(k, vec2(39.35, 11.14)), dot(k, vec2(73.16, 52.24))) + fi) * 43758.55);
        if (h.z > 0.24 - 0.12 * smoothstep(1.0, 3.5, p.y)) continue;
        float an = uLandAt * (1.5 + 2.0 * h.x) + h.y * 6.3; vec2 off = f - (h.xy - 0.5) * 0.50 - (0.05 + 0.16 * min(uLevels.z * uLandMoves, 1.0)) * vec2(cos(an), sin(an * 1.3));
        float r = length(off) * cell, size = 0.007 + 0.009 * h.x + 0.0009 * t;
        c += mix(h.y < 0.35 ? w.cool * 1.3 : w.warm, vec3(1.0), 0.18) * (exp(-r * r / (size * size)) * 1.5 + 0.16 * exp(-r * 14.0) * smoothstep(0.30, 0.1, r)) * smoothstep(4.2, 1.2, p.y) * smoothstep(0.0, 0.3, p.y) * smoothstep(0.5, 2.5, t);
    }
    return c * uSparks;
}

void main() {
    float aspect = uRes.x / uRes.y, z = uCame, id = floor(uZoom), inside = smoothstep(-5.0, 0.5, z) * smoothstep(uLong, uLong - 5.5, z);
    float lens = mix(mix(LENS, 1.05, inside), 0.92, smoothstep(2.0, 14.0, z) * smoothstep(uLong - 3.0, uLong - 16.0, z)) * uPunch, shift = mix(0.19, 0.0, inside);
    vec3 ro = vec3(uSway * vec2(sin(uTime * 0.31), 0.4 * sin(uTime * 0.23 + 1.0)) + vec2(0.0, mix(0.62, 1.15, smoothstep(-9.0, -1.8, z) * smoothstep(uLong, uLong - 5.0, z))), z);
    if (z > 0.0) { ro.xy += middle(z, id) - vec2(0.0, 1.08); ro.z -= uLong + uFar; id += 1.0; }
    vec3 rd = mat3(uRight, uUp, uAhead) * normalize(vec3((vUV - 0.5) * vec2(aspect, 1.0) + vec2(0.0, shift), lens));
    vec4 dealt = dealOf(id); landKind = int(dealt.x); landSeed = dealt.w; skyNow = z > 0.0 ? uSkyB : uSkyA;
    World w = worldOf(id); vec4 c = vec4(0.0);
    // On the sea the rocks stand in the water and are mirrored in it.
    vec3 from = ro, ray = rd; float wet = 1.0;
    if (landKind == 2 && rd.y < -0.001) {
        float t = ro.y / -rd.y; from = ro + rd * t; vec2 g = from.xz * 5.0; float calm = 1.0 / (1.0 + 0.15 * t);
        ray = normalize(vec3(rd.x + 0.035 * calm * sin(g.y * 2.1 + 1.7 * sin(g.x + uDrift * 0.4) - uDrift), -rd.y + 0.05 * calm * sin(g.y * 3.3 + sin(g.x * 1.7) + uDrift * 1.3), rd.z)); ray.y = max(ray.y, 0.002); wet = 0.45;
    }
    // From the farthest to the nearest, rocks and clouds in turn.
    if (rd.z > 0.05) for (int i = 0; i < 5; i++) {
        vec4 k = uFrontClouds > 0.0 ? cloudOn(i, ro, rd, w, id) : vec4(0.0); c = vec4(mix(c.rgb, k.rgb, k.a), c.a + k.a * (1.0 - c.a));
        if (i < 2 || uFront <= 0.0 || uRangesOn < 0.5) continue;
        // (Dec 22, 2026, the owner: the front spikes should "look like they are coming out of the water".) Below the horizon only the
        // mirror image used to be drawn, so a spike's own foot was missing and it stood on the horizon. Now: where the ray meets it
        // above the water it is seen itself; only below that, its mirror image.
        float zr = placeOf(i - 2); bool own = wet > 0.99 || ro.y + rd.y * (zr - ro.z) / max(rd.z, 0.02) > 0.0;
        k = rangeAt(i - 2, own ? ro : from, own ? rd : ray, w, id); if (!own) k.a *= wet; c = vec4(mix(c.rgb, k.rgb, k.a), c.a + k.a * (1.0 - c.a));
        // The small ones that stand between this rock and the next: its shade on the ground, then itself. (Four before the door.)
        if (uProps > 0.0) for (int j = 0; j < 4; j++) {
            if (i < 4 && j >= 2) break;
            int n = (i - 2) * 2 + j; float s = propShade(n, ro, rd); c = vec4(c.rgb * (1.0 - s), c.a + s * (1.0 - c.a));
            float pz, px, ps; propOf(n, pz, px, ps); own = wet > 0.99 || ro.y + rd.y * (pz - ro.z) / max(rd.z, 0.02) > 0.0;
            k = rangeAt(3 + n, own ? ro : from, own ? rd : ray, w, id); if (!own) k.a *= wet; c = vec4(mix(c.rgb, k.rgb, k.a), c.a + k.a * (1.0 - c.a));
        }
    }
    if (uSparks > 0.0 && rd.z > 0.05) c.rgb += sparksOn(ro, rd, w);
    fragColor = c;
}`;

// scene_door_sky.glsl: the Door scene's sky, drawn first into a picture of its own.
const DOOR_SKY = HEAD + `
uniform sampler2D uClouds;      // R: the sun's light in them, G: the sky's, B: how solid. Top half: near banks; bottom half: far
uniform sampler2D uGalaxy;      // four galaxies, two by two. R: gas, G: fire, B: stars
uniform sampler2D uGround;      // R, G: which way it faces, B: lightness
uniform sampler2D uDoor;        // left half: the door's carved front; right half: the right half of its frame. R, G: which way it faces, B: the wood's lightness
uniform sampler2D uDoorLit;     // the same places as rendered in Blender, each light by itself (door_leaf.py). R: a lamp high on the left, G: one on the right, B: the sky
uniform float uDoorsOn;         // 1: those are here; 0: the door is lit from its carving alone
uniform sampler2D uFit;         // the same places. R: brass, G: how open to the light, B: glass
uniform float uCame;            // how far down this world the camera is, in metres: under 0 before its door (worked out in demo.js doorWay)
uniform vec3 uRight;            // which way the camera is turned: its right, its up and straight ahead
uniform vec3 uUp;
uniform vec3 uAhead;
uniform float uCurve;           // how far the passage swings to the sides, in metres
uniform float uHills;           // and up and down
uniform vec3 uLevels;           // bass, mids, treble, smoothed
uniform float uBeatRing;        // the rings of light that run out over the ground on the beat
uniform float uLandAt;          // how far the land's own movement has come, moved on by the music
uniform vec2 uPulse;            // the beat's wave over the land: how far from the door it has run, in metres, and how strong it still is
uniform float uLandMoves;       // how strongly the music moves the land
uniform float uWaterMoves;      // how much the water moves by itself: its swell, and the drops that fall into it
uniform sampler2D uRideIn;      // the passage (scene_door_ride.glsl)
uniform sampler2D uRangeLight;  // what stands on this world's land, rendered in Blender (door_land_0.js to door_land_4.js): R the galaxy's light on it, G the sky's, B a moon's
uniform sampler2D uRangeShape;  // and R how solid, G what it is made of (snow, ledges, or each crystal's own colour), B how far back
uniform sampler2D uRangeGround; // and the ground there, 6 metres across: R, G which way it leans, B how bright; under half stone, over it snow
uniform float uRangesOn;        // 1 when those have loaded; until then the land is worked out
uniform float uShadows;         // how dark the shadows are that dunes and crystals throw on the ground (0: none)
uniform float uBounce;          // how much of the music's lift the land and clouds take (the owner, Dec 21, 2026: they bounced too much)
uniform float uLandSway;        // how far the land sways instead
uniform float uCloudDepth;      // how strongly the clouds are shaded as solid shapes
uniform float uCloudRoll;       // how much the cloud banks roll and change shape
uniform float uGroundLights;    // how uneven and varied the lights on the ground are
uniform float uDoorFinish;      // how much fine grain, lacquer and edge light the door has
uniform float uLandDepth;       // how much depth there is inside each picture of the land
uniform float uLandContact;     // how dark the land is where it meets the ground
uniform float uFog;             // the fog that lies over the foreground
uniform float uPlanetAir;       // how much of the sky's air lies over the planets
uniform float uDetail;          // how much fine detail is drawn into them: ripples, grain, edges, veils
uniform sampler2D uLandIn;      // where each pixel's ray meets the land (scene_door_land.glsl)
uniform float uLandOn;          // 0: no land could be traced; the ground is flat
uniform float uAurora;          // curtains of light in some skies
uniform float uDoorStyle;       // which design this world's door is (door_paint.glsl)
uniform float uPicDoor;         // how much of the loaded picture is in the open doorway
uniform float uPunch;           // the beat opens the view by this much: under 1, wider
uniform float uRingPush;        // how far that wave pushes the gas
uniform float uRing;            // a wave through the galaxy: how far out it has come
uniform float uComets;
uniform float uEvents;          // how strongly each sky's own event shows
uniform float uGemOn;           // 1: the crystal is set in the door's ring; 0: it is hidden, and cut glass stands there
uniform float uGemSize;         // the crystal's size there, in metres
uniform float uPhotoDim;         // how much of the photo is behind the crystal in its picture
uniform float uDoorGlass;       // the light in the door's glass
uniform float uBrass;           // the shine of its brass
uniform float uTime;
uniform float uZoom;            // how far the camera has come: 1 for each world
uniform float uSpin;            // the galaxy's turn, in turns
uniform float uSway;            // how far the camera drifts, in metres
uniform float uDrift;           // how far the wind has blown, in metres
uniform float uSwirl;           // how far the galaxy's middle winds and unwinds against its rim, in radians
uniform float uFar;             // how far off the door is when a world begins, in metres
uniform float uLong;            // the passage's length, in metres
uniform float uAjar;            // how far open the door stands when far off, in degrees
uniform float uOpenFrom;        // it starts to swing open this far off, in metres
uniform float uOpenBy;          // and is wide open by here
uniform vec4 uDealA, uDealB, uDealC;       // this world, the next and the one after, as they were dealt (demo.js doorDeal): its land, its sky, how far round the colour circle it is turned, its own number from 0 to 1
uniform vec4 uSkyA, uSkyB;        // this world's sky and the next one's: how big its galaxy is, how far to the side, how far up, how misty the land
uniform sampler2D uPlanets;      // four planets, two by two (tools/blender/door_planets.py). R: the light on them, as a square root; G: dark to pale; B: how solid
uniform float uDoorStain;        // which of eight finishes the door in view has
uniform sampler2D uFrontIn;      // what stands on this side of the door (scene_door_front.glsl): its colour, already weighed, and how much it hides
uniform float uRidePhase;       // where on its line this world's ride begins: each has its own swoops
uniform float uPalette;         // how much of the DJ's palette is in the colours
uniform float uPictureShow;     // how much of the picture is in the galaxy's gas
uniform float uSun;             // the light behind the door
uniform float uGas;             // the galaxy's gas
uniform float uFire;            // the fire along its arms
uniform float uStars;
uniform float uCloudLight;
uniform float uFan;             // the light the door throws across the ground
uniform float uRough;           // how strongly the ground's craters show
uniform float uMist;            // the mist along the horizon
uniform float uTurn;            // the crystal's turn: the star's rays turn with it
uniform float uStarSize;        // the star that leads the way: its size, in metres
uniform vec3 uStar;             // where it is, in metres (its path is worked out once a frame, in demo.js starPath)
uniform vec3 uStarWas;          // and where it was one and two metres of the camera's way ago: the sparks lie on that curve
uniform vec3 uStarWas2;
uniform float uStarAt;          // how far that swing has come, 0 to two pi, moved on by the music
uniform float uStarRays;        // its rays
uniform float uStarLight;       // the light it throws on what it passes
uniform float uStarTrail;       // the sparks behind it
uniform vec3 uColor0;           // the palette, dark to bright
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

const float HALF_WIDE = 0.47, TALL = 2.12, CASE = 0.17, DEEP = 0.10, LEAF = 0.932, THICK = 0.022;
const float LENS = 2.2;         // the lens when a world begins: picture heights at one metre
const float GALAXY_UP = 0.172;  // how high the galaxy's middle stands, as a slope

vec3 turnHue(vec3 c, float t) {
    float an = t * 6.2831853, co = cos(an), si = sin(an);
    vec3 k = vec3(0.57735);
    return max(c * co + cross(k, c) * si + k * dot(k, c) * (1.0 - co), 0.0);
}

// One world's colours: the night, its haze, its warm light, its fire, its cool gas.
struct World { vec3 night, haze, warm, fire, cool; };
vec4 dealOf(float id) { float k = id - floor(uZoom); return k < 0.5 ? uDealA : k < 1.5 ? uDealB : uDealC; }
World worldOf(float id) {
    vec4 dealt = dealOf(id); float t = dealt.z, t1 = t + 0.20 * (fract(dealt.w * 13.7) - 0.5);      // (the cool side leans its own way, so two worlds of one warm colour still differ)
    World w;
    w.night = turnHue(mix(vec3(0.010, 0.036, 0.052), uColor0 * 0.35, uPalette * 0.6), t);
    w.haze = turnHue(mix(vec3(0.050, 0.110, 0.130), uColor1 * 0.22, uPalette * 0.6), t);
    w.warm = turnHue(mix(vec3(1.00, 0.60, 0.26), uColor3, uPalette), t);
    w.fire = turnHue(mix(vec3(1.00, 0.36, 0.08), uColor2, uPalette), t);
    w.cool = turnHue(mix(vec3(0.26, 0.56, 0.62), uColor1 * 1.3, uPalette), t1);
    return w;
}

// Cloud that rolls where it stands: the picture is carried along by the wind and by its own slow curling,
// and before it has gone far a fresh copy fades in over it (two copies, half a turn apart, without end).
// (Dec 21, 2026, the owner: the clouds "looked flat and didn't move as a cloud should".) Two things more: the whole bank slowly
// rolls and changes shape, most at its tops; and relief: how much cloud lies toward the light and how much away from it, so a
// puff is bright on its lit side and shaded on the other.
vec3 cloudAt(vec2 cu, float layer, float seed, vec2 sunward, out float relief) {
    cu += uCloudRoll * (0.4 + 0.9 * cu.y) * 0.008 * vec2(sin(cu.y * 9.0 + uDrift * 0.050 + seed), cos(cu.x * 6.0 - uDrift * 0.037 + seed * 1.7));
    vec2 curl = vec2(sin(cu.y * 23.0 + cu.x * 11.0 + seed), cos(cu.x * 31.0 - cu.y * 9.0 + seed)) * 0.5
              + vec2(cos(cu.x * 57.0 + cu.y * 40.0), sin(cu.y * 61.0 - cu.x * 33.0)) * 0.25;
    vec2 wind = vec2(layer < 0.5 ? 0.012 : 0.030, layer < 0.5 ? 0.010 : 0.020) * (vec2(0.7, 0.9) + curl);
    float a = fract(uDrift / 9.0 + seed * 0.13), b = fract(a + 0.5), k = abs(2.0 * a - 1.0);
    vec2 ua = cu - wind * (a - 0.5) * 1.6, ub = cu - wind * (b - 0.5) * 1.6;
    ua = vec2(1.0 - abs(1.0 - mod(ua.x, 2.0)), clamp(ua.y, 0.004, 0.995) * 0.5 + 0.5 * layer);
    ub = vec2(1.0 - abs(1.0 - mod(ub.x, 2.0)), clamp(ub.y, 0.004, 0.995) * 0.5 + 0.5 * layer);
    k = smoothstep(0.0, 1.0, k);
    relief = 0.0;
    if (uCloudDepth > 0.0) {
        vec2 o = vec2(sunward.x, sunward.y * 0.5); float lo = 0.5 * layer + 0.004, hi = 0.5 * layer + 0.496;
        float ra = textureLod(uClouds, vec2(ua.x - o.x, clamp(ua.y - o.y, lo, hi)), 2.5).b - textureLod(uClouds, vec2(ua.x + o.x, clamp(ua.y + o.y, lo, hi)), 2.5).b;
        float rb = textureLod(uClouds, vec2(ub.x - o.x, clamp(ub.y - o.y, lo, hi)), 2.5).b - textureLod(uClouds, vec2(ub.x + o.x, clamp(ub.y + o.y, lo, hi)), 2.5).b;
        relief = mix(ra, rb, k);
    }
    return mix(textureLod(uClouds, ua, 0.0).rgb, textureLod(uClouds, ub, 0.0).rgb, k);
}

// The land. Five kinds take turns; each world's number lays its own out afresh.
vec4 skyNow = vec4(1.0, 0.0, 0.0, 1.0);
int landKind = 0; float landSeed = 0.0, shardEdge = 9.0;      // shardEdge: how near the crystal's next face is, in metres
float spot(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33 + landSeed); return fract((q.x + q.y) * q.z); }
float rolling(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(spot(i), spot(i + vec2(1.0, 0.0)), f.x), mix(spot(i + vec2(0.0, 1.0)), spot(i + 1.0), f.x), f.y); }
// The land sways a little, further the higher up: slowly, with the mids' clock.
float swayAt(int i, float y) { return uLandSway * 0.05 * y * sin(uLandAt * 0.55 + float(i) * 1.9 + landSeed * 20.0); }
// What stands on the land: pictures at their own distances, as the clouds are, that rise with the music.
// i: 0 far off, 1 behind the door, 2 close by, at the sides, 3 closer still, in front of the door: one passes it. Its colour, and how solid it is there. t: how far off.
vec4 rangeAt(int i, vec3 ro, vec3 rd, World w, float id, out float t) {
    float z = i == 0 ? 78.0 : i == 1 ? 25.0 : i == 2 ? 7.0 : -4.5, wide = i == 0 ? 150.0 : i == 1 ? 56.0 : i == 2 ? 31.0 : 24.0, tall = i >= 2 ? wide / 6.0 : wide / 4.0;
    t = (z - ro.z) / max(rd.z, 0.02);
    vec3 p = ro + rd * t;
    // (Seen in the water, from the place on it where the ray was turned back, it is drawn right up to its foot: Dec 22, 2026.)
    if (ro.z > z - (ro.y < 0.01 ? 0.0 : 0.5) || p.y < 0.0 || p.y > tall * 1.6) return vec4(0.0);
    // Each visit has its own pair, turned about, moved along, taller or lower.
    vec3 h = fract(sin(vec3(1.0, 2.0, 3.0) * 17.3 + landSeed * vec3(61.8, 24.14, 33.03) + float(i) * 5.7) * 431.5);
    // Bass, mids and treble each lift their own peaks, and the beat's wave passes under them.
    float a = p.x / wide * 14.0 + id, d = length(p.xz) * (i == 0 ? 0.30 : 0.8) - uPulse.x;
    vec3 part = 0.5 + 0.5 * sin(vec3(a, a * 1.7 + 2.1, a * 2.9 + 4.2));
    float grow = (0.70 + 0.62 * h.y) * (1.0 + (landKind > 2 ? 0.7 : landKind == 1 ? 0.6 : 1.0) * uLandMoves * uBounce * (dot(part, uLevels * vec3(0.30, 0.22, 0.15)) + 0.15 * uPulse.y * exp(-d * d * 0.05)));
    // (Dec 21, 2026, the owner: the land should "feel more like they are grounded and 3 dimensional", not "flat cutout pieces",
    // and "some are partially transparent".) Beside the way to the door the land now slopes down to the ground; it used to fade out.
    // (Dec 22, 2026: at the way's edge it now slopes right down to the ground, solid; it used to stop at a third of its height and fade out there.)
    // (Dec 22, 2026, the owner, of the crystals: they "are clipping through each other".) Not the crystals: pressed down like that an
    // upright crystal became a leaning wedge. Their picture has a gap of its own in the middle, which is now kept over the way.
    // (The stone columns the same; their low stubs in the gap are pressed flat in the way itself.)
    if (i >= 2 && landKind == 3) grow *= smoothstep(0.6, 2.2, abs(p.x));
    if (i >= 2 && landKind < 2) grow *= (0.3 + 0.7 * smoothstep(2.2, 5.0, abs(p.x))) * smoothstep(2.2, 3.4, abs(p.x));
    vec2 band = i == 0 ? vec2(h.z < 0.5 ? 3328.0 : 2560.0, 768.0) : i == 1 ? vec2(h.z < 0.5 ? 1792.0 : 1024.0, 768.0) : vec2((h.z < 0.5) == (i == 2) ? 512.0 : 0.0, 512.0);
    float lod = max(log2(t / (uRes.y * 1.6) * 3072.0 / wide), 0.0), pad; if (i >= 3 && ro.y >= 0.01) lod = max(lod, 1.1 * (3.6 - t)); pad = exp2(lod);      // (close to the lens it is out of focus)
    // Depth inside each picture: it knows how far back every part of it lies, so as the camera comes on (or sways) the parts
    // at the back are drawn where they would really be seen: they grow more slowly than the front and slide behind it.
    float u, v, thin = 1.0, deepM = wide / 40.0 * (i == 0 ? 26.0 : i == 1 ? 20.0 : 9.0) * uLandDepth, gap = max(z - ro.z, 0.5); vec2 q = p.xy, at;
    for (int k = 0; k < 2; k++) {
        u = (q.x + swayAt(i, q.y)) / wide * (h.x < 0.5 ? -1.0 : 1.0) + 0.5 + (fract(h.z * 7.7) - 0.5) * (i >= 2 && landKind >= 3 ? 0.08 : 0.5); u = 1.0 - abs(1.0 - mod(u, 2.0));
        v = q.y / max(tall * grow, 1e-3);
        if (v > 0.995) return vec4(0.0);
        // Where it is pressed flat, many of the picture's rows in one pixel, a smaller copy is read; the last sliver, a few pixels tall, fades out.
        if (k == 0 && i >= 2) { float rows = tall * grow / (t / (uRes.y * 1.6)); thin = smoothstep(3.0, 14.0, rows); if (thin <= 0.0) return vec4(0.0); lod = clamp(max(lod, log2(band.y / rows)), 0.0, 6.5); pad = exp2(lod); }
        at = vec2(u, (band.x + clamp(v * band.y, pad, band.y - pad)) / 4096.0);
        if (k == 1 || deepM <= 0.0) break;
        float back = textureLod(uRangeShape, at, lod + 1.0).b * deepM;
        q = ro.xy + (p.xy - ro.xy) * clamp((1.0 + back / gap) / (1.0 + back / (z + 19.0)), 0.7, 1.7); q.y = max(q.y, 0.0);
    }
    p.xy = q;
    vec3 lit = textureLod(uRangeLight, at, lod).rgb, form = textureLod(uRangeShape, at, lod).rgb; lit *= lit;
    // Finer than the picture: where its light changes from one texel to the next there is a crest or the edge of a face.
    float l0 = dot(sqrt(lit), vec3(0.5, 0.3, 0.2)), edge = 0.0, near = smoothstep(46.0, 5.0, t);
    if (uDetail > 0.0 && (landKind == 1 || landKind == 4)) edge = clamp(length(vec2(dot(textureLod(uRangeLight, at + vec2(pad / 4096.0, 0.0), lod).rgb, vec3(0.5, 0.3, 0.2)), dot(textureLod(uRangeLight, at + vec2(0.0, pad / 4096.0), lod).rgb, vec3(0.5, 0.3, 0.2))) - l0) * 5.0, 0.0, 1.0) * near * uDetail;
    float snow = form.g;
    vec3 c = mix(vec3(1.05, 0.90, 0.80), vec3(0.90, 0.97, 1.06), snow) * (mix(w.warm, vec3(1.0), 0.12) * lit.r * (i == 0 ? 1.5 : 1.25) + (w.haze * 1.0 + w.cool * 0.30) * lit.g * 0.62 + mix(w.cool, vec3(0.6, 0.7, 1.0), 0.35) * lit.b * 0.62);
    if (landKind == 1) {
        // Sand keeps its own warm colour under any sky; ripples and grain where it is near enough to see them.
        vec3 g0 = textureLod(uGround, vec2(p.x * 0.35, p.y * 0.9) + float(i) * 0.3, max(log2(t / uRes.y * 260.0), 0.0)).rgb; float comb = sin(p.y * 70.0 + p.x * 9.0 + 5.0 * g0.b + 2.0 * sin(p.x * 2.3)) * smoothstep(16.0, 3.0, t);
        // (Dec 21, 2026: more to see in the sand) broader ripples that lie across the finer ones, a light line along each crest, grains that catch the light.
        comb = comb * (1.0 + 0.8 * uDetail) + uDetail * (1.3 * sin(p.y * 23.0 - p.x * 5.0 + 9.0 * g0.r + 3.0 * sin(p.x * 0.9)) * near + 2.2 * edge);
        float grain = step(0.988, spot(floor(p.xy * 110.0) + float(i) * 17.0)) * smoothstep(13.0, 2.5, t) * uDetail;
        vec3 air = w.haze + w.cool * 0.25; air = mix(vec3(dot(air, vec3(0.34))), air, 0.5);      // (the sky's light on the shaded side: half its colour, so sand under a green sky is still sand)
        c = mix(vec3(1.0, 0.80, 0.62), w.warm, 0.22) * (0.92 + 0.16 * g0.b + 0.07 * comb) * (mix(w.warm, vec3(1.0, 0.72, 0.46), 0.50) * lit.r * 1.25 + air * lit.g * 0.46 + mix(w.cool, vec3(0.6, 0.7, 1.0), 0.35) * lit.b * 0.62);      // (more of the side light, so a dune away from the galaxy still has a lit flank and a shaded one)
        c += mix(w.warm, vec3(1.0), 0.5) * grain * lit.r * 0.5;
    }
    if (landKind == 2 || landKind == 3) c *= mix(landKind == 2 ? vec3(0.88, 0.84, 0.90) : vec3(0.74, 0.72, 0.80), mix(vec3(1.0), mix(w.cool, w.warm, 0.4), 0.35) * 1.1, snow);
    if (landKind == 2 && uDetail > 0.0) {
        // (Dec 21, 2026: the owner, the spikes "look like they are just floating", "more 3 dimensional".) Rock, not card: beds
        // of stone across each needle and flutes down it, the galaxy's light wrapping round its edges from behind, and a dark
        // wet foot where the water laps it.
        vec3 g0 = textureLod(uGround, vec2(p.x * 0.21, p.y * 0.11) + float(i) * 0.37, max(log2(t / uRes.y * 300.0), 0.0)).rgb;
        float beds = sin(p.y * 7.0 + 6.0 * g0.b + 0.8 * sin(p.x * 3.0)), flutes = sin(p.x * 13.0 + 2.5 * sin(p.y * 0.9) + 5.0 * g0.r);
        c *= 1.0 + uDetail * (near * (0.20 * beds + 0.16 * flutes) + 0.9 * (g0.b - 0.5));
        float sideA = textureLod(uRangeShape, at + vec2(3.0 * pad / 4096.0, 0.0), lod).r, sideB = textureLod(uRangeShape, at - vec2(3.0 * pad / 4096.0, 0.0), lod).r;
        float rim = clamp((form.r - min(sideA, sideB)) * 1.6, 0.0, 1.0), round0 = clamp((sideB - sideA) * 2.0, -1.0, 1.0);
        c *= 1.0 + 0.30 * uDetail * round0 * (h.x < 0.5 ? -1.0 : 1.0);      // one flank in light, the other in shade
        c += uDetail * mix(w.warm, vec3(1.0), 0.25) * rim * (0.30 + 0.25 * near);
        float wetFoot = smoothstep(0.55, 0.0, p.y); c *= 1.0 - 0.55 * wetFoot; c += w.haze * 0.5 * wetFoot * rim;
    }
    if (landKind == 4) {
        // Quartz: each its own colour, deep where it is dark, clear where the light comes through.
        float own = clamp((form.g - 0.4) / 0.6, 0.0, 1.0), all = dot(lit, vec3(0.50, 0.42, 0.40)); vec3 tint = mix(turnHue(w.cool, (own - 0.36) * 0.13), mix(w.fire, w.warm, 0.4), smoothstep(0.80, 0.84, own)); tint /= max(max(tint.r, tint.g), max(tint.b, 0.25)); tint = mix(vec3(dot(tint, vec3(0.3, 0.5, 0.2))), tint, 0.80);
        vec3 gem = pow(max(tint, 0.02), vec3(1.7 - 1.5 * clamp(all, 0.0, 1.0))) * (all * 1.25 + 0.03) + mix(tint, vec3(1.0), 0.7) * lit.r * lit.r * 0.55 * mix(w.warm, vec3(1.0), 0.5);
        // (Dec 21, 2026: more to see in the crystals) growth lines and veils inside each, and its edges catching the light.
        float veil = sin(p.y * 31.0 + own * 60.0 + 3.0 * sin(p.x * 4.0 + own * 20.0)) * sin(p.x * 17.0 - p.y * 6.0 + own * 40.0);
        gem = gem * (1.0 + uDetail * 0.20 * veil * near) + mix(tint, vec3(1.0), 0.75) * mix(w.warm, vec3(1.0), 0.5) * edge * (0.20 + 0.55 * lit.r);
        c = mix(c, gem, smoothstep(0.20, 0.36, form.g));
    }
    // Where it meets the ground it is darker: little of the sky's light reaches the foot of a slope.
    // (Dec 21, 2026, night: a near dune's dark foot against the lit sand made it a sheet of paper standing on the floor; sand at a dune's foot is lit by the sand round it.)
    if (landKind != 2) c *= 1.0 - uLandContact * (landKind == 1 && i >= 2 ? 0.10 : 0.45) * exp(-p.y * (i >= 2 ? 3.0 : i == 1 ? 1.1 : 0.4));
    // Air: more of it the farther back, and mist that lies in the valleys and drifts.
    float sx = rd.x / max(rd.z, 0.05) * LENS; vec3 haze = w.haze * 1.05 + w.warm * 0.20 * exp(-sx * sx * 4.5) * uSun;      // (Dec 21, 2026: little of the galaxy's glow in it, and never so much air that the land looks see-through against the light)
    float puff = textureLod(uGround, vec2(p.x / wide * 1.3 + uDrift * 0.0035 + float(i) * 0.3, v * 0.35 - uDrift * 0.0015), 4.0).b, low = exp(-max(v - 0.10 * (puff - 0.35), 0.0) * (i >= 2 ? 26.0 : 13.0));
    c = mix(c, haze, clamp((1.0 - exp(-(t + form.b * wide * 0.35) * 0.0052) + low * (i >= 2 ? 0.35 : 0.50)) * uMist * skyNow.w, 0.0, i == 0 ? 0.85 : i == 1 ? 0.55 : 0.40));
    // Its foot melts into the ground, and the close ones leave the way to the door free.
    // Solid all the way down: only an uneven line where it meets the ground (it used to fade out over up to a quarter of its height).
    // (Dec 22, 2026, the owner: the land is "still transparent" near the opening, and the dunes don't sit right on the ground.) The foot
    // used to fade out over a share of the land's height: up to a metre, higher than the camera's eye, so the ground far behind it,
    // with its rings of light, showed through. Now it fades over a hand's height, in metres, well under the eye: all that shows
    // through is the ground right at its foot. The line is uneven, and nowhere solid at the ground itself.
    float footM = i == 0 ? 0.5 : landKind == 1 ? 0.16 : 0.10;
    footM = min(footM, 0.02 * t);      // (and never a wide band on the screen, however near it is)
    float foot = landKind == 2 ? smoothstep(0.0, 0.025, v) : smoothstep(0.0, footM, p.y - 0.7 * footM * puff - (landKind == 1 ? 1.0 : 0.7) * footM * (0.5 + 0.5 * sin(p.x * 1.3 + float(i) * 2.0 + landSeed * 30.0)) * (0.5 + 0.5 * sin(p.x * 3.1 + 1.7)));
    return vec4(c, smoothstep(0.2, 0.7, form.r) * foot * thin);
}


vec3 skyOf(vec3 ro, vec3 rd, World w, vec3 picture, float id) {
    vec2 s = rd.xy / max(rd.z, 0.05) * LENS;                 // picture heights, as when a world begins
    vec2 g = (s - vec2(skyNow.y, GALAXY_UP * LENS + skyNow.z)) / skyNow.x;      // each world's galaxy has its own size and place
    float r = length(g);
    vec3 c = w.night * (1.15 - 0.35 * clamp(s.y, 0.0, 1.0)) + w.cool * 0.035 * exp(-r * 1.6);
    // Each world has its own galaxy, leaning its own way; its middle winds on and on ahead of its rim (two copies,
    // half a turn of the clock apart, one fading in as the other has wound too far).
    float seed = dealOf(id).w, kind = dealOf(id).y, way = kind == 1.0 || kind == 3.0 ? 1.0 : -1.0, hole = kind == 1.0 ? uEvents : 0.0;
    float lean = kind == 0.0 ? 0.0 : kind == 1.0 ? 0.35 : kind == 2.0 ? -0.5 : 0.15, flat0 = kind == 0.0 ? 1.06 : kind == 1.0 ? 1.45 : kind == 2.0 ? 1.22 : 1.0;
    vec2 gg = g;
    gg *= 1.0 - 0.10 * uLevels.x * uLandMoves;      // it breathes with the bass
    // World 1: a black hole, bending the light of everything behind it.
    if (hole > 0.0) gg *= 1.0 - hole * 0.026 / max(r * r, 0.0030);
    // World 2: a second galaxy circles the first, and each draws the other's gas out towards it.
    float orbit = uSpin * 14.0 + 0.6;
    vec2 mate = vec2(0.52 * cos(orbit), 0.17 * sin(orbit) + 0.12), toMate = g - mate;
    float pull = kind == 2.0 ? uEvents : 0.0;
    gg -= pull * 0.10 * toMate * exp(-dot(toMate, toMate) * 9.0) / (0.12 + length(toMate));
    // A wave runs out through the gas.
    gg -= g / max(r, 0.02) * uRingPush * exp(-pow((r - uRing) / 0.085, 2.0)) * smoothstep(1.5, 0.6, uRing);
    lean += 1.1 * (fract(seed * 5.3) - 0.5); flat0 += 0.5 * (fract(seed * 11.9) - 0.4);
    vec2 gl = mat2(cos(lean), -sin(lean), sin(lean), cos(lean)) * gg;
    gl.y *= flat0;
    float gr = length(gl), an = atan(gl.y, gl.x), fold = 0.0, folded = 0.0;
    // World 3: the galaxy folds into a kaleidoscope as the camera comes up to the door.
    if (kind == 3.0) {
        float sector = 6.2831853 / 10.0, f = abs(mod(an + uSpin * 2.0, 2.0 * sector) - sector), k = uCame < 0.0 ? uEvents * smoothstep(-0.92 * uFar, -0.50 * uFar, uCame) : 0.0;
        folded = f * 1.8 + 0.4; fold = k;
    }
    vec3 gx = vec3(0.0);
    for (int i = 0; i < 3; i++) {
        if (i == 2 && pull <= 0.0) break;
        float ph = fract(uSpin * 1.7 + 0.5 * float(i)), k = i == 2 ? pull : smoothstep(0.0, 1.0, 1.0 - abs(2.0 * ph - 1.0)), rad = gr, a0 = an, page = kind;
        if (i == 2) { vec2 m = mat2(0.86, 0.5, -0.5, 0.86) * toMate * vec2(2.5, 3.4); rad = length(m); a0 = -atan(m.y, m.x) - uSpin * 25.0; page = 0.0; }
        else a0 += way * (uSpin * 6.2831853 + uSwirl * 2.4 * (ph - 0.5) * exp(-gr * 3.0));
        vec2 u = rad * mix(vec2(cos(a0), sin(a0)), vec2(cos(a0 - an + folded), sin(a0 - an + folded)), i == 2 ? 0.0 : fold) / 1.72;
        u += 0.010 * vec2(sin(u.y * 17.0 + uSpin * 63.0), sin(u.x * 15.0 - uSpin * 55.0)) * smoothstep(0.05, 0.3, rad);
        gx += k * textureLod(uGalaxy, (clamp(u, -0.498, 0.498) + 0.5 + vec2(mod(page, 2.0), floor(page * 0.5))) * 0.5, i == 2 ? 1.0 : 0.0).rgb * step(max(abs(u.x), abs(u.y)), 0.498);
    }
    float hot = smoothstep(0.50, 0.12, r);
    vec3 gas = mix(w.cool * 0.85, mix(w.warm, w.fire, 0.35) * 0.95, hot) * mix(vec3(1.0), picture * 1.7, uPictureShow);
    c += gas * gx.r * uGas + w.fire * gx.g * uFire * (0.5 + 1.1 * hot) + w.warm * gx.g * gx.g * 0.5 * uFire;
    c += mix(w.cool, vec3(1.0), 0.75) * gx.b * gx.b * 0.9 * uStars;
    c += pull * mix(w.warm, vec3(1.0), 0.5) * (0.75 * exp(-dot(toMate, toMate) * 420.0) + 0.16 * exp(-dot(toMate, toMate) * 40.0));
    // The night's own stars, still, outside the galaxy.
    vec2 sc = (s + (gg - g) * step(0.5, hole)) * 34.0, ic = floor(sc);
    vec3 h = fract(sin(vec3(dot(ic, vec2(12.99, 78.23)), dot(ic, vec2(39.35, 11.14)), dot(ic, vec2(73.16, 52.24)))) * 43758.55);
    vec2 off = sc - ic - 0.2 - 0.6 * h.xy;
    c += mix(w.cool, vec3(1.0), 0.7) * uStars * step(0.80, h.z) * exp(-dot(off, off) * 150.0) * (0.15 + pow(fract(h.z * 57.0), 5.0) * 1.6);
    // Curtains of light in some skies, each as tall as its part of the sound.
    float lights = fract(seed * 17.3) < 0.45 ? uAurora : 0.0;
    for (int i = 0; i < 3; i++) {
        if (lights <= 0.0) break;
        float fi = float(i), level = i == 0 ? uLevels.x : i == 1 ? uLevels.y : uLevels.z, x = s.x * (1.0 + 0.2 * fi) + fi * 1.7;
        float foot = 0.30 + 0.13 * fi + 0.07 * sin(x * 2.3 + uLandAt * 0.5 + fi) + 0.035 * sin(x * 5.9 - uLandAt * 0.8), up = s.y - foot;
        float rays = 0.45 + 0.35 * sin(x * 31.0 + 4.0 * sin(x * 3.0 + uLandAt * 0.3)) + 0.20 * sin(x * 83.0 - uLandAt * 1.1), tall = 0.14 + uLandMoves * (0.16 * level + 0.30 * dot(uLevels, pow(0.5 + 0.5 * sin(vec3(x * 7.0, x * 11.0 + 2.1, x * 17.0 + 4.2) + uLandAt * 0.15), vec3(3.0))));      // (like an equaliser: each place along it has its own part of the sound)
        c += lights * (0.46 - 0.06 * fi) * mix(w.cool * 1.2, turnHue(w.cool, 0.28), clamp(up / tall * 0.7, 0.0, 1.0)) * rays * smoothstep(-0.012, 0.010, up) * exp(-max(up, 0.0) / tall);
    }
    // The sun in the galaxy's middle.
    if (hole > 0.0) {
        // The disc of fire round the black hole: its near side passes in front, its far side is bent up over the top.
        float tilt = 0.9 * (fract(seed * 5.3) - 0.5) - 0.05; vec2 d = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * g;
        c *= 1.0 - hole * smoothstep(0.112, 0.098, r);
        float lit = 1.0 + 0.55 * clamp(-d.x / 0.3, -1.0, 1.0);      // the side that comes towards us is the brighter
        for (int i = 0; i < 2; i++) {
            float dr = i == 0 ? r * 1.55 : length(vec2(d.x, d.y * 5.2)), da = i == 0 ? atan(d.y, d.x) : atan(d.y * 5.2, d.x), in0 = smoothstep(0.155, 0.185, dr) * smoothstep(0.50, 0.20, dr);
            if (i == 1) in0 *= max(smoothstep(0.006, -0.006, d.y), smoothstep(0.098, 0.112, r)); else in0 *= smoothstep(0.27, 0.17, dr) * (0.55 + 0.45 * smoothstep(-0.1, 0.1, d.y));
            float turn = da + uSpin * 40.0 * 0.5 + 5.0 * log(max(dr, 0.05)), streak = 0.55 + 0.25 * sin(dr * 130.0 + 2.0 * sin(turn * 2.0)) + 0.20 * sin(turn * 5.0 + dr * 60.0);
            c = mix(c, mix(w.fire, mix(w.warm, vec3(1.0), 0.55), smoothstep(0.34, 0.17, dr)) * streak * lit * 1.35, clamp(in0 * hole * (0.55 + 0.45 * streak), 0.0, 1.0));
        }
        c += hole * mix(w.warm, vec3(1.0), 0.6) * 1.1 * exp(-pow((r - 0.109) / 0.0042, 2.0)) * (0.75 + 0.25 * lit);
    }
    // Planets, in two skies of every three (Dec 19, 2026; the owner: more realistic): rendered in Blender (tools/blender/door_planets.py),
    // a stormy giant, a cratered moon, a world with seas or a ringed giant, large or small, on either side, its lit side to
    // the galaxy's middle; and sometimes a moon of its own.
    if (fract(seed * 29.1) < 0.67) for (int i = 0; i < 2; i++) {
        float n = float(i), left = fract(seed * 43.7) < 0.5 ? 1.0 : -1.0, kind1 = i == 0 ? floor(fract(seed * 97.1) * 4.0) : 1.0, big = fract(seed * 71.3), lean0 = 0.9 * (fract(seed * 61.7 + n * 0.4) - 0.5);
        float pr = i == 0 ? 0.065 + 0.16 * big * big : 0.014 + 0.014 * big, cell = kind1 == 3.0 ? 0.23 : 0.40;
        if (i == 1 && fract(seed * 83.9) < 0.45) break;
        vec2 at = vec2(-0.72 + 0.20 * fract(seed * 53.1) + 0.07 * sin(uSpin * 5.0), 0.42 + 0.24 * fract(seed * 37.9) + 0.02 * cos(uSpin * 4.0));
        if (i == 1) at += (0.065 + 0.16 * big * big) * 2.0 * vec2(cos(uSpin * 9.0 + seed * 40.0), 0.45 * sin(uSpin * 9.0 + seed * 40.0) + 0.5);
        vec2 d = (vec2(s.x * left, s.y) - at) / pr; float dl = length(d);
        d = mat2(cos(lean0), -sin(lean0), sin(lean0), cos(lean0)) * d * cell;
        if (max(abs(d.x), abs(d.y)) > 0.495) continue;
        vec3 k = textureLod(uPlanets, (d + 0.5 + vec2(mod(kind1, 2.0), kind1 < 1.5 ? 1.0 : 0.0)) * 0.5, max(log2(1024.0 * cell / (pr * uRes.y)), 0.0)).rgb; float g1 = k.g, day = k.r * k.r * (kind1 == 3.0 && dl > 1.0 ? 3.4 : 1.0);      // (the sun only grazes the rings)
        vec3 dark = mix(w.cool * 0.40, vec3(0.20, 0.13, 0.10), 0.5), mid = mix(w.warm * 0.62, vec3(0.62, 0.45, 0.34), 0.5), pale = mix(w.warm, vec3(1.0, 0.97, 0.92), 0.72), own;
        if (kind1 == 1.0) own = mix(vec3(0.82, 0.80, 0.77), w.warm, 0.12) * g1;
        else if (kind1 == 2.0) own = g1 < 0.24 ? mix(w.cool * 0.22, vec3(0.02, 0.06, 0.16), 0.5) : mix(mix(vec3(0.16, 0.20, 0.10), mix(vec3(0.50, 0.38, 0.25), w.warm, 0.25), smoothstep(0.34, 0.62, g1)), vec3(0.95, 0.97, 1.0), smoothstep(0.58, 0.90, g1));
        else own = g1 < 0.5 ? mix(dark, mid, smoothstep(0.08, 0.5, g1)) : mix(mid, pale, smoothstep(0.5, 0.95, g1));
        // (The light in the picture already fell on its greys: what is left of it, per shade of grey, is the light itself.)
        vec3 ball = own * min(day / max(g1, 0.05), 1.15) * mix(vec3(1.0), w.warm, 0.18) * 1.25 + w.cool * 0.012;
        // (Dec 21, 2026, the owner: "more detail and cohesion in the sky".) A finer grain over the surface, drawn out along a
        // giant's bands; the night side holds a little of the sky's colour; and the sky's own air lies over it, more of it
        // the nearer the horizon, so it stands in this sky and not in front of it.
        if (dl < 1.0) { vec3 fine = textureLod(uGround, d * (kind1 == 0.0 || kind1 == 3.0 ? vec2(0.5, 3.2) : vec2(2.4)) + seed * 7.0, max(log2(1024.0 * cell / (pr * uRes.y)) - 1.0, 0.0)).rgb; ball *= 1.0 + uDetail * 0.5 * (fine.b - 0.5); ball += mix(w.cool, w.haze, 0.5) * 0.06 * g1; }
        ball = mix(ball, c + w.haze * 0.10, clamp(uPlanetAir * (0.16 + 0.55 * exp(-max(s.y, 0.0) * 4.5)), 0.0, 0.9));
        c = mix(c, ball, k.b * smoothstep(0.0, 0.5, k.b));
        // Its air, lit along the edge that faces the light.
        float lit1 = smoothstep(-0.35, 0.9, dot(normalize(d + 1e-5), vec2(0.84, -0.20)));
        if (kind1 != 1.0) c += mix(w.cool, vec3(0.6, 0.8, 1.0), 0.4) * lit1 * (dl < 1.0 ? 0.30 * exp(-(1.0 - dl) * 16.0) : 0.30 * exp(-(dl - 1.0) * 24.0));
    }
    // A comet now and then: it crosses in a few seconds, each on its own way, behind the clouds.
    float run = uDrift / 7.0, f = fract(run) * 2.0;
    if (f < 1.0) {
        vec3 h0 = fract(sin(vec3(floor(run) + id * 7.0) * vec3(12.99, 39.35, 73.16)) * 43758.55);
        float side = h0.x < 0.5 ? -1.0 : 1.0;
        vec2 dir = normalize(vec2(side, -0.25 - 0.45 * h0.y)), at = vec2(-side * (0.9 - 0.5 * h0.z), 0.62 + 0.40 * h0.y) + dir * f * 1.7, d = s - at;
        float along = dot(d, -dir), off = abs(dot(d, vec2(-dir.y, dir.x))), here = smoothstep(0.0, 0.15, f) * smoothstep(1.0, 0.75, f);
        float tail = along > 0.0 ? exp(-along * 5.5) * exp(-pow(off / (0.0022 + 0.018 * along), 2.0)) : 0.0;
        c += here * uComets * (mix(w.cool, vec3(1.0), 0.55) * 0.75 * tail + vec3(1.0, 0.97, 0.92) * 1.3 * exp(-dot(d, d) * 36000.0) + w.cool * 0.35 * exp(-dot(d, d) * 1600.0));
    }
    c += uSun * (1.0 - 0.93 * hole) * (w.fire * 0.42 * exp(-r * 7.0) + w.warm * 0.85 * exp(-r * r * 75.0) + mix(w.warm, vec3(1.0), 0.6) * 1.1 * exp(-r * r * 330.0));
    // Two layers of cloud, at their own distances, so they part as the camera comes on.
    for (int i = 0; i < 2; i++) {
        if (i == 1 && uRangesOn > 0.5) { float t; vec4 r = rangeAt(0, ro, rd, w, id, t); c = mix(c, r.rgb, r.a); }      // the far range stands between them
        float far = i == 0 ? 120.0 : 46.0, size = i == 0 ? 33.0 : 15.5;
        vec3 p = ro + rd * ((far - ro.z) / max(rd.z, 0.05));
        // The far bank sails along the horizon. The near ones keep their places at the sides, swaying, and roll.
        // Every other world has them the other way round, and their height differs.
        float over = i == 0 ? p.x + uDrift * 1.6 + seed * 400.0 : p.x + 2.4 * sin(uDrift * 0.021 + id) + 1.0 * sin(uDrift * 0.047 + id * 2.3);      // (two slow swings of their own lengths: it reads as drifting, and they keep their sides)
        vec2 cu = vec2((fract(seed * 3.1 + 0.5 * float(i)) < 0.5 ? over : -over) / (4.0 * size) + 0.5, p.y / (size * (0.60 + 0.75 * fract(seed * 19.7 + 0.37 * float(i))) * (1.0 + 0.14 * uLandMoves * uBounce * (i == 0 ? uLevels.y : uLevels.x))));      // (they billow with the bass)
        if (cu.y < 0.0 || cu.y > 0.99) continue;
        float flip = fract(seed * 3.1 + 0.5 * float(i)) < 0.5 ? 1.0 : -1.0, relief; vec2 toSun = -g * skyNow.x + vec2(0.0, 0.12); toSun /= max(length(toSun), 0.05);
        vec3 k = cloudAt(cu, i == 0 ? 0.0 : 1.0, id + float(i) * 2.0, vec2(flip * toSun.x / 4.0, toSun.y / (0.60 + 0.75 * fract(seed * 19.7 + 0.37 * float(i)))) * 0.05, relief);
        float near = exp(-r * 1.15);
        vec3 lit = w.warm * k.r * (1.1 + 2.6 * near) * uCloudLight + mix(w.haze, w.cool, 0.25) * (0.28 + 0.75 * k.g) + w.warm * 0.10 * near;
        lit *= 1.0 + uCloudDepth * clamp(relief * 2.6, -0.55, 0.75);
        lit += w.warm * uCloudLight * uCloudDepth * 0.55 * near * max(relief, 0.0) * (1.0 - smoothstep(0.3, 0.9, k.b));      // (a bright lining on the thin lit edge)
        lit = mix(lit, w.haze * 0.8 + w.warm * 0.45 * near, i == 0 ? 0.35 : 0.10);
        c = mix(c, lit, smoothstep(0.02, 0.95, k.b));
    }
    // Mist along the horizon, warm under the sun.
    float low = exp(-max(s.y, 0.0) * 11.0);
    return mix(c, w.haze * 1.05 + w.warm * 0.85 * exp(-s.x * s.x * 4.5) * uSun, clamp(low * uMist, 0.0, 1.0));
}

// The water's small waves, and the rings that run out from the door on the beat: which way it faces there. far: how far off.
vec3 waterAt(vec3 p, float far) {
    float away = length(p.xz), damp = 1.0 / (1.0 + 0.09 * far), d = away - uPulse.x;
    vec2 tip = 0.020 * vec2(sin(p.x * 3.1 + p.z * 1.7 + uLandAt * 1.9) + sin(p.x * 7.3 - p.z * 4.1 - uLandAt * 2.7), sin(p.z * 4.3 - p.x * 2.2 + uLandAt * 2.3) + sin(p.z * 8.9 + p.x * 5.2 + uLandAt * 3.1)) * (0.45 + 0.9 * uLevels.y * uLandMoves);
    tip += p.xz / max(away, 0.2) * 0.16 * uLandMoves * uPulse.y * sin(d * 5.0) * exp(-d * d * 0.5);
    // (Dec 22, 2026, the owner: "water splashing/moving in that scene".) A long slow swell under the small waves; and drops fall
    // into it here and there, each sending its rings out. Both run on the mids' clock, so the water is livelier the fuller the music.
    tip += uWaterMoves * 0.030 * vec2(sin(p.x * 0.7 + p.z * 0.45 + uLandAt * 0.9), sin(p.z * 0.9 - p.x * 0.3 + uLandAt * 0.7));
    vec2 cell = floor(p.xz / 2.6), in0 = p.xz - (cell + 0.5) * 2.6; float h1 = spot(cell + 7.0), h2 = spot(cell + 19.0), age = fract(uLandAt * 0.25 + h1);
    vec2 o = in0 - (vec2(h2, fract(h1 * 7.3)) - 0.5) * 0.9; float dd = length(o) - age * 1.25;
    tip += uWaterMoves * o / max(length(o), 0.05) * 0.20 * sin(dd * 16.0) * exp(-dd * dd * 9.0) * (1.0 - age) * (1.0 - age) * smoothstep(0.0, 0.08, age);
    return normalize(vec3(tip.x * damp, 1.0, tip.y * damp));
}


float eased(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
// The ride's middle line: swoops, dips and climbs, its own in each world, straight at both ends.
// (demo.js doorMiddle is the same line: the camera and the star follow it.)
vec2 middle(float z, float id) {
    float k = eased(0.0, 10.0, z) * eased(uLong, uLong - 12.0, z), ph = uRidePhase;
    return vec2(uCurve * (sin(z * 0.23 + ph) + 0.35 * sin(z * 0.41 + ph * 1.7)), uHills * (sin(z * 0.29 + ph * 2.3) + 0.30 * sin(z * 0.50 + ph))) * k + vec2(0.0, 1.08);
}

// The ray this pixel looks along and the world it looks into, as scene_door.glsl works them out (its main and the start of
// its lookAlong), for the look through the pixel's middle: keep the two in step. False where neither the sky nor the land can be
// in view. from, ray: the ray (turned back off the water, where there is water); at: which world; on: 1 if it ends on the land;
// far: how far off that is. eye0, look: the ray before the water turned it back; wetFar: how far off that water is (under 0: none).
bool lookOf(out vec3 from, out vec3 ray, out float at, out int on, out float far, out vec3 eye0, out vec3 look, out float wetFar) {
    float aspect = uRes.x / uRes.y, id = floor(uZoom), z = uCame;
    vec2 q = (vUV - 0.5) * vec2(aspect, 1.0);
    float inside = smoothstep(-5.0, 0.5, z) * smoothstep(uLong, uLong - 5.5, z);
    float lens = mix(mix(LENS, 1.05, inside), 0.92, smoothstep(2.0, 14.0, z) * smoothstep(uLong - 3.0, uLong - 16.0, z)) * uPunch, shift = mix(0.19, 0.0, inside);
    float eye = mix(0.62, 1.15, smoothstep(-9.0, -1.8, z) * smoothstep(uLong, uLong - 5.0, z));
    vec2 sway = uSway * vec2(sin(uTime * 0.31), 0.4 * sin(uTime * 0.23 + 1.0));
    vec3 ro = vec3(0.0, eye, z) + vec3(sway, 0.0);
    if (z > 0.0) ro.xy += middle(z, id) - vec2(0.0, 1.08);
    vec3 rd = mat3(uRight, uUp, uAhead) * normalize(vec3(q + vec2(0.0, shift), lens));
    bool before = uCame < 0.0, beside = before || ro.z < 1.3;
    from = beside ? ro : vec3(ro.xy, ro.z - uLong - uFar); ray = rd; eye0 = from; look = rd; wetFar = -1.0; at = beside ? id : id + 1.0; on = 0; far = 0.0;
    vec4 dealt = dealOf(at); landKind = int(dealt.x); landSeed = dealt.w; skyNow = at > floor(uZoom) + 0.5 ? uSkyB : uSkyA;
    // Only before the door, or out of the passage's far end; and there only where the passage's wall is not in the way.
    if (!(before || (!beside && ro.z > 0.35 * uLong))) return false;
    if (!beside && texelFetch(uRideIn, ivec2(gl_FragCoord.xy), 0).a >= 0.0) return false;
    vec4 found = uLandOn > 0.5 ? texelFetch(uLandIn, ivec2(gl_FragCoord.xy), 0) : vec4(rd.y < -0.0005 ? from.y / -rd.y : -1.0, 0.0, 0.0, 0.0);
    if (uLandOn < 0.5) landKind = 0;
    if (found.w > 0.0) {
        wetFar = found.w;
        vec3 wetAt = from + rd * found.w, m = waterAt(wetAt, found.w);
        ray = reflect(rd, m); ray.y = max(ray.y, 0.004); ray = normalize(ray); from = wetAt + vec3(0.0, 0.002, 0.0);
    }
    on = found.x >= 0.0 ? 1 : 0; far = max(found.w, 0.0) + max(found.x, 0.0);
    return true;
}

void main() {
    vec3 from, ray, eye, look; float at, far, wetFar; int on;
    // (Where the ray ends on the land there is no sky to see.)
    if (!lookOf(from, ray, at, on, far, eye, look, wetFar) || on == 1) { fragColor = vec4(0.0); return; }
    fragColor = vec4(skyOf(from, vec3(ray.x, max(ray.y, 0.0), ray.z), worldOf(at), textureLod(uPicture, vUV, 3.0).rgb, at), 1.0);
}`;

// scene_door_cards.glsl: what stands on the Door scene's land, drawn first into a picture of its own.
const DOOR_CARDS = HEAD + `
uniform sampler2D uClouds;      // R: the sun's light in them, G: the sky's, B: how solid. Top half: near banks; bottom half: far
uniform sampler2D uGalaxy;      // four galaxies, two by two. R: gas, G: fire, B: stars
uniform sampler2D uGround;      // R, G: which way it faces, B: lightness
uniform sampler2D uDoor;        // left half: the door's carved front; right half: the right half of its frame. R, G: which way it faces, B: the wood's lightness
uniform sampler2D uDoorLit;     // the same places as rendered in Blender, each light by itself (door_leaf.py). R: a lamp high on the left, G: one on the right, B: the sky
uniform float uDoorsOn;         // 1: those are here; 0: the door is lit from its carving alone
uniform sampler2D uFit;         // the same places. R: brass, G: how open to the light, B: glass
uniform float uCame;            // how far down this world the camera is, in metres: under 0 before its door (worked out in demo.js doorWay)
uniform vec3 uRight;            // which way the camera is turned: its right, its up and straight ahead
uniform vec3 uUp;
uniform vec3 uAhead;
uniform float uCurve;           // how far the passage swings to the sides, in metres
uniform float uHills;           // and up and down
uniform vec3 uLevels;           // bass, mids, treble, smoothed
uniform float uBeatRing;        // the rings of light that run out over the ground on the beat
uniform float uLandAt;          // how far the land's own movement has come, moved on by the music
uniform vec2 uPulse;            // the beat's wave over the land: how far from the door it has run, in metres, and how strong it still is
uniform float uLandMoves;       // how strongly the music moves the land
uniform float uWaterMoves;      // how much the water moves by itself: its swell, and the drops that fall into it
uniform sampler2D uRideIn;      // the passage (scene_door_ride.glsl)
uniform sampler2D uRangeLight;  // what stands on this world's land, rendered in Blender (door_land_0.js to door_land_4.js): R the galaxy's light on it, G the sky's, B a moon's
uniform sampler2D uRangeShape;  // and R how solid, G what it is made of (snow, ledges, or each crystal's own colour), B how far back
uniform sampler2D uRangeGround; // and the ground there, 6 metres across: R, G which way it leans, B how bright; under half stone, over it snow
uniform float uRangesOn;        // 1 when those have loaded; until then the land is worked out
uniform float uShadows;         // how dark the shadows are that dunes and crystals throw on the ground (0: none)
uniform float uBounce;          // how much of the music's lift the land and clouds take (the owner, Dec 21, 2026: they bounced too much)
uniform float uLandSway;        // how far the land sways instead
uniform float uCloudDepth;      // how strongly the clouds are shaded as solid shapes
uniform float uCloudRoll;       // how much the cloud banks roll and change shape
uniform float uGroundLights;    // how uneven and varied the lights on the ground are
uniform float uDoorFinish;      // how much fine grain, lacquer and edge light the door has
uniform float uLandDepth;       // how much depth there is inside each picture of the land
uniform float uLandContact;     // how dark the land is where it meets the ground
uniform float uFog;             // the fog that lies over the foreground
uniform float uPlanetAir;       // how much of the sky's air lies over the planets
uniform float uDetail;          // how much fine detail is drawn into them: ripples, grain, edges, veils
uniform sampler2D uLandIn;      // where each pixel's ray meets the land (scene_door_land.glsl)
uniform float uDirect;          // 1: draw what stands in the water as it is seen itself; 0: everything else (see main)
uniform float uLandOn;          // 0: no land could be traced; the ground is flat
uniform float uAurora;          // curtains of light in some skies
uniform float uDoorStyle;       // which design this world's door is (door_paint.glsl)
uniform float uPicDoor;         // how much of the loaded picture is in the open doorway
uniform float uPunch;           // the beat opens the view by this much: under 1, wider
uniform float uRingPush;        // how far that wave pushes the gas
uniform float uRing;            // a wave through the galaxy: how far out it has come
uniform float uComets;
uniform float uEvents;          // how strongly each sky's own event shows
uniform float uGemOn;           // 1: the crystal is set in the door's ring; 0: it is hidden, and cut glass stands there
uniform float uGemSize;         // the crystal's size there, in metres
uniform float uPhotoDim;         // how much of the photo is behind the crystal in its picture
uniform float uDoorGlass;       // the light in the door's glass
uniform float uBrass;           // the shine of its brass
uniform float uTime;
uniform float uZoom;            // how far the camera has come: 1 for each world
uniform float uSpin;            // the galaxy's turn, in turns
uniform float uSway;            // how far the camera drifts, in metres
uniform float uDrift;           // how far the wind has blown, in metres
uniform float uSwirl;           // how far the galaxy's middle winds and unwinds against its rim, in radians
uniform float uFar;             // how far off the door is when a world begins, in metres
uniform float uLong;            // the passage's length, in metres
uniform float uAjar;            // how far open the door stands when far off, in degrees
uniform float uOpenFrom;        // it starts to swing open this far off, in metres
uniform float uOpenBy;          // and is wide open by here
uniform vec4 uDealA, uDealB, uDealC;       // this world, the next and the one after, as they were dealt (demo.js doorDeal): its land, its sky, how far round the colour circle it is turned, its own number from 0 to 1
uniform vec4 uSkyA, uSkyB;        // this world's sky and the next one's: how big its galaxy is, how far to the side, how far up, how misty the land
uniform sampler2D uPlanets;      // four planets, two by two (tools/blender/door_planets.py). R: the light on them, as a square root; G: dark to pale; B: how solid
uniform float uDoorStain;        // which of eight finishes the door in view has
uniform sampler2D uFrontIn;      // what stands on this side of the door (scene_door_front.glsl): its colour, already weighed, and how much it hides
uniform float uRidePhase;       // where on its line this world's ride begins: each has its own swoops
uniform float uPalette;         // how much of the DJ's palette is in the colours
uniform float uPictureShow;     // how much of the picture is in the galaxy's gas
uniform float uSun;             // the light behind the door
uniform float uGas;             // the galaxy's gas
uniform float uFire;            // the fire along its arms
uniform float uStars;
uniform float uCloudLight;
uniform float uFan;             // the light the door throws across the ground
uniform float uRough;           // how strongly the ground's craters show
uniform float uMist;            // the mist along the horizon
uniform float uTurn;            // the crystal's turn: the star's rays turn with it
uniform float uStarSize;        // the star that leads the way: its size, in metres
uniform vec3 uStar;             // where it is, in metres (its path is worked out once a frame, in demo.js starPath)
uniform vec3 uStarWas;          // and where it was one and two metres of the camera's way ago: the sparks lie on that curve
uniform vec3 uStarWas2;
uniform float uStarAt;          // how far that swing has come, 0 to two pi, moved on by the music
uniform float uStarRays;        // its rays
uniform float uStarLight;       // the light it throws on what it passes
uniform float uStarTrail;       // the sparks behind it
uniform vec3 uColor0;           // the palette, dark to bright
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

const float HALF_WIDE = 0.47, TALL = 2.12, CASE = 0.17, DEEP = 0.10, LEAF = 0.932, THICK = 0.022;
const float LENS = 2.2;         // the lens when a world begins: picture heights at one metre
const float GALAXY_UP = 0.172;  // how high the galaxy's middle stands, as a slope

vec3 turnHue(vec3 c, float t) {
    float an = t * 6.2831853, co = cos(an), si = sin(an);
    vec3 k = vec3(0.57735);
    return max(c * co + cross(k, c) * si + k * dot(k, c) * (1.0 - co), 0.0);
}

// One world's colours: the night, its haze, its warm light, its fire, its cool gas.
struct World { vec3 night, haze, warm, fire, cool; };
vec4 dealOf(float id) { float k = id - floor(uZoom); return k < 0.5 ? uDealA : k < 1.5 ? uDealB : uDealC; }
World worldOf(float id) {
    vec4 dealt = dealOf(id); float t = dealt.z, t1 = t + 0.20 * (fract(dealt.w * 13.7) - 0.5);      // (the cool side leans its own way, so two worlds of one warm colour still differ)
    World w;
    w.night = turnHue(mix(vec3(0.010, 0.036, 0.052), uColor0 * 0.35, uPalette * 0.6), t);
    w.haze = turnHue(mix(vec3(0.050, 0.110, 0.130), uColor1 * 0.22, uPalette * 0.6), t);
    w.warm = turnHue(mix(vec3(1.00, 0.60, 0.26), uColor3, uPalette), t);
    w.fire = turnHue(mix(vec3(1.00, 0.36, 0.08), uColor2, uPalette), t);
    w.cool = turnHue(mix(vec3(0.26, 0.56, 0.62), uColor1 * 1.3, uPalette), t1);
    return w;
}

// The land. Five kinds take turns; each world's number lays its own out afresh.
vec4 skyNow = vec4(1.0, 0.0, 0.0, 1.0);
int landKind = 0; float landSeed = 0.0, shardEdge = 9.0;      // shardEdge: how near the crystal's next face is, in metres
float spot(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33 + landSeed); return fract((q.x + q.y) * q.z); }
float rolling(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(spot(i), spot(i + vec2(1.0, 0.0)), f.x), mix(spot(i + vec2(0.0, 1.0)), spot(i + 1.0), f.x), f.y); }
// The land sways a little, further the higher up: slowly, with the mids' clock.
float swayAt(int i, float y) { return uLandSway * 0.05 * y * sin(uLandAt * 0.55 + float(i) * 1.9 + landSeed * 20.0); }
// What stands on the land: pictures at their own distances, as the clouds are, that rise with the music.
// i: 0 far off, 1 behind the door, 2 close by, at the sides, 3 closer still, in front of the door: one passes it. Its colour, and how solid it is there. t: how far off.
vec4 rangeAt(int i, vec3 ro, vec3 rd, World w, float id, out float t) {
    float z = i == 0 ? 78.0 : i == 1 ? 25.0 : i == 2 ? 7.0 : -4.5, wide = i == 0 ? 150.0 : i == 1 ? 56.0 : i == 2 ? 31.0 : 24.0, tall = i >= 2 ? wide / 6.0 : wide / 4.0;
    t = (z - ro.z) / max(rd.z, 0.02);
    vec3 p = ro + rd * t;
    // (Seen in the water, from the place on it where the ray was turned back, it is drawn right up to its foot: Dec 22, 2026.)
    if (ro.z > z - (ro.y < 0.01 ? 0.0 : 0.5) || p.y < 0.0 || p.y > tall * 1.6) return vec4(0.0);
    // Each visit has its own pair, turned about, moved along, taller or lower.
    vec3 h = fract(sin(vec3(1.0, 2.0, 3.0) * 17.3 + landSeed * vec3(61.8, 24.14, 33.03) + float(i) * 5.7) * 431.5);
    // Bass, mids and treble each lift their own peaks, and the beat's wave passes under them.
    float a = p.x / wide * 14.0 + id, d = length(p.xz) * (i == 0 ? 0.30 : 0.8) - uPulse.x;
    vec3 part = 0.5 + 0.5 * sin(vec3(a, a * 1.7 + 2.1, a * 2.9 + 4.2));
    float grow = (0.70 + 0.62 * h.y) * (1.0 + (landKind > 2 ? 0.7 : landKind == 1 ? 0.6 : 1.0) * uLandMoves * uBounce * (dot(part, uLevels * vec3(0.30, 0.22, 0.15)) + 0.15 * uPulse.y * exp(-d * d * 0.05)));
    // (Dec 21, 2026, the owner: the land should "feel more like they are grounded and 3 dimensional", not "flat cutout pieces",
    // and "some are partially transparent".) Beside the way to the door the land now slopes down to the ground; it used to fade out.
    // (Dec 22, 2026: at the way's edge it now slopes right down to the ground, solid; it used to stop at a third of its height and fade out there.)
    // (Dec 22, 2026, the owner, of the crystals: they "are clipping through each other".) Not the crystals: pressed down like that an
    // upright crystal became a leaning wedge. Their picture has a gap of its own in the middle, which is now kept over the way.
    // (The stone columns the same; their low stubs in the gap are pressed flat in the way itself.)
    if (i >= 2 && landKind == 3) grow *= smoothstep(0.6, 2.2, abs(p.x));
    if (i >= 2 && landKind < 2) grow *= (0.3 + 0.7 * smoothstep(2.2, 5.0, abs(p.x))) * smoothstep(2.2, 3.4, abs(p.x));
    vec2 band = i == 0 ? vec2(h.z < 0.5 ? 3328.0 : 2560.0, 768.0) : i == 1 ? vec2(h.z < 0.5 ? 1792.0 : 1024.0, 768.0) : vec2((h.z < 0.5) == (i == 2) ? 512.0 : 0.0, 512.0);
    float lod = max(log2(t / (uRes.y * 1.6) * 3072.0 / wide), 0.0), pad; if (i >= 3 && ro.y >= 0.01) lod = max(lod, 1.1 * (3.6 - t)); pad = exp2(lod);      // (close to the lens it is out of focus)
    // Depth inside each picture: it knows how far back every part of it lies, so as the camera comes on (or sways) the parts
    // at the back are drawn where they would really be seen: they grow more slowly than the front and slide behind it.
    float u, v, thin = 1.0, deepM = wide / 40.0 * (i == 0 ? 26.0 : i == 1 ? 20.0 : 9.0) * uLandDepth, gap = max(z - ro.z, 0.5); vec2 q = p.xy, at;
    for (int k = 0; k < 2; k++) {
        u = (q.x + swayAt(i, q.y)) / wide * (h.x < 0.5 ? -1.0 : 1.0) + 0.5 + (fract(h.z * 7.7) - 0.5) * (i >= 2 && landKind >= 3 ? 0.08 : 0.5); u = 1.0 - abs(1.0 - mod(u, 2.0));
        v = q.y / max(tall * grow, 1e-3);
        if (v > 0.995) return vec4(0.0);
        // Where it is pressed flat, many of the picture's rows in one pixel, a smaller copy is read; the last sliver, a few pixels tall, fades out.
        if (k == 0 && i >= 2) { float rows = tall * grow / (t / (uRes.y * 1.6)); thin = smoothstep(3.0, 14.0, rows); if (thin <= 0.0) return vec4(0.0); lod = clamp(max(lod, log2(band.y / rows)), 0.0, 6.5); pad = exp2(lod); }
        at = vec2(u, (band.x + clamp(v * band.y, pad, band.y - pad)) / 4096.0);
        if (k == 1 || deepM <= 0.0) break;
        float back = textureLod(uRangeShape, at, lod + 1.0).b * deepM;
        q = ro.xy + (p.xy - ro.xy) * clamp((1.0 + back / gap) / (1.0 + back / (z + 19.0)), 0.7, 1.7); q.y = max(q.y, 0.0);
    }
    p.xy = q;
    vec3 lit = textureLod(uRangeLight, at, lod).rgb, form = textureLod(uRangeShape, at, lod).rgb; lit *= lit;
    // Finer than the picture: where its light changes from one texel to the next there is a crest or the edge of a face.
    float l0 = dot(sqrt(lit), vec3(0.5, 0.3, 0.2)), edge = 0.0, near = smoothstep(46.0, 5.0, t);
    if (uDetail > 0.0 && (landKind == 1 || landKind == 4)) edge = clamp(length(vec2(dot(textureLod(uRangeLight, at + vec2(pad / 4096.0, 0.0), lod).rgb, vec3(0.5, 0.3, 0.2)), dot(textureLod(uRangeLight, at + vec2(0.0, pad / 4096.0), lod).rgb, vec3(0.5, 0.3, 0.2))) - l0) * 5.0, 0.0, 1.0) * near * uDetail;
    float snow = form.g;
    vec3 c = mix(vec3(1.05, 0.90, 0.80), vec3(0.90, 0.97, 1.06), snow) * (mix(w.warm, vec3(1.0), 0.12) * lit.r * (i == 0 ? 1.5 : 1.25) + (w.haze * 1.0 + w.cool * 0.30) * lit.g * 0.62 + mix(w.cool, vec3(0.6, 0.7, 1.0), 0.35) * lit.b * 0.62);
    if (landKind == 1) {
        // Sand keeps its own warm colour under any sky; ripples and grain where it is near enough to see them.
        vec3 g0 = textureLod(uGround, vec2(p.x * 0.35, p.y * 0.9) + float(i) * 0.3, max(log2(t / uRes.y * 260.0), 0.0)).rgb; float comb = sin(p.y * 70.0 + p.x * 9.0 + 5.0 * g0.b + 2.0 * sin(p.x * 2.3)) * smoothstep(16.0, 3.0, t);
        // (Dec 21, 2026: more to see in the sand) broader ripples that lie across the finer ones, a light line along each crest, grains that catch the light.
        comb = comb * (1.0 + 0.8 * uDetail) + uDetail * (1.3 * sin(p.y * 23.0 - p.x * 5.0 + 9.0 * g0.r + 3.0 * sin(p.x * 0.9)) * near + 2.2 * edge);
        float grain = step(0.988, spot(floor(p.xy * 110.0) + float(i) * 17.0)) * smoothstep(13.0, 2.5, t) * uDetail;
        vec3 air = w.haze + w.cool * 0.25; air = mix(vec3(dot(air, vec3(0.34))), air, 0.5);      // (the sky's light on the shaded side: half its colour, so sand under a green sky is still sand)
        c = mix(vec3(1.0, 0.80, 0.62), w.warm, 0.22) * (0.92 + 0.16 * g0.b + 0.07 * comb) * (mix(w.warm, vec3(1.0, 0.72, 0.46), 0.50) * lit.r * 1.25 + air * lit.g * 0.46 + mix(w.cool, vec3(0.6, 0.7, 1.0), 0.35) * lit.b * 0.62);      // (more of the side light, so a dune away from the galaxy still has a lit flank and a shaded one)
        c += mix(w.warm, vec3(1.0), 0.5) * grain * lit.r * 0.5;
    }
    if (landKind == 2 || landKind == 3) c *= mix(landKind == 2 ? vec3(0.88, 0.84, 0.90) : vec3(0.74, 0.72, 0.80), mix(vec3(1.0), mix(w.cool, w.warm, 0.4), 0.35) * 1.1, snow);
    if (landKind == 2 && uDetail > 0.0) {
        // (Dec 21, 2026: the owner, the spikes "look like they are just floating", "more 3 dimensional".) Rock, not card: beds
        // of stone across each needle and flutes down it, the galaxy's light wrapping round its edges from behind, and a dark
        // wet foot where the water laps it.
        vec3 g0 = textureLod(uGround, vec2(p.x * 0.21, p.y * 0.11) + float(i) * 0.37, max(log2(t / uRes.y * 300.0), 0.0)).rgb;
        float beds = sin(p.y * 7.0 + 6.0 * g0.b + 0.8 * sin(p.x * 3.0)), flutes = sin(p.x * 13.0 + 2.5 * sin(p.y * 0.9) + 5.0 * g0.r);
        c *= 1.0 + uDetail * (near * (0.20 * beds + 0.16 * flutes) + 0.9 * (g0.b - 0.5));
        float sideA = textureLod(uRangeShape, at + vec2(3.0 * pad / 4096.0, 0.0), lod).r, sideB = textureLod(uRangeShape, at - vec2(3.0 * pad / 4096.0, 0.0), lod).r;
        float rim = clamp((form.r - min(sideA, sideB)) * 1.6, 0.0, 1.0), round0 = clamp((sideB - sideA) * 2.0, -1.0, 1.0);
        c *= 1.0 + 0.30 * uDetail * round0 * (h.x < 0.5 ? -1.0 : 1.0);      // one flank in light, the other in shade
        c += uDetail * mix(w.warm, vec3(1.0), 0.25) * rim * (0.30 + 0.25 * near);
        float wetFoot = smoothstep(0.55, 0.0, p.y); c *= 1.0 - 0.55 * wetFoot; c += w.haze * 0.5 * wetFoot * rim;
    }
    if (landKind == 4) {
        // Quartz: each its own colour, deep where it is dark, clear where the light comes through.
        float own = clamp((form.g - 0.4) / 0.6, 0.0, 1.0), all = dot(lit, vec3(0.50, 0.42, 0.40)); vec3 tint = mix(turnHue(w.cool, (own - 0.36) * 0.13), mix(w.fire, w.warm, 0.4), smoothstep(0.80, 0.84, own)); tint /= max(max(tint.r, tint.g), max(tint.b, 0.25)); tint = mix(vec3(dot(tint, vec3(0.3, 0.5, 0.2))), tint, 0.80);
        vec3 gem = pow(max(tint, 0.02), vec3(1.7 - 1.5 * clamp(all, 0.0, 1.0))) * (all * 1.25 + 0.03) + mix(tint, vec3(1.0), 0.7) * lit.r * lit.r * 0.55 * mix(w.warm, vec3(1.0), 0.5);
        // (Dec 21, 2026: more to see in the crystals) growth lines and veils inside each, and its edges catching the light.
        float veil = sin(p.y * 31.0 + own * 60.0 + 3.0 * sin(p.x * 4.0 + own * 20.0)) * sin(p.x * 17.0 - p.y * 6.0 + own * 40.0);
        gem = gem * (1.0 + uDetail * 0.20 * veil * near) + mix(tint, vec3(1.0), 0.75) * mix(w.warm, vec3(1.0), 0.5) * edge * (0.20 + 0.55 * lit.r);
        c = mix(c, gem, smoothstep(0.20, 0.36, form.g));
    }
    // Where it meets the ground it is darker: little of the sky's light reaches the foot of a slope.
    // (Dec 21, 2026, night: a near dune's dark foot against the lit sand made it a sheet of paper standing on the floor; sand at a dune's foot is lit by the sand round it.)
    if (landKind != 2) c *= 1.0 - uLandContact * (landKind == 1 && i >= 2 ? 0.10 : 0.45) * exp(-p.y * (i >= 2 ? 3.0 : i == 1 ? 1.1 : 0.4));
    // Air: more of it the farther back, and mist that lies in the valleys and drifts.
    float sx = rd.x / max(rd.z, 0.05) * LENS; vec3 haze = w.haze * 1.05 + w.warm * 0.20 * exp(-sx * sx * 4.5) * uSun;      // (Dec 21, 2026: little of the galaxy's glow in it, and never so much air that the land looks see-through against the light)
    float puff = textureLod(uGround, vec2(p.x / wide * 1.3 + uDrift * 0.0035 + float(i) * 0.3, v * 0.35 - uDrift * 0.0015), 4.0).b, low = exp(-max(v - 0.10 * (puff - 0.35), 0.0) * (i >= 2 ? 26.0 : 13.0));
    c = mix(c, haze, clamp((1.0 - exp(-(t + form.b * wide * 0.35) * 0.0052) + low * (i >= 2 ? 0.35 : 0.50)) * uMist * skyNow.w, 0.0, i == 0 ? 0.85 : i == 1 ? 0.55 : 0.40));
    // Its foot melts into the ground, and the close ones leave the way to the door free.
    // Solid all the way down: only an uneven line where it meets the ground (it used to fade out over up to a quarter of its height).
    // (Dec 22, 2026, the owner: the land is "still transparent" near the opening, and the dunes don't sit right on the ground.) The foot
    // used to fade out over a share of the land's height: up to a metre, higher than the camera's eye, so the ground far behind it,
    // with its rings of light, showed through. Now it fades over a hand's height, in metres, well under the eye: all that shows
    // through is the ground right at its foot. The line is uneven, and nowhere solid at the ground itself.
    float footM = i == 0 ? 0.5 : landKind == 1 ? 0.16 : 0.10;
    footM = min(footM, 0.02 * t);      // (and never a wide band on the screen, however near it is)
    float foot = landKind == 2 ? smoothstep(0.0, 0.025, v) : smoothstep(0.0, footM, p.y - 0.7 * footM * puff - (landKind == 1 ? 1.0 : 0.7) * footM * (0.5 + 0.5 * sin(p.x * 1.3 + float(i) * 2.0 + landSeed * 30.0)) * (0.5 + 0.5 * sin(p.x * 3.1 + 1.7)));
    return vec4(c, smoothstep(0.2, 0.7, form.r) * foot * thin);
}


// The water's small waves, and the rings that run out from the door on the beat: which way it faces there. far: how far off.
vec3 waterAt(vec3 p, float far) {
    float away = length(p.xz), damp = 1.0 / (1.0 + 0.09 * far), d = away - uPulse.x;
    vec2 tip = 0.020 * vec2(sin(p.x * 3.1 + p.z * 1.7 + uLandAt * 1.9) + sin(p.x * 7.3 - p.z * 4.1 - uLandAt * 2.7), sin(p.z * 4.3 - p.x * 2.2 + uLandAt * 2.3) + sin(p.z * 8.9 + p.x * 5.2 + uLandAt * 3.1)) * (0.45 + 0.9 * uLevels.y * uLandMoves);
    tip += p.xz / max(away, 0.2) * 0.16 * uLandMoves * uPulse.y * sin(d * 5.0) * exp(-d * d * 0.5);
    // (Dec 22, 2026, the owner: "water splashing/moving in that scene".) A long slow swell under the small waves; and drops fall
    // into it here and there, each sending its rings out. Both run on the mids' clock, so the water is livelier the fuller the music.
    tip += uWaterMoves * 0.030 * vec2(sin(p.x * 0.7 + p.z * 0.45 + uLandAt * 0.9), sin(p.z * 0.9 - p.x * 0.3 + uLandAt * 0.7));
    vec2 cell = floor(p.xz / 2.6), in0 = p.xz - (cell + 0.5) * 2.6; float h1 = spot(cell + 7.0), h2 = spot(cell + 19.0), age = fract(uLandAt * 0.25 + h1);
    vec2 o = in0 - (vec2(h2, fract(h1 * 7.3)) - 0.5) * 0.9; float dd = length(o) - age * 1.25;
    tip += uWaterMoves * o / max(length(o), 0.05) * 0.20 * sin(dd * 16.0) * exp(-dd * dd * 9.0) * (1.0 - age) * (1.0 - age) * smoothstep(0.0, 0.08, age);
    return normalize(vec3(tip.x * damp, 1.0, tip.y * damp));
}


float eased(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
// The ride's middle line: swoops, dips and climbs, its own in each world, straight at both ends.
// (demo.js doorMiddle is the same line: the camera and the star follow it.)
vec2 middle(float z, float id) {
    float k = eased(0.0, 10.0, z) * eased(uLong, uLong - 12.0, z), ph = uRidePhase;
    return vec2(uCurve * (sin(z * 0.23 + ph) + 0.35 * sin(z * 0.41 + ph * 1.7)), uHills * (sin(z * 0.29 + ph * 2.3) + 0.30 * sin(z * 0.50 + ph))) * k + vec2(0.0, 1.08);
}

// The ray this pixel looks along and the world it looks into, as scene_door.glsl works them out (its main and the start of
// its lookAlong), for the look through the pixel's middle: keep the two in step. False where neither the sky nor the land can be
// in view. from, ray: the ray (turned back off the water, where there is water); at: which world; on: 1 if it ends on the land;
// far: how far off that is. eye0, look: the ray before the water turned it back; wetFar: how far off that water is (under 0: none).
bool lookOf(out vec3 from, out vec3 ray, out float at, out int on, out float far, out vec3 eye0, out vec3 look, out float wetFar) {
    float aspect = uRes.x / uRes.y, id = floor(uZoom), z = uCame;
    vec2 q = (vUV - 0.5) * vec2(aspect, 1.0);
    float inside = smoothstep(-5.0, 0.5, z) * smoothstep(uLong, uLong - 5.5, z);
    float lens = mix(mix(LENS, 1.05, inside), 0.92, smoothstep(2.0, 14.0, z) * smoothstep(uLong - 3.0, uLong - 16.0, z)) * uPunch, shift = mix(0.19, 0.0, inside);
    float eye = mix(0.62, 1.15, smoothstep(-9.0, -1.8, z) * smoothstep(uLong, uLong - 5.0, z));
    vec2 sway = uSway * vec2(sin(uTime * 0.31), 0.4 * sin(uTime * 0.23 + 1.0));
    vec3 ro = vec3(0.0, eye, z) + vec3(sway, 0.0);
    if (z > 0.0) ro.xy += middle(z, id) - vec2(0.0, 1.08);
    vec3 rd = mat3(uRight, uUp, uAhead) * normalize(vec3(q + vec2(0.0, shift), lens));
    bool before = uCame < 0.0, beside = before || ro.z < 1.3;
    from = beside ? ro : vec3(ro.xy, ro.z - uLong - uFar); ray = rd; eye0 = from; look = rd; wetFar = -1.0; at = beside ? id : id + 1.0; on = 0; far = 0.0;
    vec4 dealt = dealOf(at); landKind = int(dealt.x); landSeed = dealt.w; skyNow = at > floor(uZoom) + 0.5 ? uSkyB : uSkyA;
    // Only before the door, or out of the passage's far end; and there only where the passage's wall is not in the way.
    if (!(before || (!beside && ro.z > 0.35 * uLong))) return false;
    if (!beside && texelFetch(uRideIn, ivec2(gl_FragCoord.xy), 0).a >= 0.0) return false;
    vec4 found = uLandOn > 0.5 ? texelFetch(uLandIn, ivec2(gl_FragCoord.xy), 0) : vec4(rd.y < -0.0005 ? from.y / -rd.y : -1.0, 0.0, 0.0, 0.0);
    if (uLandOn < 0.5) landKind = 0;
    if (found.w > 0.0) {
        wetFar = found.w;
        vec3 wetAt = from + rd * found.w, m = waterAt(wetAt, found.w);
        ray = reflect(rd, m); ray.y = max(ray.y, 0.004); ray = normalize(ray); from = wetAt + vec3(0.0, 0.002, 0.0);
    }
    on = found.x >= 0.0 ? 1 : 0; far = max(found.w, 0.0) + max(found.x, 0.0);
    return true;
}

void main() {
    vec3 from, ray, eye, look, c = vec3(0.0); float at, far, wetFar, a = 0.0; int on;
    if (uRangesOn < 0.5 || !lookOf(from, ray, at, on, far, eye, look, wetFar)) { fragColor = vec4(0.0); return; }
    bool direct = uDirect > 0.5;
    World w = worldOf(at);
    // The nearer ranges stand in front of what lies beyond them; one behind the land the ray ends on is hidden.
    // (Dec 22, 2026, the owner: the spikes should "look like they are coming out of the water".) Over water this is drawn twice, into
    // two pictures: what the water mirrors (uDirect 0), and what is seen itself, standing in the water, where the ray meets it
    // before it meets the water (uDirect 1). Only the mirror image used to be drawn, so every spike stood on the horizon.
    for (int i = 1; i < 4; i++) {
        float zi = i == 1 ? 25.0 : i == 2 ? 7.0 : -4.5, ti = (zi - eye.z) / max(look.z, 0.02), off;
        bool above = wetFar > 0.0 && ti > 0.0 && ti < wetFar; if (above != direct) continue;
        vec4 r = rangeAt(i, direct ? eye : from, direct ? look : ray, w, at, off);
        if (direct || on == 0 || off < far) { c = c * (1.0 - r.a) + r.rgb * r.a; a = 1.0 - (1.0 - a) * (1.0 - r.a); }
    }
    fragColor = vec4(c, a);
}`;

const DOOR_PAINT = HEAD + `
uniform float uWhat;
uniform sampler2D uCut;
uniform float uStyle;
uniform float uSeed;

float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,int n){float s=0.,a=.5,t=0.;for(int i=0;i<n;i++){s+=a*vn(p);t+=a;a*=.5;p=p*2.03+17.7;}return s/t;}
float box(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
float pan(vec2 p,vec2 c,vec2 b,float arch){ p-=c; float up=arch*(cos(clamp(p.x/b.x,-1.,1.)*3.14159)*.5+.5); return box(p-vec2(0,up*.5*step(0.,p.y)),b+vec2(0,up*.5*step(0.,p.y))); }
float bead(float d,float c,float w){ float x=(d-c)/w; return sqrt(max(1.-x*x,0.)); }
float tri(float x){ return 1.-abs(2.*fract(x)-1.); }
float gem(vec2 q){ float x=abs(q.x); return max(q.y-.34,max(.606*(x-1.)+.795*q.y,.648*(x-1.)-.762*q.y)); }
float facets(vec2 q,out float lead){ float a; if(q.y>0.){ float k=mix(1.,.58,q.y/.34); a=q.x/k*1.5+.5+(q.y>.17?.5:0.); lead=min(abs(q.y),abs(q.y-.17)); } else { a=atan(q.x,q.y+.95)*2.6+.5; lead=abs(q.y); } float t=tri(a); lead=min(lead,(1.-abs(2.*t-1.)>.5?1.:min(t,1.-t))*.22); return t; }
// x: height in metres, y: metal, z: glass
// The designs. One height for each place of the field inside the door's border; m, g: set where it is metal or glass.
float design(vec2 p,float r,float an,inout float m,inout float g){
 float s=uSeed,n=h1(vec3(s,3.,1.)),k=h1(vec3(s,7.,2.)); vec2 q=p-vec2(.47,1.50);
 if(uStyle<1.5){ // a fan of rays from the threshold, crossed by arcs
  vec2 f=p-vec2(.47,.12); float a=atan(f.x,f.y),R=length(f),c=9.+2.*floor(n*4.); float ray=tri(a*c/1.5708+.5),arc=tri(R*(5.+4.*k)); float v=.012*pow(ray,.7)*(.45+.55*step(.5,fract(R*(5.+4.*k)*.5)))+.006*smoothstep(.75,1.,arc); if(abs(ray-.06)<.05){ m=1.; v+=.003; } return v; }
 if(uStyle<2.5){ // facets: a net of triangles, each tipped its own way
  vec2 u=p*(7.+5.*n); u=vec2(u.x-u.y*.57735,u.y*1.1547); vec2 i=floor(u),f=u-i; float up=step(1.,f.x+f.y); vec3 b=up>.5?vec3(1.-f.y,1.-f.x,f.x+f.y-1.):vec3(f.x,f.y,1.-f.x-f.y); vec3 w=h3(vec3(i,up+s)); float e=min(b.x,min(b.y,b.z)); if(h1(vec3(i,up+9.+s))>.93) m=1.; return .004+.024*dot(b,w)*smoothstep(0.,.10,e)+.004*smoothstep(0.,.05,e); }
 if(uStyle<3.5){ // water: lines that part round the ring and close again below it
  float side=q.x/(r*r+.02)*.055; float f=(p.x+side*1.1+.035*sin(p.y*(5.+4.*n)+s)+.014*sin(p.y*17.+s*2.))*(13.+6.*k); float t=tri(f); float i=floor(f+.5); if(h1(vec3(i,s,5.))>.82&&t>.80) m=1.; return .013*pow(t,.75)*(.6+.4*h1(vec3(i,s,4.))); }
 if(uStyle<4.5){ // a vault: rings of plates, with rivets
  float R=r*(9.+3.*n),i=floor(R),c=6.+4.*i,o=h1(vec3(i,s,6.)),a=an/6.2831853*c+o*3.,f=min(fract(R),1.-fract(R)),e=min(f,min(fract(a),1.-fract(a))*R/c*6.2831853); float v=.004+.010*smoothstep(0.,.10,e)*(.5+.5*h1(vec3(i,floor(a),s))); vec2 w=vec2(fract(R)-.5,(fract(a)-.5)*R/c*6.2831853); float rv=length(w); v+=.008*sqrt(max(1.-rv*rv/.02,0.)); if(rv<.14||h1(vec3(floor(a),i,s+2.))>.72) m=1.; return v; }
 // leaded glass: every pane its own colour, the lead between them brass
 vec2 u=p*vec2(6.5+3.*n,5.+2.*k),i=floor(u); float a=9.,b=9.; vec2 at0=vec2(0.);
 for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){ vec2 c=i+vec2(x,y); vec2 z=c+.12+.76*h3(vec3(c,s)).xy-u; float d=dot(z,z); if(d<a){ b=a; a=d; at0=c; } else if(d<b) b=d; }
 float e=sqrt(b)-sqrt(a); if(e<.085){ m=1.; return .010*sqrt(max(1.-pow((e-.02)/.07,2.),0.)); } g=.75+.25*h1(vec3(at0,s+8.)); vec3 w=h3(vec3(at0,s+4.))-.5; return .001+.010*dot(w.xy,(u-at0)*.5)+.0008*vn(vec3(p*60.,s)); }
vec3 leaf(vec2 p){ float m=0.,g=0.,h=0.;
 bool carved=uStyle>.5;
 float a=pan(p,vec2(.47,1.455),vec2(.305,.455),.085), b=pan(p,vec2(.47,.505),vec2(.305,.255),0.); if(carved){ a=pan(p,vec2(.47,1.045),vec2(.305,.825),.085*step(.5,h1(vec3(uSeed,1.,1.)))); b=9.; } float d=min(a,b);
 h+=.004*smoothstep(0.,.012,min(min(p.x,.94-p.x),min(p.y,2.12-p.y)));
 h+=.011*bead(d,.018,.013)+.006*bead(d,.039,.006)-.016*smoothstep(.004,-.006,d)+.010*bead(d,-.018,.010)+.005*bead(d,-.037,.005);
 float inl=bead(d,.056,.0035); if(inl>0.){ h+=.0022*inl; m=1.; }
 float stile=min(abs(p.x-.085),abs(p.x-.855)); if(d>.06){ h-=.0016*exp(-pow((p.x<.47?abs(p.x-.098):abs(p.x-.842))/.0016,2.)); }
 if(a<-.045){ vec2 q=p-vec2(.47,1.50); float r=length(q),an=atan(q.y,q.x);
  float fade=smoothstep(-.045,-.070,a)*smoothstep(.232,.262,r);
  if(carved){ if(fade>0.){ float m0=0.,g0=0.; h+=fade*design(p,r,an,m0,g0); if(fade>.6){ m=m0; g=g0; } } }
  else { float ray=tri(an*12./3.14159), ray2=tri(an*12./3.14159+.5); float lng=.5+.5*cos(an*8.);
  h+=fade*(.011*pow(ray,.8)*(1.-.35*lng)+.004*step(.80,ray2)); h+=.004*fade*sin(min(r*95.,60.))*.25; }
  float rg=bead(r,.228,.014); if(rg>0.){ h+=.012*rg; m=1.; h+=.0025*tri(an*30./3.14159)*rg; }
  if(r<.214){ m=0.; g=0.; h-=.006; vec2 k=q/.165-vec2(0.,.16); float gd=gem(k)*.165; h+=.006*bead(gd,.010,.009); if(abs(gd-.010)<.009) m=1.;
   if(gd<0.){ float ld; float t=facets(k,ld); g=1.; h+=.004+.020*t*(k.y>0.?.6:1.)*.5; if(ld<.016){ g=0.; m=1.; h+=.004; } }
   else if(gd>.019){ float s=tri(an*18./3.14159); h+=.004*s*smoothstep(.019,.05,gd); } } }
 if(b<-.045){ vec2 q=abs(p-vec2(.47,.505))/vec2(.255,.205); float L=q.x+q.y; float st=min(1.-L,.0)+1.; h+=.016*smoothstep(1.02,.0,L)+.004*bead(L,.98,.05)+.004*bead(L,.60,.04); if(L>1.04){ vec2 c=abs(p-vec2(.47,.505))-vec2(.255,.205)*vec2(.70,.70); h+=.007*smoothstep(.06,.0,length(c))+.003*tri(atan(c.y,c.x)*4./3.14159)*smoothstep(.07,.03,length(c)); } if(L<.13){ m=1.; h+=.008*sqrt(1.-L/.13); } }
 // carved band across the lock rail
 if(!carved&&p.x>.165&&p.x<.775&&abs(p.y-.875)<.052){ vec2 q=p-vec2(.47,.875); float e=.052-abs(q.y); float x=q.x*13.; h+=.006*smoothstep(0.,.006,e)*(.35+.65*pow(tri(x+.5*sign(q.y)*tri(q.y*9.)),.7))*smoothstep(.052,.040,abs(q.y)); }
 // kick plate, hinges, lock plate
 float kp=box(p-vec2(.47,.095),vec2(.435,.070)); if(kp<0.){ m=1.; h=.006+.002*smoothstep(0.,-.006,kp)-.0012*bead(kp,-.016,.003); vec2 c=vec2(abs(p.x-.47)-.415,abs(p.y-.095)-.050); float sc=length(c); h+=.003*sqrt(max(1.-sc*sc/.00006,0.)); }
 for(int i=0;i<3;i++){ float y=i==0?1.86:i==1?1.10:.30; vec2 q=p-vec2(0.,y); float w=.030*(1.-.35*smoothstep(0.,.09,q.x))+.012*exp(-pow((q.x-.098)/.013,2.)); float hd=max(abs(q.y)-w*smoothstep(.142,.100,q.x),q.x-.142); if(hd<0.){ m=1.; h=.007+.003*smoothstep(0.,-.006,hd); for(int k=0;k<3;k++){ float sc=length(q-vec2(.025+.036*float(k),0.)); h+=.004*sqrt(max(1.-sc*sc/.00007,0.)); } } }
 vec2 l=p-vec2(.857,1.04); float lp=box(l,vec2(.024,.115)); lp=min(lp,length(vec2(l.x,abs(l.y)-.125))-.030); if(lp<0.){ m=1.; h=.006+.003*smoothstep(0.,-.005,lp)-.0015*bead(lp,-.010,.0025); float r=length(l); h+=.006*bead(r,.030,.008); vec2 kh=l-vec2(0.,-.075); if(min(length(kh)-.0075,box(kh-vec2(0.,-.011),vec2(.0035,.011)))<0.){ h-=.02; m=0.; } float sc=length(vec2(l.x,abs(l.y)-.130)); h+=.003*sqrt(max(1.-sc*sc/.00006,0.)); }
 return vec3(h,m,g); }
vec3 frame(vec2 p){ float m=0.,g=0.,h=0.; float x=p.x-.47;
 if(p.y>2.29){ float y=p.y-2.29; h=.010*smoothstep(.0,.012,y)+.012*bead(y,.026,.012)+.008*bead(y,.052,.010); float de=tri(p.x*24.); h+=.006*smoothstep(.35,.45,de)*step(y,.016); if(abs(y-.0395)<.003) m=1.; }
 else if(p.y>2.12&&x>0.){ vec2 q=p-vec2(.555,2.205); float e=.085-max(abs(q.x),abs(q.y)),r=length(q),an=atan(q.y,q.x); h=.008*smoothstep(0.,.008,e)-.006*smoothstep(.014,.020,e)+.008*bead(r,.062,.007); if(r<.055){ h+=.010*pow(tri(an*4./3.14159),.6)*smoothstep(.056,.044,r)*smoothstep(.010,.022,r); } if(r<.016){ m=1.; h+=.012*sqrt(1.-r*r/.000256); } }
 else if(p.y>2.12){ float y=p.y-2.205; float e=.085-abs(y); h=.006*smoothstep(0.,.008,e)-.004*smoothstep(.016,.022,e); if(p.x<.105){ float k=box(vec2(p.x,y),vec2(.078+.14*(y+.085)*.35,.085)); h=.016*smoothstep(0.,-.008,k); vec2 q=vec2(p.x,y-.012)/.052; float gd=gem(q)*.052; if(abs(gd-.004)<.005){ m=1.; h+=.006; } if(gd<0.){ float ld; float t=facets(q,ld); g=1.; h+=.006*t; } }
  else if(e>.022){ float w=p.x*9.; float v=y/.060; float wave=.45*sin(w*6.2832); float dd=abs(v-wave); h+=.007*smoothstep(.42,.0,dd)+.006*smoothstep(.34,.0,length(vec2(fract(w+.25)-.5,(v+(fract(w*.5+.125)<.5?-.48:.48))*.7))); } if(abs(e-.019)<.0025) m=1.; }
 else if(p.y<.24&&x>-.01){ vec2 q=p-vec2(.5625,.12); float e=min(.0925-abs(q.x),.12-abs(q.y)); h=.010*smoothstep(0.,.010,e)-.007*smoothstep(.022,.028,e)+.010*smoothstep(.034,.062,e); }
 else { float e=min(x,.17-x); h=.006*smoothstep(0.,.006,e); float y0=smoothstep(.30,.315,p.y)*smoothstep(2.06,2.045,p.y); float k=x-.085; if(abs(k)<.058){ float f=fract(k/.029+.5)-.5; float end0=min(p.y-.31,2.05-p.y); float w=.40*sqrt(clamp(1.-pow(max(.012-end0,0.)/.012,2.),0.,1.)); h-=.009*y0*sqrt(max(1.-f*f/(w*w+1e-4),0.)); } if(abs(p.y-.272)<.008||abs(p.y-2.088)<.008){ m=1.; h+=.004; } }
 return vec3(h,m,g); }
bool left; vec2 at(vec2 u){ left=u.x<.5; return left?vec2(u.x*2.*.94,u.y*2.12):vec2((u.x*2.-1.)*.72,u.y*2.56); }
bool across(vec2 p){ if(left) return (p.x>.098&&p.x<.842)&&(p.y>1.97||(p.y<1.0&&p.y>.76)||p.y<.25)||false; return p.y>2.12&&p.x<.47||p.y>2.29; }
vec3 shape(vec2 p){ vec3 s=left?leaf(p):frame(p); if(s.y<.5&&s.z<.5){ vec2 q=across(p)?p.yx+vec2(3.1,1.7):p+(left?0.:7.); float w=fbm(vec3(q*vec2(3.,.6),2.),3); s.x+=.00022*fbm(vec3(q.x*170.+w*14.,q.y*6.,1.),4); } else if(s.y>.5) s.x+=.0004*fbm(vec3(p*90.,4.),4); return s; }

// The carving as already worked out, at p (in the same half of the picture).
vec3 cut(vec2 p){ vec2 u=left?vec2(clamp(p.x/.94,.0006,.9994)*.5,p.y/2.12):vec2(clamp(p.x/.72,.0006,.9994)*.5+.5,p.y/2.56); return textureLod(uCut,clamp(u,.0005,.9995),0.).xyz; }
void main(){ vec2 u=vUV; vec2 p=at(u); bool lf=left;
 if(uWhat<.5){ fragColor=vec4(shape(p),1.); return; }
 vec2 size=lf?vec2(.94,2.12):vec2(.72,2.56); vec2 e=size/vec2(uRes.x*.5,uRes.y); vec3 s=cut(p);
 if(uWhat<1.5){ vec2 n=vec2(cut(p-vec2(e.x,0)).x-cut(p+vec2(e.x,0)).x,cut(p-vec2(0,e.y)).x-cut(p+vec2(0,e.y)).x)/(2.*e); n/=sqrt(1.+dot(n,n));
 vec2 q=across(p)?p.yx+vec2(3.1,1.7):p+(lf?0.:7.); float w=fbm(vec3(q*vec2(3.2,.7),5.),4);
 vec2 kn=vec2(fract(q.x*3.1)-.5,(fract(q.y*1.3+.37*floor(q.x*3.1))-.5)*2.2); float kr=length(kn*vec2(1.,1.4)); float kk=step(.72,h1(vec3(floor(q.x*3.1),floor(q.y*1.3+.37*floor(q.x*3.1)),2.)));
 float rr=q.x*24.+w*15.+kk*2.6*exp(-kr*kr*22.); float ring=.5+.5*sin(rr*3.2); ring=pow(ring,1.7); float fib=fbm(vec3(q.x*230.+w*22.,q.y*6.,3.),4); float pore=smoothstep(.66,.80,vn(vec3(q.x*620.,q.y*26.,9.)))*(.4+.6*ring);
 float t=.36+.24*ring*(.6+.8*fib)+.20*(fib-.4)+.16*(w-.5); t*=1.-.38*pore; t*=1.-.65*kk*exp(-kr*kr*130.);
 float hb=0.; for(int i=0;i<8;i++){ float a=float(i)*.7854; hb+=cut(p+vec2(cos(a),sin(a))*.006).x/8.; } float wear=clamp((s.x-hb)*180.,-1.,1.); t+=.20*max(wear,0.)-.16*max(-wear,0.);
 if(s.y>.5) t=.55+.25*fbm(vec3(p*40.,7.),4)+.25*max(wear,0.)-.3*max(-wear,0.); fragColor=vec4(n*.5+.5,clamp(t,0.,1.),1.);
  // Each pane of leaded glass has its own lightness, which the scene turns into its own colour.
  if(s.z>.5&&uStyle>4.5) fragColor.b=clamp(s.z*4.-3.,0.,1.);
 } else { float a=0.; for(int k=0;k<3;k++){ float r=k==0?.006:k==1?.014:.030; for(int i=0;i<10;i++){ float an=(float(i)+.33*float(k))*.62832; vec2 q=p+vec2(cos(an),sin(an))*r; a+=clamp((cut(q).x-s.x)/r*1.5,0.,1.)/30.; } } fragColor=vec4(s.y,pow(1.-a,1.6),s.z,1.); } }`;

const DOOR = HEAD + `
uniform sampler2D uClouds;      // R: the sun's light in them, G: the sky's, B: how solid. Top half: near banks; bottom half: far
uniform sampler2D uGalaxy;      // four galaxies, two by two. R: gas, G: fire, B: stars
uniform sampler2D uGround;      // R, G: which way it faces, B: lightness
uniform sampler2D uDoor;        // left half: the door's carved front; right half: the right half of its frame. R, G: which way it faces, B: the wood's lightness
uniform sampler2D uDoorLit;     // the same places as rendered in Blender, each light by itself (door_leaf.py). R: a lamp high on the left, G: one on the right, B: the sky
uniform float uDoorsOn;         // 1: those are here; 0: the door is lit from its carving alone
uniform sampler2D uFit;         // the same places. R: brass, G: how open to the light, B: glass
uniform float uCame;            // how far down this world the camera is, in metres: under 0 before its door (worked out in demo.js doorWay)
uniform vec3 uRight;            // which way the camera is turned: its right, its up and straight ahead
uniform vec3 uUp;
uniform vec3 uAhead;
uniform float uCurve;           // how far the passage swings to the sides, in metres
uniform float uHills;           // and up and down
uniform vec3 uLevels;           // bass, mids, treble, smoothed
uniform float uBeatRing;        // the rings of light that run out over the ground on the beat
uniform vec4 uRings;            // how far each of the last four beats' rings has run from the door, in metres
uniform vec4 uRingLife;         // and how much light each still has (0: none)
uniform float uVeins;           // how much of that light runs into the cracks of the ground
uniform float uVeinSize;        // how far apart those cracks are, in metres
uniform float uLandAt;          // how far the land's own movement has come, moved on by the music
uniform vec2 uPulse;            // the beat's wave over the land: how far from the door it has run, in metres, and how strong it still is
uniform float uLandMoves;       // how strongly the music moves the land
uniform float uWaterMoves;      // how much the water moves by itself: its swell, and the drops that fall into it
uniform sampler2D uRideIn;      // the passage (scene_door_ride.glsl)
uniform sampler2D uRangeLight;  // what stands on this world's land, rendered in Blender (door_land_0.js to door_land_4.js): R the galaxy's light on it, G the sky's, B a moon's
uniform sampler2D uRangeShape;  // and R how solid, G what it is made of (snow, ledges, or each crystal's own colour), B how far back
uniform sampler2D uRangeGround; // and the ground there, 6 metres across: R, G which way it leans, B how bright; under half stone, over it snow
uniform float uRangesOn;        // 1 when those have loaded; until then the land is worked out
uniform float uShadows;         // how dark the shadows are that dunes and crystals throw on the ground (0: none)
uniform float uBounce;          // how much of the music's lift the land and clouds take (the owner, Dec 21, 2026: they bounced too much)
uniform float uLandSway;        // how far the land sways instead
uniform float uCloudDepth;      // how strongly the clouds are shaded as solid shapes
uniform float uCloudRoll;       // how much the cloud banks roll and change shape
uniform float uGroundLights;    // how uneven and varied the lights on the ground are
uniform float uDoorFinish;      // how much fine grain, lacquer and edge light the door has
uniform float uLandDepth;       // how much depth there is inside each picture of the land
uniform float uLandContact;     // how dark the land is where it meets the ground
uniform float uFog;             // the fog that lies over the foreground
uniform float uPlanetAir;       // how much of the sky's air lies over the planets
uniform float uDetail;          // how much fine detail is drawn into them: ripples, grain, edges, veils
uniform sampler2D uLandIn;      // where each pixel's ray meets the land (scene_door_land.glsl)
uniform float uLandOn;          // 0: no land could be traced; the ground is flat
uniform sampler2D uSkyIn;       // the sky along each pixel's ray (scene_door_sky.glsl)
uniform float uSkyOn;           // 0: that could not be drawn; the sky is plain night
uniform sampler2D uCardsIn;     // what stands on the land, over each pixel (scene_door_cards.glsl)
uniform sampler2D uCardsOverIn; // and, over water, what stands in it as seen itself, not in the water's mirror
uniform float uCardsOverOn;     // 1 when that was drawn
uniform float uAurora;          // curtains of light in some skies
uniform float uDoorStyle;       // which design this world's door is (door_paint.glsl)
uniform float uPicDoor;         // how much of the loaded picture is in the open doorway
uniform float uPunch;           // the beat opens the view by this much: under 1, wider
uniform float uRingPush;        // how far that wave pushes the gas
uniform float uRing;            // a wave through the galaxy: how far out it has come
uniform float uComets;
uniform float uEvents;          // how strongly each sky's own event shows
uniform float uGemOn;           // 1: the crystal is set in the door's ring; 0: it is hidden, and cut glass stands there
uniform float uGemSize;         // the crystal's size there, in metres
uniform float uPhotoDim;         // how much of the photo is behind the crystal in its picture
uniform float uDoorGlass;       // the light in the door's glass
uniform float uBrass;           // the shine of its brass
uniform float uTime;
uniform float uZoom;            // how far the camera has come: 1 for each world
uniform float uSpin;            // the galaxy's turn, in turns
uniform float uSway;            // how far the camera drifts, in metres
uniform float uDrift;           // how far the wind has blown, in metres
uniform float uSwirl;           // how far the galaxy's middle winds and unwinds against its rim, in radians
uniform float uFar;             // how far off the door is when a world begins, in metres
uniform float uLong;            // the passage's length, in metres
uniform float uAjar;            // how far open the door stands when far off, in degrees
uniform float uOpenFrom;        // it starts to swing open this far off, in metres
uniform float uOpenBy;          // and is wide open by here
uniform vec4 uDealA, uDealB, uDealC;       // this world, the next and the one after, as they were dealt (demo.js doorDeal): its land, its sky, how far round the colour circle it is turned, its own number from 0 to 1
uniform vec4 uSkyA, uSkyB;        // this world's sky and the next one's: how big its galaxy is, how far to the side, how far up, how misty the land
uniform sampler2D uPlanets;      // four planets, two by two (tools/blender/door_planets.py). R: the light on them, as a square root; G: dark to pale; B: how solid
uniform float uDoorStain;        // which of eight finishes the door in view has
uniform float uLooks;           // how many looks a pixel on the door's edge gets, 1 to 4 (two: corner to corner)
uniform sampler2D uFrontIn;      // what stands on this side of the door (scene_door_front.glsl): its colour, already weighed, and how much it hides
uniform float uRidePhase;       // where on its line this world's ride begins: each has its own swoops
uniform float uPalette;         // how much of the DJ's palette is in the colours
uniform float uPictureShow;     // how much of the picture is in the galaxy's gas
uniform float uSun;             // the light behind the door
uniform float uGas;             // the galaxy's gas
uniform float uFire;            // the fire along its arms
uniform float uStars;
uniform float uCloudLight;
uniform float uFan;             // the light the door throws across the ground
uniform float uRough;           // how strongly the ground's craters show
uniform float uMist;            // the mist along the horizon
uniform float uTurn;            // the crystal's turn: the star's rays turn with it
uniform float uStarSize;        // the star that leads the way: its size, in metres
uniform vec3 uStar;             // where it is, in metres (its path is worked out once a frame, in demo.js starPath)
uniform vec3 uStarWas;          // and where it was one and two metres of the camera's way ago: the sparks lie on that curve
uniform vec3 uStarWas2;
uniform float uStarAt;          // how far that swing has come, 0 to two pi, moved on by the music
uniform float uStarRays;        // its rays
uniform float uStarLight;       // the light it throws on what it passes
uniform float uStarTrail;       // the sparks behind it
uniform vec3 uColor0;           // the palette, dark to bright
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

const float HALF_WIDE = 0.47, TALL = 2.12, CASE = 0.17, DEEP = 0.10, LEAF = 0.932, THICK = 0.022;
const float LENS = 2.2;         // the lens when a world begins: picture heights at one metre
const float GALAXY_UP = 0.172;  // how high the galaxy's middle stands, as a slope

// Set once for each pixel in main: where the star is, as seen in the world being drawn, its colour and the light
// it throws; how far the door has formed out of it; how far off the nearest solid thing is.
vec3 starIn = vec3(0.0), starTint = vec3(1.0);
// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here.
// (Dec 31, 2026) Both lookups name their level (textureLod, level 0: the picture as it was drawn behind the crystal, so it
// comes off exactly). Written as texture(), which works its level out from the neighbouring pixels, they made the Windows
// graphics driver run both sides of every "if" around them: every pixel of the picture paid for the door, its sixteen looks
// at the crystal and the ground, whether it showed them or not. Measured on a laptop chip at 1920 x 1080: this shader took
// 68 ms a frame before the door and 51 ms in the passage; with this and doorNear() below, 41 and 27. Never use texture(),
// dFdx(), dFdy() or fwidth() in this file.
vec4 crystalOnly(vec2 uv) {
    vec4 c = textureLod(uCrystal, uv, 0.0);
    return vec4(max(c.rgb - textureLod(uPicture, uv, 0.0).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}

float starPower = 0.0, stands = 1.0, solidAt = 1e9, inGem = 0.0;   // inGem: how much of the star is inside the crystal in the door
vec3 starOn(vec3 at, vec3 n) {
    vec3 l = starIn - at; float far = dot(l, l);
    return starTint * starPower * uStarLight * max(dot(n, l) / sqrt(far + 1e-4) * 0.8 + 0.2, 0.0) / (0.35 + far);
}

vec3 turnHue(vec3 c, float t) {
    float an = t * 6.2831853, co = cos(an), si = sin(an);
    vec3 k = vec3(0.57735);
    return max(c * co + cross(k, c) * si + k * dot(k, c) * (1.0 - co), 0.0);
}

// One world's colours: the night, its haze, its warm light, its fire, its cool gas.
struct World { vec3 night, haze, warm, fire, cool; };
vec4 dealOf(float id) { float k = id - floor(uZoom); return k < 0.5 ? uDealA : k < 1.5 ? uDealB : uDealC; }
World worldOf(float id) {
    vec4 dealt = dealOf(id); float t = dealt.z, t1 = t + 0.20 * (fract(dealt.w * 13.7) - 0.5);      // (the cool side leans its own way, so two worlds of one warm colour still differ)
    World w;
    w.night = turnHue(mix(vec3(0.010, 0.036, 0.052), uColor0 * 0.35, uPalette * 0.6), t);
    w.haze = turnHue(mix(vec3(0.050, 0.110, 0.130), uColor1 * 0.22, uPalette * 0.6), t);
    w.warm = turnHue(mix(vec3(1.00, 0.60, 0.26), uColor3, uPalette), t);
    w.fire = turnHue(mix(vec3(1.00, 0.36, 0.08), uColor2, uPalette), t);
    w.cool = turnHue(mix(vec3(0.26, 0.56, 0.62), uColor1 * 1.3, uPalette), t1);
    return w;
}

// How far open the door is, in radians, with the camera this far in front of it.
float swingAt(float off) { return radians(mix(106.0, uAjar, smoothstep(uOpenBy, uOpenFrom, off))); }

// Where a ray meets a box (a and b: its corners); -1 if it misses. n: the side it meets.
float boxAt(vec3 ro, vec3 rd, vec3 a, vec3 b, out vec3 n) {
    vec3 inv = 1.0 / (rd + vec3(1e-6)), m = (0.5 * (a + b) - ro) * inv, k = abs(inv) * 0.5 * (b - a);
    vec3 t1 = m - k, t2 = m + k;
    float near = max(max(t1.x, t1.y), t1.z), far = min(min(t2.x, t2.y), t2.z);
    n = -sign(rd) * step(t1.yzx, t1.xyz) * step(t1.zxy, t1.xyz);
    return near > far || near < 0.0 ? -1.0 : near;
}

// (Dec 31, 2026) Can the ray meet the door at all? A box round everything doorHit knows: the frame with its feet and its
// moulding, the leaf wherever it swings (0.932 long from its hinge at x -0.466, so never beyond x -1.40 or z +-0.94), the knob
// on it, and the doorway itself, with a centimetre to spare. Most of the picture is nowhere near the door, and doorHit is
// asked up to six times for every pixel (four of them to find the door's edges), so it asks this first.
bool doorNear(vec3 ro, vec3 rd) {
    vec3 inv = 1.0 / (rd + vec3(1e-6)), a = (vec3(-1.41, -0.01, -0.95) - ro) * inv, b = (vec3(0.725, 2.37, 0.95) - ro) * inv, lo = min(a, b), hi = max(a, b);
    float far = min(min(hi.x, hi.y), hi.z);
    return max(max(lo.x, lo.y), lo.z) <= far && far >= 0.0;
}

// The door in its frame. Returns what the ray meets: 0 nothing, 1 frame, 2 leaf, 3 knob, 4 the open doorway.
// p: where (for the leaf, on the leaf itself); n: the way that side faces, in the world.
int doorHit(vec3 ro, vec3 rd, float swing, out float t, out vec3 p, out vec3 n) {
    int what = 0; t = 1e9; p = vec3(0.0); n = vec3(0.0, 0.0, -1.0);
    vec3 m;
    if (!doorNear(ro, rd)) return 0;
    for (int i = 0; i < 7; i++) {
        // The two posts, their feet, the beam, the moulding along its top and the diamond's block in its middle.
        float sd = i == 0 || i == 2 ? -1.0 : 1.0;
        vec3 lo, hi;
        if (i < 2) { lo = vec3(HALF_WIDE, 0.0, -DEEP); hi = vec3(HALF_WIDE + CASE, TALL, DEEP); }
        else if (i < 4) { lo = vec3(HALF_WIDE, 0.0, -DEEP - 0.025); hi = vec3(HALF_WIDE + CASE + 0.015, 0.24, DEEP + 0.025); }
        else if (i == 4) { lo = vec3(-HALF_WIDE - CASE, TALL, -DEEP); hi = vec3(HALF_WIDE + CASE, TALL + 0.17, DEEP); }
        else if (i == 5) { lo = vec3(-0.715, TALL + 0.17, -DEEP - 0.065); hi = vec3(0.715, TALL + 0.24, DEEP + 0.065); }
        else { lo = vec3(-0.088, TALL, -DEEP - 0.03); hi = vec3(0.088, TALL + 0.17, DEEP); }
        if (i < 4 && sd < 0.0) { float x = lo.x; lo.x = -hi.x; hi.x = -x; }
        float s = boxAt(ro, rd, lo, hi, m);
        if (s > 0.0 && s < t) { t = s; n = m; p = ro + rd * s; what = 1; }
    }
    // The leaf, in its own space: x from the hinge to the free edge.
    float co = cos(swing), si = sin(swing);
    vec3 o = ro - vec3(-HALF_WIDE + 0.004, 0.0, 0.0);
    vec3 lo = vec3(o.x * co + o.z * si, o.y, -o.x * si + o.z * co), ld = vec3(rd.x * co + rd.z * si, rd.y, -rd.x * si + rd.z * co);
    float s = boxAt(lo, ld, vec3(0.0, 0.008, -THICK), vec3(LEAF, TALL - 0.006, THICK), m);
    if (s > 0.0 && s < t) { t = s; p = lo + ld * s; n = vec3(m.x * co - m.z * si, m.y, m.x * si + m.z * co); what = 2; }
    vec3 q = lo - vec3(LEAF - 0.075, 1.04, -THICK - 0.05);
    float b = dot(q, ld), c = dot(q, q) - 0.036 * 0.036, h = b * b - c;
    if (h > 0.0 && -b - sqrt(h) > 0.0 && -b - sqrt(h) < t) { t = -b - sqrt(h); m = (q + ld * t) / 0.036; p = lo + ld * t; n = vec3(m.x * co - m.z * si, m.y, m.x * si + m.z * co); what = 3; }
    // Nothing solid: does the ray pass through the doorway?
    if (what == 0 && rd.z > 0.0 && ro.z < 0.0) {
        vec3 e = ro - rd * (ro.z / rd.z);
        if (abs(e.x) < HALF_WIDE && e.y > 0.0 && e.y < TALL) { what = 4; t = -ro.z / rd.z; p = e; }
    }
    return what;
}

// The light through the open doorway at a place on the ground in front of it, the open leaf in its way.
float fanAt(vec3 g, float swing) {
    vec3 l = vec3(0.30, 2.5, 3.2), d = l - g;
    vec2 at = (g + d * (-g.z / d.z)).xy;
    float soft = 0.02 + 0.035 * abs(g.z);
    float through = smoothstep(HALF_WIDE + soft, HALF_WIDE - soft, abs(at.x)) * smoothstep(TALL + soft, TALL - soft, at.y);
    vec2 e = vec2(cos(swing), sin(swing)), o = g.xz - vec2(-HALF_WIDE, 0.0);
    float det = d.x * e.y - d.z * e.x;
    det = abs(det) < 1e-4 ? 1e-4 : det;
    float along = (d.x * o.y - d.z * o.x) / det, k = (e.x * o.y - e.y * o.x) / det;
    float stopped = k > 0.0 && k < 1.0 ? smoothstep(LEAF + soft, LEAF - soft, along) * smoothstep(-2.0 * soft - 0.03, -soft, along) : 0.0;
    return through * (1.0 - stopped);
}

// The land. Five kinds take turns; each world's number lays its own out afresh.
vec4 skyNow = vec4(1.0, 0.0, 0.0, 1.0);
int landKind = 0; float landSeed = 0.0, shardEdge = 9.0;      // shardEdge: how near the crystal's next face is, in metres
float spot(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33 + landSeed); return fract((q.x + q.y) * q.z); }
float rolling(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(spot(i), spot(i + vec2(1.0, 0.0)), f.x), mix(spot(i + vec2(0.0, 1.0)), spot(i + 1.0), f.x), f.y); }
float levelOf(float h) { return h < 0.34 ? uLevels.x : h < 0.67 ? uLevels.y : uLevels.z; }
// The beat's wave over the land, running out from the door.
// The beat as light: three thin rings, one behind the other, running out from the door.
// (Dec 21, 2026, the owner: "make the lights on the ground ... more realistic and varied".) No longer three perfect circles:
// each ring wanders in and out as it runs over the ground, is broken into arcs of different strength, has a soft glow
// under its bright line, and every world spaces its rings its own way.
// (Dec 22, 2026, the owner: "make the light rings on the floor look better. maybe a different pattern or closer to the beat".)
// A ring now leaves the door on every beat (it was one for every two or three), and it is no longer only a line: as it
// passes, the cracks in the ground behind it fill with light and die away over a metre and a half.
// Cracks of light: where two cells of the ground meet. far: how far off (far away they run together into an even glow).
float veinsAt(vec2 g, float far) {
    vec2 p = g / max(uVeinSize, 0.05) + landSeed * 17.0, ip = floor(p), fp = p - ip; float f1 = 9.0, f2 = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y)), c = o + vec2(spot(ip + o), spot(ip + o + 31.7)) - fp; float d = dot(c, c);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    return mix(1.0 - smoothstep(0.0, 0.05 + 0.012 * far / max(uVeinSize, 0.05), sqrt(f2) - sqrt(f1)), 0.22, smoothstep(10.0, 28.0, far));
}
// veined: 1 on the ground, 0 on water (plain rings there).
float ringsAt(vec2 g, float far, float veined) {
    float v = uGroundLights, an = atan(g.x, -g.y), cracks = veined * uVeins;
    float d = length(g) + v * (0.55 * (rolling(g * 0.33 + landSeed * 9.0) - 0.5) + 0.22 * sin(an * 3.0 + landSeed * 40.0)), wide = 0.08 + 0.0021 * far * far, k = 0.0;
    float veins = cracks > 0.0 ? veinsAt(g, far) : 0.0;
    for (int i = 0; i < 4; i++) {
        float life = uRingLife[i]; if (life <= 0.0) continue;
        float x = d - uRings[i], line = exp(-x * x / (wide * wide)), arc = mix(1.0, smoothstep(0.25, 0.70, rolling(vec2(an * 2.2 + float(i) * 5.0, length(g) * 0.15 + landSeed * 11.0))) * 1.5, v * 0.85);
        k += life * smoothstep(0.0, 1.5, uRings[i]) * (line * arc * (1.0 - 0.5 * cracks) + cracks * 1.3 * veins * (x < 0.0 ? exp(x / 1.6) : line) + v * 0.10 * exp(-x * x * 0.03));
    }
    return uBeatRing * k;
}
float pulseAt(vec2 g) { float d = length(g) - uPulse.x; return uPulse.y * exp(-d * d * 0.22); }
// The frozen ground, looked up several times along the line of sight, so it stays sharp far off without shimmering. Two
// copies, turned, take turns, so it never shows that it repeats.
vec3 frozenAt(vec2 g, vec2 along, float far, float drop) {
    float across = far / (uRes.y * 1.9), deep = across / max(drop, 0.02), lod = log2(max(max(across, deep / 7.0) * 2048.0 / 6.0, 1.0));
    vec3 a = vec3(0.0), b = vec3(0.0); mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
    float k = landKind == 3 ? 0.0 : landKind == 1 ? 1.0 : smoothstep(0.35, 0.65, rolling(g * 0.16 + 5.0));      // (paving and ripples don't mix with a turned copy)
    // (Dec 21, 2026, night: the sand's ripples lay straight across the view, like corduroy.) They run aslant now, and wander.
    if (landKind == 1) g += 2.4 * (vec2(rolling(g * 0.11 + 3.0), rolling(g * 0.11 + 11.0)) - 0.5);
    for (int i = 0; i < 7; i++) { vec2 p = g + along * deep * (float(i) - 3.0) / 7.0; if (k < 1.0) a += textureLod(uRangeGround, p / 6.0, lod).rgb / 7.0; if (k > 0.0) b += textureLod(uRangeGround, m * p / 7.3, lod).rgb / 7.0; }
    b.rg = (b.rg * 2.0 - 1.0) * m * 0.5 + 0.5;
    return mix(a, b, k);
}
// The land sways a little, further the higher up: slowly, with the mids' clock.
float swayAt(int i, float y) { return uLandSway * 0.05 * y * sin(uLandAt * 0.55 + float(i) * 1.9 + landSeed * 20.0); }
// (What stands on the land, rangeAt, is in scene_door_cards.glsl and, for the far range, scene_door_sky.glsl.)

// How solid the picture at distance i is at a place on it, and (among crystals) which crystal: for the shadow it throws. far: how far that falls.
vec2 rangeSolid(int i, vec3 p, float id, float far) {
    float wide = i == 1 ? 56.0 : i == 2 ? 31.0 : 24.0, tall = i >= 2 ? wide / 6.0 : wide / 4.0;
    if (p.y < 0.0 || p.y > tall * 1.6) return vec2(0.0);
    vec3 h = fract(sin(vec3(1.0, 2.0, 3.0) * 17.3 + landSeed * vec3(61.8, 24.14, 33.03) + float(i) * 5.7) * 431.5);
    float u = (p.x + swayAt(i, p.y)) / wide * (h.x < 0.5 ? -1.0 : 1.0) + 0.5 + (fract(h.z * 7.7) - 0.5) * (i >= 2 && landKind >= 3 ? 0.08 : 0.5); u = 1.0 - abs(1.0 - mod(u, 2.0));
    float a = p.x / wide * 14.0 + id, d = length(p.xz) * 0.8 - uPulse.x;
    vec3 part = 0.5 + 0.5 * sin(vec3(a, a * 1.7 + 2.1, a * 2.9 + 4.2));
    float grow = (0.70 + 0.62 * h.y) * (1.0 + (landKind > 2 ? 0.7 : landKind == 1 ? 0.6 : 1.0) * uLandMoves * uBounce * (dot(part, uLevels * vec3(0.30, 0.22, 0.15)) + 0.15 * uPulse.y * exp(-d * d * 0.05)));
    // (Dec 22, 2026: at the way's edge it now slopes right down to the ground, solid; it used to stop at a third of its height and fade out there.)
    // (Dec 22, 2026, the owner, of the crystals: they "are clipping through each other".) Not the crystals: pressed down like that an
    // upright crystal became a leaning wedge. Their picture has a gap of its own in the middle, which is now kept over the way.
    // (The stone columns the same; their low stubs in the gap are pressed flat in the way itself.)
    if (i >= 2 && landKind == 3) grow *= smoothstep(0.6, 2.2, abs(p.x));
    if (i >= 2 && landKind < 2) grow *= (0.3 + 0.7 * smoothstep(2.2, 5.0, abs(p.x))) * smoothstep(2.2, 3.4, abs(p.x));
    float v = p.y / max(tall * grow, 1e-3); if (v > 0.995) return vec2(0.0);
    vec2 band = i == 1 ? vec2(h.z < 0.5 ? 1792.0 : 1024.0, 768.0) : vec2((h.z < 0.5) == (i == 2) ? 512.0 : 0.0, 512.0);
    float lod = 2.0 + 0.22 * far, pad = exp2(lod);
    vec3 form = textureLod(uRangeShape, vec2(u, (band.x + clamp(v * band.y, pad, band.y - pad)) / 4096.0), lod).rgb;
    return vec2(form.r, form.g);
}

// (The sky, skyOf, is in scene_door_sky.glsl: Dec 22, 2026. With the sky and the land's pictures in it this shader took 68 to
// 97 seconds to build the first time; without them, about 14.)

// The door's wood, brass and glass, under a cool lamp on this side and the next world's light on the other.
// tex, fit: the two pictures there; stain: which world's door it is (each has its own stain).
// lit: the rendered light there (negative: none); flat0: the way the whole leaf or frame faces.
vec3 doorOf(vec3 tex, vec3 fit, vec3 lit3, vec3 flat0, vec3 n, vec3 rd, World w, World next, vec3 beyond, float glow, float stain) {
    // Eight finishes: chestnut, smoked oak, oxblood, charcoal, ivory, sea green, midnight blue, black lacquer.
    int k = int(stain);
    vec3 deep = k == 0 ? vec3(0.070, 0.027, 0.013) : k == 1 ? vec3(0.036, 0.030, 0.022) : k == 2 ? vec3(0.085, 0.010, 0.012) : k == 3 ? vec3(0.026, 0.024, 0.030) : k == 4 ? vec3(0.200, 0.165, 0.125) : k == 5 ? vec3(0.006, 0.060, 0.052) : k == 6 ? vec3(0.010, 0.022, 0.085) : vec3(0.010, 0.009, 0.012);
    vec3 pale = k == 0 ? vec3(0.44, 0.205, 0.092) : k == 1 ? vec3(0.27, 0.190, 0.130) : k == 2 ? vec3(0.46, 0.070, 0.060) : k == 3 ? vec3(0.22, 0.190, 0.200) : k == 4 ? vec3(0.72, 0.640, 0.520) : k == 5 ? vec3(0.05, 0.340, 0.280) : k == 6 ? vec3(0.08, 0.160, 0.460) : vec3(0.075, 0.066, 0.080);
    vec3 wood = mix(deep, pale, 0.10 + 0.62 * tex.b);
    vec3 key = normalize(vec3(-0.62, 0.70, -0.48)), between = normalize(key - rd), rr = reflect(rd, n);
    // A second, softer lamp from the right, so the door keeps its light as it swings.
    vec3 fill = normalize(vec3(0.75, 0.35, -0.55));
    float open = fit.g, d = max(dot(n, key), 0.0) + 0.75 * max(dot(n, fill), 0.0), h = max(max(dot(n, between), 0.0), 0.94 * max(dot(n, normalize(fill - rd)), 0.0));
    vec3 lamp = mix(vec3(1.0, 0.96, 0.90), w.cool * 1.6, 0.18);
    vec3 c = wood * (lamp * (0.22 + 1.45 * d) + w.haze * 0.9 * (0.5 + 0.5 * n.y)) * mix(0.16, 1.0, open);
    c += lamp * (pow(h, 70.0) * 0.30 + pow(h, 12.0) * 0.045) * open;                              // varnish
    vec3 warm0 = mix(vec3(1.06, 0.97, 0.86), w.warm, 0.25), cool0 = mix(vec3(0.80, 0.92, 1.08), w.cool * 1.5, 0.35), over = vec3(0.0);
    if (lit3.x >= 0.0) {
        // Rendered light: real shadows, light bounced from board to board, each lamp as strong as the way it now faces allows.
        float a = max(dot(flat0, key), 0.0) / 0.48, b = max(dot(flat0, fill), 0.0) / 0.55;
        over = warm0 * lit3.x * a * 0.95 + cool0 * lit3.y * b * 0.42 + (w.haze * 1.6 + 0.16) * lit3.z;
        wood = mix(deep, pale, clamp(1.25 * tex.b - 0.08, 0.0, 1.1));
        c = wood * over * 1.25 + warm0 * (pow(h, 60.0) * 0.22 + pow(h, 10.0) * 0.035) * min(lit3.x * a, 1.0);
    }
    if (uDoorFinish > 0.0) {
        // A coat of lacquer over the wood: it mirrors the sky more the more steeply it is seen, has a small hard highlight
        // of each lamp, and the edges of every board and moulding catch a line of light; creases are darker.
        float see = max(dot(n, -rd), 0.0), fres = 0.04 + 0.96 * pow(1.0 - see, 5.0), bevel = smoothstep(0.015, 0.22, 1.0 - max(dot(n, flat0), 0.0));
        vec3 env = mix(w.haze * 1.0, w.night * 1.3 + w.cool * 0.30, smoothstep(-0.25, 0.75, rr.y)) + w.warm * 0.30 * exp(-rr.y * rr.y * 12.0);
        c *= 1.0 - uDoorFinish * 0.40 * (1.0 - open) * (1.0 - open);
        c += uDoorFinish * open * (env * fres * 1.5 + lamp * (pow(h, 220.0) * 0.55 + bevel * (0.10 + 0.9 * pow(h, 24.0)) * 0.30));
    }
    c += wood * beyond * glow * 2.4 * max(n.z * 0.6 + 0.4 * abs(n.x), 0.0);
    // Brass mirrors the place it stands in: the cool night over it, the warm horizon, the lamp.
    vec3 gold = mix(mod(stain, 3.0) < 0.5 ? vec3(1.0, 0.70, 0.30) : mod(stain, 3.0) < 1.5 ? vec3(0.86, 0.88, 0.94) : vec3(1.0, 0.52, 0.36), w.warm, 0.08);
    vec3 round = mix(w.haze * 0.9, w.cool * 0.9 + 0.12, smoothstep(-0.3, 0.9, rr.y)) + w.warm * 0.40 * exp(-rr.y * rr.y * 14.0)
               + lamp * (pow(max(dot(rr, key), 0.0), 9.0) * 1.1 + pow(max(dot(rr, key), 0.0), 80.0) * 1.6 + pow(max(dot(rr, fill), 0.0), 5.0) * 1.3 + 0.18);
    vec3 brass0 = gold * (0.10 + round * (0.55 + 0.45 * tex.b)) * mix(0.35, 1.0, open) * uBrass;
    if (lit3.x >= 0.0) brass0 = gold * (over * 0.62 + round * 0.34 * open) * (0.35 + 0.95 * tex.b) * uBrass;
    if (uDoorFinish > 0.0) {
        // Metal: polished, so its highlights are small and hot, it takes the galaxy's colour at grazing angles, and its creases are dark.
        float see = max(dot(n, -rd), 0.0);
        brass0 = brass0 * (1.0 - uDoorFinish * 0.45 * (1.0 - open)) + uDoorFinish * uBrass * open * (gold * lamp * (pow(max(dot(rr, key), 0.0), 260.0) * 2.2 + pow(max(dot(rr, fill), 0.0), 120.0) * 1.2) + mix(gold, vec3(1.0), 0.5) * (w.warm * 0.55 + w.cool * 0.25) * pow(1.0 - see, 4.0));
    }
    c = mix(c, brass0, fit.r);
    // The glass: the next world's light in every facet.
    vec3 lit = mix(next.fire, mix(next.warm, vec3(1.0), 0.45), smoothstep(0.15, 0.95, 0.5 + 0.9 * (n.x * 0.6 + n.y * 0.5)));
    if (uDoorStyle > 4.5 || lit3.x >= 0.0) lit = mix(lit, turnHue(next.fire * 1.1, (tex.b - 0.5) * 0.9) * (0.35 + 0.9 * tex.b), 0.85);      // leaded glass: each pane its own colour
    c = mix(c, lit * (0.50 + 0.75 * clamp(0.5 + n.x * 0.9 - n.y * 0.4, 0.0, 1.0)) * uDoorGlass + pow(h, 40.0) * 0.5 + uDoorFinish * (lamp * pow(h, 300.0) * 0.9 + (w.haze * 0.6 + w.cool * 0.3) * pow(1.0 - max(dot(n, -rd), 0.0), 4.0)), smoothstep(0.3, 0.7, fit.b));      // (and the glass mirrors the sky at its edges)
    return c;
}

// Basalt columns, an equaliser as wide as the land: each stands as high as its part of the sound. g: anywhere on one.
float columnAt(vec2 g) {
    vec2 c = floor(g / 1.15), m = (c + 0.5) * 1.15; float h = spot(c), big = rolling(m * 0.10 + landSeed), far = max(smoothstep(1.9, 11.0, abs(m.x)), smoothstep(5.0, 40.0, m.y) * 0.25);
    return far * (0.15 + 6.5 * big * big * (0.35 + 0.65 * h) + 2.6 * uLandMoves * levelOf(fract(h * 5.0 + 0.2 * floor(length(m) * 0.2))) * h + 0.6 * uLandMoves * pulseAt(m));
}
// The water's small waves, and the rings that run out from the door on the beat: which way it faces there. far: how far off.
vec3 waterAt(vec3 p, float far) {
    float away = length(p.xz), damp = 1.0 / (1.0 + 0.09 * far), d = away - uPulse.x;
    vec2 tip = 0.020 * vec2(sin(p.x * 3.1 + p.z * 1.7 + uLandAt * 1.9) + sin(p.x * 7.3 - p.z * 4.1 - uLandAt * 2.7), sin(p.z * 4.3 - p.x * 2.2 + uLandAt * 2.3) + sin(p.z * 8.9 + p.x * 5.2 + uLandAt * 3.1)) * (0.45 + 0.9 * uLevels.y * uLandMoves);
    tip += p.xz / max(away, 0.2) * 0.16 * uLandMoves * uPulse.y * sin(d * 5.0) * exp(-d * d * 0.5);
    // (Dec 22, 2026, the owner: "water splashing/moving in that scene".) A long slow swell under the small waves; and drops fall
    // into it here and there, each sending its rings out. Both run on the mids' clock, so the water is livelier the fuller the music.
    tip += uWaterMoves * 0.030 * vec2(sin(p.x * 0.7 + p.z * 0.45 + uLandAt * 0.9), sin(p.z * 0.9 - p.x * 0.3 + uLandAt * 0.7));
    vec2 cell = floor(p.xz / 2.6), in0 = p.xz - (cell + 0.5) * 2.6; float h1 = spot(cell + 7.0), h2 = spot(cell + 19.0), age = fract(uLandAt * 0.25 + h1);
    vec2 o = in0 - (vec2(h2, fract(h1 * 7.3)) - 0.5) * 0.9; float dd = length(o) - age * 1.25;
    tip += uWaterMoves * o / max(length(o), 0.05) * 0.20 * sin(dd * 16.0) * exp(-dd * dd * 9.0) * (1.0 - age) * (1.0 - age) * smoothstep(0.0, 0.08, age);
    return normalize(vec3(tip.x * damp, 1.0, tip.y * damp));
}

// A world seen from ro (its door at z = 0), given what doorHit found there (not the open doorway).
// on: 1 if the ray ends on the land (lp, ln, far: where, which way that faces, how far off).
vec3 worldAt(vec3 ro, vec3 rd, float id, vec3 picture, int what, float swing, float t, vec3 p, vec3 n, int on, vec3 lp, vec3 ln, float far) {
    World w = worldOf(id), next = worldOf(id + 1.0);
    vec3 beyond = mix(next.warm, vec3(1.0), 0.30);
    if (what == 1 || what == 2) {
        float co = what == 1 ? 1.0 : cos(swing), si = what == 1 ? 0.0 : sin(swing), sd = what == 1 && p.x < 0.0 ? -1.0 : 1.0;
        // The carved front, or plain wood along the sides.
        bool front = what == 1 ? n.z < -0.5 : p.z < -THICK + 0.001;
        vec2 u = what == 2 ? p.xy / vec2(0.94, 2.12) * vec2(0.5, 1.0) : front ? vec2(abs(p.x) / 0.72 * 0.5 + 0.5, p.y / 2.56)
               : abs(n.y) > 0.5 ? vec2(0.58 + p.z * 0.4, 0.45 + p.x * 0.3) : vec2(0.66 + p.z * 0.4, 0.12 + p.y * 0.28);
        if (what == 2) u.x = clamp(u.x, 0.002, 0.498); else u.x = clamp(u.x, 0.502, 0.998);
        float lod = max(log2(966.0 * t / (uRes.y * 1.9)), 0.0);
        vec3 tex = textureLod(uDoor, u, uDoorsOn > 0.5 ? max(log2(1932.0 * t / (uRes.y * 1.9)), 0.0) : lod).rgb, fit = front ? textureLod(uFit, u, uDoorsOn > 0.5 ? lod : max(lod - 1.0, 0.0)).rgb : vec3(0.0, 1.0, 0.0);
        if (front) {
            vec2 b = (tex.rg - 0.5) * 2.0;
            if (uDoorFinish > 0.0) {
                // (Dec 21, 2026, the owner: the doors need "better detail more modern graphics".) Fine grain the size of real wood's,
                // running up the boards, and a finer tooth over wood and metal alike: in the colour and in the way the surface faces.
                float px = t / (uRes.y * 1.9) * 2048.0 / 6.0, far0 = smoothstep(9.0, 3.5, t);
                vec3 gr = textureLod(uGround, vec2(p.x * 2.9 + (what == 1 ? 0.37 : 0.0), p.y * 0.36), max(log2(px * 2.9), 0.0)).rgb, fine = textureLod(uGround, p.xy * vec2(7.0, 2.2) + 0.21, max(log2(px * 7.0), 0.0)).rgb;
                float woodHere = (1.0 - fit.r) * (1.0 - smoothstep(0.3, 0.7, fit.b));
                tex.b = clamp(tex.b * (1.0 + uDoorFinish * woodHere * (0.55 * (gr.b - 0.5) + 0.30 * (fine.b - 0.5) * far0)), 0.0, 1.2);
                b += uDoorFinish * far0 * (0.10 * woodHere * (gr.rg - 0.5) + (0.07 + 0.05 * fit.r) * (fine.rg - 0.5));
            }
            vec3 l = normalize(vec3(b.x * sd, b.y, -sqrt(max(1.0 - dot(b, b), 0.05))));
            n = vec3(l.x * co - l.z * si, l.y, l.x * si + l.z * co);
        }
        vec3 lit3 = vec3(-1.0);
        if (front && uDoorsOn > 0.5) { lit3 = textureLod(uDoorLit, u, max(log2(1932.0 * t / (uRes.y * 1.9)), 0.0)).rgb; lit3 *= lit3 * 3.2; if (sd < 0.0) lit3.xy = lit3.yx; }      // (the frame's left side is its right one mirrored, lamps and all)
        vec3 c = doorOf(tex, fit, lit3, vec3(si, 0.0, -co), n, rd, w, next, beyond, what == 1 ? 0.0 : front ? 0.12 : 0.8, uDoorStain);
        vec2 m = p.xy - vec2(0.466, 1.50);
        float mr = length(m);
        if (what == 2 && front && uGemOn > 0.5 && mr < 0.216) {
            // The crystal itself, set in the ring: light from the next world, and from the star inside it, behind it.
            float in0 = smoothstep(0.216, 0.208, mr), ray = 0.5 + 0.5 * cos(atan(m.y, m.x) * 12.0 + uTurn * 0.35), px = t / (uRes.y * 1.9) / uGemSize;
            vec3 back = next.fire * 0.10 * smoothstep(0.22, 0.10, mr) + mix(next.warm, vec3(1.0), 0.25) * (0.40 + 0.15 * ray) * exp(-mr * mr * 70.0) * uDoorGlass + starTint * inGem * (0.8 * exp(-mr * mr * 130.0) + 0.35 * ray * exp(-mr * 11.0));
            vec4 gem = vec4(0.0);
            for (int i = 0; i < 16; i++) gem += crystalOnly(vec2(m.x * uRes.y / uRes.x, m.y) / uGemSize + 0.5 + (vec2(float(i & 3), float(i >> 2)) - 1.5) * 0.25 * px * vec2(uRes.y / uRes.x, 1.0)) / 16.0;
            vec3 set0 = gem.rgb * (1.05 + 0.15 * inGem) + starTint * gem.a * (0.03 + 0.14 * inGem * exp(-mr * mr * 60.0)) + back * (1.0 - 0.85 * gem.a);
            c = mix(c, set0 * (0.45 + 0.55 * smoothstep(0.216, 0.180, mr)), in0);
        }
        c += mix(vec3(0.32, 0.17, 0.09) * tex.b, vec3(0.9, 0.6, 0.25), fit.r) * starOn(ro + rd * t, n) * 1.4;
        if (what == 1) {
            // The frame's inner sides take the light of the doorway.
            float inner = !front && ((abs(n.x) > 0.5 && abs(p.x) < HALF_WIDE + 0.01) || n.y < -0.5) ? 1.0 : 0.0;
            return c + beyond * inner * (0.05 + 0.36 * smoothstep(-DEEP, DEEP, p.z)) * vec3(0.9, 0.7, 0.5);
        }
        // Light wraps the free edge, and comes in under the door.
        return c + beyond * (front ? 0.26 * exp(-(LEAF - clamp(p.x, 0.0, LEAF)) * 34.0) + 0.10 * exp(-p.y * 22.0) : 0.35);
    }
    if (what == 3) {
        vec3 r = reflect(rd, n);
        return mix(vec3(0.85, 0.56, 0.22), w.warm * 0.8, 0.15) * (0.28 + 0.6 * max(r.y, 0.0) + 0.35 * max(-r.z, 0.0))
             + beyond * pow(max(dot(r, normalize(vec3(0.7, 0.2, 0.6))), 0.0), 6.0) * 0.9
             + vec3(0.8) * pow(max(dot(r, normalize(vec3(-0.5, 0.7, -0.5))), 0.0), 60.0);
    }
    if (on == 0) {
        // The sky, drawn beforehand (scene_door_sky.glsl). Should that shader fail to build: night, and mist along the horizon.
        if (uSkyOn > 0.5) return texelFetch(uSkyIn, ivec2(gl_FragCoord.xy), 0).rgb;
        vec2 s = rd.xy / max(rd.z, 0.05) * LENS;
        return mix(w.night * (1.15 - 0.35 * clamp(s.y, 0.0, 1.0)), w.haze * 1.05 + w.warm * 0.85 * exp(-s.x * s.x * 4.5) * uSun, clamp(exp(-max(s.y, 0.0) * 11.0) * uMist, 0.0, 1.0));
    }
    // The ground.
    vec3 g = lp;
    float lod = log2(max(far * far * 0.115 * 1024.0 / (uRes.y * LENS * 2.5), 1.0)), up = smoothstep(0.02, 0.5, g.y);
    vec2 gu = landKind == 3 && uRangesOn < 0.5 && abs(ln.y) < 0.5 ? vec2(g.x + g.z, g.y) : g.xz;
    vec3 tex = textureLod(uGround, gu * 0.115 + 0.31 + id * 0.37, lod).rgb, big = textureLod(uGround, g.zx * 0.021 + 0.12, max(lod - 2.4, 0.0)).rgb;
    vec2 b = ((tex.rg - 0.5) * 2.0 * exp(-far * 0.020) + (big.rg - 0.5) * 1.6 * (1.0 - up)) * uRough * 1.5;
    if (landKind == 1) b = b * 0.25 + 0.16 * exp(-far * 0.10) * vec2(0.4, 1.0) * sin(g.z * 21.0 + g.x * 7.0 + 5.0 * rolling(g.xz * 0.7));      // the wind's ripples in the sand
    if (landKind > 2) b *= 0.35;
    float snow = 0.0;
    if (landKind == 0) {
        // Rock: broken faces, finer the nearer; snow lies where it is high and not too steep.
        vec2 q = g.xz * 0.9 + g.y * vec2(0.7, -0.5); float k = exp(-far * 0.016), e = 0.12 + 0.010 * far;
        vec2 r = vec2(rolling(q + vec2(e, 0.0)) - rolling(q - vec2(e, 0.0)), rolling(q + vec2(0.0, e)) - rolling(q - vec2(0.0, e))) / (2.0 * e) * 0.9 * k;
        q *= 0.31; r += vec2(rolling(q + vec2(e, 0.0)) - rolling(q - vec2(e, 0.0)), rolling(q + vec2(0.0, e)) - rolling(q - vec2(0.0, e))) / (2.0 * e) * 0.55;
        b = b * (1.0 - 0.4 * up) + r * up; snow = smoothstep(1.6, 4.2, g.y + 2.2 * (rolling(g.xz * 0.5) - 0.5)) * smoothstep(0.52, 0.80, normalize(ln + vec3(b.x, 0.0, b.y) * 0.6).y);
    }
    vec3 ice = vec3(0.0); bool frozen = landKind != 2 && uRangesOn > 0.5;
    if (frozen) { ice = frozenAt(g.xz, normalize(rd.xz), far, -rd.y); b = (ice.rg * 2.0 - 1.0) * 1.15; }
    if (frozen && landKind == 1) { float lie = smoothstep(0.25, 0.75, rolling(g.xz * 0.19 + 2.0)); b *= 0.25 + 0.95 * lie; ice.b = mix(0.60, ice.b, 0.35 + 0.65 * lie); }      // rippled in patches, smooth between
    n = normalize(ln + vec3(b.x, 0.0, b.y));
    float tone = 0.55 + 0.9 * (tex.b - 0.5) + 0.6 * (big.b - 0.5);
    vec3 rock = landKind == 1 ? mix(vec3(0.50, 0.37, 0.26), w.warm * 0.45, 0.35) : landKind == 2 ? vec3(0.17, 0.17, 0.20) : landKind == 3 ? vec3(0.15, 0.145, 0.165) : mix(vec3(0.37, 0.34, 0.33), vec3(0.13, 0.12, 0.13), landKind == 0 ? up : 0.0);
    vec3 soil = mix(mix(rock, w.cool * 0.7, 0.16) * tone, vec3(0.50, 0.54, 0.62), snow * 0.85);
    if (frozen) {
        float chips = smoothstep(0.50, 0.62, ice.b);
        soil = landKind == 0 ? mix(vec3(0.95, 0.86, 0.80) * ice.b * 0.42, vec3(0.80, 0.88, 1.0) * ice.b * 0.62, smoothstep(0.44, 0.60, ice.b))
             : landKind == 1 ? mix(vec3(1.0, 0.80, 0.62), w.warm, 0.30) * ice.b * 1.05 : landKind == 3 ? vec3(0.78, 0.76, 0.86) * ice.b * ice.b * 1.7
             : mix(vec3(0.80, 0.74, 0.78) * ice.b * 0.65, mix(w.cool, w.fire, step(0.80, ice.b)) * ice.b * 0.95, chips);
    }
    vec3 c = soil * (w.haze * 2.4 + w.cool * 0.18) * (0.55 + 0.45 * n.y - 0.35 * n.z);
    // What stands up is lit by the sky: the galaxy's light along its edges, a cool light from above and beside.
    vec3 toSky = normalize(vec3(-g.x * 0.5, 7.0, 34.0 - g.z)); float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    c += up * (soil * (w.cool * 0.9 * max(dot(n, normalize(vec3(-sign(g.x) * 0.7, 0.55, -0.45))), 0.0) + w.warm * 1.5 * max(dot(n, toSky), 0.0)) + (w.cool * 0.10 + w.warm * 0.14) * rim * (landKind == 0 ? 0.25 : 1.0));
    if (uRangesOn > 0.5 && uShadows > 0.0 && landKind != 2) {      // (Dec 21, 2026: mountains and columns throw their shadows too)
        // (Dec 21, 2026: the owner, they should "look like they are attached to the ground".) The light is beyond the door, so what
        // stands on the land throws its shadow toward us, darkest at its foot; light that has come through a crystal is coloured by it.
        vec3 lamp = vec3(0.5 * g.x, 7.0, 34.0);
        for (int i = 1; i < 4; i++) {
            float zi = i == 1 ? 25.0 : i == 2 ? 7.0 : -4.5, gone = zi - g.z; if (gone <= 0.0 || gone > 26.0) continue;
            float k = gone / max(lamp.z - g.z, 4.0); vec2 sh = rangeSolid(i, vec3(mix(g.x, lamp.x, k), lamp.y * k, zi), id, gone);
            float dark = sh.x * uShadows * (0.35 + 0.65 * exp(-gone * 0.35)) * exp(-gone * 0.06);
            c *= 1.0 - dark;
            if (landKind == 4) { float own = clamp((sh.y - 0.4) / 0.6, 0.0, 1.0); vec3 tint = mix(turnHue(w.cool, (own - 0.36) * 0.13), mix(w.fire, w.warm, 0.4), smoothstep(0.80, 0.84, own)); c += tint * mix(w.warm, vec3(1.0), 0.4) * dark * 0.16 * smoothstep(0.20, 0.36, sh.y); }
        }
    }
    float hit = pulseAt(g.xz) * uLandMoves;
    if (landKind == 0) {
        // Fine lines of light at every height, climbing as the music plays.
        if (uRangesOn < 0.5) { float x = g.y * 1.6 - uLandAt * 0.5, e = min(fract(x), 1.0 - fract(x)) / max(0.0014 * far * 1.6, 0.03);
        c += mix(w.cool, w.warm, 0.35) * 0.30 * exp(-e * e) * up * exp(-far * 0.022) * (1.0 + 0.8 * hit); }
    } else if (landKind == 3 && uRangesOn < 0.5) {
        // The columns' tops are edged with light.
        vec2 q = abs(fract(g.xz / 1.15) - 0.5); float e = (0.5 - max(q.x, q.y)) * 1.15, wide = 0.030 + 0.0020 * far, h = spot(floor(g.xz / 1.15 - ln.xz * 0.01));
        vec3 glow = h < 0.5 ? w.cool * 1.1 : mix(w.fire, w.warm, 0.4);
        if (ln.y > 0.5) c += glow * (0.55 * smoothstep(wide, wide * 0.3, e) + 0.06) * smoothstep(0.05, 0.4, g.y) * exp(-far * 0.030);
        else { float top = max(columnAt(g.xz - ln.xz * 0.01) - g.y, 0.0); c += glow * (0.40 * exp(-top * 16.0) + 0.10 * exp(-top * 2.2)) * exp(-far * 0.030); }
    } else if (landKind == 4 && shardEdge < 8.0) {
        // Crystal: the sky in its faces, deep colour and veils of light inside it, its edges catching the light.
        n = normalize(ln + 0.05 * vec3(tex.r - 0.5, 0.0, tex.g - 0.5)); float see = max(dot(n, -rd), 0.0), f = 0.05 + 0.95 * pow(1.0 - see, 4.0), h = spot(floor(g.xz / 4.2) + 63.0);
        vec3 r = reflect(rd, n), in0 = refract(rd, n, 0.65), own = mix(turnHue(w.cool, (h - 0.5) * 0.34), mix(w.fire, w.warm, 0.3), step(0.72, h)), film = 0.5 + 0.5 * cos(6.2831853 * (see * 1.4 + g.y * 0.12 + vec3(0.0, 0.33, 0.67)));
        float veil = rolling(vec2(dot(g, vec3(1.9, 0.5, 1.3)) + in0.x * 2.5, g.y * 1.4 + in0.y * 2.5)), glow = exp(-g.y * 0.75), thin = exp(-shardEdge / (0.020 + 0.0016 * far));
        vec3 sky0 = mix(w.haze * 1.3, w.night * 1.2 + w.cool * 0.10, smoothstep(-0.05, 0.55, r.y)) + w.warm * (1.6 * pow(max(dot(r, toSky), 0.0), 18.0) + 0.35 * exp(-r.y * r.y * 30.0) * step(0.0, r.z));
        c = own * own * 0.05 + own * own * (0.55 * glow + 0.55 * veil * veil * veil) + own * (0.50 * pow(0.5 + 0.5 * dot(in0, toSky), 4.0)) + (sky0 + film * 0.16) * f * 1.5 + sky0 * 0.20 + mix(own, vec3(1.0), 0.65) * 0.42 * thin;
    }
    c += soil * mix(w.warm, w.cool, 0.4) * 1.1 * hit * up;
    // The sun's low light across the ground, and the door's long shadow in it.
    vec3 sd = vec3(0.0, 5.0, 13.0) - g;
    float sl = length(sd), lit = max(dot(n, sd / sl), 0.0);
    if (g.z < 0.0) {
        vec2 at = (g + sd * (-g.z / sd.z)).xy;
        float soft = 0.015 + 0.03 * abs(g.z);
        lit *= 1.0 - stands * smoothstep(HALF_WIDE + CASE + soft, HALF_WIDE + CASE - soft, abs(at.x)) * smoothstep(TALL + CASE + soft, TALL + CASE - soft, at.y);
    }
    float pools = 1.0 + uGroundLights * 0.9 * (smoothstep(0.30, 0.72, 0.6 * rolling(g.xz * 0.11 + vec2(uDrift * 0.012, uDrift * 0.005)) + 0.4 * rolling(g.xz * 0.37 - vec2(uDrift * 0.02, 0.0))) - 0.5);      // (light lying in pools, as under broken cloud; they drift)
    if (!(landKind == 4 && shardEdge < 8.0)) c += soil * w.warm * lit * pools * uSun * 5.5 * exp(-abs(g.x) * 0.11) / (1.0 + 0.004 * sl * sl);
    // The fan of light from the doorway.
    if (g.z < 0.06 && g.y < 0.3) {
        vec3 ld = vec3(0.30, 2.5, 3.2) - g;
        float ll = length(ld);
        c += stands * soil * beyond * fanAt(vec3(g.xy, min(g.z, -0.001)), swing) * max(dot(n, ld / ll) * 0.8 + 0.2, 0.0) * uFan * 30.0 / (1.0 + 0.10 * ll * ll);
    }
    c += (landKind == 4 && shardEdge < 8.0 ? vec3(0.2) : soil) * starOn(g, n) * 2.6;
    c += (0.35 + soil) * ringsAt(g.xz, far, 1.0) * mix(mix(w.warm, vec3(1.0), 0.25), mix(w.cool, vec3(1.0), 0.2) * 1.1, uGroundLights * smoothstep(0.35, 0.75, rolling(g.xz * 0.19 + 7.0)));      // (warm here, cool there)
    float sx = rd.x / max(rd.z, 0.05) * LENS;
    vec3 haze = w.haze * 1.05 + w.warm * 0.85 * exp(-sx * sx * 4.5) * uSun;
    return mix(c, haze, (1.0 - exp(-max(far - 9.0, 0.0) * 0.017)) * clamp(uMist, 0.0, 1.0));
}

float eased(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
// The ride's middle line: swoops, dips and climbs, its own in each world, straight at both ends.
// (demo.js doorMiddle is the same line: the camera and the star follow it.)
vec2 middle(float z, float id) {
    float k = eased(0.0, 10.0, z) * eased(uLong, uLong - 12.0, z), ph = uRidePhase;
    return vec2(uCurve * (sin(z * 0.23 + ph) + 0.35 * sin(z * 0.41 + ph * 1.7)), uHills * (sin(z * 0.29 + ph * 2.3) + 0.30 * sin(z * 0.50 + ph))) * k + vec2(0.0, 1.08);
}
// place: 0 the open world, 1 something solid of the door's, 2 the passage.
// (Each heavy part is called from one place only: every further call is built again in full, and the
// shader took 11 seconds to build.)
vec3 lookAlong(vec3 ro, vec3 rd, float id, vec3 picture, out float place) {
    bool before = uCame < 0.0, beside = before || ro.z < 1.3;
    // Which door can be in view: this world's, or the next one's beyond the passage.
    vec3 from = beside ? ro : vec3(ro.xy, ro.z - uLong - uFar), p, n, c = vec3(0.0), lp = vec3(0.0), ln = vec3(0.0, 1.0, 0.0), wetAt = vec3(0.0), ray = rd;
    float at = beside ? id : id + 1.0, swing = swingAt(-from.z), t, outside = 0.0, far = 0.0, wet = -1.0;
    int on = 0;
    vec4 dealt = dealOf(at); landKind = int(dealt.x); landSeed = dealt.w; skyNow = at > floor(uZoom) + 0.5 ? uSkyB : uSkyA;
    vec3 eye = from;
    if (before || (!beside && ro.z > 0.35 * uLong)) {
        vec4 found = uLandOn > 0.5 ? texelFetch(uLandIn, ivec2(gl_FragCoord.xy), 0) : vec4(rd.y < -0.0005 ? from.y / -rd.y : -1.0, 0.0, 0.0, 0.0);
        if (uLandOn < 0.5) landKind = 0;
        if (found.w > 0.0) {
            wetAt = from + rd * found.w; vec3 m = waterAt(wetAt, found.w); wet = 0.16 + 0.84 * pow(1.0 - max(dot(m, -rd), 0.0), 4.0);
            ray = reflect(rd, m); ray.y = max(ray.y, 0.004); ray = normalize(ray); from = wetAt + vec3(0.0, 0.002, 0.0);
        }
        on = found.x >= 0.0 ? 1 : 0; shardEdge = max(-found.w, 0.0); far = max(found.w, 0.0) + max(found.x, 0.0); lp = from + ray * max(found.x, 0.0); ln = vec3(found.y, sqrt(max(1.0 - found.y * found.y - found.z * found.z, 0.0)), found.z);
        // The water in front of the door mirrors the door too; what the water behind it does, the door hides.
        if (wet > 0.0 && wetAt.z > -0.17) { vec3 m; int first = doorHit(eye, rd, swing, t, p, m); if (first > 0 && stands > 0.0 && beside) { from = eye; ray = rd; wet = -1.0; } }
    }
    int what = doorHit(from, ray, swing, t, p, n);
    // Land that stands in front of the door hides it.
    if (on == 1 && what > 0 && wet < 0.0 && far < t) what = 0;
    // Until the star has turned into it, there is no door.
    float stood = stands;
    if (!beside) stands = 0.0;
    if (stands <= 0.0) what = 0;
    solidAt = what > 0 && what < 4 ? t : 1e9;
    vec3 star0 = starIn; if (!beside) starIn.z -= uLong + uFar;
    bool solid = what > 0 && what < 4, cave = before ? what == 4 : !(beside && solid);
    place = cave ? 2.0 : solid ? 1.0 : 0.0;
    if (cave) {
        // (Through the doorway's mirror image in the water, simply its light.)
        vec4 ride = wet > 0.0 && beside ? vec4(mix(worldOf(id + 1.0).warm, vec3(1.0), 0.3), 1e9) : texelFetch(uRideIn, ivec2(gl_FragCoord.xy), 0);
        c = ride.rgb; outside = ride.a < 0.0 ? 1.0 : 0.0; if (ride.a >= 0.0) solidAt = ride.a;
    }
    vec3 light = mix(worldOf(at + 1.0).warm, vec3(1.0), 0.45) * 1.15;      // from far off an open doorway is simply light
    if (before && cave) {
        c = mix(c, light, smoothstep(4.0, 12.0, -ro.z));
        // The loaded picture is the view through the doorway, until the camera is nearly in it.
        if (uPicDoor > 0.0) {
            vec2 u = vec2(p.x, p.y - 0.5 * TALL) / TALL * (0.96 - 0.10 * smoothstep(8.0, 2.0, -ro.z)); u.x *= uRes.y / uRes.x;
            vec3 pic = textureLod(uPicture, u + 0.5, max(log2(uRes.y * t / (TALL * uRes.y * 1.9)), 0.0)).rgb;
            c = mix(c, pic * 1.15 + light * 0.10, uPicDoor * smoothstep(0.9, 3.6, -ro.z));
        }
    }
    float show = cave ? (beside ? 0.0 : outside * smoothstep(0.35, 0.80, ro.z / uLong)) : 1.0;
    if (show > 0.0) {
        vec3 world = what == 4 ? light : worldAt(from, ray, at, picture, what, swing, t, p, n, on, lp, ln, far);
        // The nearer ranges stand in front of what lies beyond them.
        // (Drawn beforehand, scene_door_cards.glsl: their colour, already weighed, and how much they hide.)
        if (what == 0 && uRangesOn > 0.5) { vec4 cards = texelFetch(uCardsIn, ivec2(gl_FragCoord.xy), 0); world = world * (1.0 - cards.a) + cards.rgb; }
        c = mix(c, world, show);
        if (what > 0) place = 1.0;
    }
    if (wet > 0.0) {
        // Seen in the water: darker the steeper one looks into it, over the deep's own colour, with the star's light on it.
        World w = worldOf(at); vec3 deep = w.haze * 0.35 + w.night * 0.8;
        c = mix(deep, c * 0.92, clamp(wet * 1.5, 0.0, 0.92) * show + (1.0 - show)) + starTint * starPower * uStarLight * 0.03 / (0.10 + dot(starIn.xz - wetAt.xz, starIn.xz - wetAt.xz)) * show + w.warm * 0.55 * ringsAt(wetAt.xz, length(wetAt - ro), 0.0) * show;
        if (uRangesOn > 0.5 && landKind == 2 && uShadows > 0.0) for (int i = 1; i < 4; i++) {
            // Where a needle stands in the water: a pale line of foam at its foot, rings lapping out from it, and its shade on the water toward us.
            float zi = i == 1 ? 25.0 : i == 2 ? 7.0 : -4.5, gone = zi - wetAt.z; if (gone < -0.4 || gone > 7.0) continue;
            float foot = rangeSolid(i, vec3(wetAt.x, 0.10, zi), at, 0.0).x, lap = 0.5 + 0.5 * sin(gone * 11.0 - uLandAt * 2.2 + wetAt.x * 1.3);
            c *= 1.0 - uShadows * 0.55 * foot * exp(-max(gone, 0.0) * 0.7) * show;
            c += mix(w.warm, vec3(1.0), 0.6) * foot * show * (0.30 * exp(-abs(gone) * 5.0) + 0.07 * lap * lap * exp(-max(gone, 0.0) * 1.1));
        }
        if (what > 0) place = 0.0;
    }
    // (Dec 22, 2026) What stands in the water, seen itself: over the water and what it mirrors.
    if (wet > 0.0 && uCardsOverOn > 0.5 && uRangesOn > 0.5 && show > 0.0) { vec4 over = texelFetch(uCardsOverIn, ivec2(gl_FragCoord.xy), 0); c = c * (1.0 - over.a * show) + over.rgb * show; }
    stands = stood; starIn = star0;
    return c;
}

// The star itself. d: how far from its middle, in picture heights; size: its radius there.
vec3 starLook(vec2 d, float size, float leak) {
    float an = uTurn * 0.35, co = cos(an), si = sin(an), r = length(d) / size;
    vec2 e = abs(mat2(co, -si, si, co) * d) / size, f = abs(mat2(0.7071, -0.7071, 0.7071, 0.7071) * (mat2(co, -si, si, co) * d)) / size;
    float rays = exp(-e.x * 5.0 - e.y * 0.20) + exp(-e.y * 5.0 - e.x * 0.20) + 0.5 * (exp(-f.x * 6.0 - f.y * 0.42) + exp(-f.y * 6.0 - f.x * 0.42));
    vec3 c = vec3(1.0, 0.98, 0.94) * 2.2 * exp(-r * r * 1.1) + mix(starTint, vec3(1.0), 0.35) * rays * 0.9 * uStarRays;
    vec3 halo = starTint * (0.75 / (1.0 + r * r * 0.55) + 0.16 * exp(-r * 0.16));
    // A thin broken rainbow round it: light through a crystal.
    halo += (0.5 + 0.5 * cos(r * 2.4 + vec3(0.0, 1.5, 3.0))) * 0.13 * exp(-(r - 5.2) * (r - 5.2) * 1.1) * (0.6 + 0.4 * cos(3.0 * atan(d.y, d.x) + an * 2.0));
    return c * leak + halo * (0.30 + 0.70 * leak);
}

void main() {
    float aspect = uRes.x / uRes.y, id = floor(uZoom);
    vec2 q = (vUV - 0.5) * vec2(aspect, 1.0);
    // A steady pace up to the door; down the passage it gathers speed, and slows again before the end.
    float z = uCame;
    // The lens widens and the horizon comes up to eye level on the way through, and both ease back at the far end.
    float inside = smoothstep(-5.0, 0.5, z) * smoothstep(uLong, uLong - 5.5, z);
    float lens = mix(mix(LENS, 1.05, inside), 0.92, smoothstep(2.0, 14.0, z) * smoothstep(uLong - 3.0, uLong - 16.0, z)) * uPunch, shift = mix(0.19, 0.0, inside), place = 0.0;
    // Far off the camera is low, so the ground stretches away; it rises to eye level for the doorway.
    float eye = mix(0.62, 1.15, smoothstep(-9.0, -1.8, z) * smoothstep(uLong, uLong - 5.0, z));
    // The sway is small while the camera passes through the doorway, so it never brushes the frame.
    vec2 sway = uSway * vec2(sin(uTime * 0.31), 0.4 * sin(uTime * 0.23 + 1.0));
    vec3 ro = vec3(0.0, eye, z) + vec3(sway, 0.0);
    if (z > 0.0) ro.xy += middle(z, id) - vec2(0.0, 1.08);
    mat3 turned = mat3(uRight, uUp, uAhead);
    vec3 picture = textureLod(uPicture, vUV, 3.0).rgb, c;
    // Only where an edge of the door crosses the pixel: four looks, so it is drawn smooth.
    // The star arrives where the door will stand and turns into it: first a door of light, then, from the top
    // down, the door itself.
    float form = z < 0.0 ? clamp((z + 0.90 * uFar) / (0.28 * uFar), 0.0, 1.0) : 1.0;
    stands = z < 0.0 ? smoothstep(0.50, 0.80, form) : 1.0;
    bool flying = z < -uOpenFrom;
    float shown = flying ? 1.0 - smoothstep(0.16, 0.40, form) : smoothstep(-uOpenFrom, -uOpenFrom + 1.2, z);
    World own = worldOf(flying ? id : id + 1.0);
    starTint = mix(own.warm, vec3(1.0, 0.94, 0.82), 0.40);
    starIn = uStar;
    starPower = flying ? (1.0 + 2.0 * smoothstep(0.05, 0.45, form)) * (1.0 - smoothstep(0.55, 1.0, form)) : shown;
    inGem = flying ? smoothstep(0.55, 1.0, form) : 1.0 - smoothstep(-uOpenFrom + 0.6, -uOpenFrom + 2.6, z);
    bool edge = false;
    // QUICK (Dec 31, 2026): one look a pixel, so the door's edges are a little rough. It takes half as long to build, and stands in until
    // the full shader is built (demo.js doorPass).
#ifndef QUICK
    if (z < -0.12 && stands > 0.0) {
        float t; vec3 p, n; int first = -1;
        for (int i = 0; i < 4; i++) {
            vec2 o = (vec2(float(i & 1), float(i >> 1)) - 0.5) * 0.9 / uRes.y;
            int k = doorHit(ro, turned * normalize(vec3(q + o + vec2(0.0, shift), lens)), swingAt(-z), t, p, n);
            if (first < 0) first = k; else if (k != first) edge = true;
        }
    }
    const int LOOKS = 4;
#else
    const int LOOKS = 1;
#endif
    vec2 aim = q + vec2(0.0, shift);
    int looks = edge ? clamp(int(uLooks + 0.5), 1, 4) : 1;
    c = vec3(0.0); float frontA = 0.0;
    for (int i = 0; i < LOOKS; i++) {
        if (i >= looks) break;
        vec2 o = edge ? (vec2(float(i & 1), float((i >> 1) ^ (i & 1))) - 0.5) * 0.5 / uRes.y : vec2(0.0);
        c += min(lookAlong(ro, turned * normalize(vec3(aim + o, lens)), id, picture, place), vec3(edge ? 1.3 : 8.0)) / float(looks);
    }
    if (edge) place = 1.0;
    // Rocks and clouds on this side of the door: before it, or seen out of the passage's far end.
    {
        vec4 near = textureLod(uFrontIn, gl_FragCoord.xy / uRes, 0.0);      // (on the light setting this picture is smaller than the screen's)
        float k = z < 0.0 ? 1.0 : texelFetch(uRideIn, ivec2(gl_FragCoord.xy), 0).a < 0.0 ? smoothstep(0.35, 0.80, z / uLong) : 0.0;
        c = c * (1.0 - near.a * k) + near.rgb * k; frontA = near.a * k;
    }
    bool outFog = z > 0.35 * uLong && texelFetch(uRideIn, ivec2(gl_FragCoord.xy), 0).a < 0.0;
    if ((z < 0.0 || outFog) && uFog > 0.0) {
        // (Dec 21, 2026, the owner: "realistic fog to help cover up any inconsistencies with the layers and add depth".) Fog lying
        // on the ground this side of the door: thickest low down and far along the ground, in drifting banks, thinner over the
        // way to the door, lit by the sky and warm toward the galaxy. How much of it a ray passes is worked out, not painted.
        // It lies in the next world too when that is seen out of the passage's far end (the owner: it "just kinda drops into
        // the scene"), so it is already there when the camera comes out.
        vec3 fo = z < 0.0 ? ro : vec3(ro.xy, ro.z - uLong - uFar), fr = turned * normalize(vec3(aim, lens)); float deep = 0.35, T = min(fr.y < -0.001 ? min(fo.y / -fr.y, 60.0) : 60.0, z < 0.0 ? solidAt : 1e9);
        float e = fr.y / deep, through = abs(e) < 1e-3 ? T : (1.0 - exp(-e * T)) / e;
        vec3 a1 = fo + fr * min(T, 5.0), a2 = fo + fr * min(T, 16.0);
        float wisp = 0.6 * textureLod(uGround, a1.xz * 0.045 + vec2(uDrift * 0.004, uDrift * 0.0017), 2.0).b + 0.6 * textureLod(uGround, a2.xz * 0.021 - vec2(uDrift * 0.0025, 0.0) + 0.4, 2.0).b;
        float fog = (1.0 - exp(-0.16 * exp(-max(fo.y, 0.0) / deep) * through * (0.35 + 1.5 * wisp * wisp))) * uFog * (0.40 + 0.60 * smoothstep(0.6, 3.5, abs(a2.x))) * smoothstep(-0.5, -4.0, fo.z);
        fog *= 1.0 - 0.75 * frontA;      // (Dec 22, 2026: a rock a few metres off has little fog in front of it; it was fogged as if it were not there, and looked see-through)
        float sx = fr.x / max(fr.z, 0.05); World here = worldOf(z < 0.0 ? id : id + 1.0); c = mix(c, here.haze * 1.15 + here.warm * 0.55 * exp(-sx * sx * 3.0) * uSun, clamp(fog, 0.0, 0.9));
    }
    if (z < 0.0 && form > 0.0 && form < 1.0) {
        // On the plane the door stands in: the star's round light stretches up, then out, into the door's shape.
        vec3 ray = normalize(vec3(aim, lens)), e = ro - ray * (ro.z / ray.z);
        float tall = smoothstep(0.0, 0.36, form), wide = smoothstep(0.14, 0.50, form), px = -ro.z / (uRes.y * lens);
        vec2 half0 = vec2(mix(0.05, 0.655, wide), mix(0.05, 1.18, tall)), k = abs(e.xy - vec2(0.0, mix(1.2, 1.18, tall)));
        float round0 = min(half0.x, half0.y) * mix(1.0, 0.02, wide), d = length(max(k - half0 + round0, 0.0)) + min(max(k.x - half0.x, k.y - half0.y) + round0, 0.0) - round0;
        float cool = smoothstep(0.52, 1.0, form), line = mix(2.75, -0.35, cool), on = smoothstep(0.0, 0.08, form);
        // What is still light, below the line; the line itself burns a little brighter and is uneven, like embers.
        float ragged = line + 0.05 * sin(e.x * 23.0 + uStarAt) + 0.03 * sin(e.x * 57.0 - 2.0 * uStarAt), still = smoothstep(0.10, -0.10, e.y - ragged), seam = exp(-pow((e.y - ragged) / 0.09, 2.0));
        // Threads of light stream up through it, its rim burns, and the door's own brass lines show first.
        float thread = 0.5 + 0.5 * sin(e.x * 31.0 + 2.0 * sin(e.y * 2.6 - 2.0 * uStarAt) + sin(e.x * 11.0 + uStarAt)), flow = 0.5 + 0.5 * sin(e.y * 5.0 - form * 40.0 + 3.0 * sin(e.x * 9.0));
        vec2 u = abs(e.x) < HALF_WIDE && e.y < TALL ? vec2((e.x + HALF_WIDE) / 0.94 * 0.5, e.y / 2.12) : vec2(min(abs(e.x) / 0.72, 0.99) * 0.5 + 0.5, e.y / 2.56);
        vec3 fit = textureLod(uFit, clamp(u, 0.002, 0.998), max(log2(483.0 * -ro.z / (uRes.y * 1.9)), 0.0)).rgb;
        float lines = max(clamp(fit.r * 1.4, 0.0, 1.0), fit.b) * smoothstep(0.30, 0.52, form), rim0 = exp(-max(-d, 0.0) * mix(14.0, 20.0, wide));
        vec3 light = starTint * (0.34 + 0.30 * thread * thread * (0.4 + 0.6 * flow) + 0.45 * (1.0 - wide)) * mix(1.0, 0.55 + 0.45 * fit.g, smoothstep(0.30, 0.52, form))
                   + mix(starTint, vec3(1.0), 0.6) * (0.75 * rim0 + 0.85 * lines);
        float within = smoothstep(px, -px, d), solid = place > 0.5 ? 1.0 : 1.0 - smoothstep(0.50, 0.62, form);
        c = mix(c, light, on * within * still * solid);
        c += starTint * (on * exp(-max(d, 0.0) * 4.5) * 0.55 * (1.0 - within) * still * (1.0 - cool) + (cool > 0.0 ? seam * within * 0.8 * (place > 0.5 ? 1.0 : 0.0) * (1.0 - cool) : 0.0));
    }
    // The star, and the sparks it leaves along its way.
    if (shown > 0.0) {
        vec3 v = (starIn - ro) * turned;
        if (v.z > 0.2) {
            float clear0 = smoothstep(-0.05, 0.10, solidAt - length(v));
            c += starLook(q - (v.xy / v.z * lens - vec2(0.0, shift)), max(uStarSize * lens / v.z, 0.0095), clear0) * shown;
        }
        for (int i = 0; i < 14; i++) {
            float fi = float(i), age = fract(fi / 14.0 + uStarAt * 0.4774648), h = fract(sin(fi * 91.7) * 4375.5);   // three lives for each swing
            vec3 w = starIn * (1.0 - age) * (1.0 - 2.0 * age) + uStarWas * 4.0 * age * (1.0 - age) + uStarWas2 * age * (2.0 * age - 1.0) + 0.22 * age * vec3(sin(fi * 2.4 + uStarAt), cos(fi * 3.9 + uStarAt) - 0.8 * age, 0.0) - ro;
            w = w * turned;
            if (w.z < 0.35) continue;
            float sz = max(uStarSize * (0.10 + 0.16 * h) * lens / w.z, 0.0011), far = length(q - (w.xy / w.z * lens - vec2(0.0, shift))) / sz;
            c += mix(starTint, vec3(1.0), 0.4) * (exp(-far * far) + 0.10 / (1.0 + far * far)) * smoothstep(0.0, 0.12, age) * pow(1.0 - age, 1.5) * smoothstep(0.35, 0.9, w.z) * step(length(w), solidAt) * uStarTrail * shown;
        }
    }
    // Bright parts roll off softly instead of clipping.
    c = mix(c, 1.0 - 0.45 * exp(-(c - 0.55) / 0.45), step(0.55, c));
    c = pow(max(c, 0.0), vec3(0.80));
    fragColor = vec4(c, 1.0);
}`;

const CRYSTAL_ALONE = HEAD + `
void main() {
    fragColor = vec4(texture(uCrystal, vUV).rgb, 1.0);
}`;

const PIPES = HEAD + `
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform float uTime;
uniform float uGrow;        // how many pieces of each tube are drawn (the last one part way)
uniform float uTail;        // how many pieces have been drawn back from the tail
uniform float uSeed;        // which set of tubes this is
uniform float uTurn;        // the camera's turn round the tubes, in radians
uniform float uPipes;       // how many tubes
uniform float uSteps;       // how many pieces a tube has
uniform float uReach;       // how many grid steps from the middle a tube may go
uniform float uCell;        // one grid step, in picture heights
uniform float uThick;       // a tube's radius, in grid steps
uniform float uBendy;       // the chance a tube turns at a grid point
uniform float uBend;        // how far the glass bends the picture, in picture heights
uniform float uTint;        // how much of its own colour a tube has
uniform float uRim;         // its bright rim
uniform float uGloss;       // its glint
uniform float uShine;       // the glint's sharpness
uniform float uFilm;        // the oil-slick colours along it
uniform float uTip;         // the light at the growing end
uniform float uBack;        // the picture behind
uniform float uBackSoft;    // how far out of focus it is
uniform float uFog;         // how much the far tubes fade
uniform float uReflect;     // how much of the studio's lights the glass mirrors
uniform float uSplit;       // how far the glass splits the picture behind into colours
uniform float uWall;        // the glass's inner wall
uniform float uLightIn;     // the drawing light carried along inside the glass
uniform float uAway;        // how far off the camera stands, in picture heights
uniform float uApart;       // how far each tube's own lines lie from the grid's, in grid steps, so no two tubes share a line
uniform float uLines;       // the long lines of light down each tube
uniform float uBody;        // how much the glass shows of itself: its own colour and shading
uniform vec3 uColor0;       // the palette, dark to bright
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec3 axisOf(float h, float sg) { return h < 0.3333 ? vec3(sg, 0.0, 0.0) : h < 0.6667 ? vec3(0.0, sg, 0.0) : vec3(0.0, 0.0, sg); }
uniform float uFlat;        // how tall the space is against its width (under 1: a build wider than tall, like the picture)
vec3 reachOf() { return vec3(uReach, max(floor(uReach * uFlat + 0.5), 1.0), uReach); }
bool outside(vec3 p) { return any(greaterThan(abs(p), reachOf())); }

// A grid point as the camera sees it: xy on the picture (picture heights), z its distance.
vec3 view(vec3 p, float c, float s) {
    p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
    p.yz = vec2(p.y * 0.94 - p.z * 0.34, p.z * 0.94 + p.y * 0.34);       // looking a little down
    float far = p.z * uCell + uAway;
    return vec3(p.xy * uCell * 3.0 / far, far);
}

// Where a line of sight (from ro, along rd) first meets a round-ended piece from pa to pb, radius ra; -1 if it misses.
float meet(vec3 ro, vec3 rd, vec3 pa, vec3 pb, float ra) {
    vec3 ba = pb - pa, oa = ro - pa;
    float baba = dot(ba, ba), bard = dot(ba, rd), baoa = dot(ba, oa), rdoa = dot(rd, oa), oaoa = dot(oa, oa);
    float a = baba - bard * bard, b = baba * rdoa - baoa * bard, cc = baba * oaoa - baoa * baoa - ra * ra * baba;
    float h = b * b - a * cc;
    if (baba > 1e-5 && h >= 0.0 && a > 1e-6) {
        float t = (-b - sqrt(h)) / a, y = baoa + t * bard;
        if (y > 0.0 && y < baba) return t;
    }
    for (int e = 0; e < 2; e++) {
        vec3 oc = e == 0 ? oa : ro - pb; float b2 = dot(rd, oc), c2 = dot(oc, oc) - ra * ra, h2 = b2 * b2 - c2;
        if (h2 > 0.0) { float t = -b2 - sqrt(h2); float y = baoa + t * bard; if (baba < 1e-5 || (e == 0 ? y <= 0.0 : y >= baba)) return t; }
    }
    return -1.0;
}
vec3 roundAt(vec3 p, vec3 pa, vec3 pb, float ra) { vec3 ba = pb - pa, q = p - pa; float h = clamp(dot(q, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0); return (q - h * ba) / ra; }
// From the camera's space back to the grid's.
vec3 toGrid(vec3 v, float c, float s) { v.yz = vec2(v.y * 0.94 + v.z * 0.34, v.z * 0.94 - v.y * 0.34); return vec3(v.x * c - v.z * s, v.y, v.z * c + v.x * s); }
vec3 toCam(vec3 p, float c, float s) { p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); p.yz = vec2(p.y * 0.94 - p.z * 0.34, p.z * 0.94 + p.y * 0.34); return p; }
// The studio the glass mirrors: a ring of soft white light above, a coloured one below, a panel at the side, the picture.
vec3 studio(vec3 d) {
    float ang = atan(d.z, d.x) + uTime * 0.04, hi = (d.y - 0.55) / 0.07, lo = (d.y + 0.35) / 0.10;
    vec3 e = mix(uColor0, uColor1, 0.5 + 0.5 * d.y) * 0.22;
    e += vec3(1.0, 0.97, 0.92) * exp(-hi * hi) * (0.55 + 0.45 * sin(ang * 2.0 + 1.0)) * 1.6;
    e += uColor3 * exp(-lo * lo) * (0.5 + 0.5 * sin(ang * 3.0 + 4.0)) * 0.9;
    e += uColor2 * smoothstep(0.80, 0.98, dot(d, normalize(vec3(-0.7, 0.1, -0.7)))) * 0.8;
    return e + textureLod(uPicture, 0.5 + 0.3 * d.xy, 4.0).rgb * uBack * 0.3;
}
float gBright = 0.0;        // how bright the picture behind this pixel is, 0 (dark) to 1
// A tube's own light where the line of sight meets it (what it mirrors, its film, its wall, the light inside it);
// pass: how much of what lies behind comes through, colour by colour.
vec3 glassAt(vec3 n, vec3 rd, float id, float along, float cap, out vec3 pass) {
    vec3 tint = mix(mix(uColor1, uColor2, hash1(id + 2.2)), uColor3, hash1(id + 8.8) * 0.7);
    float nv = max(dot(n, -rd), 0.0), edge = 1.0 - nv, mirror = 0.07 + 0.93 * pow(edge, 4.0);
    vec3 r = reflect(rd, n);
    // The line of sight runs longer in the glass near the tube's edge, so its colour deepens there.
    float run = 1.0 / max(nv, 0.18) - 1.0; vec3 clear = tint / max(max(tint.r, tint.g), max(tint.b, 0.05));
    pass = exp(-(1.0 - clear) * (0.30 + 1.1 * run) * uTint * 2.0) * (1.0 - mirror);
    // Clear glass is darkest just inside its outline, where it shows the dark room round it and not what is behind.
    pass *= 1.0 - 0.6 * smoothstep(0.45, 0.92, edge);
    // (Dec 26, 2026) Over a bright picture the glass shows by what it takes away, not by its own light: it lets less through there.
    pass *= mix(1.0, 0.38, gBright);
    float band = fract(along * 0.11 + n.x * 0.35 + n.y * 0.2 + uTime * 0.03 + hash1(id));
    vec3 film = band < 0.333 ? mix(uColor1, uColor2, band * 3.0) : band < 0.667 ? mix(uColor2, uColor3, band * 3.0 - 1.0) : mix(uColor3, uColor1, band * 3.0 - 2.0);
    float inner = (sqrt(max(1.0 - nv * nv, 0.0)) - 0.80) / 0.035;      // the bore's own edge, seen through the wall
    vec3 c = studio(r) * mirror * uReflect * 1.5 + tint * 0.07 * (1.0 + 3.0 * uBody) * mix(1.0, 0.2, gBright) * (0.45 + 0.55 * smoothstep(-0.6, 0.9, n.y)) * (0.5 + 0.5 * nv) + film * uFilm * edge * edge * 0.6 + mix(tint, vec3(1.0), 0.5) * (pow(edge, 6.0) * uRim * 0.40 + exp(-inner * inner) * uWall * 0.30 * (1.0 - cap));      // (no ring on a round end or elbow: there it drew a circle, like an eye in each corner)
    c += vec3(pow(max(dot(r, normalize(vec3(-0.4, 0.55, -0.75))), 0.0), uShine * 4.0) * uGloss);
    // (Dec 22, 2026) What makes a glass tube read as glass: a long, thin line of light down its length from a lamp above,
    // and a broader, coloured one from below on its other side.
    // (On a round end or elbow they are held back: there they drew a round spot, and the corner looked like a ball.)
    c += vec3(1.0, 0.98, 0.94) * uLines * (0.85 - 0.45 * cap) * pow(max(dot(n, normalize(vec3(-0.40, 0.78, -0.48))), 0.0), 48.0);
    c += mix(tint, uColor3, 0.5) * uLines * (0.30 - 0.26 * cap) * pow(max(dot(n, normalize(vec3(0.62, -0.55, 0.40))), 0.0), 12.0);
    c += tint * uLightIn * exp(-max(uGrow - along, 0.0) * 0.8) * (0.25 + 0.75 * edge) * (1.0 - step(uSteps, uGrow));
    return c * mix(1.0, 0.9, gBright);
}

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here
// (as in the Ink and Drip scenes). Without this the photo was added a second time over the whole scene, tubes included.
vec4 crystalOnly(vec2 uv) {
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}
void main() {
    float aspect = uRes.x / uRes.y;
    vec2 q = (vUV - 0.5) * vec2(aspect, 1.0);
    float c = cos(uTurn), s = sin(uTurn);
    vec3 ro = toGrid(vec3(0.0, 0.0, -uAway), c, s) / uCell, rd = normalize(toGrid(vec3(q, 3.0), c, s));
    // The nearest tube on this line of sight, and the nearest other tube behind it.
    float t1 = 1e3, t2 = 1e3, id1 = 0.0, id2 = 0.0, al1 = 0.0, al2 = 0.0, cap1 = 0.0, cap2 = 0.0;
    vec3 n1 = vec3(0.0), n2 = vec3(0.0), glow = vec3(0.0);
    for (int k = 0; k < 8; k++) {
        if (float(k) >= uPipes) break;
        float id = float(k) + uSeed * 9.0, tb = 1e3, alb = 0.0, capb = 0.0;
        vec3 pab = vec3(0.0), pbb = vec3(0.0);
        // Where the tube starts, and which way it first goes.
        vec3 pos = floor((vec3(hash1(id + 0.3), hash1(id + 1.9), hash1(id + 4.4)) * 2.0 - 1.0) * reachOf() + 0.5);
        vec3 dir = axisOf(hash1(id + 6.1), hash1(id + 7.7) < 0.5 ? -1.0 : 1.0);
        vec3 tint = mix(mix(uColor1, uColor2, hash1(id + 2.2)), uColor3, hash1(id + 8.8) * 0.7);
        // (Dec 22, 2026) Each tube runs on lines of its own, a third of a step off its neighbours' in each direction, so two
        // tubes can no longer lie in one another along a run (they used to share the grid's lines).
        // (Dec 23, 2026) Every tube has a place of its own in each of the three directions, so no two can pass through one
        // another where they cross either; for that the tubes must be thinner than uApart across.
        float fk = float(k), nk = max(floor(uPipes + 0.5), 1.0); vec3 own = (mod(vec3(fk, fk + 1.0, fk + 2.0), nk) - 0.5 * (nk - 1.0)) * uApart;
        for (int j = 0; j < 40; j++) {
            float fj = float(j);
            if (fj >= uSteps || fj >= uGrow) break;
            // The next piece: straight on, or a right-angle turn, never back and never out of the space.
            float h = hash1(id * 3.1 + fj * 7.3);
            if (h < uBendy) {
                vec3 turn = axisOf(hash1(id + fj * 3.7 + 1.1), hash1(id + fj * 5.3 + 2.9) < 0.5 ? -1.0 : 1.0);
                if (abs(dot(turn, dir)) < 0.5) dir = turn;
            }
            if (outside(pos + dir)) dir = dir.yzx;
            if (outside(pos + dir)) dir = -dir;
            float part = clamp(uGrow - fj, 0.0, 1.0);
            part = part * part * (3.0 - 2.0 * part);
            vec3 end = pos + dir * part;
            if (fj >= floor(uTail)) {
                vec3 from = fj < uTail ? mix(pos, pos + dir, fract(uTail)) : pos;
                // Round-ended pieces, met in space: along a straight run each round end lies inside the next piece, so
                // the tube is one smooth piece, and at a corner the round end is the elbow.
                float t = meet(ro, rd, from + own, end + own, uThick);
                if (t > 0.0 && t < tb) { tb = t; pab = from + own; pbb = end + own; float on = dot(ro + rd * t - from - own, dir); alb = fj + clamp(on, 0.0, 1.0); capb = on < 0.0 || on > length(end - from) ? 1.0 : 0.0; }
                // The point of light that draws the tube: at the growing end, while it grows.
                if (part < 1.0 || fj + 1.0 >= uSteps) {
                    vec3 b = view(end + own, c, s);
                    vec2 away = (q - b.xy) / (uThick * uCell * 3.0 / b.z);
                    glow += tint * uTip * (1.0 - step(uSteps, uGrow)) * exp(-dot(away, away) * 0.5);
                }
            }
            pos += dir;
        }
        if (tb < 1e2) {
            vec3 nb = roundAt(ro + rd * tb, pab, pbb, uThick);
            if (tb < t1) { t2 = t1; id2 = id1; al2 = al1; n2 = n1; cap2 = cap1; t1 = tb; id1 = id; al1 = alb; n1 = nb; cap1 = capb; }
            else if (tb < t2) { t2 = tb; id2 = id; al2 = alb; n2 = nb; cap2 = capb; }
        }
    }
    vec3 color = textureLod(uPicture, vUV, uBackSoft).rgb * uBack;
    gBright = smoothstep(0.25, 0.7, dot(textureLod(uPicture, vUV, 4.0).rgb, vec3(0.2126, 0.7152, 0.0722)));
    if (t1 < 1e2) {
        float zoom = 3.0 / length(vec3(q, 3.0));
        vec3 pass1, look1 = glassAt(n1, rd, id1, al1, cap1, pass1), nc = toCam(n1, c, s);
        // The picture behind, bent by the tube's roundness, each colour a little differently.
        vec2 off = nc.xy * uBend * (1.0 + 1.5 * dot(nc.xy, nc.xy));
        vec3 behind = vec3(textureLod(uPicture, vUV - off * (1.0 + 0.5 * uSplit), 0.0).r, textureLod(uPicture, vUV - off, 0.0).g, textureLod(uPicture, vUV - off * (1.0 - 0.5 * uSplit), 0.0).b) * uBack * 1.15;
        if (t2 < 1e2) {
            vec3 pass2, look2 = glassAt(n2, rd, id2, al2, cap2, pass2);
            float fog2 = clamp((t2 * uCell * zoom - uAway + 0.8) / 1.8, 0.0, 1.0) * uFog;
            behind = mix(color, mix(look2 + color * pass2, color, fog2), smoothstep(0.0, 0.10, dot(n2, -rd)));
        }
        float fog = clamp((t1 * uCell * zoom - uAway + 0.8) / 1.8, 0.0, 1.0) * uFog;
        // (the very edge fades over a pixel or two, so the outline is smooth, not stepped)
        color = mix(color, mix(look1 + behind * pass1, color, fog), smoothstep(0.0, 0.10, dot(n1, -rd)));
    }
    color += glow;
    vec4 crystal = crystalOnly(vUV);
    fragColor = vec4(crystal.rgb + color * (1.0 - crystal.a), 1.0);
}`;

// shaders/scene_fibre.glsl (D71): strands of glass fan out from the crystal and pulses of light race along them.
const FIBRE = HEAD + `
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform float uTime;
uniform float uTravel;      // how far the pulses have run along the strands; the music moves it on
uniform float uYaw;         // the camera's way round the tree, in radians
uniform float uPitch;       // the camera's height: 0 level, positive from above
uniform float uRoll;        // the camera's lean, in radians
uniform float uZoom;        // 1: the tree fills the picture's height; larger is closer
uniform vec2 uPan;          // where the crystal sits, in picture heights from the middle
uniform float uDist;        // how far off the camera is, in tree sizes: smaller is a wider lens
uniform float uSpread;      // 0 to 1: the bass opens the forks
uniform float uTrunks;      // strands leaving the crystal; each forks in two, three times
uniform float uReach;       // the tree's size, in picture heights, at zoom 1
uniform float uFork;        // how wide a fork opens
uniform float uBend;        // how smoothly a strand curves out of the one it forks from: 0 straight pieces, 1 one flowing curve
uniform float uDroop;       // how far the outer strands hang
uniform float uSway;        // how far the strands sway
uniform float uWidth;       // a strand's half width, in picture heights, at zoom 1
uniform float uStrand;      // how bright an unlit strand is
uniform float uPulses;      // pulses of light on a strand at once
uniform float uPulseLen;    // a pulse's tail, as a share of the gap to the next pulse
uniform float uPulse;       // a pulse's brightness
uniform float uGlow;        // the soft light round a pulse
uniform float uTip;         // the tips' brightness
uniform float uTipSize;     // a tip's size, in picture heights, at zoom 1
uniform float uFromPicture; // how much of a tip's colour comes from the picture where it is
uniform float uBack;        // the picture behind
uniform float uFog;         // how much the far strands fade
uniform float uStar;        // the cross of light at a tip as a pulse arrives
uniform vec3 uColor0;       // the palette, dark to bright
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

const float HUB = 0.1;      // the strands start this far from the middle, inside the crystal

float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec3 hash3(float n) { return vec3(hash1(n), hash1(n + 37.3), hash1(n + 71.9)); }
vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here.
vec4 crystalOnly(vec2 uv) {
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}

// A point of the tree as the camera sees it: xy on the picture, z its distance from the camera.
vec4 camTurn;               // the camera's turn and height as (cos, sin, cos, sin), worked out once a pixel in main
vec3 seen(vec3 p) {
    p.xz = vec2(camTurn.x * p.x - camTurn.y * p.z, camTurn.y * p.x + camTurn.x * p.z);
    p.yz = vec2(camTurn.z * p.y - camTurn.w * p.z, camTurn.w * p.y + camTurn.z * p.z);
    float z = uDist - p.z;
    return vec3(p.xy * uZoom * uReach * uDist / z, z);
}

void main() {
    camTurn = vec4(cos(uYaw), sin(uYaw), cos(uPitch), sin(uPitch));
    vec2 shape = vec2(uRes.x / uRes.y, 1.0);
    vec2 q = turned((vUV - 0.5) * shape - uPan, -uRoll);       // this pixel, in the camera's own frame
    vec3 back = texture(uPicture, vUV).rgb * uBack * (1.0 - 0.5 * smoothstep(0.2, 0.9, length((vUV - 0.5) * shape)));
    vec3 behind = vec3(0.0), front = vec3(0.0);                 // the light behind the crystal and in front of it
    vec3 d[16];
    vec3 e[16];
    for (int i = 0; i < 14; i++) {
        float k = float(i);
        if (k >= uTrunks) break;
        // A trunk leaves the crystal in its own direction, spread evenly over a ball.
        float up = 1.0 - 2.0 * (k + 0.5) / uTrunks, round = k * 2.39996 + 0.7;
        vec3 way = vec3(sqrt(1.0 - up * up) * cos(round), up, sqrt(1.0 - up * up) * sin(round));
        float h1 = hash1(k + 1.7), h3 = hash1(k * 7.3 + 4.4);
        vec3 own = mix(mix(uColor1, uColor2, smoothstep(0.0, 0.5, h3)), uColor3, smoothstep(0.5, 1.0, h3));
        own = mix(vec3(dot(own, vec3(0.3333))), own, 1.35);     // a little richer, so thin lines keep their colour
        float speed = 0.8 + 0.4 * h1, count = max(1.0, floor(uPulses + 0.5));
        float run = uTravel * speed + h1 * 7.0;
        e[0] = way * HUB;
        d[0] = way;
        // The tree: piece n forks into pieces 2n and 2n+1 (n from 1), four levels deep, 15 pieces and 8 tips a trunk.
        for (int n = 1; n < 16; n++) {
            int parent = n / 2;
            float level = n < 2 ? 0.0 : n < 4 ? 1.0 : n < 8 ? 2.0 : 3.0;
            float id = k * 16.0 + float(n);
            vec3 wobble = uSway * vec3(sin(uTime * 0.31 + id * 1.3), sin(uTime * 0.27 + id * 2.1), sin(uTime * 0.23 + id * 0.7));
            vec3 dir = n < 2 ? way : normalize(d[parent] + (hash3(id) - 0.5) * 2.0 * uFork * (1.0 + 0.35 * uSpread) + wobble);
            vec3 a = n < 2 ? e[0] : e[parent];
            float span = (0.4 - 0.07 * level) * (0.8 + 0.4 * hash1(id * 3.3));
            vec3 b = a + dir * span;
            b.y -= uDroop * level * 0.08;
            // The piece is a curve: it leaves the fork the way its parent was heading and bends round to its own end,
            // so a strand reads as one flowing length of glass and not as sticks joined at the forks.
            vec3 c = mix((a + b) * 0.5, a + d[parent] * span * 0.5, n < 2 ? 0.0 : uBend);
            d[n] = normalize(b - c);
            e[n] = b;
            vec3 A = seen(a), B = seen(b), C = seen(c);
            // Nothing of this piece reaches a pixel well outside the box round its three points.
            float room = (uWidth * 10.0 + uTipSize * 14.0) * uZoom * uDist / min(min(A.z, B.z), C.z);
            vec2 low = min(min(A.xy, B.xy), C.xy) - room, high = max(max(A.xy, B.xy), C.xy) + room;
            if (q.x < low.x || q.y < low.y || q.x > high.x || q.y > high.y) continue;
            vec2 pa = q - A.xy, ba = B.xy - A.xy;
            float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0.0, 1.0);
            vec2 on = mix(mix(A.xy, C.xy, t), mix(C.xy, B.xy, t), t), go = mix(C.xy - A.xy, B.xy - C.xy, t);
            vec2 off = q - on;
            // One step nearer the closest point of the curve, then the distance across it.
            t = clamp(t + dot(off, go) / max(2.0 * dot(go, go), 1e-8), 0.0, 1.0);
            on = mix(mix(A.xy, C.xy, t), mix(C.xy, B.xy, t), t);
            off = q - on;
            float dist = length(off), z = mix(A.z, B.z, t);
            float size = uZoom * uDist / z;                                              // nearer strands are larger
            float fade = clamp(1.0 - uFog * (z - uDist + 1.0) * 0.5, 0.15, 1.0);         // and the far ones fade
            float w = uWidth * size * (1.0 - 0.15 * level);
            vec3 light = vec3(0.0);
            if (dist < w * 10.0) {
                float line = 1.0 - smoothstep(w * 0.4, w, dist);
                // The pulses run from the crystal outward and part in two at every fork.
                float s = (level + t) * 0.25;
                float after = fract(run - s * count);                                    // 0 at a pulse's head, rising along its tail
                float pulse = exp(-after / uPulseLen) * smoothstep(0.0, 0.05, after);
                float ends = smoothstep(0.0, 0.3, level + t);                             // no soft light at the root, inside the crystal
                light += own * (uStrand * (line + 0.3 * ends * exp(-dist / (w * 3.0))) + uPulse * pulse * (line + uGlow * ends * exp(-dist / (w * 4.0))));
            }
            if (n >= 8) {
                // A tip: a point of light that swells as each pulse reaches it, coloured partly by the picture there.
                float reach = exp(-fract(run - count) / 0.45);
                float ts = uTipSize * size;
                float dt = length(q - B.xy);
                if (dt < ts * 14.0) {
                    vec3 tint = mix(own, texture(uPicture, 0.5 + (turned(B.xy, uRoll) + uPan) / shape).rgb + 0.06, uFromPicture);
                    vec2 at = abs(q - B.xy);
                    float star = uStar * reach * reach * (exp(-at.x / (ts * 5.0) - at.y / (ts * 0.35)) + exp(-at.y / (ts * 5.0) - at.x / (ts * 0.35)));
                    light += tint * uTip * (0.3 + 0.7 * reach) * (exp(-dt * dt / (ts * ts)) + 0.25 * exp(-dt / (ts * 3.5)) + star);
                }
            }
            // Strands on the camera's side of the crystal show over it, once they are clear of its middle.
            float near = smoothstep(0.0, 0.25, uDist - z) * smoothstep(0.3, 0.6, length(mix(a, b, t)));
            behind += light * fade * (1.0 - near);
            front += light * fade * near;
        }
    }
    vec4 crystal = crystalOnly(0.5 + q / (shape * max(uZoom, 0.01)));
    fragColor = vec4((back + behind) * (1.0 - crystal.a) + crystal.rgb + front, 1.0);
}
`;

const CITY = HEAD + `
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform float uTime;
uniform float uPulse;       // the beat, fading from 1 to 0
uniform float uDrop;        // a drop, fading from 1 to 0
uniform vec4 uBandsA;       // the sixteen bands' levels, 0 to 1, the bass first
uniform vec4 uBandsB;
uniform vec4 uBandsC;
uniform vec4 uBandsD;
uniform float uOrderA;      // which band a building takes now: 0 up and down the street, 1 the bass beside the street, 2 scattered
uniform float uOrderB;      // which it takes next
uniform float uMorph;       // how far from one to the other, 0 to 1
uniform float uTravel;      // how far down the street the camera has come, in blocks
uniform float uWide;        // the bass, smoothed, 0 to 1
uniform float uBassWide;    // how much of the gap between buildings the bass closes
uniform float uTall;        // the tallest building, in blocks
uniform float uFloor;       // the height a silent band's building keeps, as a share of that
uniform float uWindows;     // windows along one block
uniform float uLit;         // the share of windows that are lit
uniform float uWindowLight; // a lit window's brightness
uniform float uWall;        // a wall's brightness
uniform float uRoof;        // the bright line along a roof
uniform float uHaze;        // the glow of the far end of the street
uniform float uMirror;      // how much the wet street reflects
uniform float uSky;         // the picture's brightness as the sky
uniform float uSkySoft;     // how far out of focus it is
uniform float uEye;         // the camera's height above the street, in blocks
uniform float uLook;        // how far up it looks
uniform float uSway;        // how far it drifts from side to side, in blocks
uniform float uLensLong;      // its lens: higher is a longer lens
uniform float uReach;       // how many blocks away the street is lost in haze
uniform float uLamps;       // the street lamps' light
uniform float uNeon;        // the shop signs' light
uniform float uMeter;       // the level strips up the corners
uniform float uPuddles;     // how much of the road lies under water, 0 to 1
uniform float uStars;       // the stars' light
uniform float uCross;       // every how many blocks a cross street opens
uniform vec4 uGem;          // the crystal's place in the street: x how much it is there (0: the flat picture over the scene, as it was), y how far ahead of the camera (blocks), z its height over the road, w its radius (blocks)
uniform vec3 uGemLight;     // x its mirror image in the wet road, y its light on the road under it, z how far it drifts to either side (blocks)
uniform vec4 uBall;         // the mirror ball's spots of light on the street: x how bright (0: none), y the ball's turn (radians), z how many facets go round it, w a spot's size (share of its facet)
vec3 gGem;                  // the crystal's place in the street (set in main)
uniform float uCrown;       // the share of the buildings that step in to a narrower upper part (0: plain boxes, as before)
uniform vec2 uCam;          // the camera's place across the street, in blocks from its middle, and how far it is turned to one side (radians)
uniform vec4 uLife;         // the street's life: x how much the dancers show (0: none), y how much the cars show, z the beat within the bar (0 to 4, running on smoothly), w the traffic's clock: how far it has come, in blocks
uniform vec4 uLifeLook;     // x a dancer's height in blocks, y a car's size (1: a fifth of a block wide), z the light on the dancers and on the cars' paint, w the cars' lamps
uniform vec4 uLifeSolid;    // the dancers and cars as solid, lit bodies: x 1 solid, 0 the flat ones; z how dark the road is under them; w the light the cars' lamps lay on the road
uniform vec4 uWinMeter;     // (Dec 30, 2026) the windows as the level meter: x on or off, y the light of the windows above the building's level against those below, z the bright floor at the level itself, w the level a silent band's building keeps (a share of its height)
uniform vec3 uRoofs;        // (Dec 30, 2026) things on the roofs: x the share of buildings that carry one (a water tower, a sign or an aerial), y their size, z their lights
uniform vec3 uColor0;       // the palette, dark to bright
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

// ZERO is always 0, but the graphics driver cannot know that, so it keeps each loop below as a loop. Windows drivers otherwise write
// every pass of every loop out in full, and this shader then took 11 to 60 seconds to build before the scene could show.
#define ZERO int(min(uTime, 0.0))
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }

float bandAt(int i) {
    if (i < 4) return uBandsA[i];
    if (i < 8) return uBandsB[i - 4];
    if (i < 12) return uBandsC[i - 8];
    return uBandsD[i - 12];
}
// The level at a place along the bands, 0 (the lowest bass) to 1 (the highest treble).
float level(float f) {
    float x = clamp(f, 0.0, 1.0) * 15.0;
    int i = int(floor(x));
    return mix(bandAt(i), bandAt(min(i + 1, 15)), fract(x));
}
// Which band the building on a block belongs to, for one order.
float bandOf(float order, vec2 cell) {
    if (order < 0.5) return abs(fract(cell.y / 16.0) * 2.0 - 1.0);                      // up the street: bass to treble and back
    if (order < 1.5) return clamp((abs(cell.x + 0.5) - 1.5) / 3.0, 0.0, 1.0) * 0.7 + 0.3 * hash(cell + 3.0);   // the bass beside the street
    return hash(cell + 5.0);                                                             // scattered
}
// How tall the building on a block is, in blocks: as tall as its band is loud, over a floor of
// its own. The street and the cross streets have none. A drop sinks the city into the ground.
float tallOf(vec2 cell) {
    if (cell.x == 0.0 || cell.x == -1.0 || mod(cell.y, uCross) < 0.5) return 0.0;      // the road is two blocks wide, the camera on its middle
    float f = mix(bandOf(uOrderA, cell), bandOf(uOrderB, cell), uMorph);
    float own = hash(cell);
    return uTall * (uFloor * (0.5 + own) + (1.0 - uFloor) * level(f) * (0.55 + 0.45 * hash(cell + 9.0))) * (1.0 - sin(uDrop * 3.14159));
}

// Where a ray meets a box, or -1; n: the face it met.
float boxHit(vec3 ro, vec3 rd, vec3 lo, vec3 hi, vec2 sgn, out vec3 n) {
    vec3 t0 = (lo - ro) / rd, t1 = (hi - ro) / rd, tmin = min(t0, t1), tmax = max(t0, t1);
    float tn = max(max(tmin.x, tmin.y), tmin.z), tf = min(min(tmax.x, tmax.y), tmax.z);
    n = tn == tmin.x ? vec3(-sgn.x, 0.0, 0.0) : tn == tmin.y ? vec3(0.0, -sign(rd.y), 0.0) : vec3(0.0, 0.0, -sgn.y);
    return tn < tf && tn > 0.0 ? tn : -1.0;
}

// The first building a ray meets, going block by block. Returns how far along the ray, or -1;
// n: the face it met; cell: the building's block; top: its height.
float trace(vec3 ro, vec3 rd, int steps, out vec3 n, out vec2 cell, out float top) {
    n = vec3(0.0); cell = vec2(0.0); top = 0.0;
    vec2 c = floor(ro.xz), sgn = sign(rd.xz), inv = 1.0 / abs(rd.xz);
    vec2 next = (c + max(sgn, 0.0) - ro.xz) / rd.xz;
    float half_ = 0.5 * mix(0.74, 0.96, uBassWide * uWide);        // the bass widens every building
    for (int i = ZERO; i < steps; i++) {
        float h = tallOf(c);
        if (h > 0.0) {
            // (Dec 29, 2026) Some buildings step in to a narrower upper part: a lower box to its shoulder, and a slimmer one on it.
            float low = hash(c + 4.0) < uCrown ? h * mix(0.5, 0.8, hash(c + 6.0)) : h, slim = half_ * mix(0.5, 0.78, hash(c + 8.0));
            vec3 n1, n2; vec2 mid = c + 0.5;
            float a = boxHit(ro, rd, vec3(mid.x - half_, -1.0, mid.y - half_), vec3(mid.x + half_, low, mid.y + half_), sgn, n1);
            float b = low < h ? boxHit(ro, rd, vec3(mid.x - slim, low - 1e-3, mid.y - slim), vec3(mid.x + slim, h, mid.y + slim), sgn, n2) : -1.0;
            // (Dec 30, 2026) Something on the roof gives the building an outline against the sky: a water tower, a sign that
            // stands on the edge over the street, or an aerial. One more box; top comes back as minus its kind.
            float item = -1.0, kind = 0.0; vec3 n3;
            if (uRoofs.x > 0.0 && hash(c + 51.0) < uRoofs.x) {
                float k = hash(c + 53.0), sz = uRoofs.y, wide = low < h ? slim : half_;
                vec2 at = mid + (vec2(hash(c + 55.0), hash(c + 57.0)) - 0.5) * wide;
                vec3 lo3, hi3;
                if (k < 0.34) { kind = 1.0; lo3 = vec3(at.x - 0.07 * sz, h + 0.03 * sz, at.y - 0.07 * sz); hi3 = vec3(at.x + 0.07 * sz, h + 0.17 * sz, at.y + 0.07 * sz); }
                else if (k < 0.67) { kind = 2.0; float ex = mid.x + (mid.x > 0.0 ? -1.0 : 1.0) * wide * 0.9; lo3 = vec3(ex - 0.012, h + 0.02 * sz, mid.y - wide * 0.7); hi3 = vec3(ex + 0.012, h + 0.17 * sz, mid.y + wide * 0.7); }
                else { kind = 3.0; float thin = max(0.008, length(mid - ro.xz) * 0.0012); lo3 = vec3(at.x - thin, h, at.y - thin); hi3 = vec3(at.x + thin, h + 0.36 * sz * (0.6 + 0.8 * hash(c + 59.0)), at.y + thin); }
                item = boxHit(ro, rd, lo3, hi3, sgn, n3);
            }
            float best = -1.0;
            if (a > 0.0) { best = a; n = n1; top = low; }
            if (b > 0.0 && (best < 0.0 || b < best)) { best = b; n = n2; top = h; }
            if (item > 0.0 && (best < 0.0 || item < best)) { best = item; n = n3; top = -kind; }
            if (best > 0.0) { cell = c; return best; }
        }
        if (next.x < next.y) { c.x += sgn.x; next.x += inv.x; } else { c.y += sgn.y; next.y += inv.y; }
    }
    return -1.0;
}

vec3 hazeColor() { return mix(uColor1, uColor2, 0.6) * uHaze; }
vec3 lampColor() { return mix(uColor3, vec3(1.0, 0.78, 0.5), 0.45); }
// The street lamps: one each side of the road every two blocks. The light one throws on a place near it.
vec3 lampLight(vec3 p) {
    vec3 d = p - vec3(sign(p.x) * 0.86, 0.34, floor(p.z * 0.5) * 2.0 + 1.0);
    return lampColor() * uLamps / (1.0 + 26.0 * dot(d, d));
}
// The lamps a ray passes on its way, up to the first thing it meets: a bright point and its halo in the damp air.
vec3 lampGlow(vec3 ro, vec3 rd, float far) {
    float sum = 0.0, z0 = floor(ro.z * 0.5) * 2.0 + 1.0;
    for (int i = ZERO; i < 9; i++) for (int k = ZERO; k < 2; k++) {
        vec3 to = vec3(k == 0 ? -0.86 : 0.86, 0.34, z0 + 2.0 * float(i) * sign(rd.z)) - ro;
        float t = dot(to, rd); if (t < 0.0 || t > far) continue;
        vec3 off = to - rd * t; float d2 = dot(off, off);
        sum += (0.7 / (1.0 + d2 * 9000.0) + 0.10 / (1.0 + d2 * 260.0)) * exp(-t / uReach);
    }
    return lampColor() * uLamps * min(sum, 0.8);
}
// The sky a ray sees: the picture, soft and dim, cloud lit from below by the city, stars between, and the glow of the street's far end low down.
vec3 skyAt(vec3 rd) {
    vec2 uv = vec2(0.5 + 0.5 * rd.x / max(abs(rd.z), 0.3), 0.5 + 0.8 * rd.y);
    float up = max(rd.y, 0.0);
    vec3 color = textureLod(uPicture, clamp(uv, 0.0, 1.0), uSkySoft).rgb * uSky + hazeColor() * exp(-up * 7.0);
    vec2 c = rd.xz / (up + 0.14) * 0.8 + vec2(uTime * 0.012, 0.0);
    float cloud = smoothstep(0.42, 0.78, 0.6 * vnoise(c) + 0.3 * vnoise(c * 2.3 + 5.0) + 0.1 * vnoise(c * 5.1 + 9.0)) * smoothstep(0.02, 0.22, up);
    color = mix(color, hazeColor() * (0.30 + 0.5 * exp(-up * 3.0)) + uColor1 * 0.10, 0.6 * cloud);
    vec2 s = rd.xz / (up + 0.2) * 70.0;
    color += uStars * step(0.985, hash(floor(s))) * smoothstep(0.4, 0.0, length(fract(s) - 0.5)) * (1.0 - cloud) * smoothstep(0.12, 0.45, up);
    return color;
}
// A building's face where a ray met it: a wall lit from the street, windows of its own make with rooms lit by chance,
// a shop and its sign at the street, a level strip up the corners of some, a bright roof line.
vec3 face(vec3 p, vec3 n, vec2 cell, float top, float far) {
    float own = hash(cell + 2.0), make = hash(cell + 21.0);
    vec3 wall = mix(uColor0, uColor1, 0.2 + 0.3 * own) * uWall;
    if (top < -0.5) {                                                                   // something on the roof
        vec3 metal = wall * (0.45 + 0.5 * abs(n.x)) + (wall + uColor1 * 0.25) * lampLight(p);
        float roofY = tallOf(cell);
        if (top > -1.5) return metal * (0.7 + 0.5 * step(0.5, fract((p.y - roofY) * 40.0 / max(uRoofs.y, 0.2)))) + hazeColor() * 0.08;      // a water tower: a banded tank
        if (top > -2.5) {                                                               // a sign: rows of lit letters, facing the street
            float letters = step(0.3, fract(p.z * 22.0 + own * 7.0)) * step(0.2, fract((p.y - roofY) * 14.0 / max(uRoofs.y, 0.2))) * step(0.08, hash(vec2(floor(p.z * 22.0 + own * 7.0), make)));
            vec3 glow = mix(uColor3, mix(uColor1, uColor2, 0.7) * 1.6, step(0.5, hash(cell + 37.0)));
            return abs(n.x) > 0.5 ? glow * uNeon * uRoofs.z * (0.12 + 0.88 * letters) : metal * 0.4;
        }
        float tip = roofY + 0.36 * uRoofs.y * (0.6 + 0.8 * hash(cell + 59.0));         // an aerial, a steady light at its tip
        return metal * 0.6 + uColor3 * uRoofs.z * 1.6 * smoothstep(0.03, 0.0, tip - p.y);
    }
    if (n.y > 0.5) return wall * 0.6;
    float along = abs(n.x) > 0.5 ? p.z : p.x, mid = abs(n.x) > 0.5 ? cell.y + 0.5 : cell.x + 0.5;
    float u = (along - mid) / (0.5 * mix(0.74, 0.96, uBassWide * uWide));          // -1 to 1 across the face
    // Far away the windows are too small to draw one by one: they melt into their average light.
    float sharp = clamp(uRes.y / (far * uWindows * 14.0), 0.0, 1.0);
    wall *= 1.0 + 0.35 * (vnoise(vec2(along * 46.0, p.y * 7.0)) - 0.5) * sharp;         // streaks down the wall
    vec3 color = wall * (0.55 + 0.45 * abs(n.x)) * (0.75 + 0.55 * exp(-p.y * 1.4)) * smoothstep(1.02, 0.90, abs(u)) + (wall + uColor1 * 0.25) * lampLight(p);
    // The windows: punched, in ribbons, or a wall of glass.
    vec2 scale = make < 0.4 ? vec2(1.0, 1.25) : make < 0.7 ? vec2(0.5, 1.6) : vec2(1.6, 0.9);
    vec2 lo = make < 0.4 ? vec2(0.25, 0.30) : make < 0.7 ? vec2(0.04, 0.36) : vec2(0.07, 0.07), hi = make < 0.4 ? vec2(0.75, 0.74) : make < 0.7 ? vec2(0.96, 0.80) : vec2(0.93, 0.93);
    vec2 w = vec2(along, p.y) * uWindows * scale, id = floor(w), in_ = fract(w), e = min(fwidth(w), vec2(0.2));
    float pane = smoothstep(lo.x - e.x, lo.x + e.x, in_.x) * smoothstep(hi.x + e.x, hi.x - e.x, in_.x) * smoothstep(lo.y - e.y, lo.y + e.y, in_.y) * smoothstep(hi.y + e.y, hi.y - e.y, in_.y);
    float r = hash(id + cell * 17.0 + n.xz * 3.0), on = step(r, uLit);
    vec2 g = clamp((in_ - lo) / (hi - lo), 0.0, 1.0);
    // A lit room: brighter toward the ceiling, some with a blind part of the way down, each its own strength.
    float blind = step(1.0 - 0.7 * hash(id + cell + 7.0) * step(0.45, hash(id + cell + 8.0)), g.y);
    float room = (0.5 + 0.5 * g.y) * (0.55 + 0.45 * hash(id + 11.0 + cell)) * mix(1.0, 0.4, blind);
    vec3 glass = uColor1 * 0.07 + hazeColor() * 0.16 * (1.0 - g.y) * (0.5 + 0.5 * abs(n.x));     // dark glass holds a little of the street's glow
    vec3 lamp = mix(uColor2, uColor3, hash(id + cell + 3.0));
    // (Dec 30, 2026) The windows as the level meter: the floors up to the building's own level are lit in the palette's
    // bright colour, the floors above it in its cool one, and the floor at the level itself is the bright bar of a meter.
    // The level is the building's band, so the bar climbs and falls with the music; no more rooms are lit than before.
    if (uWinMeter.x > 0.5) {
        float rowH = 1.0 / (uWindows * scale.y), floorY = (id.y + 0.5) * rowH;
        float lvl = level(mix(bandOf(uOrderA, cell), bandOf(uOrderB, cell), uMorph));
        float mark = max(tallOf(cell), 0.05) * (uWinMeter.w + (1.0 - uWinMeter.w) * lvl);
        float under = smoothstep(mark + 0.6 * rowH, mark - 0.6 * rowH, floorY), bar = 1.0 - smoothstep(0.0, 1.1 * rowH, abs(floorY - mark));
        on = max(on, step(r, 0.9) * bar * step(0.01, uWinMeter.z));                       // the floor at the level is lit almost end to end
        lamp = mix(mix(uColor1, uColor2, 0.75) * uWinMeter.y, mix(uColor2, uColor3, 0.5 + 0.5 * hash(id + cell + 3.0)), under) * (1.0 + uWinMeter.z * bar);
    }
    vec3 win = mix(glass, lamp * room * 1.5 * uWindowLight, on);
    color = mix(color + mix(uColor2, uColor3, 0.5) * 0.22 * uLit * uWindowLight, mix(color, win, pane), sharp);
    // At the street: a shop window, and a sign over it.
    if (p.y < 0.215 && hash(cell + 31.0) < 0.55) {
        float shop = hash(cell + 33.0 + n.xz), post = smoothstep(0.06, 0.10, abs(fract(along * 5.0) - 0.5) * 2.0 * 0.5 + 0.05);
        vec3 lit = mix(uColor2, uColor3, shop) * uWindowLight * (0.22 + 0.5 * smoothstep(0.0, 0.15, p.y)) * (0.6 + 0.4 * hash(vec2(floor(along * 5.0), shop))) * (0.8 + 0.2 * step(0.35, fract(p.y * 34.0)));
        color = mix(color, p.y < 0.15 ? lit * post * smoothstep(0.012, 0.03, p.y) : wall * 0.4, smoothstep(0.98, 0.9, abs(u)));
        float sign_ = smoothstep(0.022, 0.012, abs(p.y - 0.183)) * step(abs(u - (shop - 0.5) * 0.6), 0.25 + 0.3 * hash(cell + 35.0));
        color += mix(uColor3, mix(uColor1, uColor2, 0.7) * 1.6, step(0.5, hash(cell + 37.0 + n.xz))) * uNeon * sign_ * (0.75 + 0.25 * step(0.3, fract(along * 9.0 + shop)));
    }
    // A strip of lights up the corners of some: the band's level, as tall as the building.
    if (hash(cell + 41.0) < 0.45) {
        float strip = smoothstep(0.90, 0.93, abs(u)) * smoothstep(1.0, 0.97, abs(u)) * step(0.22, p.y) * mix(0.7, step(fract(p.y * 16.0), 0.7), sharp);
        color += mix(uColor2, uColor3, clamp(p.y / uTall, 0.0, 1.0)) * uMeter * strip;
    }
    return color + uColor3 * uRoof * smoothstep(0.035, 0.0, top - p.y);
}
// What a ray sees: a building, or the sky; and the lamps on the way.
// How far p is from the line from a to b.
float segTo(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0)); }

vec3 ballSpots(vec3 p, vec3 n);      // (written out further down)
// One round limb of a dancer, from a to b, r thick. Where p is nearer to it than to the limbs before (or inside it), best
// becomes: x how far p is from it (under 0: inside), yzw which way its round surface faces there (z toward the viewer).
void limbTo(vec2 p, vec2 a, vec2 b, float r, inout vec4 best) {
    vec2 pa = p - a, ba = b - a, off = pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    float len = length(off), d = len - r;
    if (d < best.x || d < 0.0) { float side = min(len / r, 1.0); best = vec4(d, off / max(len, 1e-5) * side, sqrt(1.0 - side * side)); }
}
float gCollar, gBelt;       // the dancer in hand: how high its collar and its belt are
// A dancer, in a frame one dancer tall with the feet at the bottom middle: x how far p is from the body (under 0: inside it),
// yzw which way the body's surface faces there (Dec 30, 2026: the limbs are round and lit; before, a flat shape).
// (Every move comes round within the bar, so nothing jumps where the beat count starts again.)
vec4 dancer(vec2 p, float who) {
    float beat = uLife.z, h1 = hash(vec2(who, 3.0)), h2 = hash(vec2(who, 7.0)), kind = floor(h2 * 4.0);
    float b = sin(3.14159 * fract(beat + 0.5 * floor(h1 * 2.0))), dip = 0.05 * b * b;             // down and up, once a beat
    float sway = 0.055 * sin(3.14159 * beat + h2 * 6.2832);                                        // side to side, every two beats
    vec2 hip = vec2(sway, 0.50 - dip), neck = vec2(sway * 0.4, 0.79 - dip), head = neck + vec2(sway * 0.3, 0.115);
    vec2 footL = vec2(-0.09, 0.0), footR = vec2(0.09, 0.0);
    vec2 kneeL = mix(footL, hip, 0.5) + vec2(-0.03 - dip, 0.0), kneeR = mix(footR, hip, 0.5) + vec2(0.03 + dip, 0.0);
    // The arms: both up and waving; one up as the other comes down; out wide and rocking; or swinging low.
    vec2 shL = neck + vec2(-0.075, -0.02), shR = neck + vec2(0.075, -0.02);
    float a = 3.14159 * beat * (kind < 1.5 ? 1.0 : 0.5) + h1 * 6.2832, sw = sin(a), cw = cos(a);
    float upL = kind < 0.5 ? 1.0 : kind < 1.5 ? 0.5 + 0.5 * sw : kind < 2.5 ? 0.2 * sw : -0.7, upR = kind < 0.5 ? 1.0 : kind < 1.5 ? 0.5 - 0.5 * sw : kind < 2.5 ? -0.2 * sw : -0.7;
    float outL = kind < 0.5 ? 0.35 + 0.3 * sw : kind < 1.5 ? 0.5 : kind < 2.5 ? 1.0 : 0.45 + 0.35 * cw, outR = kind < 0.5 ? 0.35 - 0.3 * sw : kind < 1.5 ? 0.5 : kind < 2.5 ? 1.0 : 0.45 - 0.35 * cw;
    vec2 handL = shL + vec2(-0.2 * outL, 0.22 * upL), handR = shR + vec2(0.2 * outR, 0.22 * upR);
    vec2 elbL = mix(shL, handL, 0.5) + vec2(-0.05, -0.05 * (1.0 - abs(upL))), elbR = mix(shR, handR, 0.5) + vec2(0.05, -0.05 * (1.0 - abs(upR)));
    gCollar = neck.y + 0.03; gBelt = hip.y;
    vec4 best = vec4(1e3, 0.0, 0.0, 1.0);
    limbTo(p, hip, kneeL, 0.04, best); limbTo(p, kneeL, footL, 0.04, best); limbTo(p, hip, kneeR, 0.04, best); limbTo(p, kneeR, footR, 0.04, best);
    limbTo(p, hip, neck, 0.075, best); limbTo(p, head, head, 0.075, best);
    limbTo(p, shL, elbL, 0.03, best); limbTo(p, elbL, handL, 0.03, best); limbTo(p, shR, elbR, 0.03, best); limbTo(p, elbR, handR, 0.03, best);
    return best;
}

// A car seen from its end, in a frame where it is two wide and stands on the road. x: how far p is from its body (under 0:
// inside), y its lamps, z its wheels, w its glass. Its make never stays: low and wide to tall and narrow, square to round;
// the bass squashes it and it hops in time.
vec4 car(vec2 p, float who) {
    float make = 0.5 + 0.5 * sin(uTime * 0.35 + who * 2.4), round_ = mix(0.08, 0.3, 0.5 + 0.5 * sin(uTime * 0.23 + who * 1.3));
    float squash = 0.12 * uWide, hop = 0.05 * abs(sin(3.14159 * 0.5 * uLife.z + who));
    vec2 q = vec2(p.x / (1.0 + squash), (p.y - hop) / (1.0 - squash));
    float bw = mix(1.0, 0.72, make), bh = mix(0.3, 0.46, make), by = 0.22 + bh;
    float body = length(max(abs(q - vec2(0.0, by)) - vec2(bw, bh) + round_, 0.0)) - round_;
    float cwide = bw * mix(0.62, 0.9, make), ch = mix(0.2, 0.32, make), cy = by + bh + ch * 0.8;
    float cab = length(max(abs(q - vec2(0.0, cy)) - vec2(cwide, ch) + round_, 0.0)) - round_;
    float glass = smoothstep(0.03, -0.03, length(max(abs(q - vec2(0.0, cy + 0.03)) - vec2(cwide - 0.16, ch - 0.13), 0.0)) - 0.05);
    float lamps = smoothstep(0.2, 0.1, length(vec2(abs(q.x) - bw * 0.7, (q.y - by) * 1.7)));
    lamps = max(lamps, 0.6 * uLifeSolid.x * smoothstep(0.07, 0.03, abs(q.y - by)) * step(abs(q.x), bw * 0.86));      // a bar of light across, between the lamps
    float wheels = step(abs(abs(p.x) - bw * 0.76), 0.17) * step(0.0, p.y) * step(p.y, 0.3);
    return vec4(min(body, cab), lamps, wheels, glass);
}

// The street's life: the dancers on the pavements and the cars in the road, the far ones first. It returns their light and
// how much of the line of sight they cover; near: how far off the nearest of them is.
vec4 life(vec3 ro, vec3 rd, float far, out float near) {
    near = 1e3; vec4 sum = vec4(0.0);
    if (rd.z < 1e-3 || uLife.x + uLife.y <= 0.0) return sum;
    float z0 = floor(ro.z), gap = 2.5;
    for (int i = 6 + ZERO; i >= 0; i--) {
        for (int s = ZERO; s < 2; s++) {
            float side = s == 0 ? -1.0 : 1.0;
            // A dancer: one on each pavement in every block, none where a cross street opens.
            float block = z0 + float(i), who = hash(vec2(block, side)) * 97.0;
            float t = (block + 0.2 + 0.6 * hash(vec2(block, side + 5.0)) - ro.z) / rd.z;
            if (uLife.x > 0.0 && t > 0.02 && t < far && mod(block, uCross) > 0.5) {
                vec3 p = ro + rd * t; vec2 f = vec2(p.x - side * (0.87 + 0.07 * hash(vec2(block, side + 9.0))), p.y) / uLifeLook.x;
                if (abs(f.x) < 0.6 && f.y > -0.03 && f.y < 1.3) {
                    vec4 body = dancer(f, who); float d = body.x, cover = smoothstep(0.012, -0.012, d) * uLife.x, pick = hash(vec2(who, 1.0));
                    vec3 tint = pick < 0.34 ? uColor1 : pick < 0.67 ? uColor2 : uColor3;
                    vec3 lit = lampLight(p), c = ((tint * 0.7 + 0.06) * (0.55 + lit) + tint * 0.6 * smoothstep(-0.05, 0.0, d)) * uLifeLook.z;      // lit by the lamps, with a bright edge
                    if (uLifeSolid.x > 0.5) {
                        // A solid body (Dec 30, 2026): skin above the collar, the top in the dancer's colour, dark trousers; round limbs lit from
                        // above, darker where they turn away, a rim of light against the dark, and the mirror ball's spots on them.
                        vec3 cloth = f.y > gCollar ? vec3(0.62, 0.47, 0.4) * (0.5 + 0.5 * tint) : f.y < gBelt ? tint * 0.2 + uColor0 * 0.12 + 0.02 : tint * 0.62 + 0.05;
                        float rim = 1.0 - body.w;
                        c = (cloth * (0.3 + (0.5 + 0.5 * body.z) * (0.45 + lit)) * (0.5 + 0.5 * body.w) + rim * rim * (tint * 0.45 + lampColor() * 0.3) + ballSpots(p, vec3(body.y, body.z, -body.w))) * uLifeLook.z;
                    }
                    c = mix(hazeColor(), c, exp(-t / uReach));
                    sum = vec4(mix(sum.rgb, c, cover), mix(sum.a, 1.0, cover)); if (cover > 0.5) near = min(near, t);
                }
            }
            // A car: the left lane comes toward the camera, the right lane goes its way, slower than the camera.
            float shift = side < 0.0 ? -uLife.w : 0.35 * uLife.w, n = floor((ro.z - shift) / gap) + float(i), whoCar = hash(vec2(n, side * 3.0)) * 61.0;
            t = (n * gap + shift - ro.z) / rd.z;
            if (uLife.y > 0.0 && t > 0.02 && t < far) {
                vec3 p = ro + rd * t; vec2 f = vec2(p.x - side * 0.37, p.y) / (0.1 * uLifeLook.y);
                if (abs(f.x) < 1.9 && f.y > -0.05 && f.y < 2.4) {
                    vec4 k = car(f, whoCar); float pick = hash(vec2(whoCar, 2.0));
                    vec3 tint = pick < 0.34 ? uColor1 : pick < 0.67 ? uColor2 : uColor3, lampTint = side < 0.0 ? vec3(1.0, 0.93, 0.8) : vec3(1.0, 0.1, 0.06);
                    float bodyOn = smoothstep(0.03, -0.03, k.x), cover = max(bodyOn, k.z) * uLife.y, fog = exp(-t / uReach);
                    vec3 paint = (tint * 0.5 + 0.04) * (0.35 + lampLight(p)) * (0.75 + 0.5 * smoothstep(0.6, 1.6, f.y)) * uLifeLook.z;
                    vec3 c = mix(mix(paint, uColor0 * 0.25 + 0.02, k.w * bodyOn), vec3(0.012), k.z * (1.0 - bodyOn));
                    c += tint * 0.7 * uLifeLook.z * smoothstep(0.06, 0.0, abs(k.x)) * step(f.y, 0.5);           // a line of light under its sill
                    if (uLifeSolid.x > 0.5) {
                        // A solid body (Dec 30, 2026): glossy paint that turns away toward its edges, lit from above, with the dim sky in it and
                        // a streak of the street lamps along its shoulders; dark glass, lighter toward the roof; the mirror ball's spots on it.
                        vec2 away = normalize(vec2(f.x, (f.y - 0.8) * 1.4) + 1e-4); float turn = smoothstep(-0.3, 0.0, k.x), up = away.y * turn;
                        vec3 lit = lampLight(p), gloss = (lampColor() * 0.5 + tint * 0.3) * pow(clamp(up, 0.0, 1.0), 5.0);
                        paint = ((tint * 0.5 + 0.04) * (0.22 + (0.5 + 0.5 * up) * (0.45 + lit)) * (1.0 - 0.45 * turn * (1.0 - max(up, 0.0))) + hazeColor() * 0.25 * turn + gloss + ballSpots(p, vec3(away * turn, turn - 1.0))) * uLifeLook.z;
                        vec3 glass = (uColor0 * 0.06 + 0.012 + hazeColor() * (0.2 + 0.45 * smoothstep(1.0, 2.0, f.y))) * uLifeLook.z;
                        c = mix(mix(paint, glass, k.w * bodyOn), vec3(0.012), k.z * (1.0 - bodyOn));
                        c += tint * 0.7 * uLifeLook.z * smoothstep(0.06, 0.0, abs(k.x)) * step(f.y, 0.5);
                    }
                    c = mix(c, lampTint * uLifeLook.w, k.y * bodyOn);
                    c = mix(hazeColor(), c, fog);
                    sum = vec4(mix(sum.rgb, c, cover), mix(sum.a, 1.0, cover)); if (cover > 0.5) near = min(near, t);
                    // Its lamps' glow, round each of them (added light, so it lies over what is behind too).
                    vec2 lampAt = vec2(abs(f.x) - 0.7 * mix(1.0, 0.72, 0.5 + 0.5 * sin(uTime * 0.35 + whoCar * 2.4)), (f.y - 0.6) * 1.2);
                    sum.rgb += lampTint * uLifeLook.w * 0.22 * exp(-dot(lampAt, lampAt) * 3.0) * fog * uLife.y;
                }
            }
        }
    }
    return sum;
}

// The mirror ball's spots (Dec 30, 2026; the crystal cast per scene: in Skyline it is a mirror ball hung over the street).
// Each facet of the ball throws a spot of light out along its own line; the spots lie on whatever faces the ball and go
// round with it as it turns. Their light never changes with the music: the turning is the motion.
vec3 ballSpots(vec3 p, vec3 n) {
    if (uBall.x <= 0.0) return vec3(0.0);
    vec3 d = p - gGem; float len = max(length(d), 1e-3); d /= len;
    float lat = asin(clamp(d.y, -1.0, 1.0)), rows = uBall.z * 0.5, row = floor(lat / 3.14159 * rows + 0.5);
    float around = max(floor(uBall.z * cos(row / rows * 3.14159) + 0.5), 1.0);                // fewer facets round the ball toward its poles
    float g = (atan(d.x, d.z) + uBall.y + row * 0.37) / 6.28318 * around, col = mod(floor(g), around);
    vec2 f = vec2((fract(g) - 0.5) * 6.28318 / around * cos(lat), lat - row / rows * 3.14159) * rows / 3.14159;      // in facets, from the spot's middle
    float spot = smoothstep(uBall.w, uBall.w * 0.45, length(f)) * step(0.35, hash(vec2(col, row) + 11.0));
    vec3 tint = mix(vec3(1.0, 0.97, 0.9), mix(uColor2, uColor3, hash(vec2(col, row) + 3.0)), 0.55);
    return tint * spot * uBall.x * smoothstep(0.0, 0.35, dot(n, -d)) / (1.0 + 0.3 * len * len);
}

// What the street's life does to the road at p: x how much darker the road is under a body, yzw the light the cars lay on
// it (the pools of their lamps, ahead of the ones that come and behind the ones that go, and the glow under their sills).
vec4 lifeOnRoad(vec3 p) {
    if (uLifeSolid.x <= 0.5) return vec4(0.0);
    float shade = 0.0, gap = 2.5, size = 0.1 * uLifeLook.y; vec3 light = vec3(0.0);
    for (int s = ZERO; s < 2; s++) {
        float side = s == 0 ? -1.0 : 1.0, block = floor(p.z);
        if (uLife.x > 0.0 && mod(block, uCross) > 0.5) {
            vec2 at = vec2(side * (0.87 + 0.07 * hash(vec2(block, side + 9.0))), block + 0.2 + 0.6 * hash(vec2(block, side + 5.0)));
            shade = max(shade, uLife.x * smoothstep(0.34, 0.06, length((p.xz - at) / uLifeLook.x * vec2(1.0, 1.5))));
        }
        if (uLife.y > 0.0) {
            float shift = side < 0.0 ? -uLife.w : 0.35 * uLife.w, nth = floor((p.z - shift) / gap + 0.5), whoCar = hash(vec2(nth, side * 3.0)) * 61.0;
            float make = 0.5 + 0.5 * sin(uTime * 0.35 + whoCar * 2.4), bw = mix(1.0, 0.72, make) * (1.0 + 0.12 * uWide), bl = mix(2.3, 1.75, make);
            vec2 f = vec2(p.x - side * 0.37, p.z - nth * gap - shift) / size;
            float under = max(abs(f.x) / bw, abs(f.y) / bl), ahead = -bl - f.y, pick = hash(vec2(whoCar, 2.0));
            vec3 tint = pick < 0.34 ? uColor1 : pick < 0.67 ? uColor2 : uColor3;
            shade = max(shade, uLife.y * smoothstep(1.2, 0.75, under));
            light += tint * 0.22 * uLife.y * smoothstep(1.7, 1.05, under) * smoothstep(0.8, 1.05, under);
            float wide = f.x / (0.8 + 0.22 * max(ahead, 0.0)), pool = smoothstep(0.0, 0.5, ahead) * exp(-ahead * (side < 0.0 ? 0.5 : 1.5)) * exp(-wide * wide);
            light += (side < 0.0 ? vec3(1.0, 0.93, 0.8) * 0.3 : vec3(1.0, 0.1, 0.06) * 0.16) * uLifeLook.w * pool * uLife.y;
        }
    }
    return vec4(shade * uLifeSolid.z, light * uLifeSolid.w);
}

vec3 see(vec3 ro, vec3 rd, int steps, out float far) {
    vec3 n; vec2 cell; float top;
    far = trace(ro, rd, steps, n, cell, top);
    if (far < 0.0) { far = 1e3; return skyAt(rd); }
    vec3 color = face(ro + rd * far, n, cell, top, far) + ballSpots(ro + rd * far, n);
    return mix(skyAt(vec3(rd.x, 0.02, rd.z)), color, exp(-far / uReach));
}

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here
// (as in the Ink and Drip scenes). Without this the photo was laid over the whole scene, through the buildings and the land.
vec4 crystalOnly(vec2 uv) {
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}
// The same for the wet road's mirror image, read at one fixed sharpness: the usual reading works out its sharpness from the
// neighbouring pixels, and inside an 'if' that makes Windows drivers work out both sides of every 'if' round it, for every pixel.
vec4 crystalMirrored(vec2 uv) {
    vec4 c = textureLod(uCrystal, uv, 0.0);
    return vec4(max(c.rgb - textureLod(uPicture, uv, 0.0).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}
void main() {
    float aspect = uRes.x / uRes.y;
    vec2 q = (vUV - 0.5) * vec2(aspect, 1.0);
    // The camera: low over the street, moving down it, drifting from side to side and looking about a little.
    vec3 ro = vec3(uCam.x + uSway * sin(uTime * 0.23), uEye + 0.015 * sin(uTime * 0.7), uTravel);
    vec3 rd = normalize(vec3(q.x, q.y + uLook, uLensLong));
    float yaw = uCam.y + 0.14 * sin(uTime * 0.17), cy = cos(yaw), sy = sin(yaw);
    rd = vec3(rd.x * cy + rd.z * sy, rd.y, rd.z * cy - rd.x * sy);
    rd.xz += 1e-4; rd.y += 1e-5;
    // The crystal hangs in the street ahead (Dec 28, 2026, the owner: "the more I watch the scenes the less I like the crystals
    // interaction"): it has a place among the buildings, so it moves and grows with them as the camera travels, sways and looks about.
    vec3 gem = vec3(uGemLight.z * sin(uTime * 0.09 + 1.0), uGem.z, ro.z + uGem.y), toGem = gem - ro;
    vec3 gemSeen = vec3(toGem.x * cy - toGem.z * sy, toGem.y, toGem.z * cy + toGem.x * sy);                 // in the camera's own frame
    vec2 gemAt = gemSeen.xy / max(gemSeen.z, 0.1) * uLensLong - vec2(0.0, uLook);                           // where it is in the picture, heights from the middle
    float gemSize = uGem.w / max(gemSeen.z, 0.1) * uLensLong / 0.27;                                        // its own picture's scale (there it is 0.27 heights in radius)
    gGem = gem;
    float far;
    vec3 color = see(ro, rd, 56, far);
    float ground = rd.y < 0.0 ? -ro.y / rd.y : 1e3;
    if (ground < far) {
        // The wet street: asphalt with puddles that mirror the buildings, the lamps and the sky, lane marks, crossings,
        // kerbs and pavements; a beat sends a ripple down it.
        vec3 p = ro + rd * ground;
        float near = exp(-ground * 0.35), walk = smoothstep(0.80, 0.815, abs(p.x));
        float wet = uPuddles * smoothstep(0.38, 0.62, vnoise(p.xz * vec2(2.6, 1.1) + 3.0) + 0.25 * vnoise(p.xz * 8.0)) * (1.0 - walk);
        float ripple = 0.02 * sin(p.z * 9.0 - uTime * 2.0) * sin(p.x * 13.0 + uTime) + 0.05 * uPulse * sin(p.z * 5.0 - uTime * 9.0) * exp(-ground * 0.25);
        vec2 rough = (vec2(vnoise(p.xz * 70.0), vnoise(p.xz * 70.0 + 7.0)) - 0.5) * 0.16 * (1.0 - wet) * near;
        vec3 up = normalize(vec3(ripple + rough.x, 1.0, ripple * 0.7 + rough.y));
        float away;
        vec3 back = reflect(rd, up), mirror = see(p + vec3(0.0, 1e-3, 0.0), back, 28, away);
        mirror += lampGlow(p + vec3(0.0, 1e-3, 0.0), back, away) * 0.8;
        float aliveNear; vec4 aliveBelow = life(p + vec3(0.0, 1e-3, 0.0), back, away, aliveNear);      // the street's life, mirrored
        mirror = mirror * (1.0 - aliveBelow.a) + aliveBelow.rgb; away = min(away, aliveNear);
        if (uGem.x > 0.0 && back.z > 1e-3) {
            // The wet road mirrors the crystal too, where no building stands between.
            float reach = (gem.z - p.z) / back.z;
            vec2 muv = 0.5 + ((p + back * reach).xy - gem.xy) / max(uGem.w, 1e-3) * 0.27 / vec2(aspect, 1.0);
            vec4 image = crystalMirrored(muv) * step(abs(muv.x - 0.5), 0.5) * step(abs(muv.y - 0.5), 0.5) * step(0.0, reach) * step(reach, away);
            mirror = mix(mirror, image.rgb, min(image.a * uGem.x * uGemLight.x, 1.0));
        }
        float cross_ = step(mod(floor(p.z), uCross), 0.5), z = fract(p.z);
        float marks = step(abs(p.x), 0.014) * step(fract(p.z * 1.5), 0.5) * (1.0 - cross_) + step(abs(abs(p.x) - 0.74), 0.008) * (1.0 - cross_)
                    + cross_ * step(abs(abs(z - 0.5) - 0.36), 0.07) * step(fract(p.x * 5.0), 0.55) * step(abs(p.x), 0.74);
        marks *= 0.55 + 0.45 * vnoise(p.xz * 40.0);                                    // worn paint
        float glance = pow(1.0 - max(-rd.y, 0.0), 3.0);
        vec3 road = uColor0 * uWall * 0.35 * (0.8 + 0.4 * vnoise(p.xz * 34.0) * near) * mix(1.0, 1.9 * (0.85 + 0.15 * step(0.06, fract(p.z * 7.0))), walk);
        road += (uColor1 * 0.5 + uColor0) * lampLight(p) * mix(1.0, 0.5, wet);
        road += (uColor2 * 0.6 + uColor3 * 0.4) * uGemLight.y * uGem.x * exp(-dot(p.xz - gem.xz, p.xz - gem.xz) / 1.6);      // the crystal's light on the road under it
        road += ballSpots(p, vec3(0.0, 1.0, 0.0)) * 0.8;                                                                    // and the mirror ball's spots
        vec4 onRoad = lifeOnRoad(p); road = road * (1.0 - onRoad.x) + onRoad.yzw * mix(1.0, 0.6, wet);                    // darker under the dancers and cars; the cars' lamps on the road
        color = road + mirror * uMirror * (0.35 + 0.65 * glance) * mix(0.42, 1.0, wet) * mix(1.0, 0.45, walk) + uColor3 * 0.5 * marks * (1.0 - 0.5 * wet);
        color = mix(skyAt(vec3(rd.x, 0.02, rd.z)), color, exp(-ground / uReach));
        far = ground;
    }
    // The street's life, in front of whatever is behind it.
    float lifeNear; vec4 alive = life(ro, rd, far, lifeNear);
    color = color * (1.0 - alive.a) + alive.rgb; far = min(far, lifeNear);
    color += lampGlow(ro, rd, far);
    // In its place in the street; whatever stands nearer than it is in front of it. A drop brings its picture back to fill the
    // frame (uGem.x falls to 0 as it breaks), so the pieces fly out past the camera.
    vec2 gemUV = mix(vUV, 0.5 + (q - gemAt) / max(gemSize, 1e-3) / vec2(aspect, 1.0), uGem.x);
    vec4 crystal = crystalOnly(gemUV) * step(abs(gemUV.x - 0.5), 0.5) * step(abs(gemUV.y - 0.5), 0.5) * mix(1.0, step(length(toGem), far), uGem.x);
    fragColor = vec4(crystal.rgb + min(color, vec3(1.0)) * (1.0 - crystal.a), 1.0);
}`;

// scene_shards_solid.glsl (D60, the fourth look): the Shards scene as thick pieces of real glass.
const SHARDS_SOLID = HEAD + `
// scene_shards_solid.glsl (D60, the fourth look, Dec 26, 2026): the Shards scene as thick pieces
// of real glass. The floating look before it (scene_shards_float.glsl) drew each piece as a flat
// cut-out; here each piece is a solid slab with four ragged sides, and every pixel's line of
// sight is followed through it. So a piece has a thickness you see when it turns, the near
// side looks larger than the far side, the picture seen through it is bent and its colours
// split a little, the sides gather light and take the palette's colour, and its face mirrors
// the room when it is seen at a slant. The arrangements and the music are the floating look's:
// adrift, a ring round the crystal, streaming outward, and put back together as the whole
// picture (uArrA, uArrB, uMorph); the pieces travel with the music's flow (uFlow), a kick
// knocks them outward (uJolt), the mids make them tumble faster (uTumbleNow), and a drop
// throws them out of the picture and brings them back (uDrop). The music only moves them.
//
// uCrystal is the crystal alone (its colour already multiplied by its alpha).
uniform float uTime;
uniform float uFlow;        // the music's flow: it runs on all the time, faster when the music is busier
uniform float uDrop;        // a drop, fading from 1 to 0
uniform float uArrA;        // the arrangement they leave: 0 adrift, 1 a ring, 2 streaming out, 3 put back together
uniform float uArrB;        // the arrangement they take
uniform float uMorph;       // how far from one to the other, 0 to 1
uniform float uJolt;        // a kick, 0 to 1: it knocks the pieces outward
uniform float uJoltReach;   // how far, as a share of a piece's distance from the crystal
uniform float uTumbleNow;   // how far the pieces have tumbled (it runs on, faster with the mids)
uniform float uCount;       // how many pieces, at most 24
uniform float uSize;        // a piece's size, in picture heights
uniform float uSpeed;       // how fast they travel, against the flow
uniform float uShift;       // how far a piece's view of the picture is moved
uniform float uZoom;        // how much a piece magnifies the picture
uniform float uBevel;       // the rounded rim of a piece's face, in picture heights
uniform float uTileBevel;   // put back together as tiles: how wide each tile's bevelled rim is, in picture heights
uniform float uTileEdge;    // how much that rim catches the light (bright toward the light, dark away from it)
uniform float uTileSheen;   // a soft band of light that drifts slowly across each tile's face
uniform float uEdge;        // how much of the palette's colour the sides take
uniform float uGlint;       // the light's reflection on a piece
uniform float uShadow;      // how dark a piece's shadow is
uniform float uShadowWide;  // how far it spreads, in picture heights
uniform float uFront;       // the share of the pieces that pass in front of the crystal
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform float uBehind;      // the picture's brightness behind the pieces
uniform float uBehindSoft;  // how far out of focus it is
uniform float uPieceLight;  // a piece's brightness
uniform float uCentreX;     // where the crystal is across the picture, 0 to 1
uniform float uThick;       // a piece's thickness, in picture heights
uniform float uBend;        // how far the glass bends the picture seen through it
uniform float uSplit;       // how far it splits the colours apart
uniform float uReflect;     // how much the face mirrors the room at a slant
uniform float uLean;        // how far a piece leans over its short side, in radians
uniform float uFocal;       // the camera's lens: lower is a wider lens, with more depth
uniform float uFarDim;      // how much dimmer the farthest piece is
uniform float uFarSoft;     // how far out of focus the farthest piece is
uniform float uClear;       // how far the loose pieces keep from the crystal, in picture heights
uniform vec3 uColor3;       // the palette

const float TAU = 6.2831853;
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }

// Where piece i of n sits in an arrangement: its place (picture heights from the crystal), how far it is
// turned, its half size, and how ragged it is (1 a shard, 0 a clean tile showing the picture where it is).
void place(float arr, float i, float n, float aspect, float t, out vec2 pos, out float ang, out vec2 size, out float jag) {
    float h1 = hash1(i * 1.7 + 0.3), h2 = hash1(i * 3.1 + 1.9), h3 = hash1(i * 5.3 + 4.1), h4 = hash1(i * 7.7 + 2.3);
    vec2 own = uSize * vec2(0.55 + 0.9 * h3, 0.55 + 0.9 * h4);
    if (arr < 0.5) {                                    // adrift across the picture
        pos = vec2(aspect * 0.52 * sin(t * (0.2 + 0.3 * h1) + TAU * h2), 0.46 * sin(t * (0.17 + 0.3 * h4) + TAU * h3));
        ang = TAU * h1 + t * (h2 - 0.5) * 0.9; size = own; jag = 1.0;
    } else if (arr < 1.5) {                             // a ring round the crystal
        float a = TAU * i / n + t * 0.2;
        pos = vec2(cos(a) * 1.35, sin(a)) * (0.37 + 0.06 * sin(t * 0.5 + i));
        ang = a + 1.5708; size = own * 0.8; jag = 1.0;
    } else if (arr < 2.5) {                             // streaming outward from the crystal, growing as they come
        float f = fract(h2 + t * 0.06 * (0.6 + 0.8 * h1)), a = TAU * h1 + 0.3 * sin(t * 0.2 + i);
        pos = vec2(cos(a) * aspect * 0.62, sin(a) * 0.62) * f * 1.1;
        ang = a + t * (h3 - 0.5); size = own * (0.25 + 1.3 * f) * sin(3.14159 * min(f * 1.12, 1.0)); jag = 1.0;
    } else {                                            // put back together: the whole picture, in tiles
        float cols = 6.0, rows = ceil(n / cols);
        pos = (vec2(mod(i, cols) + 0.5, floor(i / cols) + 0.5) / vec2(cols, rows) - 0.5) * vec2(aspect, 1.0);
        ang = 0.03 * sin(t * 0.7 + i); size = vec2(aspect / cols, 1.0 / rows) * 0.5; jag = 0.0;
    }
}

// The piece being drawn: its four corners and which way each side faces, in its own flat frame.
vec2 gV0, gV1, gV2, gV3, gN0, gN1, gN2, gN3;
void corners(vec2 hs, float i, float jag) {
    gV0 = vec2( hs.x,  hs.y) * (1.0 - jag * 0.8 * hash1(i * 13.1 + 0.5));
    gV1 = vec2(-hs.x,  hs.y) * (1.0 - jag * 0.8 * hash1(i * 13.1 + 1.5));
    gV2 = vec2(-hs.x, -hs.y) * (1.0 - jag * 0.8 * hash1(i * 13.1 + 2.5));
    gV3 = vec2( hs.x, -hs.y) * (1.0 - jag * 0.8 * hash1(i * 13.1 + 3.5));
    gN0 = normalize(vec2(gV1.y - gV0.y, gV0.x - gV1.x));
    gN1 = normalize(vec2(gV2.y - gV1.y, gV1.x - gV2.x));
    gN2 = normalize(vec2(gV3.y - gV2.y, gV2.x - gV3.x));
    gN3 = normalize(vec2(gV0.y - gV3.y, gV3.x - gV0.x));
}
// How far a place q in that frame is outside the piece's outline (negative inside): for its shadow.
float outline(vec2 q) {
    return max(max(dot(q - gV0, gN0), dot(q - gV1, gN1)), max(dot(q - gV2, gN2), dot(q - gV3, gN3)));
}
// One side of the slab against a line of sight: it moves the place the line goes in (t0, and
// which way the glass faces there) or the place it comes out (t1).
void side(vec2 v, vec2 nrm, vec3 from, vec3 along, inout float t0, inout float t1, inout vec3 facing) {
    float den = dot(along.xy, nrm), num = dot(v - from.xy, nrm);
    float tt = num / (abs(den) < 1e-7 ? 1e-7 : den);
    if (den > 0.0) t1 = min(t1, tt);
    else if (tt > t0) { t0 = tt; facing = vec3(nrm, 0.0); }
}
// A line of sight (from, along; in the piece's frame) through the slab of half thickness halfT: how
// far it runs inside the glass (negative when it misses), where it goes in, and which way the
// glass faces there (facing.z is 0 on a side).
float through(vec3 from, vec3 along, float halfT, out float tIn, out vec3 facing) {
    float az = abs(along.z) < 1e-5 ? 1e-5 : along.z;
    float ta = (-halfT - from.z) / az, tb = (halfT - from.z) / az;
    float t0 = min(ta, tb), t1 = max(ta, tb);
    facing = vec3(0.0, 0.0, along.z > 0.0 ? -1.0 : 1.0);
    side(gV0, gN0, from, along, t0, t1, facing);
    side(gV1, gN1, from, along, t0, t1, facing);
    side(gV2, gN2, from, along, t0, t1, facing);
    side(gV3, gN3, from, along, t0, t1, facing);
    tIn = t0;
    return t1 - t0;
}

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here
// (as in the Ink and Drip scenes). Without this the photo was added again over the far pieces and the picture behind.
vec4 crystalOnly(vec2 uv) {
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}
void main() {
    float aspect = uRes.x / uRes.y, pixel = 1.0 / uRes.y, t = uFlow * uSpeed;
    vec2 centre = vec2(uCentreX, 0.5);
    vec2 p = (vUV - centre) * vec2(aspect, 1.0);
    vec3 color = textureLod(uPicture, vUV, uBehindSoft).rgb * uBehind;
    int count = int(clamp(uCount, 1.0, 24.0) + 0.5);
    float n = float(count), focal = max(uFocal, 0.5);
    bool crystalIn = false;
    vec3 light = normalize(vec3(-0.5, 0.8, 0.6));
    vec3 sight = vec3(p, -focal), sightX = vec3(p + vec2(pixel, 0.0), -focal), sightY = vec3(p + vec2(0.0, pixel), -focal);
    vec3 look = normalize(sight);
    for (int k = 0; k < 24; k++) {
        if (k >= count) break;
        float i = float(k);
        // The pieces are drawn from the farthest to the nearest; the crystal goes in between.
        if (!crystalIn && i >= n * (1.0 - uFront)) {
            vec4 c = crystalOnly(vUV);
            color = c.rgb + color * (1.0 - c.a); crystalIn = true;
        }
        vec2 posA, posB, sizeA, sizeB; float angA, angB, jagA, jagB;
        place(uArrA, i, n, aspect, t, posA, angA, sizeA, jagA);
        place(uArrB, i, n, aspect, t, posB, angB, sizeB, jagB);
        vec2 pos = mix(posA, posB, uMorph), size = mix(sizeA, sizeB, uMorph);
        float ang = mix(angA, angB, uMorph), jag = mix(jagA, jagB, uMorph);
        float h5 = hash1(i * 9.1 + 6.7), h6 = hash1(i * 11.3 + 0.7), near = i / n;
        // A kick knocks it outward; a drop throws it out of the picture and lets it back.
        pos *= 1.0 + uJolt * uJoltReach * (0.4 + 0.8 * h5) * jag + 2.6 * sin(uDrop * 3.14159) * (0.6 + 0.8 * h6);
        // A loose piece keeps clear of the crystal, so none parks in front of it.
        pos += jag * normalize(pos + vec2(1e-4)) * uClear * exp(-dot(pos, pos) / (uClear * uClear * 0.7 + 1e-4));
        size *= mix(1.0, 0.75 + 0.5 * near, jag);                       // nearer pieces are larger
        vec2 d = p - pos;
        float halfT = 0.5 * uThick * mix(0.5, 0.75 + 0.5 * near, jag);
        float reach = length(size) * 1.3 + halfT + uShadowWide * 2.5;
        if (dot(d, d) > reach * reach) continue;
        // How it is turned: round in the picture, tumbling over its long side, leaning over its short side.
        // (As a piece becomes a tile it turns the short way round to face the camera, not back through all its turns.)
        float spun = uTumbleNow * (0.4 + h6) + TAU * h5;
        float tumble = atan(jag * sin(spun), jag * cos(spun) + 1.0 - jag + 1e-4);
        float lean = jag * uLean * sin(t * 0.3 + TAU * h6);
        float ca = cos(ang), sa = sin(ang), cb = cos(tumble), sb = sin(tumble), cc = cos(lean), sc = sin(lean);
        vec3 ax = vec3(ca, sa, 0.0), ay = vec3(-sa, ca, 0.0), az = vec3(0.0, 0.0, 1.0);
        vec3 bx = ax * cb - az * sb, bz = ax * sb + az * cb;            // tumbled about its own upright
        vec3 by = ay * cc + bz * sc, cz = bz * cc - ay * sc;            // leaned about its own level
        corners(size, i, jag);
        // Its shadow, a little down and to the right, on everything behind it.
        vec2 fall = vec2(0.6, -0.8) * uShadowWide * (0.5 + near);
        vec2 qs = vec2(dot(d - fall, ax.xy) / max(abs(cb), 0.12), dot(d - fall, ay.xy) / max(abs(cc), 0.12));
        color *= 1.0 - uShadow * mix(0.3, 1.0, jag) * (1.0 - smoothstep(-uShadowWide * 0.3, uShadowWide, outline(qs)));   // tiles in a wall hardly shade each other
        // The line of sight through the slab, and through it one pixel across and one pixel up (for a smooth edge).
        vec3 mid = vec3(pos, -focal);
        vec3 from = -vec3(dot(mid, bx), dot(mid, by), dot(mid, cz));
        vec3 along = vec3(dot(sight, bx), dot(sight, by), dot(sight, cz));
        float tIn, tUnused; vec3 facing, unused;
        float inside = through(from, along, halfT, tIn, facing);
        float insideX = through(from, vec3(dot(sightX, bx), dot(sightX, by), dot(sightX, cz)), halfT, tUnused, unused);
        float insideY = through(from, vec3(dot(sightY, bx), dot(sightY, by), dot(sightY, cz)), halfT, tUnused, unused);
        // Only a pixel whose neighbours disagree is on the edge; the rest are in or out.
        float cover = inside > 0.0 ? 1.0 : 0.0;
        if ((inside > 0.0) != (insideX > 0.0) || (inside > 0.0) != (insideY > 0.0))
            cover = clamp(0.5 + inside / max(abs(insideX - inside) + abs(insideY - inside), 1e-6), 0.0, 1.0);
        if (cover <= 0.0) continue;
        // Where the line goes in, and which way the glass faces there. The rim of the face is rounded.
        vec3 at = from + along * tIn;
        float onSide = 1.0 - abs(facing.z);
        float tileRim = 0.0; vec2 tileWay = vec2(0.0);
        if (onSide < 0.5) {
            float g0 = -dot(at.xy - gV0, gN0), g1 = -dot(at.xy - gV1, gN1), g2 = -dot(at.xy - gV2, gN2), g3 = -dot(at.xy - gV3, gN3);
            float gap = g0; vec2 rim = gN0;
            if (g1 < gap) { gap = g1; rim = gN1; }
            if (g2 < gap) { gap = g2; rim = gN2; }
            if (g3 < gap) { gap = g3; rim = gN3; }
            float rounded = jag * (1.0 - smoothstep(0.0, max(uBevel, 1e-4), gap));
            facing = normalize(facing + vec3(rim, 0.0) * rounded * 0.9);
            // A tile's face is flat, so its rim is drawn as a bevel instead: which way it faces, and how far in.
            tileRim = (1.0 - jag) * (1.0 - smoothstep(0.0, max(uTileBevel, 1e-4), gap)); tileWay = bx.xy * rim.x + by.xy * rim.y;
        }
        vec3 face = bx * facing.x + by * facing.y + cz * facing.z;
        // Through the glass: its own part of the picture, bent by the glass, the colours a little apart.
        float turn = 0.5 * sin(ang) * jag;
        vec2 seen = vec2(cos(turn) * d.x - sin(turn) * d.y, sin(turn) * d.x + cos(turn) * d.y) / mix(1.0, uZoom, jag);
        vec2 uv = centre + (pos + seen) / vec2(aspect, 1.0) + jag * uShift * (vec2(h5, h6) - 0.5);
        vec2 bent = (refract(look, face, 0.667).xy - look.xy) * uBend * jag;
        float soft = uFarSoft * (1.0 - near) * jag;
        vec2 uvR = uv + bent * (1.0 + uSplit), uvB = uv + bent * (1.0 - uSplit); uv += bent;
        uvR = abs(fract(uvR * 0.5) * 2.0 - 1.0) * -1.0 + 1.0;           // off the picture's edge it is mirrored
        uv = abs(fract(uv * 0.5) * 2.0 - 1.0) * -1.0 + 1.0;
        uvB = abs(fract(uvB * 0.5) * 2.0 - 1.0) * -1.0 + 1.0;
        vec3 piece = vec3(textureLod(uPicture, uvR, soft).r, textureLod(uPicture, uv, soft).g, textureLod(uPicture, uvB, soft).b) * uPieceLight;
        // The longer the way through the glass, the more light it has gathered and the more of the palette it takes.
        float way = inside * length(along) / max(2.0 * halfT, 1e-4);
        float deep = 1.0 - exp(-0.3 * max(way - 1.0, 0.0));
        vec3 room = textureLod(uPicture, clamp(vec2(0.5) + reflect(look, face).xy * 0.45, 0.0, 1.0), 4.5).rgb;
        vec3 edgeColor = mix(vec3(1.0), uColor3 * 1.4, uEdge);
        // A side is dark glass in its middle with a bright line along each of its two borders.
        float border = smoothstep(0.45, 1.0, abs(at.z) / max(halfT, 1e-5));
        vec3 sideColor = (piece * 0.5 + room * 0.7 + 0.05) * edgeColor * (0.45 + 1.1 * border) * (0.7 + 0.6 * max(dot(face, light), 0.0));
        piece = mix(piece, (piece * 0.7 + room * 0.6 + 0.06) * edgeColor, deep * (1.0 - onSide) * mix(0.3, 1.0, jag));
        piece = mix(piece, sideColor, onSide * mix(0.5, 1.0, jag));
        // Its face mirrors the room when seen at a slant, with a soft light overhead; the light itself glints on it.
        vec3 back = reflect(look, face);
        float slant = 0.04 + 0.96 * pow(1.0 - abs(dot(look, face)), 5.0);
        vec3 mirror = room * 1.3 + vec3(0.3) * smoothstep(0.3, 0.6, back.y) * smoothstep(0.98, 0.75, back.y);
        piece = mix(piece, mirror, clamp(slant * uReflect, 0.0, 1.0) * jag);
        piece += vec3(uGlint * jag) * pow(max(dot(back, light), 0.0), 40.0);
        piece *= mix(1.0, 1.0 - uFarDim * (1.0 - near), jag);
        // Put back together, each tile is a slab of glass in a wall: its bevel is bright toward the light and dark away
        // from it, and a soft band of light drifts across its face, each tile in its own time (never with the beat).
        piece *= 1.0 + uTileEdge * tileRim * dot(tileWay, normalize(light.xy));
        float band = dot(at.xy, vec2(0.7, 0.7)) / max(size.x + size.y, 1e-4) - sin(t * 0.21 + TAU * h5) * 0.9;
        piece += piece * uTileSheen * (1.0 - jag) * (1.0 - onSide) * exp(-band * band * 9.0);
        color = mix(color, max(piece, 0.0), cover);
    }
    if (!crystalIn) { vec4 c = crystalOnly(vUV); color = c.rgb + color * (1.0 - c.a); }
    fragColor = vec4(color, 1.0);
}`;

// scene_shards_float.glsl (D38, the third look): the Shards scene as loose pieces of a broken mirror round the crystal.
const SHARDS_FLOAT = HEAD + `
uniform float uTime;
uniform float uFlow;        // the music's flow: it runs on all the time, faster when the music is busier
uniform float uDrop;        // a drop, fading from 1 to 0
uniform float uArrA;        // the arrangement they leave: 0 adrift, 1 a ring, 2 streaming out, 3 put back together
uniform float uArrB;        // the arrangement they take
uniform float uMorph;       // how far from one to the other, 0 to 1
uniform float uJolt;        // a kick, 0 to 1: it knocks the pieces outward
uniform float uJoltReach;   // how far, as a share of a piece's distance from the crystal
uniform float uTumbleNow;   // how far the pieces have tumbled (it runs on, faster with the mids)
uniform float uCount;       // how many pieces, at most 24
uniform float uSize;        // a piece's size, in picture heights
uniform float uSpeed;       // how fast they travel, against the flow
uniform float uShift;       // how far a piece's view of the picture is moved, in pictures
uniform float uZoom;        // how much a piece magnifies the picture
uniform float uBevel;       // the bevel's width, in picture heights
uniform float uBevelLight;  // its brightness
uniform float uEdge;        // how much of the palette's colour the very edge takes
uniform float uGlint;       // the flash when a piece turns edge-on
uniform float uShadow;      // how dark a piece's shadow is
uniform float uShadowWide;  // how far it spreads, in picture heights
uniform float uFront;       // the share of the pieces that pass in front of the crystal
uniform float uBehind;      // the picture's brightness behind the pieces
uniform float uBehindSoft;  // how far out of focus it is
uniform float uPieceLight;  // a piece's brightness
uniform float uCentreX;     // where the crystal is across the picture, 0 to 1
uniform vec3 uColor3;       // the palette

const float TAU = 6.2831853;
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }

// Where piece i of n sits in an arrangement: its place (picture heights from the crystal), how far it is
// turned, its half size, and how ragged it is (1 a shard, 0 a clean tile showing the picture where it is).
void place(float arr, float i, float n, float aspect, float t, out vec2 pos, out float ang, out vec2 size, out float jag) {
    float h1 = hash1(i * 1.7 + 0.3), h2 = hash1(i * 3.1 + 1.9), h3 = hash1(i * 5.3 + 4.1), h4 = hash1(i * 7.7 + 2.3);
    vec2 own = uSize * vec2(0.55 + 0.9 * h3, 0.55 + 0.9 * h4);
    if (arr < 0.5) {                                    // adrift across the picture
        pos = vec2(aspect * 0.52 * sin(t * (0.2 + 0.3 * h1) + TAU * h2), 0.46 * sin(t * (0.17 + 0.3 * h4) + TAU * h3));
        ang = TAU * h1 + t * (h2 - 0.5) * 0.9; size = own; jag = 1.0;
    } else if (arr < 1.5) {                             // a ring round the crystal
        float a = TAU * i / n + t * 0.2;
        pos = vec2(cos(a) * 1.35, sin(a)) * (0.37 + 0.06 * sin(t * 0.5 + i));
        ang = a + 1.5708; size = own * 0.8; jag = 1.0;
    } else if (arr < 2.5) {                             // streaming outward from the crystal, growing as they come
        float f = fract(h2 + t * 0.06 * (0.6 + 0.8 * h1)), a = TAU * h1 + 0.3 * sin(t * 0.2 + i);
        pos = vec2(cos(a) * aspect * 0.62, sin(a) * 0.62) * f * 1.1;
        ang = a + t * (h3 - 0.5); size = own * (0.25 + 1.3 * f) * sin(3.14159 * min(f * 1.12, 1.0)); jag = 1.0;
    } else {                                            // put back together: the whole picture, in tiles
        float cols = 6.0, rows = ceil(n / cols);
        pos = (vec2(mod(i, cols) + 0.5, floor(i / cols) + 0.5) / vec2(cols, rows) - 0.5) * vec2(aspect, 1.0);
        ang = 0.03 * sin(t * 0.7 + i); size = vec2(aspect / cols, 1.0 / rows) * 0.5; jag = 0.0;
    }
}

// How far a place q (in the piece's own frame) is outside a four-sided piece of half size hs (negative
// inside), and which way its nearest edge faces. Each corner is pulled in by its own amount when ragged.
float shard(vec2 q, vec2 hs, float i, float jag, out vec2 facing) {
    vec2 v0 = vec2( hs.x,  hs.y) * (1.0 - jag * 0.8 * hash1(i * 13.1 + 0.5));
    vec2 v1 = vec2(-hs.x,  hs.y) * (1.0 - jag * 0.8 * hash1(i * 13.1 + 1.5));
    vec2 v2 = vec2(-hs.x, -hs.y) * (1.0 - jag * 0.8 * hash1(i * 13.1 + 2.5));
    vec2 v3 = vec2( hs.x, -hs.y) * (1.0 - jag * 0.8 * hash1(i * 13.1 + 3.5));
    vec2 n0 = normalize(vec2(v1.y - v0.y, v0.x - v1.x)), n1 = normalize(vec2(v2.y - v1.y, v1.x - v2.x));
    vec2 n2 = normalize(vec2(v3.y - v2.y, v2.x - v3.x)), n3 = normalize(vec2(v0.y - v3.y, v3.x - v0.x));
    float d0 = dot(q - v0, n0), d1 = dot(q - v1, n1), d2 = dot(q - v2, n2), d3 = dot(q - v3, n3);
    float d = d0; facing = n0;
    if (d1 > d) { d = d1; facing = n1; }
    if (d2 > d) { d = d2; facing = n2; }
    if (d3 > d) { d = d3; facing = n3; }
    return d;
}

void main() {
    float aspect = uRes.x / uRes.y, pixel = 1.5 / uRes.y, t = uFlow * uSpeed;
    vec2 centre = vec2(uCentreX, 0.5);
    vec2 p = (vUV - centre) * vec2(aspect, 1.0);
    vec3 color = textureLod(uPicture, vUV, uBehindSoft).rgb * uBehind;
    int count = int(clamp(uCount, 1.0, 24.0) + 0.5);
    float n = float(count);
    bool crystalIn = false;
    vec2 lightWay = normalize(vec2(-0.5, 0.8));
    for (int k = 0; k < 24; k++) {
        if (k >= count) break;
        float i = float(k);
        // The pieces are drawn from the farthest to the nearest; the crystal goes in between.
        if (!crystalIn && i >= n * (1.0 - uFront)) {
            vec4 c = texture(uCrystal, vUV);
            color = c.rgb + color * (1.0 - c.a); crystalIn = true;
        }
        vec2 posA, posB, sizeA, sizeB; float angA, angB, jagA, jagB;
        place(uArrA, i, n, aspect, t, posA, angA, sizeA, jagA);
        place(uArrB, i, n, aspect, t, posB, angB, sizeB, jagB);
        vec2 pos = mix(posA, posB, uMorph), size = mix(sizeA, sizeB, uMorph);
        float ang = mix(angA, angB, uMorph), jag = mix(jagA, jagB, uMorph);
        float h5 = hash1(i * 9.1 + 6.7), h6 = hash1(i * 11.3 + 0.7);
        // A kick knocks it outward; a drop throws it out of the picture and lets it back.
        pos *= 1.0 + uJolt * uJoltReach * (0.4 + 0.8 * h5) * jag + 2.6 * sin(uDrop * 3.14159) * (0.6 + 0.8 * h6);
        size *= mix(1.0, 0.75 + 0.5 * i / n, jag);                      // nearer pieces are larger
        vec2 d = p - pos;
        float reach = length(size) + uShadowWide * 2.5;
        if (dot(d, d) > reach * reach) continue;
        float co = cos(ang), si = sin(ang);
        vec2 q = vec2(co * d.x + si * d.y, -si * d.x + co * d.y);
        // It tumbles over its long side: edge-on it is a sliver.
        float flip = mix(1.0, cos(uTumbleNow * (0.4 + h6) + TAU * h5), jag);
        vec2 hs = vec2(size.x * max(abs(flip), 0.1), size.y);
        vec2 facing, unused;
        float edge = shard(q, hs, i, jag, facing);
        // Its shadow, a little down and to the right, on everything behind it.
        vec2 fall = vec2(0.6, -0.8) * uShadowWide * (0.5 + i / n);
        float shade = shard(q - vec2(co * fall.x + si * fall.y, -si * fall.x + co * fall.y), hs, i, jag, unused);
        color *= 1.0 - uShadow * (1.0 - smoothstep(-uShadowWide * 0.3, uShadowWide, shade));
        float cover = 1.0 - smoothstep(-pixel, pixel, edge);
        if (cover <= 0.0) continue;
        // What the piece shows: its own part of the picture, moved, turned a little and magnified;
        // put back together (jag 0) it shows the picture exactly where it is.
        float turn = 0.5 * sin(ang) * jag;
        vec2 seen = vec2(cos(turn) * d.x - sin(turn) * d.y, sin(turn) * d.x + cos(turn) * d.y) / mix(1.0, uZoom, jag);
        vec2 uv = centre + (pos + seen) / vec2(aspect, 1.0) + jag * uShift * (vec2(h5, h6) - 0.5);
        uv = abs(fract(uv * 0.5) * 2.0 - 1.0) * -1.0 + 1.0;             // off the picture's edge it is mirrored
        vec3 piece = textureLod(uPicture, uv, 0.0).rgb * uPieceLight * mix(1.0, 0.72 + 0.4 * abs(flip), jag);
        // The bevel: lit where the edge faces the light, dark where it faces away; the very edge takes the palette.
        vec2 faceWorld = vec2(co * facing.x - si * facing.y, si * facing.x + co * facing.y);
        float band = smoothstep(-uBevel, 0.0, edge), toward = dot(faceWorld, lightWay);
        piece += band * (max(toward, 0.0) * uBevelLight - max(-toward, 0.0) * uBevelLight * 0.6) * (0.3 + dot(piece, vec3(0.2126, 0.7152, 0.0722)));
        piece = mix(piece, uColor3 * 1.2, uEdge * band * band * band);
        piece += vec3(uGlint * pow(1.0 - abs(flip), 6.0) * jag);
        color = mix(color, max(piece, 0.0), cover);
    }
    if (!crystalIn) { vec4 c = texture(uCrystal, vUV); color = c.rgb + color * (1.0 - c.a); }
    fragColor = vec4(color, 1.0);
}`;

const CELL_LINES = TD.scene_cell_lines && fromTD(TD.scene_cell_lines, 2);
// light_hanging.glsl: input 0 the finished scene, 1 the crystal, 2 the crystal blurred wide.
const HANGING = TD.light_hanging && fromTD(TD.light_hanging, 3);

// A Gaussian blur in one direction (run twice, across then down), standing in for the
// project's Blur TOP. uStep is one pixel in the blur's direction; uSigma its spread in pixels.
const BLUR = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform vec2 uRes;
uniform sampler2D sIn0;
uniform vec2 uStep;
uniform float uSigma;
void main() {
    float sigma = max(uSigma, 0.001);
    float spacing = max(sigma / 4.0, 1.0);
    vec4 sum = vec4(0.0);
    float weights = 0.0;
    for (int i = -12; i <= 12; i++) {
        float x = float(i) * spacing;
        float w = exp(-0.5 * x * x / (sigma * sigma));
        sum += texture(sIn0, vUV + uStep * x) * w;
        weights += w;
    }
    fragColor = sum / weights;
}`;

// The finishing pass (shaders/finish_glow.glsl and shaders/finish.glsl, word for word).
const FINISH_GLOW = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform vec2 uRes;
uniform sampler2D sIn0;
// finish_glow.glsl: the first step of the finishing pass. Drawn a quarter of the picture's size:
// it keeps only the bright parts of the finished picture (from uFrom, fully by uFrom + uKnee),
// which are then blurred and laid back over the picture as a glow (finish.glsl).
// Input 0: the finished picture. uRes: the full picture's size.
uniform float uFrom;   // how bright a part must be to start glowing, 0 to 1
uniform float uKnee;   // how much brighter it must be to glow fully

void main() {
    vec2 px = 1.0 / uRes;
    vec3 c = 0.25 * (texture(sIn0, vUV + px * vec2(-1.0, -1.0)).rgb + texture(sIn0, vUV + px * vec2(1.0, -1.0)).rgb
                   + texture(sIn0, vUV + px * vec2(-1.0, 1.0)).rgb + texture(sIn0, vUV + px * vec2(1.0, 1.0)).rgb);
    float peak = max(c.r, max(c.g, c.b));
    fragColor = vec4(c * smoothstep(uFrom, uFrom + max(uKnee, 1e-4), peak), 1.0);
}`;

const FINISH = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform vec2 uRes;
uniform sampler2D sIn0;
uniform sampler2D sIn1;
uniform sampler2D sIn2;
uniform sampler2D sIn3;
// finish.glsl: the finishing pass every scene goes through last, the way a film is shot and graded.
// Dec 17, 2026, the look pass (the owner: the graphics "look childish, sort of like an old
// visualizer"; they should look modern). On top of what it did (deeper darks, richer colour, a
// glow round the bright parts, darker corners, grain) it now works like a lens and a film stock:
//   - soft edges: the picture is sharp in the middle and goes out of focus toward the corners
//   - fringe: at the edges the red and blue part a little, as through real glass
//   - highlights: the brightest colours wash toward white instead of stopping at a flat, full colour
//   - tone: the darks lean cool and the brights warm, so one colour scheme holds every scene together
//   - lift: black is never quite black, as on film
//   - halo: a second, much wider glow, the bloom of a bright light in haze
// It follows the picture: the music never drives it, and the grain adds no light on average.
// Dec 29, 2026 (the owner: "the crystal breaking drop needs a lot more work, it's just falling behind visually"): a drop's
// energy, in every scene. As the crystal breaks a shock ring runs out from it and bends the whole picture as it passes,
// the picture is pushed in a little toward it and eases back, sparks are thrown out with the pieces, and a heart of light
// stays where the crystal was until the pieces come home, so the middle is never empty. All of it is 0 when no drop is on.
// Input 0: the finished picture. Input 1: its bright parts, blurred (finish_glow.glsl, then blur).
// Input 2: the whole picture, out of focus. Input 3: the bright parts, blurred much wider.
uniform float uContrast;   // 0: as drawn; 1: darks pushed down and brights up along a smooth S, black, mid grey and white staying put
uniform float uRich;       // colour strength: 1 as drawn, more is richer
uniform float uGlow;       // how strong the glow is
uniform float uHalo;       // how strong the wide glow is
uniform float uSoft;       // how far out of focus the corners are, 0 to 1
uniform float uSoftFrom;   // where that starts, 0 (the middle) to 1 (the corner)
uniform float uFringe;     // how far red and blue part at the corners, in picture heights
uniform float uHighlights; // how much the brightest colours wash toward white, 0 to 1
uniform float uTone;       // how much the darks lean cool and the brights warm
uniform float uWarm;       // the whole picture's colour balance: -1 cool, 0 as drawn, 1 warm
uniform float uLift;       // how far black is lifted
uniform float uEdge;       // how much darker the corners are, 0 to 1
uniform float uEdgeFrom;   // where the darkening starts, 0 (the middle) to 1 (the corner)
uniform float uGrain;      // how strong the grain is
uniform vec4 uStyle;       // the stylised filters, each 0 (off) to 1: x poster, y dots, z lines, w two colours
uniform vec3 uDuoA;        // two colours: the palette's colour for the darks
uniform vec3 uDuoB;        // and the one for the brights
uniform float uSmooth;     // edge smoothing: how much of the staircase along hard edges is taken out, 0 (off) to 1
uniform sampler2D sName;   // the name or logo to lay over the picture, on a clear background (alpha marks the letters)
uniform vec4 uName;        // x how much of it shows (0: none), y how much the bass grows it, z how far its colours part at the letters' edges (picture heights), w how dark the shade round it is
uniform float uAlive;      // the living layer: how far the picture's patches creep, in picture heights (0: off)
uniform float uAliveAt;    // its clock, in steps
uniform vec2 uAliveCell;   // the size of the patches that creep on their own, in picture heights, and of the finer ones under them
uniform vec4 uAliveCalm;   // where the crystal stands (x, y, 0 to 1), how much calmer the picture is there, and how far round it (picture heights)
uniform vec4 uPulseGo;     // the bass swell on its way out from the crystal: at the crystal, and three places further out, each a moment later and softer
uniform float uWarp;        // the Warp slider above x1: how far a wide, slow bend carries the picture (picture heights; 0: none)
uniform vec2 uBeat;        // the beat: how far each patch kicks its own way on the beat now, and how far it leans to its side (one side a beat, the other the next), both picture heights
uniform vec4 uPulse;       // the pulse: how far the bass swells the picture out from the crystal now, how high the slow roll is (both picture heights), the roll's clock in turns, its length (picture heights)
uniform vec4 uDrop;        // a drop's energy: x how far its shock ring has run from the crystal (picture heights), y how far the ring pushes the picture now (picture heights), z how much of the heart of light shows where the crystal was (0 to 1), w how far the whole picture is pushed in toward the crystal (0.03: 3 in a hundred)
uniform vec4 uDropSparks;  // its sparks: x seconds since they were thrown, y how long they live (0: none), z how far the farthest fly (picture heights), w this drop's own number
uniform vec4 uDropTint;    // the light's colour, and (w) how bright the sparks are
uniform float uTime;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

float grainAt(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);   // (a sine here drew fine diagonal lines instead of specks)
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}

// The living layer (the owner, Dec 28, 2026: "make the whole scene alive. for every scene"). The picture is laid
// out in soft patches, and each creeps a little way along a path of its own, a step and a rest at its own
// pace, as the Doodle eye's small drawings do, so nothing in a scene stands quite still; and it has a pulse
// (in main: the bass swells it out from the crystal, and a slow roll travels out through it). It only moves the
// picture: no light is added or taken. (Paces and turns are whole eighths and sixteenths, so the clock can
// start again at 4096 without a jump.)
vec2 creepOf(vec2 cell, float clock) {
    float seed = dot(cell, vec2(127.1, 311.7));
    float h1 = fract(sin(seed) * 43758.5453), h2 = fract(sin(seed + 1.7) * 24634.6345), h3 = fract(sin(seed + 4.3) * 35791.1731);
    float pace = (6.0 + floor(h1 * 7.0)) / 8.0, at = clock * pace + floor(h2 * 16.0) + h3;
    float gone = floor(at) + smoothstep(0.1, 0.8, fract(at));
    return vec2(sin(6.28319 * (gone / 8.0 + h2)) + 0.6 * sin(6.28319 * (gone / 2.0 + h3)),
                sin(6.28319 * (gone / 4.0 + h1)) + 0.6 * sin(6.28319 * (gone / 16.0 + h2 + h3)));
}
vec2 crawl(vec2 p, float size, float clock) {
    vec2 g = p / size, i = floor(g), f = fract(g);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(creepOf(i, clock), creepOf(i + vec2(1.0, 0.0), clock), f.x),
               mix(creepOf(i + vec2(0.0, 1.0), clock), creepOf(i + vec2(1.0, 1.0), clock), f.x), f.y);
}

// Each patch's own way to kick on the beat (the owner: "every object in the scene should react to the beat"): a
// direction and a strength of its own, which never change, so a thing in the picture always kicks the same way.
vec2 kickOf(vec2 cell, float turn) {
    float seed = dot(cell, vec2(269.5, 183.3));
    float a = 6.28319 * (fract(sin(seed) * 43758.5453) + turn);
    return vec2(cos(a), sin(a)) * (0.45 + 0.55 * fract(sin(seed + 2.9) * 24634.6345));
}
vec2 kick(vec2 p, float size, float turn) {
    vec2 g = p / size, i = floor(g), f = fract(g);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(kickOf(i, turn), kickOf(i + vec2(1.0, 0.0), turn), f.x),
               mix(kickOf(i + vec2(0.0, 1.0), turn), kickOf(i + vec2(1.0, 1.0), turn), f.x), f.y);
}

// Edge smoothing (Dec 30, 2026; the owner: the graphics "look like early 2010 graphics"). The scenes are drawn one colour to a
// pixel, so every hard edge (a roof line, a block's side, the crystal's outline) came out as a staircase. Where the picture
// changes sharply this reads it again along the edge and gives back how far the pixel should move toward that blend; flat
// and soft parts are left as they are. (The well-known fast approximate method, FXAA, in its short form.)
vec3 edgeFix(vec2 uv) {
    vec2 px = 1.0 / vec2(textureSize(sIn0, 0));
    vec3 m = texture(sIn0, uv).rgb;
    float lm = dot(m, LUMA);
    float lnw = dot(texture(sIn0, uv + vec2(-0.5, -0.5) * px).rgb, LUMA), lne = dot(texture(sIn0, uv + vec2(0.5, -0.5) * px).rgb, LUMA);
    float lsw = dot(texture(sIn0, uv + vec2(-0.5, 0.5) * px).rgb, LUMA), lse = dot(texture(sIn0, uv + vec2(0.5, 0.5) * px).rgb, LUMA);
    float lo = min(lm, min(min(lnw, lne), min(lsw, lse))), hi = max(lm, max(max(lnw, lne), max(lsw, lse)));
    if (hi - lo < max(0.04, hi * 0.125)) return vec3(0.0);
    vec2 dir = vec2((lsw + lse) - (lnw + lne), (lnw + lsw) - (lne + lse));
    float least = max((lnw + lne + lsw + lse) * 0.03125, 0.0078125);
    dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + least), -8.0, 8.0) * px;
    vec3 a = 0.5 * (texture(sIn0, uv - dir / 6.0).rgb + texture(sIn0, uv + dir / 6.0).rgb);
    vec3 b = 0.5 * a + 0.25 * (texture(sIn0, uv - dir * 0.5).rgb + texture(sIn0, uv + dir * 0.5).rgb);
    float lb = dot(b, LUMA);
    return (lb < lo || lb > hi ? a : b) - m;
}

void main() {
    float aspect = uRes.x / uRes.y;
    vec2 at = vUV;
    if (uWarp > 0.0 || uAlive > 0.0 || uPulseGo.x + uPulseGo.w + uPulse.y > 0.0 || abs(uBeat.x) + abs(uBeat.y) > 0.0) {
        vec2 p = vUV * vec2(aspect, 1.0), d = (crawl(p, uAliveCell.x, uAliveAt) + 0.5 * crawl(p + 7.3, uAliveCell.y, uAliveAt * 1.25)) * uAlive;
        // The beat: every patch kicks its own way and comes back, and leans to its own side, one side a beat.
        d += kick(p + 3.1, uAliveCell.x * 1.3, 0.0) * uBeat.x + kick(p + 3.1, uAliveCell.x * 1.3, 0.25) * uBeat.y;
        // (Dec 31, 2026) The Warp slider turned up: patches over half the picture's height wide drift slowly, so shapes bend and stay whole.
        if (uWarp > 0.0) d += crawl(p + 1.9, 0.6, uAliveAt * 0.5) * uWarp;
        vec2 off = p - uAliveCalm.xy * vec2(aspect, 1.0);
        // The pulse, a live energy out of the crystal: the bass swells the whole picture outward from it (most
        // a little way out, easing off toward the edges), and a long slow roll leaves it and travels out through the
        // scene, one length every few beats (a roll, not a beat wave: the owner found waves on the beat too sharp).
        float r = length(off);
        vec2 away = off / max(r, 1e-3);
        // (Dec 28, 2026: the swell leaves the crystal and reaches the picture's edge a moment later and softer, a breath
        // going out through the scene, where the whole picture swelled at once.)
        float far = clamp(r / 0.9, 0.0, 1.0) * 3.0;
        float swell = far < 1.0 ? mix(uPulseGo.x, uPulseGo.y, far) : far < 2.0 ? mix(uPulseGo.y, uPulseGo.z, far - 1.0) : mix(uPulseGo.z, uPulseGo.w, far - 2.0);
        d -= away * (swell * (r / 0.6) * exp(1.0 - r / 0.6) + uPulse.y * sin(6.28319 * (r / max(uPulse.w, 1e-3) - uPulse.z)) * smoothstep(0.05, 0.35, r));
        at += d * (1.0 - uAliveCalm.z * (1.0 - smoothstep(0.7 * uAliveCalm.w, 1.5 * uAliveCalm.w, r))) / vec2(aspect, 1.0);
    }
    // A drop: the shock ring pushes the picture outward where it passes, and the whole picture is pushed in toward the crystal.
    vec2 dropOff = (vUV - uAliveCalm.xy) * vec2(aspect, 1.0), dropDir = vec2(0.0), shockPart = vec2(0.0);
    float dropR = length(dropOff);
    if (uDrop.y > 0.0 || uDrop.w > 0.0) {
        dropDir = dropOff / max(dropR, 1e-3);
        float ring = (dropR - uDrop.x) / 0.08, shock = exp(-ring * ring) * smoothstep(0.0, 0.06, dropR);
        at -= dropDir * (uDrop.y * shock) / vec2(aspect, 1.0);
        at = uAliveCalm.xy + (at - uAliveCalm.xy) * (1.0 - uDrop.w);
        shockPart = dropDir * (uDrop.y * 0.3 * shock) / vec2(aspect, 1.0);      // its edge parts the colours, as glass does
    }
    vec2 out2 = (vUV - 0.5) * vec2(aspect, 1.0);
    float far = length(out2) / length(vec2(aspect, 1.0) * 0.5);
    // The lens: red and blue part toward the corners, and the corners go out of focus.
    vec2 part = (vUV - 0.5) * uFringe * far * far + shockPart;
    vec3 sharp = vec3(texture(sIn0, at + part).r, texture(sIn0, at).g, texture(sIn0, at - part).b);
    if (uSmooth > 0.0) sharp += edgeFix(at) * uSmooth;
    vec3 c = clamp(mix(sharp, texture(sIn2, at).rgb, uSoft * smoothstep(uSoftFrom, 1.0, far)), 0.0, 1.0);
    // The film: contrast, then the brightest colours wash toward white, then colour strength.
    c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
    float peak = max(c.r, max(c.g, c.b));
    c += (peak - c) * uHighlights * smoothstep(0.8, 1.0, peak);
    c = max(mix(vec3(dot(c, LUMA)), c, uRich), 0.0);
    // The darks lean cool and the brights warm.
    float l = dot(c, LUMA);
    c += uTone * (vec3(-0.012, 0.004, 0.03) * (1.0 - l) * (1.0 - l) + vec3(0.03, 0.01, -0.025) * l * l);
    // The whole picture leans warm (above 0) or cool (below 0); green stays put, so the brightness hardly moves.
    c *= mix(vec3(1.0), uWarm > 0.0 ? vec3(1.14, 1.0, 0.78) : vec3(0.8, 1.0, 1.18), abs(uWarm));
    // Light spilling round the bright parts: a tight glow and a wide halo, added the way light adds.
    vec3 glow = texture(sIn1, vUV).rgb * uGlow + texture(sIn3, vUV).rgb * uHalo;
    c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - min(glow, vec3(1.0)));
    // A drop's light: the heart where the crystal was, and the sparks.
    float sparkAge = uDropSparks.x, sparkLife = uDropSparks.y;
    bool sparks = sparkLife > 0.0 && sparkAge >= 0.0 && sparkAge < sparkLife && uDropTint.w > 0.0;
    if (uDrop.z > 0.0 || sparks) {
        float around = atan(dropOff.y, dropOff.x);
        vec3 light = vec3(0.0);
        if (uDrop.z > 0.0) {
            // A small bright core, a soft halo and slow turning rays, which reach far for a moment as it breaks.
            float burst = sparkLife > 0.0 && sparkAge >= 0.0 ? exp(-sparkAge * 2.2) : 0.0;
            float rays = 0.6 * pow(0.5 + 0.5 * sin(around * 7.0 + uTime * 0.35), 3.0) + 0.4 * pow(0.5 + 0.5 * sin(around * 13.0 - uTime * 0.23 + 1.7), 5.0);
            float heart = 0.9 * exp(-dropR * dropR / 0.0012) + 0.35 * exp(-dropR / 0.07)
                        + 0.3 * rays * exp(-dropR / (0.16 + 0.45 * burst)) * smoothstep(0.0, 0.05, dropR);
            light += mix(uDropTint.rgb, vec3(1.0), 0.55 * exp(-dropR / 0.03)) * heart * uDrop.z;
        }
        if (sparks) {
            // Two sparks for each of 46 directions: each flies straight out, quick at first and slowing, a streak that
            // shortens to a point, and twinkles until it fades.
            vec2 dir = dropOff / max(dropR, 1e-3), side = vec2(-dir.y, dir.x);
            float cells = 46.0, cell = floor(around / 6.28319 * cells), fade = 1.0 - smoothstep(0.5 * sparkLife, sparkLife, sparkAge);
            for (int k = 0; k < 2; k++) {
                float id = cell + 100.0 * float(k) + uDropSparks.w * 17.0;
                float h1 = fract(sin(id * 12.9898) * 43758.5453), h2 = fract(sin(id * 78.233 + 1.3) * 24634.6345), h3 = fract(sin(id * 39.425 + 2.9) * 35312.1173);
                float a = (cell + 0.25 + 0.5 * h1) / cells * 6.28319, speed = 0.3 + 0.7 * h2;
                float dist = uDropSparks.z * speed * (1.0 - exp(-sparkAge * (1.5 + 1.5 * h3)));
                vec2 rel = dropOff - vec2(cos(a), sin(a)) * dist;
                float along = dot(rel, dir), across = dot(rel, side);
                float len = 0.0035 + 0.06 * speed * exp(-sparkAge * 3.5), wide = 0.0026 + 0.0018 * h3;
                float spark = exp(-along * along / (len * len) - across * across / (wide * wide));
                float twinkle = 0.55 + 0.45 * sin(uTime * (9.0 + 14.0 * h1) + h2 * 40.0);
                light += mix(uDropTint.rgb, vec3(1.0), 0.5) * spark * twinkle * fade * (0.45 + 0.8 * h3) * uDropTint.w;
            }
        }
        c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - min(light, vec3(1.0)));
    }
    // (Dec 31, 2026, the owner: the filters are "underwhelming") Four filters that change what the picture is made of, not only
    // its grade. Each is a pattern that stands still on the screen, so none of them adds a change of brightness in time.
    if (uStyle.x + uStyle.y + uStyle.z + uStyle.w > 0.0) {
        c = clamp(c, 0.0, 1.0);
        float light = dot(c, LUMA);
        // Two colours: the darks take one colour of the palette, the brights the other, and only the very brightest go to white.
        vec3 two = mix(uDuoA * 0.22, uDuoB, smoothstep(0.0, 0.8, light));
        c = mix(c, mix(two, vec3(1.0), 0.6 * smoothstep(0.8, 1.0, light)), uStyle.w);
        // Poster: each colour falls into five flat steps; the edge between two steps is a little soft, so it does not crawl.
        vec3 steps = c * 5.0;
        c = mix(c, (floor(steps) + smoothstep(0.35, 0.65, fract(steps))) / 5.0, uStyle.x);
        // Dots: the picture printed in dots on a slanted grid, 135 to the picture's height. A dot is as big as its place is
        // bright and has the place's colour at one strength, so the picture is as bright as before, seen from a step back.
        vec2 cell = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy * (135.0 / uRes.y);
        float size = 0.7 * sqrt(dot(c, LUMA)), ink = 1.0 - smoothstep(size - 0.07, size + 0.07, length(fract(cell) - 0.5));
        c = mix(c, min(c / max(dot(c, LUMA), 0.04), vec3(3.0)) * 0.65 * ink, uStyle.y);
        // Lines: the dark rows of an old screen, 270 to the picture's height.
        c *= 1.0 - uStyle.z * 0.5 * (0.5 + 0.5 * cos(6.2832 * gl_FragCoord.y * (270.0 / uRes.y)));
    }
    c = c * (1.0 - uLift) + uLift * vec3(0.85, 0.95, 1.2);
    c *= 1.0 - uEdge * smoothstep(uEdgeFrom, 1.0, far);
    if (uName.x > 0.0) {
        // The name or logo, over the finished picture (Dec 30, 2026; the owner: "I don't think the logo/name are working correctly").
        // It used to be laid into the photo, which most scenes never show plainly, so it could not be read. Here it lies over
        // every scene: bright letters with a soft shade round them, their colours parting a little at the edges as if seen
        // through the crystal. The bass grows it a touch (motion); its brightness only follows its slow fade in and out.
        vec2 nuv = (vUV - 0.5) / (1.0 + uName.y) + 0.5, wide = vec2(uRes.y / uRes.x, 1.0);
        vec4 mid = textureLod(sName, nuv, 0.0), left = textureLod(sName, nuv - vec2(uName.z, 0.0) * wide, 0.0), right = textureLod(sName, nuv + vec2(uName.z, 0.0) * wide, 0.0);
        float shade = mid.a;
        for (int k = 0; k < 8; k++) { float a = float(k) * 0.7854; shade += textureLod(sName, nuv + vec2(cos(a), sin(a)) * wide * (k % 2 == 0 ? 0.012 : 0.024), 0.0).a; }
        float inside = step(0.0, nuv.x) * step(nuv.x, 1.0) * step(0.0, nuv.y) * step(nuv.y, 1.0) * uName.x;
        c *= 1.0 - uName.w * inside * min(shade / 5.0, 1.0);
        c = mix(c, vec3(left.r, mid.g, right.b), vec3(left.a, mid.a, right.a) * inside);
    }
    // Grain changes 24 times a second, like film, and is weaker in the bright parts.
    float tick = floor(uTime * 24.0);
    float n = grainAt(gl_FragCoord.xy + vec2(tick * 37.0, tick * 17.0)) - 0.5;
    c += n * uGrain * (1.0 - 0.6 * dot(c, LUMA));
    fragColor = vec4(c, 1.0);
}`;

// A crystal skin (crystal_images/): the texture the crystal refracts instead of the picture,
// filling the frame like a photo (cover), mixed over the picture by uMix.
const SKIN = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform vec2 uRes;
uniform sampler2D sIn0;
uniform sampler2D sIn1;
uniform vec2 uImageSize;
uniform float uMix;
void main() {
    float screen = uRes.x / uRes.y, image = uImageSize.x / max(uImageSize.y, 1.0);
    vec2 uv = vUV - 0.5;
    if (screen > image) uv.y *= image / screen; else uv.x *= screen / image;
    vec3 skin = texture(sIn1, uv + 0.5).rgb;
    fragColor = vec4(mix(texture(sIn0, vUV).rgb, skin, uMix), 1.0);
}`;

// touch_push.glsl (D28), word for word below its header: a hand, the mouse or the music stirs
// the finished picture like water, a ring spreading from each ripple (x, y, age, strength). It only moves pixels.
const TOUCH = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform vec2 uRes;
uniform sampler2D sIn0;
uniform vec4 uRipple0;
uniform vec4 uRipple1;
uniform vec4 uRipple2;
uniform vec4 uRipple3;
uniform vec4 uRipple4;
uniform vec4 uRipple5;
uniform float uSpeed;       // how fast a ring spreads, in picture heights a second
uniform float uWidth;       // how wide a ring is, in picture heights
uniform float uPush;        // how far a full-strength ring moves the picture, in picture heights
uniform float uDispersion;  // 0: no colour split; 0.3: red and blue bend 30% less and more than green

vec2 ripple(vec4 ring, vec2 p, float aspect) {
    vec2 d = (p - ring.xy) * vec2(aspect, 1.0);
    float far = length(d);
    float across = (far - ring.z * uSpeed) / max(uWidth, 1e-4);     // 0 on the ring's middle line
    // a crest and a trough, strongest on the ring; nothing right at the centre, less further out
    float wave = sin(across * 3.2) * exp(-across * across) * smoothstep(0.0, 0.04, far) / (1.0 + 2.0 * far);
    return (far > 1e-5 ? d / far : vec2(0.0)) * wave * ring.w;
}

void main() {
    float aspect = uRes.x / uRes.y;
    vec2 away = ripple(uRipple0, vUV, aspect) + ripple(uRipple1, vUV, aspect) + ripple(uRipple2, vUV, aspect)
              + ripple(uRipple3, vUV, aspect) + ripple(uRipple4, vUV, aspect) + ripple(uRipple5, vUV, aspect);
    vec2 shift = away * uPush / vec2(aspect, 1.0);
    float split = clamp(uDispersion, 0.0, 1.0);
    float red = texture(sIn0, vUV - shift * (1.0 - split)).r;
    float green = texture(sIn0, vUV - shift).g;
    float blue = texture(sIn0, vUV - shift * (1.0 + split)).b;
    fragColor = vec4(red, green, blue, 1.0);
}
`;

// The Particles scene (D29), word for word from shaders/particle_sim.glsl, particle_points.glsl
// and particle_over.glsl below their headers: the picture as points that a touch scatters.
const PARTICLE_SIM = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform vec2 uRes;
uniform sampler2D sIn0;
uniform vec3 uTouch0;
uniform vec3 uTouch1;
uniform vec3 uTouch2;
uniform vec3 uTouch3;
uniform float uAspect;   // the picture's width over its height
uniform float uDt;       // seconds since the last step
uniform float uTime;
uniform float uRadius;   // reach of a push, in picture heights
uniform float uForce;    // a full-strength push, in picture heights per second per second
uniform float uSpring;   // pull back to the point's place
uniform float uDrag;     // how fast speed dies away, per second
uniform float uSwirl;    // sideways drift of a moving point, for the wispy look
uniform float uReach;    // the farthest a point may go from its place, in picture heights
uniform float uFlow;     // strength of the currents that carry a loose point
uniform float uFlowScale; // how many curls of current fit across the picture's height
uniform float uFray;     // how differently each point takes a push: 0, the picture slides whole; 0.5, it frays into grain
uniform sampler2D uPicture;
uniform float uGust;     // how hard the wind blows now, 0 (still) to 1 (a full gust); over 1, a drop: every point lets go
uniform float uLoose;    // the share of the points a full gust takes, 0 to 1
uniform float uWind;     // the wind's strength, in picture heights per second per second
uniform float uCurl;     // how much of the wind follows the curling currents, 0 (a steady breeze) to 1
uniform vec2 uWindDir;   // the steady breeze's direction
uniform float uFuzz;     // how strongly a loose point at the subject's edge is blown outward from it
uniform float uEdgeFirst; // how much sooner the points at an edge let go, 0 to 1
uniform float uSlack;    // how much of its spring a loose point loses, 0 to 1
uniform float uBlast;    // a drop's push outward from the middle, at uGust over 1

vec2 pushFrom(vec3 touch, vec2 pos) {
    vec2 d = pos - touch.xy * vec2(uAspect, 1.0);
    float r = length(d) / max(uRadius, 1e-4);
    return (r > 1e-5 ? normalize(d) : vec2(0.0)) * touch.z * exp(-r * r);
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float luma(vec2 uv) { return dot(texture(uPicture, uv).rgb, vec3(0.2126, 0.7152, 0.0722)); }

// Currents that never pile points up or pull them apart: the sideways slope of a smooth, slowly
// changing surface (a curl field).
vec2 current(vec2 p, float t) {
    vec2 q = p * uFlowScale;
    float dx = 1.7 * cos(q.x * 1.7 + t * 0.31) * cos(q.y * 1.3 - t * 0.23) + 2.9 * 0.5 * cos(q.x * 2.9 - q.y * 2.3 + t * 0.47)
             + 5.1 * 0.25 * cos(q.x * 5.1 + q.y * 4.3 - t * 0.6);
    float dy = -1.3 * sin(q.x * 1.7 + t * 0.31) * sin(q.y * 1.3 - t * 0.23) - 2.3 * 0.5 * cos(q.x * 2.9 - q.y * 2.3 + t * 0.47)
             + 4.3 * 0.25 * cos(q.x * 5.1 + q.y * 4.3 - t * 0.6);
    return vec2(dy, -dx) * 0.25;
}

void main() {
    vec4 state = texture(sIn0, vUV);
    vec2 off = state.xy, vel = state.zw;
    vec2 pos = vUV * vec2(uAspect, 1.0) + off;
    vec2 force = (pushFrom(uTouch0, pos) + pushFrom(uTouch1, pos) + pushFrom(uTouch2, pos) + pushFrom(uTouch3, pos)) * uForce;
    // Each point is pushed a little differently, so a push frays the picture instead of sliding it.
    float own = 1.0 + (hash(vUV * 733.0) - 0.5) * 2.0 * uFray;
    force *= own;
    // A moving point curls sideways, each its own way, slowly changing.
    float turn = (hash(vUV * 91.0) - 0.5) * 2.0 + 0.6 * sin(uTime * 0.7 + hash(vUV * 17.0) * 6.2831853);
    force += vec2(-vel.y, vel.x) * turn * uSwirl;
    // Loose points ride the currents; the further from home, the more.
    force += current(pos, uTime) * uFlow * smoothstep(0.0, 0.08, length(off)) * own;
    // The wind. Where the picture's brightness changes fast is an edge of the subject; out2
    // points from the bright side to the dark, out of the subject.
    vec2 px = 2.0 / uRes;
    vec2 slope = vec2(luma(vUV + vec2(px.x, 0.0)) - luma(vUV - vec2(px.x, 0.0)), luma(vUV + vec2(0.0, px.y)) - luma(vUV - vec2(0.0, px.y)));
    float edge = clamp(length(slope) * 4.0, 0.0, 1.0);
    vec2 out2 = edge > 1e-3 ? -normalize(slope) : vec2(0.0);
    float grip = hash(vUV * 419.0) / max(uLoose, 1e-3) * (1.0 - uEdgeFirst * edge);
    float loose = smoothstep(grip, grip + 0.15, uGust);
    vec2 wind = mix(uWindDir, current(pos * 0.7 + 3.0, uTime * 1.3) * 2.2, uCurl) + out2 * uFuzz;
    force += wind * uWind * loose * (0.5 + hash(vUV * 57.0));
    vec2 fromMiddle = pos - vec2(0.5 * uAspect, 0.5);
    force += normalize(fromMiddle + 1e-4) * uBlast * max(uGust - 1.0, 0.0) * (0.4 + 1.2 * hash(vUV * 211.0));
    force -= off * uSpring * own * (1.0 - uSlack * loose);
    vel = (vel + force * uDt) * exp(-uDrag * uDt);
    off += vel * uDt;
    float far = length(off);
    if (far > uReach) { off *= uReach / far; vel *= 0.5; }
    fragColor = vec4(off, vel);
}`;
const PARTICLE_VERTEX = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform sampler2D uPicture;
uniform vec2 uGrid;
uniform vec2 uRes;         // the picture being drawn, in pixels
uniform float uAspect;
uniform float uPointPx;    // a resting point's radius, in pixels
uniform float uSpeckPx;    // a loose point's radius, in pixels
uniform float uMaxPx;      // the largest radius a point may be drawn at
uniform float uGlow;       // a loose point's light, as a share of a resting point's
uniform vec2 uCut;         // the picture's brightness under which there is no point (x), and from which a point is whole (y)
uniform float uSpeedDim;   // how much fainter a fast speck is: it draws a longer hair, so the hair's light stays about the same
uniform float uRelief;     // how far the picture's bright parts stand toward the viewer, in picture heights
uniform float uThick;      // how thick the cloud is: each point's own place in depth, in picture heights
uniform float uShimmer;    // how much each point drifts in depth by itself, as a share of uThick
uniform float uFly;        // how far in depth a loose point goes, for each picture height it has moved
uniform vec2 uTurn;        // the camera's turn round the cloud: sideways and up, in radians
uniform float uCamera;     // the camera's distance, in picture heights
uniform float uZoom;       // how much larger the cloud is drawn, so its edges stay out of view as it turns
uniform float uBlur;       // a point's extra radius for each picture height it is from the sharp plane, in picture heights
uniform float uTime;
uniform float uStars;      // the share of the points that are stars: fine and sharp at rest too, 0 to 1
uniform float uStarLight;  // a star's light, as a multiple of a soft point's
uniform float uFloor;      // light a loose point gives even from a dark part of the picture
out vec4 vColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
    ivec2 cell = ivec2(gl_VertexID % int(uGrid.x), gl_VertexID / int(uGrid.x));
    vec4 state = texelFetch(uState, cell, 0);
    vec2 home = (vec2(cell) + 0.5) / uGrid;
    vec3 color = textureLod(uPicture, home, 0.0).rgb;
    const vec3 W = vec3(0.2126, 0.7152, 0.0722);
    float lum = dot(color, W);
    // No point where the picture is dark: a subject on a dark ground stands alone.
    float keep = smoothstep(uCut.x, max(uCut.y, uCut.x + 1e-4), lum);
    if (keep <= 0.0) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); gl_PointSize = 1.0; vColor = vec4(0.0); return; }
    float moved = length(state.xy);
    float loose = smoothstep(0.02, 0.25, clamp(moved * 12.0, 0.0, 1.0));
    // Depth: the picture as a relief (its broad light and dark, with a little of the fine), each
    // point somewhere in the cloud's thickness and drifting there, and a loose point flying
    // toward the viewer or away, each its own way.
    float own = hash(vec2(cell) * 0.37 + 1.3), side = hash(vec2(cell) * 0.71 + 9.1);
    float broad = dot(textureLod(uPicture, home, 4.0).rgb, W);
    float z = (mix(broad, lum, 0.12) - 0.5) * uRelief
            + (own - 0.5) * uThick * (1.0 + uShimmer * sin(uTime * (0.3 + side) + own * 6.2831853))
            + (side - 0.5) * 2.0 * moved * uFly;
    vec3 p = vec3((home - 0.5) * vec2(uAspect, 1.0) + state.xy, z);
    // The camera's slow turn round the middle of the picture, then things nearer drawn larger.
    float cy = cos(uTurn.x), sy = sin(uTurn.x), cx = cos(uTurn.y), sx = sin(uTurn.y);
    p = vec3(p.x * cy + p.z * sy, p.y, p.z * cy - p.x * sy);
    p = vec3(p.x, p.y * cx - p.z * sx, p.z * cx + p.y * sx);
    float near = uCamera / max(uCamera - p.z, 0.25) * uZoom;
    gl_Position = vec4(p.xy * near / vec2(uAspect, 1.0) * 2.0, 0.0, 1.0);
    // A resting point is a soft disc wide enough to meet its neighbours; a loose one a fine speck;
    // and any point off the sharp plane (through the middle of the cloud) is wider and softer.
    // A few points are stars: as fine as a speck at rest too, so the cloud is seen to be made of points.
    float star = step(hash(vec2(cell) * 0.53 + 4.7), uStars);
    float radius = clamp(mix(uPointPx * near, uSpeckPx, max(loose, star)) + uBlur * uRes.y * abs(p.z), 1.0, uMaxPx);
    gl_PointSize = 2.0 * radius;
    // Each point carries the light of its own cell of the picture, spread over its disc (the
    // fragment shader's disc holds half its square's area times pi over 4), so points lying
    // side by side add up to the picture, dense parts glow and thin parts are mist.
    float cellPx = uRes.y / uGrid.y;
    float light = cellPx * cellPx * mix(near * near * mix(1.0, uStarLight, star), uGlow, loose) / (1.5707963 * radius * radius);
    light /= 1.0 + length(state.zw) * uSpeedDim * loose;
    vColor = vec4(color + uFloor * loose, 1.0) * keep * light;
}`;
const PARTICLE_FRAGMENT = `#version 300 es
precision highp float;
out vec4 fragColor;
in vec4 vColor;
void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    fragColor = vColor * clamp(1.0 - dot(q, q), 0.0, 1.0);
}`;
const PARTICLE_OVER = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform vec2 uRes;
uniform sampler2D sIn0;
uniform sampler2D sIn1;
uniform sampler2D sIn2;
uniform float uTrail;    // how much of the last frame's light stays, 0 to 1 (already scaled for the frame's length)
uniform float uPass;
uniform float uHole;     // how bright the picture stays where its points have left, 0 to 1
uniform float uHoleSoft; // how far out of focus that ground is (each step halves its sharpness)
uniform vec3 uHand;      // the hand's touch point: x, y, strength
uniform float uBurst;    // brightness of the burst of lines at the hand
uniform float uBurstRadius;  // its reach, in picture heights
uniform float uBurstLines;   // how many lines
uniform vec3 uColorA;    // the burst's colours (the palette's two brightest)
uniform vec3 uColorB;
uniform float uTime;
uniform float uBloom;        // strength of the soft glow round bright points
uniform float uBloomRadius;  // its reach, in picture heights
float hash1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
void main() {
    if (uPass < 0.5) {
        vec4 now = texture(sIn0, vUV);
        // A tile covers the ground; a speck over an empty place adds to the dimmed picture there.
        vec3 ground = textureLod(sIn2, vUV, uHoleSoft).rgb * uHole * (1.0 - clamp(now.a, 0.0, 1.0)) + now.rgb;
        // What the specks add this frame is now.rgb beyond a solid tile; it is kept and fades.
        vec3 before = texture(sIn1, vUV).rgb * uTrail;
        fragColor = vec4(max(ground, before), 1.0);
    } else {
        vec3 cloud = texture(sIn0, vUV).rgb;
        if (uBloom > 0.0) {
            // A soft glow: the bright parts near here, gathered on a spiral that is turned
            // differently at every pixel, so the glow is smooth and not a ring of copies.
            float turn = hash1(dot(gl_FragCoord.xy, vec2(0.61, 0.37))) * 6.2831853;
            vec2 reach = uBloomRadius * vec2(uRes.y / uRes.x, 1.0);
            vec3 glow2 = vec3(0.0);
            for (int i = 0; i < 16; i++) {
                float f = (float(i) + 0.5) / 16.0, a = turn + float(i) * 2.39996323;
                vec3 tap = textureLod(sIn0, vUV + vec2(cos(a), sin(a)) * sqrt(f) * reach, 0.0).rgb;
                glow2 += max(tap - 0.3, 0.0) * (1.0 - 0.6 * f);
            }
            cloud += glow2 / 16.0 * uBloom;
        }
        if (uHand.z > 0.002 && uBurst > 0.0) {
            float aspect = uRes.x / uRes.y;
            vec2 d = (vUV - uHand.xy) * vec2(aspect, 1.0);
            float r = length(d), around = atan(d.y, d.x) / 6.2831853 + 0.5;
            float slot = around * uBurstLines, id = floor(slot);
            float len = uBurstRadius * (0.45 + 0.55 * hash1(id)) * (0.9 + 0.1 * sin(uTime * 2.0 + id));
            float across = abs(fract(slot) - 0.5) * 6.2831853 * r / uBurstLines;        // distance from the line, in picture heights
            float line = (1.0 - smoothstep(0.0006, 0.0022, across)) * smoothstep(0.012, 0.03, r) * (1.0 - smoothstep(len * 0.8, len, r));
            float tip = exp(-((r - len) * (r - len) + across * across) / 0.000012);     // the seed at the end of each line
            float glow = exp(-r * r / (uBurstRadius * uBurstRadius * 0.35));
            vec3 tint = mix(uColorA, uColorB, hash1(id + 7.0));
            cloud += (tint * (line * 0.8 + tip * 1.4) + mix(uColorA, uColorB, 0.5) * glow * 0.22) * uBurst * uHand.z;
        }
        vec4 crystal = texture(sIn2, vUV);
        fragColor = vec4(mix(cloud, crystal.rgb, crystal.a), 1.0);
    }
}`;

// The Particle ball crystal (D30): shaders/particle_ball.glsl, its body and its points.
const BALL_BODY = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform sampler2D uPicture;
uniform vec2 uRes;
uniform float uRadius;      // the ball's radius, the bass swell already in it
uniform float uOffsetX;     // moves the ball across the image, in image heights
uniform float uCameraDistance;
uniform float uLens;
uniform float uIor;
uniform float uRefraction;
uniform float uGlass;       // how much of the bent picture shows in the glass, 0 to 1
uniform float uShade;       // how much the glass darkens the picture behind it, 0 to 1
uniform float uRim;         // the rim's brightness
uniform float uHalo;        // brightness of the halo of light just outside the ball
uniform float uHaloWidth;   // how far the halo reaches, in ball radii
uniform float uShine;       // brightness of the two soft highlights on the glass
uniform float uAngle;       // the crystal's angle and lean, radians, as the points take them
uniform float uTilt;
uniform float uTime;
uniform float uBare;        // how much of the ball is bare glass, 0 to 1 (the points' own number)
uniform float uBareScale;   // how many bare patches fit around the ball
uniform float uCreep;       // how fast the patches creep
uniform float uBareGlass;   // how much of the bent picture shows in a bare patch, 0 to 1
uniform float uBareShine;   // brightness of the light on the clean glass of a bare patch
uniform float uBody;        // the glass's own soft grey light under the points, so the ball is never a black disc
uniform float uSphere;      // how much of the glass ball shows at all, 0 (only the points) to 1
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
mat3 rotateX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotateY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUV - 0.5) * vec2(aspect, 1.0) - vec2(uOffsetX, 0.0);
    vec3 ro = vec3(0.0, 0.0, -uCameraDistance);
    vec3 rd = normalize(vec3(p, uLens));
    float b = dot(ro, rd), c = dot(ro, ro) - uRadius * uRadius, h = b * b - c;
    if (h <= 0.0) {
        // Outside the ball: its halo, fading with the distance from the rim.
        float miss = sqrt(max(dot(ro, ro) - b * b, 0.0)) / uRadius - 1.0;
        float halo = uHalo * exp(-miss / max(uHaloWidth, 1e-3));
        fragColor = vec4(vec3(halo), halo * 0.5) * uSphere;
        return;
    }
    float root = sqrt(h);
    vec3 n = normalize(ro + rd * (-b - root));
    // Through the glass: in at the front, out at the back.
    vec3 inside = refract(rd, n, 1.0 / uIor);
    vec3 exitAt = (ro + rd * (-b - root)) + inside * (2.0 * uRadius * dot(inside, -n));
    vec3 outDir = refract(inside, -normalize(exitAt), uIor);
    if (dot(outDir, outDir) < 0.5) outDir = reflect(inside, -normalize(exitAt));
    vec3 bent = texture(uPicture, vUV + outDir.xy * uRefraction * vec2(1.0 / aspect, 1.0)).rgb;
    float facing = clamp(dot(n, -rd), 0.0, 1.0);
    float rim = pow(1.0 - facing, 3.0);
    float cover = smoothstep(0.0, max(fwidth(h), 1e-6) * 1.5, h);
    // Two soft highlights, a window up and to the left and a smaller one low on the right.
    float shine = uShine * (0.8 * smoothstep(0.86, 0.99, dot(n, normalize(vec3(-0.5, 0.55, -0.67))))
                          + 0.45 * smoothstep(0.93, 0.995, dot(n, normalize(vec3(0.55, -0.5, -0.67)))));
    // The bare patches, from the field the points use, at this place on the ball as it turns:
    // clean glass that shows more of the picture and takes the light, brightest toward it.
    vec3 place = rotateY(-uAngle) * rotateX(uTilt) * n;
    vec3 drift = vec3(uTime * uCreep, uTime * uCreep * 0.7, -uTime * uCreep * 0.4);
    float patchy = noise3(place * uBareScale + drift * 0.5 + 9.0) + 0.35 * noise3(place * uBareScale * 3.1 - drift);
    float bare = 1.0 - smoothstep(uBare * 1.35 - 0.12, uBare * 1.35 + 0.12, patchy);
    float light = 0.55 + 0.45 * pow(max(dot(n, normalize(vec3(-0.5, 0.55, -0.67))), 0.0), 1.5);
    float clean = bare * uBareShine * light;
    // The glass itself is lit from the upper left and falls off into shade: smoked glass, not a hole.
    float body = uBody * (0.25 + 0.75 * pow(max(dot(n, normalize(vec3(-0.5, 0.55, -0.67))), 0.0), 1.3)) * (1.0 - bare);
    vec3 color = bent * mix(uGlass, uBareGlass, bare) + vec3(rim * uRim + shine + clean + body);
    float alpha = clamp(uShade + rim * uRim + shine + clean + body, 0.0, 1.0);
    float halo = uHalo * (1.0 - cover);
    fragColor = vec4(color * cover + vec3(halo), alpha * cover + halo * 0.5) * uSphere;
}`;
const BALL_VERTEX = `#version 300 es
precision highp float;
uniform float uRadius;
uniform float uOffsetX;
uniform float uCameraDistance;
uniform float uLens;
uniform float uCount;
uniform float uAspect;
uniform float uHeightPx;    // the image's height in pixels
uniform float uPointSize;   // a point's width, as a fraction of the image height
uniform float uAngle;       // the crystal's angle, radians
uniform float uTilt;        // its lean toward the camera, radians
uniform float uTime;
uniform float uShow;        // 1: all the points; 0: none (they thin out while the shape changes)
uniform float uBack;        // brightness of the points on the far side, seen through the glass
uniform float uBright;      // brightness of one point
uniform vec3 uTouch0, uTouch1, uTouch2, uTouch3;   // x, y (0 to 1, y up), strength
uniform float uTouchRadius; // how far a touch reaches, in image heights
uniform float uLift;        // how far a touched point leaves the surface, in ball radii
uniform float uPush;        // how far it is pushed aside, in image heights (about the bare patch's radius)
uniform float uSwirl;       // how far the points at the touch are wound around it, in turns
uniform float uSwirlSpeed;  // how fast that winding sways, in sways a second
uniform float uSparkle;     // the crystal's sparkle, 0 to 1
uniform float uShiver;      // how far the sparkle makes a point tremble, in ball radii
uniform float uExplode;     // a drop's burst, 0 to 1
uniform float uBurst;       // how far the burst throws the points, in ball radii
uniform float uClump;       // how far the points gather into veins, 0 (spread evenly) to about 0.25
uniform float uClumpScale;  // how many veins fit around the ball
uniform float uBare;        // how much of the ball is bare glass, 0 to 1
uniform float uBareScale;   // how many bare patches fit around the ball
uniform float uCreep;       // how fast the veins and patches creep
uniform sampler2D uPicture;  // the picture behind the ball
uniform float uTint;        // how much of the picture's colour a point takes where it is, 0 (white) to 1
uniform float uShapeA;      // the figure the points form: 0 ball, 1 ring, 2 cube, 3 galaxy, 4 star, 5 hourglass, 6 knot
uniform float uShapeB;      // the figure they are changing to
uniform float uShapeMix;    // how far the change has come, 0 to 1
uniform float uPulse;       // the bass, smoothed: the figure swells this much
uniform float uWring;       // the mids, smoothed: the figure twists this many radians from its middle to its top
uniform float uRipple;      // how deep the ripple running through the figure is, in ball radii
uniform float uRippleWaves; // how many ripples fit across it
uniform float uRippleSpeed; // how fast they run
uniform float uMorphTurn;   // how far the points wind round, in radians, half way through a change of figure
uniform float uLoose;       // how far the points fly loose mid-change, in ball radii
out float vBright;
out vec3 vTint;
// A number of chance, 0 to 1, from one number. Whole-number arithmetic (Dec 30, 2026), which every graphics chip does exactly.
// Before, it was the sine of n times 127: for the ball's later points that is a number in the tens of millions, where a chip
// rounds the sine off, so past point 150,000 or so every point got the same two or three numbers (measured: 1 to 3 values
// where there should be hundreds) and they twinkled, thinned out and flew loose as one. (n is never negative here.)
float hash(float n) {
    uint v = uint(abs(n) * 100.0 + 0.5) * 1597334677u;
    v ^= v >> 16u; v *= 2246822519u; v ^= v >> 13u; v *= 3266489917u; v ^= v >> 16u;
    return float(v >> 8u) * (1.0 / 16777216.0);
}
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// A bumpy field over the ball; the points slide downhill on it and gather in its valleys.
float bumps(vec3 p) { return noise3(p) + 0.5 * noise3(p * 2.3 + 5.1); }
mat3 rotateX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotateY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
vec2 project(vec3 w) { return w.xy * uLens / (w.z + uCameraDistance) + vec2(uOffsetX, 0.0); }
uniform sampler2D uPointsA;  // a model figure's points (figures 100 and up): 256 by 256, x y z from -1 to 1
uniform sampler2D uPointsB;  // the model figure they are changing to
uniform float uModelSize;   // a model figure's size, in ball radii
uniform float uGrowUp;      // 1: a figure draws back into its root and the next grows up out of it
uniform float uFormColor;   // 0: points take the picture's colour; 1: the palette's, by depth and height, lit from one side
uniform vec3 uPal1;         // the palette, dark to bright
uniform vec3 uPal2;
uniform vec3 uPal3;
// Where this point sits on a model figure (web/demo/models/ball_points.js, made by tools/points_from_model.js).
// The ball has more points than the model's picture holds, so they go round again, each a hair off its twin.
// Where this point sits on a model figure (web/demo/models/ball_points.js, made by tools/points_from_model.js).
// The ball has more points than the model's picture holds, so they go round again, each a hair off its twin.
vec3 modelPoint(sampler2D points) {
    int id = gl_VertexID % 65536;
    float n = float(gl_VertexID);
    return texelFetch(points, ivec2(id % 256, id / 256), 0).xyz * uModelSize + (vec3(hash(n + 5.1), hash(n + 6.3), hash(n + 7.9)) - 0.5) * 0.012;
}
const float TAU = 6.2831853;
// A plant's stem with two leaves: s runs 0 at the foot to 1 under the head.
vec3 stem(float s, float around, float foot, float top) {
    vec3 p = vec3(0.05 * sin(s * 3.0) + 0.022 * cos(around), mix(foot, top, s), 0.022 * sin(around));
    if (s > 0.25 && s < 0.6 && abs(cos(around)) > 0.35) {                   // two leaves, one each side
        float l = (s - 0.25) / 0.35, side = sign(cos(around)), w = (abs(cos(around)) - 0.35) / 0.65 - 0.5;
        float y0 = mix(foot, top, side > 0.0 ? 0.3 : 0.42);
        p = vec3(0.04 + side * 0.5 * l, y0 + 0.55 * l * (1.0 - 0.75 * l), w * 0.3 * sin(3.14159 * l));
    }
    return p;
}
// Gathers an angle into n petals: q runs 0 at a petal's root to 1 at its tip; fat is its width.
float petal(float u, float n, float q, float fat) {
    float k = floor(u * n / TAU + 0.5), a = u * n / TAU - k;
    return (k + a * fat * sin(3.14159 * pow(clamp(q, 0.0, 1.0), 0.7))) * TAU / n;
}
// Where a point of the ball (d, a direction) sits when the points form another figure.
vec3 figure(float which, vec3 d) {
    float around = atan(d.z, d.x), up = asin(clamp(d.y, -1.0, 1.0));
    if (which < 0.5) return d;                                              // the ball
    if (which < 1.5) {                                                      // a ring (a doughnut)
        float tube = 2.0 * up, wide = 0.72 + 0.3 * cos(tube);
        return vec3(wide * cos(around), 0.3 * sin(tube), wide * sin(around));
    }
    if (which < 2.5) {                                                      // a cube with soft corners
        vec3 q = abs(d);
        return d / pow(pow(q.x, 6.0) + pow(q.y, 6.0) + pow(q.z, 6.0), 1.0 / 6.0) * 0.72;
    }
    if (which < 3.5) {                                                      // a galaxy: a flat disc wound into arms
        float far = length(d.xz), arm = around + 2.6 * far;
        return vec3(far * cos(arm), d.y * 0.14 * (1.2 - far), far * sin(arm)) * 1.25;
    }
    if (which < 4.5) return d * (0.5 + 0.6 * pow(abs(sin(2.5 * around) * cos(2.0 * up)), 0.7));   // a star of lobes
    if (which < 5.5) {                                                      // an hourglass: two cones tip to tip
        float wide = 0.12 + 0.8 * abs(d.y);
        return vec3(wide * cos(around), d.y * 1.05, wide * sin(around));
    }
    if (which > 6.5 && which < 7.5) {                                       // a double helix: two strands wound up a column
        float wind = d.y * 5.0 + step(0.0, sin(around)) * 3.14159, wide = 0.42 + 0.09 * cos(around * 2.0);
        return vec3(wide * cos(wind), d.y * 1.1 + 0.05 * sin(around * 2.0), wide * sin(wind));
    }
    if (which > 7.5 && which < 8.5) {                                       // a planet with a flat ring round it
        if (abs(d.y) < 0.3) { float far = 0.85 + 0.4 * abs(d.y) / 0.3; return vec3(far * cos(around), 0.0, far * sin(around)); }
        float yy = sign(d.y) * (abs(d.y) - 0.3) / 0.7, rr = sqrt(max(1.0 - yy * yy, 0.0));      // the rest closes into a whole ball
        return vec3(rr * cos(around), yy, rr * sin(around)) * 0.55;
    }
    if (which > 8.5 && which < 9.5) {                                       // a sheet with waves running out from its middle
        float far = length(d.xz);
        return vec3(d.x, 0.22 * sin(far * 9.0 - uTime * 1.5) * (1.0 - 0.5 * far) + 0.04 * sign(d.y), d.z) * 1.15;
    }
    if (which > 9.5 && which < 10.5) {                                      // twins: each half of the ball closes into its own small ball
        float side = d.x < 0.0 ? -1.0 : 1.0;
        return vec3(side * 0.58, 0.0, 0.0) + vec3(side * (2.0 * d.x * d.x - 1.0), 2.0 * abs(d.x) * d.yz) * 0.46;
    }
    if (which > 10.5 && which < 11.5) {                                     // a cage: the points gather on lines round and over the ball
        float la = 6.2832 / 12.0, lu = 3.1416 / 8.0;
        float sa = (floor(around / la) + 0.5) * la, su = (floor(up / lu) + 0.5) * lu;
        if (abs(around - sa) * cos(up) < abs(up - su)) around = sa; else up = su;
        return vec3(cos(up) * cos(around), sin(up), cos(up) * sin(around)) * 0.95;
    }
    if (which > 11.5 && which < 12.5) {                                     // a funnel, turning faster toward its foot
        float t = d.y * 0.5 + 0.5, wide = 0.08 + 0.75 * t * t, wind = around + 6.0 * (1.0 - t) + uTime * 0.6 * (1.5 - t);
        return vec3(wide * cos(wind) + 0.08 * sin(d.y * 4.0 + uTime), d.y * 1.05, wide * sin(wind));
    }
    // Flowers and plants (Dec 18, 2026, the owner: "the particle ball should turn into different flowers and plants").
    // The lowest fifth of the ball's points is the stem; the rest is the head, q from 0 next to the stem to 1 at the top.
    float cut = -0.62, s = clamp((d.y + 1.0) / (cut + 1.0), 0.0, 1.0), q = clamp((d.y - cut) / (1.0 - cut), 0.0, 1.0);
    if (which > 12.5 && which < 13.5) {                                     // a daisy: a domed middle and a ring of petals, facing a little forward
        if (d.y < cut) return stem(s, around, -1.1, 0.22);
        float rr = sqrt(1.0 - q);
        vec3 h;
        if (rr < 0.33) h = vec3(rr * cos(around), 0.1 * sqrt(max(1.0 - rr * rr / 0.109, 0.0)), rr * sin(around));
        else { float t = (rr - 0.33) / 0.67, ang = petal(around, 14.0, t, 0.92); h = vec3(rr * cos(ang), -0.14 * t * t, rr * sin(ang)); }
        return vec3(0.07, 0.25, 0.0) + rotateX(-1.0) * h * 0.9;
    }
    if (which > 13.5 && which < 14.5) {                                     // a tulip: six pointed petals closed into a cup
        if (d.y < cut) return stem(s, around, -1.1, -0.1);
        float ang = petal(around, 6.0, 0.3 + 0.7 * q, 1.0), wide = 0.44 * pow(sin(min(q * 1.9, 1.5708)), 0.7) * (1.0 - 0.4 * smoothstep(0.65, 1.0, q));
        float lobe = abs(cos(3.0 * ang));
        return vec3(wide * cos(ang) + 0.07, -0.1 + q * (0.75 + 0.2 * lobe), wide * sin(ang));
    }
    if (which > 14.5 && which < 15.5) {                                     // a lily: a trumpet whose six petals curl back
        if (d.y < cut) return stem(s, around, -1.1, 0.0);
        float ang = petal(around, 6.0, 0.2 + 0.8 * q, 0.95), wide = 0.07 + 0.95 * pow(q, 1.3);
        return vec3(wide * cos(ang) + 0.07, 0.0 + 0.6 * sin(q * 2.6), wide * sin(ang));
    }
    if (which > 15.5 && which < 16.5) {                                     // a rose: cups of petals one inside another
        if (d.y < cut) return stem(s, around, -1.1, 0.0);
        float layer = floor(q * 4.0), f = fract(q * 4.0), j = 3.0 - layer;                   // j 0: the innermost cup
        float ang = petal(around + j * 1.1, 3.0 + j, 0.3 + 0.7 * f, 1.0);
        float wide = 0.08 + 0.15 * j + (0.08 + 0.09 * j) * sin(f * 1.5708);
        return vec3(wide * cos(ang) + 0.07, 0.02 + (0.62 - 0.1 * j) * f + 0.03 * sin(ang * 5.0 + j * 2.0) * f, wide * sin(ang));
    }
    if (which > 16.5 && which < 17.5) {                                     // a lotus on its pad: three rings of pointed petals, the inner ones upright
        if (d.y < cut) { float rr = sqrt(s) * 1.05, notch = smoothstep(0.0, 0.25, abs(around)); return rotateX(-0.45) * vec3(rr * notch * cos(around), -0.32, rr * notch * sin(around)); }
        float ring = floor(q * 3.0), f = fract(q * 3.0), lean = 0.25 + 0.5 * ring, len = 0.95 - 0.22 * ring;
        float ang = petal(around + ring * 0.39, 8.0, f, 0.95), far = 0.07 + len * f * cos(lean);
        return rotateX(-0.45) * vec3(far * cos(ang), -0.28 + len * f * sin(lean) + 0.16 * sin(3.14159 * f), far * sin(ang));
    }
    if (which > 17.5 && which < 18.5) {                                     // a dandelion clock: seeds on fine stalks, each with its tuft
        if (d.y < cut) return stem(s, around, -1.1, 0.3) * vec3(0.4, 1.0, 0.4);
        float la = TAU / 14.0, lu = 3.1416 / 9.0, sa = (floor(around / la) + 0.5) * la, su = (floor(up / lu) + 0.5) * lu;
        vec2 e2 = vec2((around - sa) / la, (up - su) / lu) * 2.0;
        float e = max(abs(e2.x), abs(e2.y));
        vec3 out3 = vec3(cos(su) * cos(sa), sin(su), cos(su) * sin(sa)), ta = vec3(-sin(sa), 0.0, cos(sa)), tu = vec3(-sin(su) * cos(sa), cos(su), -sin(su) * sin(sa));
        vec3 p = e < 0.7 ? out3 * (0.1 + 0.5 * e / 0.7) : out3 * (0.6 + 0.1 * (e - 0.7) / 0.3) + (ta * e2.x + tu * e2.y) / max(e, 1e-3) * 0.13 * (e - 0.7) / 0.3;
        return vec3(0.0, 0.3, 0.0) + p * 0.95;
    }
    if (which > 18.5 && which < 19.5) {                                     // a fern: six arching fronds, each with its rows of leaflets
        float fa = around * 6.0 / TAU, k = floor(fa + 0.5), side = (fa - k) * 2.0, t = d.y * 0.5 + 0.5;
        float row = (floor(t * 13.0) + 0.5) / 13.0, inRow = fract(t * 13.0) - 0.5, ang = k * TAU / 6.0 + 0.3 * sin(k * 2.1);
        float leaf = 0.4 * pow(sin(3.14159 * min(row * 1.08, 1.0)), 0.6) * (1.0 - 0.5 * row);
        float far = 1.0 * pow(row, 1.15) + 0.3 * abs(side) * leaf + inRow * 0.05 * (1.0 - abs(side));
        float high = -0.95 + 3.3 * row - 1.95 * row * row - 0.12 * abs(side) * leaf;
        return vec3(far * cos(ang) - sin(ang) * side * leaf, high, far * sin(ang) + cos(ang) * side * leaf);
    }
    if (which > 19.5 && which < 20.5) {                                     // a tree: a trunk and a full, lumpy crown
        if (d.y < -0.5) { float t = (d.y + 1.0) / 0.5, wide = 0.07 + 0.16 * pow(1.0 - t, 3.0); return vec3(wide * cos(around), -1.05 + 0.95 * t, wide * sin(around)); }
        vec3 c = normalize(vec3(d.x, (d.y + 0.5) / 0.75 - 1.0, d.z) + 1e-4);
        return vec3(0.0, 0.3, 0.0) + c * vec3(1.0, 0.85, 1.0) * 0.66 * (0.62 + 0.6 * noise3(c * 2.6 + 3.0));
    }
    if (which > 20.5 && which < 21.5) {                                     // a mushroom: a domed cap with gills under it, on a thick stalk
        if (d.y < -0.1) { float t = (d.y + 1.0) / 0.9, wide = 0.13 + 0.1 * pow(1.0 - t, 2.0); return vec3(wide * cos(around), -1.0 + 1.2 * t, wide * sin(around)); }
        float v = (d.y + 0.1) / 1.1;
        if (v < 0.35) { float g = v / 0.35, ang = (floor(around * 44.0 / TAU) + 0.5) * TAU / 44.0, far = 0.13 + 0.69 * g; return vec3(far * cos(ang), 0.2 - 0.07 * sin(3.14159 * g), far * sin(ang)); }
        float rr = sqrt(1.0 - (v - 0.35) / 0.65);
        return vec3(0.84 * rr * cos(around), 0.2 + 0.52 * pow(max(1.0 - rr * rr, 0.0), 0.55), 0.84 * rr * sin(around));
    }
    if (which > 21.5 && which < 22.5) {                                     // a cactus: a ribbed column with two arms turned up
        if (abs(d.x) > 0.62 && d.y > -0.35 && d.y < 0.45) {
            float a = (abs(d.x) - 0.62) / 0.38, side = sign(d.x), turn2 = atan(d.z, d.y - 0.05), y0 = side > 0.0 ? -0.05 : -0.3;
            // The arm leaves the column sideways and turns up in one bend, with a round end.
            float thick = 0.09 * (1.0 + 0.1 * cos(turn2 * 7.0)) * sqrt(max(1.0 - pow(max(a - 0.82, 0.0) / 0.18, 2.0), 0.0));
            float bend = smoothstep(0.1, 0.45, a);
            vec2 path = vec2(0.2 + 0.3 * smoothstep(0.0, 0.4, a), y0 + (side > 0.0 ? 0.7 : 0.5) * smoothstep(0.15, 1.0, a) * a);
            vec2 across = normalize(mix(vec2(0.0, 1.0), vec2(1.0, 0.0), bend));
            return vec3(side * (path.x + across.x * thick * cos(turn2)), path.y + across.y * thick * cos(turn2), thick * sin(turn2));
        }
        float t = d.y * 0.5 + 0.5, wide = 0.23 * (1.0 + 0.1 * cos(around * 10.0)) * sqrt(max(1.0 - pow(max(t - 0.85, 0.0) / 0.15, 2.0), 0.0));
        return vec3(wide * cos(around), -1.0 + 1.95 * t, wide * sin(around));
    }
    // A knot: a tube along a trefoil.
    float t = around, tube = 2.0 * up;
    vec3 c = vec3(sin(t) + 2.0 * sin(2.0 * t), cos(t) - 2.0 * cos(2.0 * t), -sin(3.0 * t)) / 3.0 * 0.95;
    vec3 tangent = normalize(vec3(cos(t) + 4.0 * cos(2.0 * t), -sin(t) + 4.0 * sin(2.0 * t), -3.0 * cos(3.0 * t)));
    vec3 n1 = normalize(cross(tangent, vec3(0.0, 0.0, 1.0))), n2 = cross(tangent, n1);
    return c + 0.17 * (cos(tube) * n1 + sin(tube) * n2);
}
void main() {
    float i = float(gl_VertexID);
    float seed = hash(i), seed2 = hash(i + 0.37);
    // Evenly over the sphere: a golden-angle spiral from pole to pole.
    float y = 1.0 - 2.0 * (i + 0.5) / uCount;
    float ring = sqrt(max(1.0 - y * y, 0.0)), turn = i * 2.39996323;
    vec3 place = vec3(ring * cos(turn), y, ring * sin(turn));
    // Gather into veins: two short slides downhill on the bumpy field, staying on the ball.
    vec3 drift = vec3(uTime * uCreep, uTime * uCreep * 0.7, -uTime * uCreep * 0.4);
    for (int s = 0; s < 2; s++) {
        vec3 at3 = place * uClumpScale + drift;
        float e = 0.08, here = bumps(at3);
        vec3 slope = vec3(bumps(at3 + vec3(e, 0, 0)) - here, bumps(at3 + vec3(0, e, 0)) - here, bumps(at3 + vec3(0, 0, e)) - here) / e;
        place = normalize(place - slope * uClump * (0.6 + 0.8 * seed) / uClumpScale * 5.0);
    }
    // Bare patches of glass: a few wandering places hold almost no points.
    float patchy = noise3(place * uBareScale + drift * 0.5 + 9.0) + 0.35 * noise3(place * uBareScale * 3.1 - drift);
    float kept = smoothstep(uBare * 1.35 - 0.12, uBare * 1.35 + 0.12, patchy + 0.25 * (seed - 0.5));
    // The figure the points form. Changing figure, each point leaves at its own moment and
    // flies a little loose on the way, so the ball seems to pour into its next shape.
    float change = smoothstep(0.0, 1.0, clamp(uShapeMix * 1.5 - 0.5 * seed, 0.0, 1.0));
    vec3 fromA = uShapeA > 99.5 ? modelPoint(uPointsA) : figure(uShapeA, place);
    vec3 fromB = uShapeB > 99.5 ? modelPoint(uPointsB) : figure(uShapeB, place);
    vec3 formed = mix(fromA, fromB, change);
    // Growing (uGrowUp): the old figure draws back into its root from the top down, then the next one grows up
    // out of the root, its lowest parts first, each part unfolding from the stem.
    float grown = 1.0;
    if (uGrowUp > 0.0) {
        float sizeA = uShapeA > 99.5 ? uModelSize : 1.0, sizeB = uShapeB > 99.5 ? uModelSize : 1.0;
        float highA = clamp(fromA.y / (2.0 * sizeA) + 0.5, 0.0, 1.0), highB = clamp(fromB.y / (2.0 * sizeB) + 0.5, 0.0, 1.0);
        float back = smoothstep(0.0, 1.0, clamp((uShapeMix / 0.35 * 1.3 - (1.0 - highA)) / 0.3, 0.0, 1.0));
        float up = smoothstep(0.0, 1.0, clamp(((uShapeMix - 0.35) / 0.65 * 1.3 - highB) / 0.3, 0.0, 1.0));
        vec3 rootA = vec3(0.0, -0.95 * sizeA, 0.0), rootB = vec3(0.0, -0.95 * sizeB, 0.0);
        vec3 growing = uShapeMix < 0.35 ? mix(fromA, rootA, back) : mix(rootB, fromB, up);
        if (uShapeMix <= 0.0 || uShapeA == uShapeB) growing = formed; else grown = uShapeMix < 0.35 ? 1.0 - back : up;
        formed = mix(formed, growing, uGrowUp);
        grown = mix(1.0, max(grown, 0.02), uGrowUp);
        change *= 1.0 - uGrowUp;                                             // no loose flying or winding while it grows
    }
    formed += (vec3(hash(i + 1.3), hash(i + 2.7), hash(i + 4.1)) - 0.5) * 2.0 * uLoose * sin(3.14159 * change);
    // The figure moves with the music: it swells with the bass, twists with the mids, a ripple runs through it,
    // and changing figure the points wind round on their way.
    formed *= 1.0 + uPulse + uRipple * sin(dot(formed, vec3(0.3, 1.0, 0.2)) * uRippleWaves * 3.14159 - uTime * uRippleSpeed);
    formed = rotateY(uWring * formed.y + uMorphTurn * sin(3.14159 * change) * (0.5 + seed)) * formed;
    vec3 spot = transpose(rotateY(-uAngle) * rotateX(uTilt)) * formed;
    vec3 dir = normalize(spot + vec3(0.0, 0.0, 1e-5));                     // outward from the middle
    vec3 world = spot * uRadius;
    vec2 at = project(world);
    float front = smoothstep(0.35, -0.35, dir.z);   // 1 on the side facing the camera
    // Each touch clears a bare patch: the points near it are pushed to its edge, wound around it
    // and lifted a little, the near side most.
    float lift = 0.0; vec2 moved = vec2(0.0);
    vec3 touches[4] = vec3[4](uTouch0, uTouch1, uTouch2, uTouch3);
    for (int k = 0; k < 4; k++) {
        vec3 t = touches[k];
        if (t.z <= 0.0) continue;
        vec2 away = at - (t.xy - 0.5) * vec2(uAspect, 1.0);
        float far = length(away);
        float near = exp(-far * far / max(uTouchRadius * uTouchRadius, 1e-6)) * t.z * mix(0.25, 1.0, front);
        vec2 out2 = far > 1e-4 ? away / far : vec2(cos(seed * 6.2832), sin(seed * 6.2832));
        float curl = uTime * uSwirlSpeed * 6.2832 * (0.5 + seed2) + seed * 6.2832;
        lift += near * (0.3 + 1.4 * seed);
        // Pushed out to the edge of a bare patch, and wound around it: nearer the touch, further round.
        vec2 pushed = away + near * out2 * uPush * (0.7 + 0.6 * seed2);
        float wind = near * (uSwirl * 6.2832 + 0.5 * sin(curl));
        moved += vec2(pushed.x * cos(wind) - pushed.y * sin(wind), pushed.x * sin(wind) + pushed.y * cos(wind)) - away;
    }
    float shiver = uSparkle * uShiver * sin(uTime * (18.0 + 24.0 * seed2) + seed * 6.2832);
    world += dir * uRadius * (uLift * lift + shiver + uExplode * uBurst * (0.3 + 1.4 * seed));
    at = project(world) + moved;
    gl_Position = vec4(at / vec2(uAspect, 1.0) * 2.0, 0.0, 1.0);
    float shown = step(seed2, uShow) * step(hash(i + 0.71), kept);
    gl_PointSize = max(uHeightPx * uPointSize * uCameraDistance / (world.z + uCameraDistance), 1.0) * shown;
    vBright = uBright * mix(uBack, 1.0, front) * shown * grown * (0.45 + 1.1 * seed * seed);
    // The point takes the colour of the picture where it is, at full strength however dark the picture is there.
    vec3 behind = textureLod(uPicture, at / vec2(uAspect, 1.0) + 0.5, 0.0).rgb;
    vTint = mix(vec3(1.0), behind / max(max(behind.r, max(behind.g, behind.b)), 0.2), uTint);
    // The other look (uFormColor): the figure reads as a form. Near points are warm and bright, far ones cool and dim,
    // the colour climbs the palette with height, and the side away from the lamp falls into shade.
    if (uFormColor > 0.0) {
        float nearness = clamp(0.5 - 0.5 * spot.z, 0.0, 1.0), high = clamp(0.5 + 0.5 * formed.y, 0.0, 1.0);
        vec3 form = mix(mix(uPal1, uPal2, high), uPal3, 0.55 * nearness * nearness);
        form /= max(max(form.r, max(form.g, form.b)), 0.25);
        // Kept rich: where many points lie over each other the figure stays its colour and does not burn out to white.
        form = clamp(mix(vec3(dot(form, vec3(0.2126, 0.7152, 0.0722))), form, 1.6), 0.0, 1.0);
        float lamp = 0.25 + 0.75 * smoothstep(-0.7, 0.8, dot(normalize(spot + 1e-5), normalize(vec3(-0.6, 0.5, -0.6))));
        vTint = mix(vTint, form, uFormColor);
        vBright *= mix(1.0, lamp * (0.4 + 0.7 * nearness * nearness), uFormColor);
    }
    if (shown < 0.5) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
}`;
const BALL_FRAGMENT = `#version 300 es
precision highp float;
out vec4 fragColor;
in float vBright;
in vec3 vTint;
void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float dot2 = clamp(1.0 - dot(q, q), 0.0, 1.0);
    fragColor = vec4(vTint * vBright * dot2, vBright * dot2);
}`;
// scene_prism.glsl (D12): the Prism scene.
const PRISM_SCENE = HEAD + `
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform float uTime;
uniform float uTurn;        // how far the crystal has turned, radians
uniform float uBass;
uniform float uTreble;
uniform float uDrop;        // a drop's burst, fading from 1 to 0
uniform float uRays;        // how many rays in the fan, at most 16
uniform float uSpread;      // the fan's opening, radians
uniform float uBeamWidth;   // the white beam's width, in image heights
uniform float uBassWiden;   // how much wider the bass makes it (1: twice as wide at full bass)
uniform float uRayWidth;    // a ray's width where it leaves the crystal, in image heights
uniform float uShimmer;     // how far the treble sways a ray, radians
uniform float uStrength;    // the light's brightness
uniform float uBurst;       // the drop's spokes, against the rays
uniform float uPictureShow; // how much of the picture shows behind the light, 0 to 1
uniform float uTurnRate;    // turns of the beam for each turn of the crystal
uniform float uStart;       // where the light meets the crystal, in image heights from the middle
uniform float uFlow;        // the music's flow: it runs on all the time, faster when the music is busier
uniform float uOpen;        // how much further the bass opens the fan (0.5: half as wide again at full bass)
uniform float uSway;        // how far the whole fan swings either way, radians
uniform float uSwayRate;    // how fast it swings, against the flow
uniform float uBands;       // how many bands of light lie along a ray, across one image height
uniform float uBandDepth;   // how dark the gaps between the bands are, 0 (an even ray) to 1
uniform float uTravel;      // how fast the bands travel outward, against the flow
uniform float uSideFans;    // brightness of the two side fans, against the main one

uniform sampler2D uSoft;
uniform sampler2D uFoot;    // one pixel: the line the crystal stands on (scene_crystal_foot.glsl)
uniform float uRoom;        // 0: the flat scene as it was; 1: the room
uniform float uHorizon;     // where the floor meets the wall, 0 (bottom) to 1 (top)
uniform float uGap;         // how far under the crystal's foot the floor lies
uniform float uWall;        // the wall's brightness where no light falls
uniform float uWallSoft;    // how far out of focus the wall is (0 sharp)
uniform float uLit;         // how much the light shows the wall it falls on
uniform float uAir;         // how bright the light is in the air, against uStrength
uniform float uDust;        // how uneven the dusty air is, 0 (even) to 1
uniform float uDustSize;    // how fine the dust clouds are (clouds across one image height)
uniform float uDustDrift;   // how fast they drift
uniform float uFloorDark;   // how much of the wall the floor mirrors
uniform float uMirror;      // how strongly the floor mirrors the crystal and the rays
uniform float uMirrorFade;  // how fast the mirror image fades with height
uniform float uRough;       // how fast the crystal's mirror image softens with height
uniform float uApart;      // how far apart a drop has thrown the crystal's pieces, 0 to 1
uniform float uApartDim;   // how much dimmer the pieces are when fully apart, so spreading over the dark room adds no light
uniform float uSplash;      // light that points below the floor line: how much of it lies on the floor
uniform vec2 uDrift;        // the wall's slow drift, in picture widths and heights
uniform float uCentreX;     // where the crystal is across the picture, 0 to 1

vec3 spectrum(float x) {    // 0 red, through yellow, green and blue, to 1 violet
    float h = clamp(x, 0.0, 1.0) * 0.78;
    return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
}

float hash(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
float cloud(vec2 v) {
    vec2 i = floor(v), f = fract(v);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// The beam, the fan, the side fans and a drop's spokes, at a point p (image heights from the crystal).
vec3 lightAt(vec2 p) {
    float bass = clamp(uBass, 0.0, 1.0);
    float a = uTurn * uTurnRate + uSway * sin(uFlow * uSwayRate);
    vec2 dir = vec2(cos(a), sin(a));                 // the way the light travels
    float along = dot(p, dir), across = dot(p, vec2(-dir.y, dir.x));
    float travel = uFlow * uTravel * 6.2832;
    // The white beam, on its way in, its light in bands that run toward the crystal.
    float width = uBeamWidth * (1.0 + uBassWiden * bass);
    float beam = exp(-across * across / (width * width)) * (uBeamWidth / width) * smoothstep(0.0, -uStart, along);
    vec3 light = vec3(beam * (1.0 - uBandDepth * 0.5 * (1.0 + sin(along * uBands * 6.2832 - travel))));
    float spread = uSpread * (1.0 + uOpen * (bass - 0.5));
    // The fan of rays, on its way out: each widens and thins as it travels.
    int count = int(clamp(uRays, 1.0, 16.0) + 0.5);
    for (int i = 0; i < 16; i++) {
        if (i >= count) break;
        float f = float(i) / max(float(count - 1), 1.0);
        float sway = uShimmer * clamp(uTreble, 0.0, 1.0) * sin(uTime * (2.0 + 3.0 * f) + f * 20.0);
        float angle = a + spread * (f - 0.5) + sway;
        vec2 d = vec2(cos(angle), sin(angle));
        float out1 = dot(p, d), side = dot(p, vec2(-d.y, d.x));
        float w = max(uRayWidth * (0.5 + 1.6 * out1), 1e-3);
        float ray = exp(-side * side / (w * w)) * smoothstep(uStart * 0.5, uStart * 1.5, out1) * sqrt(clamp(0.5 * uRayWidth / w, 0.0, 1.0));
        // Bands of light run out along the ray, each ray's a little out of step with the next.
        float bands = 1.0 - uBandDepth * 0.5 * (1.0 + sin(out1 * uBands * 6.2832 - travel + f * 9.0));
        light += spectrum(f) * ray * bands;
        // The side fans: the same ray thrown back by a facet, to either side of the beam, fainter and wider.
        if (uSideFans > 0.0 && (i & 1) == 0) {
            for (int k = 0; k < 2; k++) {
                float turn = (k == 0 ? 1.0 : -1.0) * (2.05 + 0.55 * (f - 0.5) * spread) - sway;
                vec2 e = vec2(cos(a + turn), sin(a + turn));
                float out2 = dot(p, e), side2 = dot(p, vec2(-e.y, e.x));
                float w2 = max(uRayWidth * (0.8 + 2.2 * out2), 1e-3);
                float ray2 = exp(-side2 * side2 / (w2 * w2)) * smoothstep(uStart * 0.5, uStart * 1.5, out2) * sqrt(clamp(0.5 * uRayWidth / w2, 0.0, 1.0));
                light += spectrum(f) * ray2 * uSideFans * (1.0 - uBandDepth * 0.5 * (1.0 + sin(out2 * uBands * 6.2832 - travel * 0.7 + f * 9.0 + 2.0)));
            }
        }
    }
    // A drop: a ring of coloured spokes travelling outward.
    if (uDrop > 0.001) {
        float around = (atan(p.y, p.x) - a) / 6.2832;
        float spoke = fract(around * 24.0) - 0.5;
        float front = (1.0 - uDrop) * 1.3, r = length(p);
        float ring = (r - front) / 0.22;
        light += spectrum(fract(around)) * exp(-spoke * spoke * 40.0) * exp(-ring * ring) * uDrop * uBurst;
    }
    return light;
}

// The dusty air: slow clouds, 1 on average.
float dust(vec2 p) {
    float t = uTime * uDustDrift;
    float c = 0.6 * cloud(p * uDustSize + vec2(t, -0.6 * t)) + 0.4 * cloud(p * uDustSize * 2.7 - vec2(1.3 * t, 0.4 * t));
    return 1.0 + uDust * (2.0 * c - 1.0);
}

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here
// (as in the Ink and Drip scenes). Without this the photo was laid flat over the whole room, floor included.
vec4 crystalOnly(vec2 uv) {
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}
void main() {
    float aspect = uRes.x / uRes.y;
    vec4 crystal = crystalOnly(vUV);
    vec3 lens = texture(uLens, vUV).rgb;
    // Thrown apart, the pieces cover more of the dark room: each is a little dimmer, so the picture is not brighter for it.
    float lit = 1.0 - uApartDim * uApart;
    crystal.rgb *= lit;
    if (uRoom <= 0.0) {
        // The flat scene as it was: the light over the dimmed picture, the crystal on top.
        vec3 flat1 = lightAt((vUV - 0.5) * vec2(aspect, 1.0));
        fragColor = vec4(mix(lens * uPictureShow + flat1 * uStrength, (lens + flat1 * uStrength * 0.3) * lit, crystal.a), 1.0);
        return;
    }
    vec2 centre = vec2(uCentreX, 0.5);
    vec2 p = (vUV - centre) * vec2(aspect, 1.0);
    vec2 kept = texelFetch(uFoot, ivec2(0), 0).rg;
    float floorAt = kept.r + kept.g / 255.0 - uGap;
    vec2 wallUV = vUV + uDrift;
    vec3 light = lightAt(p);
    // Light that points below the line the crystal stands on lies on the floor, fainter.
    light *= mix(uSplash, 1.0, smoothstep(floorAt - 0.04, floorAt + 0.01, vUV.y));
    vec3 air = light * uStrength * uAir * dust(p);
    vec3 back;
    if (vUV.y >= uHorizon) {
        // The wall: dim, out of focus, and shown by the light that falls on it.
        back = textureLod(uPicture, wallUV, uWallSoft).rgb * (uWall + uLit * light);
    } else {
        float down = (uHorizon - vUV.y) / max(uHorizon, 1e-3);          // 0 at the horizon, 1 at the bottom edge
        vec2 wallMirror = vec2(wallUV.x, 2.0 * uHorizon - vUV.y + uDrift.y);
        vec3 wallPicture = textureLod(uPicture, wallMirror, uWallSoft + 2.0 + 3.0 * down).rgb;
        back = wallPicture * (uWall + uLit * light) * mix(uFloorDark * 0.35, 1.0, pow(1.0 - down, 6.0));   // no seam at the horizon
        // The crystal and the rays in the floor, mirrored about the crystal's foot.
        vec2 mirrored = vec2(vUV.x, 2.0 * floorAt - vUV.y);
        float above = mirrored.y - floorAt;
        if (above > 0.0) {
            float fade = uMirror * exp(-above * uMirrorFade) * smoothstep(0.0, 0.02, above);
            vec4 image = mix(crystalOnly(mirrored), texture(uSoft, mirrored), clamp(above * uRough, 0.0, 1.0)) * fade;
            image.rgb *= lit;
            vec3 rays = lightAt((mirrored - centre) * vec2(aspect, 1.0)) * uStrength * uAir * fade;
            back = (back + rays) * (1.0 - image.a) + image.rgb;
        }
    }
    back += air;
    // The crystal stays itself, with a little of the light passing through it.
    vec3 color = crystal.rgb + back * (1.0 - crystal.a) + light * uStrength * 0.3 * crystal.a;
    fragColor = vec4(mix(lens * mix(1.0, lit, crystal.a), color, clamp(uRoom, 0.0, 1.0)), 1.0);
}`;
// name_over.glsl (D11): a name or a logo laid into the picture.
const NAME = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform sampler2D sIn0;
uniform sampler2D sIn1;
uniform float uMix;
uniform float uSwell;
void main() {
    vec3 picture = texture(sIn0, vUV).rgb;
    vec2 uv = (vUV - 0.5) / (1.0 + uSwell) + 0.5;
    vec4 name = texture(sIn1, uv);
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    fragColor = vec4(mix(picture, name.rgb, name.a * uMix * inside), 1.0);
}`;
// scene_cymatics.glsl (D27): the Cymatics scene.
const CYMATICS = HEAD + `
uniform float uTurn;         // how far the crystal has turned, radians
uniform float uPetalsA;      // the pattern it's leaving: petals around, rings outward
uniform float uRingsA;
uniform float uPetalsB;      // the pattern it's going to
uniform float uRingsB;
uniform float uMelt;         // how far along, 0 to 1
uniform float uHeight;       // how tall the ripples stand
uniform float uRelief;       // how strongly the light shows their slopes
uniform float uSand;         // brightness of the lines where the surface stays still
uniform float uBend;         // how much the crystal bends the pattern
uniform float uCrystalShow;  // how much of the crystal shows over it, 0 to 1
uniform float uTurnRate;     // turns of the pattern for each turn of the crystal
uniform float uBrightness;
uniform float uFlow;         // the music's flow: it runs on all the time, faster when the music is busier
uniform float uTravel;       // how fast the rings run outward, against the flow
uniform float uSwirl;        // how far the petals wind into a spiral, radians at the plate's edge
uniform float uSwirlRate;    // how fast they wind and unwind, against the flow
uniform float uInner;        // how far out from the middle the plate lies flat, in image heights
uniform float uInnerSand;    // brightness of the fine sand figure on the flat middle
uniform float uInnerPlate;   // brightness of the flat plate itself
uniform float uDrop;         // the drop, fading from 1 to 0
uniform float uDropFlat;     // a drop: how flat the plate lies behind the shock ring (1: quite flat), standing up again as the drop fades
uniform float uDropRidge;    // and how tall the shock ring itself stands, against the ripples
uniform vec4 uCymCam;        // the camera over the plate: x how far it leans from straight down, radians (0: the flat view); y how fast the far plate fades into haze; z the haze's brightness
uniform vec4 uCymSand;       // grains of sand: x their brightness (0: none); y grains across one image height; z how still the plate must be for sand to settle (in ripple heights); w fine ripples riding on the big ones (0: none)
uniform float uCymGloss;     // a second, tight highlight on the wet-looking surface (0: none)
uniform vec3 uColor0;        // the palette, darkest to brightest
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

// The angle round the plate at a place, wound and turned with the music.
float around(vec2 p) { return atan(p.y, p.x) + uTurn * uTurnRate + uSwirl * length(p) * sin(uFlow * uSwirlRate); }
float field(vec2 p, float petals, float rings) {
    float r = length(p);
    float turned = petals * around(p), out_ = smoothstep(0.05, 0.3, r);
    float big = sin(rings * 3.14159 * r - uFlow * uTravel * 6.2832) * (0.55 + 0.45 * cos(turned) * out_);
    // Fine ripples ride on the big ones, three to a ring and running the other way, so the still lines between them
    // are no longer plain circles: sand settles in figures, as on a real plate.
    return big + uCymSand.w * sin(rings * 9.42478 * r + uFlow * uTravel * 3.7) * cos(2.0 * turned) * out_;
}
// How much of the ripples stands at a place: none on the flat middle.
float standing(vec2 p) { return smoothstep(uInner * 0.6, max(uInner, 1e-4), length(p)); }
// A drop (D45): one shock ring runs outward from the crystal. Behind it the plate lies flat, as
// if the blow had thrown the sand off, and the pattern stands up again as the drop fades.
float shockFront() { return (1.0 - uDrop) * 1.3; }
float shocked(vec2 p) { return 1.0 - uDrop * uDropFlat * smoothstep(shockFront() + 0.08, shockFront() - 0.08, length(p)); }
float height(vec2 p) {
    float ring = uDrop * uDropRidge * exp(-pow((length(p) - shockFront()) / 0.05, 2.0));
    // Between two patterns both are worked out; the rest of the time only the one that shows, which halves the work.
    float both = uMelt < 0.001 ? field(p, uPetalsA, uRingsA) : uMelt > 0.999 ? field(p, uPetalsB, uRingsB) : mix(field(p, uPetalsA, uRingsA), field(p, uPetalsB, uRingsB), uMelt);
    return standing(p) * (shocked(p) * both + ring);
}
// The fine figure on the flat middle: it is zero along rings and along spokes, where the sand lies.
float figure(vec2 p, float petals, float rings) {
    return sin(2.0 * rings * 3.14159 * length(p) - uFlow * uTravel * 6.2832) * cos(petals * around(p));
}
vec3 palette(float x) {
    x = clamp(x, 0.0, 1.0) * 3.0;
    return x < 1.0 ? mix(uColor0, uColor1, x) : x < 2.0 ? mix(uColor1, uColor2, x - 1.0) : mix(uColor2, uColor3, x - 2.0);
}

void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUV - 0.5) * vec2(aspect, 1.0);
    // The camera (settings cymatics.cam_*): it leans from straight down, so the plate runs away from it, nearer at the bottom of the
    // picture and fading into haze toward the top. The middle stays where it was, under the crystal. away: how far off, 1 in the middle.
    float away = 1.0;
    vec3 eye = vec3(0.0, 0.0, 1.0);   // from the plate toward the camera
    if (uCymCam.x > 0.001) {
        float cl = cos(uCymCam.x), sl = sin(uCymCam.x);
        vec3 ray = vec3(p.x, p.y * cl + sl, p.y * sl - cl);
        away = cl / max(-ray.z, 0.05);
        p = vec2(ray.x * away, ray.y * away - sl);
        eye = -normalize(ray);
    }
    // The crystal bends the pattern: it shifts toward the crystal's edge.
    vec2 px = vec2(0.012 / aspect, 0.0), py = vec2(0.0, 0.012);
    vec2 edge = vec2(texture(uCrystal, vUV + px).a - texture(uCrystal, vUV - px).a, texture(uCrystal, vUV + py).a - texture(uCrystal, vUV - py).a);
    vec4 crystal = texture(uCrystal, vUV);
    vec2 flat_ = p;   // the place on the plate itself, before the crystal bends it
    p += edge * uBend + (p * crystal.a) * uBend * 2.0;
    float e = 0.003, h = height(p);
    vec2 slope = vec2(height(p + vec2(e, 0.0)) - h, height(p + vec2(0.0, e)) - h) / e;
    vec3 n = normalize(vec3(-slope * uHeight * uRelief * 0.05, 1.0));
    vec3 light = normalize(vec3(-0.5, 0.6, 0.7));
    float lit = 0.35 + 0.65 * clamp(dot(n, light), 0.0, 1.0);
    vec3 back = reflect(-light, n);
    float shine = pow(max(dot(back, eye), 0.0), 24.0) * 0.22 + pow(max(dot(back, eye), 0.0), 140.0) * uCymGloss;
    float stands = standing(p);
    float sand = uSand * (1.0 - smoothstep(0.0, 0.07, abs(h))) * smoothstep(0.5, 1.0, stands);
    vec3 color = palette(h * 0.5 + 0.5) * lit + shine + uColor3 * sand * 0.5;
    // Grains of sand (settings cymatics.sand_*): each lies at a fixed place on the plate and shows where the plate is still, thick
    // along the still lines and thinning out to either side, so the figure is drawn in sharp grains and travels with the sound.
    if (uCymSand.x > 0.001) {
        vec2 at = p * uCymSand.y, cellAt = floor(at);
        float dice = fract(sin(dot(cellAt, vec2(127.1, 311.7))) * 43758.5453), size = fract(dice * 57.3);
        float still = 1.0 - smoothstep(0.0, uCymSand.z, abs(h));
        float grainHere = step(1.0 - still * still * 0.9, dice) * (1.0 - smoothstep(0.12 + 0.14 * size, 0.2 + 0.14 * size, length(at - cellAt - 0.5 - (vec2(fract(dice * 113.7), fract(dice * 271.3)) - 0.5) * 0.6)));
        color += (uColor3 * 0.7 + 0.3) * grainHere * uCymSand.x * (0.5 + 0.5 * size) * smoothstep(0.5, 1.0, stands) * (1.0 - crystal.a) / away;
    }
    // The flat middle: a darker plate, with sand along the fine figure's still lines (each line
    // a few pixels wide on a 1080-line picture, whatever the pattern, with a faint dusting either
    // side and a fixed grain, so it reads as sand and not as drawn lines). None under the crystal.
    float g = mix(figure(flat_, uPetalsA, uRingsA), figure(flat_, uPetalsB, uRingsB), uMelt);
    float off = abs(g) / max(fwidth(g), 1e-5) * 1080.0 / uRes.y;
    vec2 cell = floor(gl_FragCoord.xy * 540.0 / uRes.y);
    float grain = 0.6 + 0.4 * fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    float lines = ((1.0 - smoothstep(1.0, 3.5, off)) * grain + 0.3 * (1.0 - smoothstep(2.0, 14.0, off))) * (1.0 - crystal.a);
    vec3 plate = palette(0.3) * uInnerPlate + uColor3 * lines * uInnerSand;
    color = mix(plate, color, stands) * uBrightness;
    if (uCymCam.x > 0.001) color = mix(color, palette(0.2) * uCymCam.z, 1.0 - exp(-max(away - 1.0, 0.0) * uCymCam.y));
    fragColor = vec4(mix(color, texture(uLens, vUV).rgb, crystal.a * uCrystalShow), 1.0);
}`;
// crystal_topo.glsl: the Layers crystal, land cut into stacked contour slabs of glass that move one by
// one. TOPO_LAND draws the land's height into a small image; TOPO draws the slabs from it.
const TOPO_LAND = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform float uLandA;        // the land's form now
uniform float uLandB;        // the form it is morphing into
uniform float uMorph;        // how far, 0 to 1
uniform float uFreq;         // how many ridges and valleys fit across the block
uniform float uDetail;       // how rugged the land is, 0 (smooth) to 1
uniform vec2 uShift;         // slides the detail, so the land is never quite still
uniform float uSea;          // the sea's level, 0 to 1 of the land's height: land below it is cut away, down to the base sheet
uniform float uCoast;        // how far the land sinks at its own shore, 0 (it runs off the block's square edge) to 1 (it ends at its outline)
uniform float uZoom;         // how much wider than the form the block is: 1 the form fills it, 2 it takes the middle half
uniform float uSurround;     // how high the country round the form stands, 0 (open sea) to 1: with it the map has no edge

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
const mat2 TURN = mat2(0.8, -0.6, 0.6, 0.8);   // each finer layer of detail is turned, so none lines up with the last

// Rolling ground: soft hills, about 0 to 1.
float rolling(vec2 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * noise(p); p = TURN * p * 2.03 + 17.1; a *= 0.5; }
    return s / 0.9375;
}
// Mountain ground: sharp ridge lines with valleys running down between them, and finer spurs
// only where the land is already high (as water cuts real mountains), about 0 to 1.
float ridged(vec2 p) {
    float a = 0.5, s = 0.0, w = 1.0;
    for (int i = 0; i < 5; i++) {
        float n = 1.0 - abs(2.0 * noise(p) - 1.0);
        n *= n;
        s += a * n * w;
        w = clamp(n * 1.8, 0.0, 1.0);
        p = TURN * p * 2.07 + 31.7; a *= 0.5;
    }
    return min(s * 1.5, 1.0);
}

// One form of land at w (-1 to 1 across the block), 0 to 1 high. Each is a kind of country a
// contour map might show. q: w at the detail's scale; rough: how much small detail, 0 to 1.
float form(float kind, vec2 w, vec2 q, float rough) {
    if (kind < 0.5) {            // a mountain range: a chain of summits along a bending spine, valleys running off it
        float spine = 1.0 - smoothstep(0.0, 1.05, abs(w.y + 0.3 * sin(w.x * 1.7 + 0.6) + 0.12 * w.x));
        float m = mix(0.45, ridged(q * 0.7 + 3.1), rough);
        return 0.05 + (0.22 + 0.78 * spine) * (0.2 + 1.2 * m) * 0.78 + 0.05 * rolling(q * 0.5 + 8.0);
    } else if (kind < 1.5) {     // a glacier's valley: a flat floor winding between two steep ranges, side valleys joining it
        float d = abs(w.x * 0.95 + 0.3 * sin(w.y * 2.2 + 0.6));
        float wall = max(smoothstep(0.1, 0.62, d), 0.85 * smoothstep(0.2, 0.75, w.y));   // the two ranges join at the valley's head: a horseshoe
        float m = mix(0.5, ridged(q * 0.6 + 7.3), rough);
        return 0.05 + wall * (0.3 + 0.95 * m) * 0.82 + 0.04 * smoothstep(0.1, 0.0, d) * (w.y * 0.5 + 0.5);
    } else if (kind < 2.5) {     // a volcano: a cone with hollow flanks, a crater at the top, gullies down its sides, a small cone beside it
        vec2 c = w - vec2(0.06, -0.02);
        float r = length(c), around = atan(c.y, c.x);
        float cone = pow(max(1.0 - r / 1.3, 0.0), 1.7);
        float crater = 0.55 + 0.45 * smoothstep(0.03, 0.2, r);
        float gully = (noise(vec2(around * 4.5, r * 2.0 + 4.0)) - 0.5) * 0.3 * rough * smoothstep(0.16, 0.5, r);
        float side = 0.4 * pow(max(1.0 - length(w - vec2(-0.58, 0.5)) / 0.42, 0.0), 1.5) * (0.6 + 0.4 * smoothstep(0.0, 0.07, length(w - vec2(-0.58, 0.5))));
        return 0.05 + 0.95 * cone * crater * (1.0 + gully) + side + 0.07 * rolling(q * 0.6 + 2.0) * (1.0 - cone);
    } else if (kind < 3.5) {     // a massif: one great mountain, ridges and corries on every side
        float bulk = pow(max(1.0 - length(w - vec2(0.05, -0.05)) / 1.45, 0.0), 1.3);
        float m = mix(0.5, ridged(q * 0.5 + 13.0), rough);
        return 0.05 + bulk * (0.42 + 0.85 * m) + 0.05 * rolling(q * 0.5 + 5.0);
    } else if (kind < 4.5) {     // canyon country: a tableland cut by a winding river and its side canyons, in two steps
        float d = abs(w.y + 0.34 * sin(w.x * 2.6 + 0.4) + 0.1 * sin(w.x * 6.1 + 1.7));
        float crease = abs(noise(w * 1.9 + 5.3) - 0.5) * 2.0;              // the lines the side canyons follow
        float cut = min(d, mix(d, 0.06 + crease * 0.55 + 0.35 * d, rough));  // they deepen toward the river
        float steps = 0.55 * smoothstep(0.03, 0.12, cut) + 0.45 * smoothstep(0.19, 0.3, cut);
        float top = 0.46 + 0.14 * rolling(q * 0.45 + 1.0) + 0.16 * smoothstep(0.6, 0.68, noise(w * 1.3 + 9.0));   // a few mesas stand on it
        return 0.05 + top * steps;
    }
    else if (kind < 5.5) {       // islands: a drowned range, its summits standing out of a flat sea
        float f = rolling(w * 0.85 + 3.7);
        float shore = smoothstep(0.42, 0.78, f);
        float m = mix(0.5, ridged(q * 0.6 + 9.0), rough);
        return 0.045 + pow(shore, 0.85) * (0.45 + 0.9 * m);
    } else if (kind < 6.5) {     // an atoll: a low ring of land round a lagoon, a few hills on it
        float m = mix(0.5, ridged(q * 0.55 + 21.0), rough);
        return 0.3 + 0.2 * rolling(q * 0.5 + 12.0) + 0.3 * m * smoothstep(0.5, 0.75, noise(w * 1.6 + 2.5));
    }
    // spires: a cluster of rock towers, each tall and narrow, standing apart
    float h = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 cell = vec2(float(i), float(j));
        vec2 at = (cell + 0.55 * (vec2(hash(cell + 3.1), hash(cell + 8.7)) - 0.5)) * 0.52;
        float reach = 0.16 + 0.12 * hash(cell + 1.3), tall = 0.45 + 0.55 * hash(cell + 5.9);
        float d = length(w - at) / reach;
        h = max(h, tall * (1.0 - smoothstep(0.35, 1.0, d)) * (0.9 + 0.1 * (1.0 - d)));
    }
    return 0.03 + h * (0.85 + 0.3 * (mix(0.5, ridged(q * 0.9 + 4.0), rough) - 0.5));
}
// How far a place is from the heart of a form's own outline: 0 inside, 1 at its shore. Each
// form has its own shape seen from above, so the model's outline changes as the land morphs.
float outline(float kind, vec2 u) {
    float r = length(u), a = atan(u.y, u.x);
    if (kind < 0.5) return length(vec2(u.x * 1.08, (u.y + 0.3 * sin(u.x * 1.7 + 0.6) + 0.12 * u.x) * 2.1));   // long and thin, bending
    if (kind < 1.5) return length(u * vec2(1.2, 1.08));                                    // an oval (the valley opens it into a horseshoe)
    if (kind < 2.5) return min(r * 1.15, length(u - vec2(-0.58, 0.5)) * 2.3 + 0.1);        // round, with a small round neighbour
    if (kind < 3.5) return r * (1.12 + 0.3 * cos(3.0 * a + 0.5));                          // three arms
    if (kind < 4.5) return r * (1.02 + 0.2 * cos(2.0 * a + 0.9) + 0.13 * cos(5.0 * a - 0.4) + 0.07 * cos(9.0 * a + 2.0));   // a tableland with a ragged rim, cliffs all round
    if (kind < 5.5) return r * 1.02;                                                       // scattered over the whole sea
    if (kind < 6.5) return abs(r * 1.1 - 0.62) / 0.3 + 0.6 * smoothstep(0.55, 1.0, cos(a - 1.0));   // a ring, open on one side
    return r * 1.2;                                                                        // a round cluster
}
// The form with its outline: the land sinks to nothing at its shore (a cliff for the canyon's tableland).
float country(float kind, vec2 u, vec2 w, vec2 q, float rough) {
    float away = outline(kind, u) + 0.24 * (noise(u * 2.1 + uShift * 0.5 + 7.0) - 0.5);
    bool block = kind > 3.5 && kind < 4.5;
    float inside = 1.0 - smoothstep(block ? 0.86 : 0.5, block ? 0.94 : 1.0, away);
    return form(kind, w, q, rough) * mix(1.0, inside, uCoast);
}
// A regular polygon at p: its sides are where this is its inner radius.
float polygon(vec2 p, float sides, float turn) {
    float a = atan(p.y, p.x) + turn, seg = 6.2831853 / sides;
    return cos(floor(0.5 + a / seg) * seg - a) * length(p);
}
// A column that comes to a point: straight sides up to "wall" of its height, then facets up to the tip. r: 1 at its sides.
float pointed(float r, float wall) { return r >= 1.0 ? 0.0 : wall + (1.0 - wall) * (1.0 - r); }
// The crystal forms (Dec 30, 2026; the owner: "the layers needs to draw from crystal to crystal until it achieves something
// cohesive"): the height of a cut crystal seen from above, so the slabs stack up into the crystal itself. Clean: no bend, no
// detail, no shore. 8 a quartz point, 9 a brilliant cut, 10 an emerald cut, 11 a pyramid, 12 a cluster, 13 a twin.
float gem(float kind, vec2 u) {
    if (kind < 8.5) return pointed(polygon(u, 6.0, 0.0) / 0.8, 0.5);                    // a six-sided column that comes to a point
    if (kind < 9.5) {                                                                  // table up: sixteen sides at the girdle, eight at the table
        float r16 = polygon(u, 16.0, 0.0) / 0.9, r8 = polygon(u, 8.0, 0.3927) / 0.9;
        return r16 >= 1.0 ? 0.0 : clamp(min(0.3 + (1.0 - r16) * 1.9, 0.3 + (1.0 - r8) * 2.3), 0.0, 1.0);
    }
    if (kind < 10.5) {                                                                 // a long step cut with its corners off
        vec2 a = abs(u) / vec2(0.9, 0.6);
        float r = max(max(a.x, a.y), (a.x + a.y) / 1.6);
        return r >= 1.0 ? 0.0 : clamp(0.3 + (1.0 - r) * 1.8, 0.0, 1.0);
    }
    if (kind < 11.5) { float r = (abs(u.x) + abs(u.y)) / 0.95; return r >= 1.0 ? 0.0 : 0.08 + 0.92 * (1.0 - r); }      // an octahedron's upper half
    if (kind < 12.5) {                                                                 // five points of different sizes and heights, grown together
        float h = 0.0;
        for (int i = 0; i < 5; i++) {
            float f = float(i);
            vec2 at = i == 0 ? vec2(0.0, 0.05) : 0.5 * vec2(cos(f * 1.7 + 0.4), sin(f * 1.7 + 0.4));
            float size = i == 0 ? 0.46 : 0.26 + 0.05 * sin(f * 2.3), tall = i == 0 ? 1.0 : 0.5 + 0.12 * cos(f * 1.3);
            h = max(h, tall * pointed(polygon(u - at, 6.0, f * 0.9) / size, 0.55));
        }
        return h;
    }
    // two three-sided crystals grown through each other: a six-pointed star that comes to a point
    return pointed(min(polygon(u, 3.0, 0.5236), polygon(u, 3.0, 3.6652)) / 0.46, 0.45);
}
void main() {
    vec2 u = (vUV * 2.0 - 1.0) * max(uZoom, 1.0);    // -1 to 1 across the form; the block may reach further
    // Bent a little, so nothing in the land runs straight; the bend creeps (uShift), and the land with it.
    vec2 w = u + 0.14 * (vec2(noise(u * 1.3 + uShift + 11.0), noise(u * 1.3 - uShift + 4.0)) - 0.5);
    vec2 q = w * uFreq + uShift;
    float h = uLandA > 7.5 ? gem(uLandA, u) : country(uLandA, u, w, q, uDetail);
    if (uMorph > 0.0) h = mix(h, uLandB > 7.5 ? gem(uLandB, u) : country(uLandB, u, w, q, uDetail), uMorph);
    if (uSurround > 0.0) {
        // The country round the form: other lands in every direction, hills and ranges with
        // sea between them, so the map runs on past the picture's edges. A strait keeps the
        // form its own land.
        float far = mix(outline(uLandA, u), outline(uLandB, u), uMorph);
        float lands = smoothstep(0.28, 0.6, rolling(u * 0.75 + uShift * 0.3 + 5.0));
        float hills = 0.35 + 0.65 * mix(0.5, ridged(q * 0.5 + 9.0), uDetail);
        h = max(h, uSurround * lands * hills * smoothstep(1.05, 1.45, far));
    }
    // A map, not a block: each form ends at its own shore (country), and everything under the
    // sea's level is cut away. So every slab is its own contour line, each a different size and
    // shape, and nothing square lies under them.
    h = max(h - uSea, 0.0) / max(1.0 - uSea, 0.05);
    fragColor = vec4(clamp(h, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;
const TOPO = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform sampler2D uPicture;
uniform sampler2D uLand;     // the land's height over the base, 0 to 1 (the land draw's image)
uniform vec2 uRes;
uniform float uView;         // the whole model's turn, radians (it holds this; the slabs do the moving)
uniform float uTilt;         // how far the model leans toward the camera, radians
uniform float uRadius;       // half the base's width
uniform float uHeight;       // the stack's height, closed up
uniform float uLayers;       // how many slabs (up to 24)
uniform float uGap;          // the space between slabs, in slab thicknesses
uniform float uWave;         // where the travelling wave of gaps is, in turns
uniform float uWaves;        // how many waves fit in the stack
uniform float uWaveAmount;   // its strength, 0 (even gaps) to 1
uniform float uTwist;        // how far a slab turns either way, radians
uniform float uTwistPhase;   // where the swing is, radians
uniform float uTwistLag;     // how far each slab lags the one below, radians
uniform float uSlide;        // how far a slab slides, in base half-widths
uniform float uTime;
uniform float uOffsetX;      // moves it across the image, in image heights
uniform float uCameraDistance;
uniform float uLens;
uniform float uSteps;        // steps through each slab's thickness (fewer is faster and rougher)
uniform float uSamples;      // 1, or 2 for smoother edges
uniform float uGlass;        // 1: clear crystal that bends the picture; 0: a matte model in uTint and uShade
uniform float uIor;          // the crystal's own glass, as crystal_gem.glsl takes it
uniform float uRefraction;
uniform float uDispersion;
uniform float uFacetBase;
uniform float uFacetContrast;
uniform float uBreathe;      // the bass swell: the glass bends further with it
uniform float uSparkle;      // the treble: the rainbow fringes widen with it
uniform float uDepth;        // how much further the top slab shifts the picture than the base does
uniform float uRim;          // brightness of the light a slab's cut edge catches
uniform vec3 uTint;          // the slabs' own colour, in the light (the glass is tinted by it)
uniform vec3 uTintTop;       // the same for the highest slab: the colour runs from uTint at the shore to this at the summits, as a map's does
uniform vec3 uShade;         // their colour in shadow (the matte model's)
uniform vec3 uEdgeColor;     // the lit top edge's colour
uniform float uEdge;         // its brightness
uniform float uShadow;       // how deep the shadow under a slab is, 0 (none) to 1
uniform float uOpacity;      // fades the whole model (while the crystal changes shape)
uniform float uDraw;         // (Dec 30, 2026) how many slabs are drawn, from the base up: the next one is being drawn round, like a pen going round its outline. 0: all of them, as before
uniform float uSketch;       // how strongly the slabs still to be drawn show as outlines, a sketch of the crystal to come (0: not at all)

const vec3 LIGHT = vec3(-0.5, 0.74, -0.45);   // from the upper left, a little toward the camera (the model's space)

mat3 rotateX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotateY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }

// The land's height at a place on a slab, 0 to uHeight: one look-up in the land draw's image.
// Where it is 0 (the sea) there is no slab at all.
float land(vec2 xz) { return uHeight * textureLod(uLand, xz / uRadius * 0.5 + 0.5, 0.0).r; }
// The base: a square with rounded corners. Below zero inside it.
float footprint(vec2 xz) {
    vec2 d = abs(xz) - uRadius * 0.82;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - uRadius * 0.18;
}

// Slab k: where its underside is, and how it is turned and slid. The base slab stays put and
// the first few above it move less, so no slab ever passes through its neighbour.
float thick() { return uHeight / uLayers; }
float moving(float k) { return min(k / 4.0, 1.0); }
float under(float k) {
    float t = thick(), swell = uWaveAmount * 0.5 * uGap * t * uLayers / (6.2831853 * max(uWaves, 0.1));
    float tall = t * ((1.0 + uGap) * (uLayers - 1.0) + 1.0);
    return k * t * (1.0 + uGap) + swell * sin(6.2831853 * (k * uWaves / uLayers - uWave)) * moving(k) - 0.5 * tall;
}
float turned(float k) { return uTwist * sin(uTwistPhase - k * uTwistLag) * moving(k); }
vec2 toSlab(vec2 xz, float k) {
    float a = turned(k), c = cos(a), s = sin(a);
    vec2 slid = xz - uSlide * uRadius * moving(k) * vec2(sin(uTime * 0.37 + k * 1.9), sin(uTime * 0.29 + k * 2.7 + 1.3));
    return vec2(c * slid.x + s * slid.y, -s * slid.x + c * slid.y);
}
vec2 fromSlab(vec2 dir, float k) {      // a direction on slab k, back in the model's space
    float a = turned(k), c = cos(a), s = sin(a);
    return vec2(c * dir.x - s * dir.y, s * dir.x + c * dir.y);
}
// Is this place (in the model's space) part of slab k?
bool solid(vec2 xz, float k) {
    vec2 l = toSlab(xz, k);
    if (footprint(l) >= 0.0) return false;
    float drawn = (uDraw > 0.0 ? uDraw : uLayers + 1.0) - k;       // under 0: not drawn yet; 0 to 1: being drawn round
    if (drawn <= 0.0 || (drawn < 1.0 && fract(atan(l.y, l.x) / 6.2831853 + 0.5 + k * 0.382) > drawn)) return false;
    return land(l) > k * thick() + 1e-4;
}
// How much of the light slab k lets past on its way to this place: 0 in its full shadow.
float lightPast(vec3 from, float k) {
    if (k > uLayers - 0.5) return 1.0;
    vec3 at = from + LIGHT * ((under(k) - from.y) / LIGHT.y);
    vec2 l = toSlab(at.xz, k);
    float inside = smoothstep(0.0, 0.04 * uRadius, -footprint(l));
    float over = smoothstep(-0.5, 0.5, (land(l) - k * thick()) / thick()) * clamp((uDraw > 0.0 ? uDraw : uLayers + 1.0) - k, 0.0, 1.0);
    return 1.0 - inside * over;
}

vec4 shade(vec2 uv) {
    float aspect = uRes.x / uRes.y;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0) - vec2(uOffsetX, 0.0);
    mat3 toModel = rotateY(-uView) * rotateX(uTilt);
    vec3 look = normalize(vec3(p, uLens));       // the ray, as the camera sees it
    vec3 ro = toModel * vec3(0.0, 0.0, -uCameraDistance), rd = toModel * look;
    if (rd.y > -0.02) return vec4(0.0);          // the camera always looks down on the model
    float t = thick();
    // Only rays that pass near the model.
    float reach = uRadius * (1.45 + uSlide);
    float along = -dot(ro.xz, rd.xz) / max(dot(rd.xz, rd.xz), 1e-6);
    if (length(ro.xz + rd.xz * along) > reach) return vec4(0.0);

    float steps = clamp(uSteps, 2.0, 12.0);
    float k = -1.0, hitT = 0.0, sketch = 0.0; bool onTop = false;      // sketch: the outlines of slabs not drawn yet that this line of sight crosses
    for (int i = 0; i < 24; i++) {
        float slab = uLayers - 1.0 - float(i);
        if (slab < 0.0) break;
        float y0 = under(slab), tTop = (y0 + t - ro.y) / rd.y, tBottom = (y0 - ro.y) / rd.y;
        if (tBottom < 0.0) continue;
        vec2 enters = (ro + rd * tTop).xz, leaves = (ro + rd * tBottom).xz;
        if (min(length(enters), length(leaves)) > reach && dot(enters, leaves) > 0.0) continue;
        // The land where the ray enters, leaves and half way: all well below this slab, and
        // the ray cannot touch it (most slabs, over low land), so the walk through it is skipped.
        vec2 le = toSlab(enters, slab), ll = toSlab(leaves, slab);
        float he = land(le), need = slab * t;
        if (max(he, max(land(ll), land(0.5 * (le + ll)))) < need - 1.5 * t) continue;
        if (footprint(le) < 0.0 && he > need + 1e-4) {
            float drawn = (uDraw > 0.0 ? uDraw : uLayers + 1.0) - slab;
            if (drawn >= 1.0 || (drawn > 0.0 && fract(atan(le.y, le.x) / 6.2831853 + 0.5 + slab * 0.382) <= drawn)) { k = slab; hitT = tTop; onTop = true; break; }
            sketch = max(sketch, 1.0 - smoothstep(0.0, 0.3 * t, he - need));       // not drawn yet: only its outline, and the line of sight goes on
        }
        // Through the slab's thickness, for its wall.
        float dt = (tBottom - tTop) / steps, last = tTop; bool found = false;
        for (int j = 1; j <= 12; j++) {
            if (float(j) > steps) break;
            float here = tTop + dt * float(j);
            if (solid((ro + rd * here).xz, slab)) {
                float lo = last, hi = here;
                for (int b = 0; b < 5; b++) {
                    float mid = 0.5 * (lo + hi);
                    if (solid((ro + rd * mid).xz, slab)) hi = mid; else lo = mid;
                }
                hitT = hi; found = true; break;
            }
            last = here;
        }
        if (found) { k = slab; break; }
    }
    sketch *= uSketch;
    if (k < 0.0) return vec4(uEdgeColor * sketch, sketch);

    vec3 q = ro + rd * hitT;
    vec2 l = toSlab(q.xz, k);
    float f = clamp((q.y - under(k)) / t, 0.0, 1.0);        // how far up the slab, 0 to 1
    // The land's slope here, and how far this place is from the slab's cut edge (its contour
    // line or the base's edge, whichever is nearer).
    float e = 0.012 * uRadius, h = land(l), edge = footprint(l);   // wide enough to smooth over the land image's own pixels
    vec2 slope = vec2(land(l + vec2(e, 0.0)) - h, land(l + vec2(0.0, e)) - h) / e;
    float toContour = (h - k * t) / max(length(slope), 1e-3);
    vec3 normal = vec3(0.0, 1.0, 0.0);
    if (!onTop) {
        vec2 outward = -slope;
        if (-edge < toContour) outward = vec2(footprint(l + vec2(e, 0.0)), footprint(l + vec2(0.0, e))) - edge;
        outward = fromSlab(normalize(outward + 1e-6), k);
        normal = vec3(outward.x, 0.0, outward.y);
    }
    vec3 n = transpose(toModel) * normal;                    // back in the camera's space
    // The slabs above drop their shadows on this one.
    float sun = lightPast(q + vec3(0.0, 1e-4, 0.0), k + 1.0);
    sun = min(sun, mix(1.0, lightPast(q, k + 2.0), 0.6));
    float lit;
    if (onTop) {
        // A terrace is also a little darker in the corner where the next wall stands on it.
        float corner = smoothstep(0.0, 1.5, ((k + 1.0) * t - h) / t);
        lit = mix(1.0 - uShadow, 1.0, sun) * mix(0.8, 1.0, corner);
    }
    else lit = (0.36 + 0.5 * max(dot(normal, normalize(LIGHT)), 0.0)) * mix(0.55, 1.0, f) * mix(1.0 - 0.6 * uShadow, 1.0, sun);
    vec3 tint = mix(uTint, uTintTop, clamp((k + f) / max(uLayers - 1.0, 1.0), 0.0, 1.0));
    vec3 matte = mix(uShade, tint, lit);

    // The glass: the picture bent on its way in, further the more glass lies under this place,
    // each colour a little differently (as crystal_gem.glsl does it).
    float deep = 1.0 + uDepth * (k + f) / uLayers;
    float strength = uRefraction * (1.0 + 4.0 * uBreathe) * deep;
    float spread = uDispersion * (1.0 + 2.0 * uSparkle);
    vec2 toUV = vec2(1.0 / aspect, 1.0);
    vec3 bent = vec3(textureLod(uPicture, uv + refract(look, n, 1.0 / (uIor - spread)).xy * strength * toUV, 0.0).r,
                     textureLod(uPicture, uv + refract(look, n, 1.0 / uIor).xy * strength * toUV, 0.0).g,
                     textureLod(uPicture, uv + refract(look, n, 1.0 / (uIor + spread)).xy * strength * toUV, 0.0).b);
    vec3 glass = bent * tint * (uFacetBase + uFacetContrast * lit);
    // A glancing face mirrors more of the light above it.
    glass += vec3(0.35) * pow(1.0 - max(dot(-look, n), 0.0), 3.0);
    // A cut edge catches the light: a thin bright line round each terrace.
    float rim = 1.0 - smoothstep(0.0, 0.03 * uRadius, min(toContour, -edge));
    if (onTop) glass += vec3(0.9, 0.95, 1.0) * uRim * rim * rim * (0.4 + 0.6 * sun);

    vec3 color = mix(matte, glass, uGlass);
    if (!onTop) color += uEdgeColor * uEdge * smoothstep(0.8, 1.0, f);
    return vec4(mix(color, uEdgeColor, sketch), 1.0);
}

void main() {
    vec4 sum = vec4(0.0);
    for (int s = 0; s < 2; s++) {
        if (s > 0 && uSamples < 1.5) break;
        sum += shade(vUV + float(s) * vec2(0.5, 0.5) / uRes);
    }
    fragColor = sum / (uSamples < 1.5 ? 1.0 : 2.0) * uOpacity;   // a miss is all zeros, so the colour is already colour times cover
}`;
// scene_topography.glsl (D41): the Topography scene, land drawn in fine lines. A landscape seen
const TOPOGRAPHY = HEAD + `
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform sampler2D uLand;
uniform float uHorizon;     // where the land ends, 0 (bottom) to 1 (top)
uniform float uCamera;      // the camera's height over the land
uniform float uLift;        // the tallest land's height (always under uCamera)
uniform float uRows;        // lines for each unit of depth
uniform float uScroll;      // how far the land has slid toward the viewer
uniform float uSpan;        // how wide one map is; past its edge the land is mirrored
uniform float uFar;         // the depth where the lines are lost in the haze
uniform vec4 uGem;          // the crystal's place over the land: x how much it is there (0: the flat picture over the scene, as it was), y how far off it hangs (the land's own depth), z how far above the horizon its middle is (picture heights), w its radius at depth 1
uniform float uGemDrift;    // how far it drifts to either side, at depth 1
uniform float uGemGlow;     // its light on the land and the water under it
uniform vec3 uGemLines;     // the crystal drawn in the land's lines: x how much (0: as it is, 1: lines only), y how many lines from its dark to its bright, z a line's width (pixels)
uniform float uLineWidth;   // a line's width, in pixels
uniform float uLineLight;   // a line's brightness
uniform float uPictureShow; // how much of the picture shows between the lines
uniform float uBend;        // how far the land's height shifts the picture, in picture heights
uniform float uSky;         // the picture's brightness above the horizon
uniform float uSkySoft;     // how far out of focus it is
uniform float uHaze;        // the glow along the horizon
uniform float uFlat;        // a drop: 1 presses the land flat, fading to 0
uniform float uBackA;       // how the picture behind moves now: 0 it slides sideways, 1 it waves, 2 it pushes in, 3 it steps in strips
uniform float uBackB;       // how it moves next
uniform float uBackMorph;   // how far from one to the other, 0 to 1
uniform float uBackSlide;   // how far it has slid sideways, in pictures (it runs on, faster with the mids)
uniform float uBackWave;    // how far it waves, in pictures (further with the bass)
uniform float uBackZoom;    // how far it is pushed in (with the bass)
uniform float uBackStrips;  // how many strips across
uniform float uBackStrip;   // how far a strip steps at a full level, in pictures
uniform vec3 uBackLevels;   // the bass, mids and treble, smoothed
uniform float uBackTime;    // a clock for the waves and the dashes
uniform float uDash;        // 0 solid lines, 1 lines broken into dashes that run along them
uniform float uSweep;       // 0 a line's colour is its height's, 1 bands of colour travel through the lines
uniform float uSide;        // how far the camera has moved sideways over the land
uniform float uCrag;        // sharp ridges added to the high land (more with the treble)
uniform float uWaveAt;      // a kick sends a wave through the land, away from the viewer: the depth it has reached
uniform float uWaveHigh;    // how high the wave lifts the land (fading as it goes)
uniform float uWaveWide;    // how deep the wave is
uniform float uQuiver;      // the treble makes the land quiver this much
uniform float uRoll;        // how far the camera leans, in radians (with the mids)
uniform vec3 uColor0;       // the palette, dark to bright
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

uniform float uRelief;      // how bright the land's body is under the lines
uniform float uBands;       // how many steps of height it is tinted in
uniform float uSea;         // land lower than this is water
uniform float uStars;       // the stars' light
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float landAt(vec2 xz) {
    vec2 uv = xz / uSpan + vec2(0.5, 0.0);
    uv = 1.0 - abs(1.0 - mod(uv, 2.0));                 // past an edge the land is mirrored
    float h = textureLod(uLand, uv, 0.0).r;
    // Sharp ridges on the high land, like weathered rock.
    float ridge = 1.0 - abs(sin(xz.x * 5.3 + 1.7 * sin(xz.y * 2.1)) * sin(xz.y * 4.7 + 1.3 * sin(xz.x * 3.3)));
    h += uCrag * h * (ridge * ridge - 0.35);
    return clamp(h, 0.0, 1.0) * (1.0 - uFlat);
}
// What the music adds to the land's height right now: the kick's wave and the treble's quiver.
// (Dec 23, 2026) The quiver is for land only (wet: 0 on dry land, 1 on water): on the level water it made each line hide
// parts of the next, which broke the water into blocks.
float landLive(float across, float z, float wet) {
    float w = (z - uWaveAt) / max(uWaveWide, 0.01);
    return uWaveHigh * exp(-w * w) + uQuiver * (1.0 - wet) * sin(across * 31.0 + uBackTime * 7.0) * sin(z * 9.0 - uBackTime * 5.0);
}
// The picture behind moves with the music, in one of four ways; it melts from one way to the next.
vec2 backMove(float way, vec2 uv) {
    if (way < 0.5) return vec2(uBackSlide, 0.0);
    if (way < 1.5) return uBackWave * vec2(sin(uv.y * 9.0 + uBackTime * 2.0), cos(uv.x * 7.0 - uBackTime * 1.6));
    if (way < 2.5) return (uv - 0.5) * (1.0 / (1.0 + uBackZoom) - 1.0);
    // Strips, like a level meter: the bass in the middle, the treble at the sides.
    float f = abs((floor(uv.x * uBackStrips) + 0.5) / uBackStrips - 0.5) * 2.0;
    float level = f < 0.5 ? mix(uBackLevels.x, uBackLevels.y, f * 2.0) : mix(uBackLevels.y, uBackLevels.z, f * 2.0 - 1.0);
    return vec2(0.0, -uBackStrip * level);
}
vec2 backAt(vec2 uv) {
    uv += mix(backMove(uBackA, uv), backMove(uBackB, uv), uBackMorph);
    return 1.0 - abs(1.0 - mod(uv, 2.0));               // past an edge the picture is mirrored
}
vec3 heightColor(float h) {
    h = clamp(h, 0.0, 1.0) * 2.0;
    return h < 1.0 ? mix(uColor1, uColor2, h) : mix(uColor2, uColor3, h - 1.0);
}

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here
// (as in the Ink and Drip scenes). Without this the photo was added a second time over the whole scene.
vec4 crystalOnly(vec2 uv) {
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}
uniform float uBold;        // how much bolder the lines nearest the viewer are (0: all one width)
uniform float uAurora;      // curtains of light in the sky, in the palette's colours, waving slowly (0: none)
void main() {
    float aspect = uRes.x / uRes.y;
    float x = (vUV.x - 0.5) * aspect, y = vUV.y;
    // The camera leans: the land turns about the middle of the horizon.
    { float co = cos(uRoll), si = sin(uRoll), yy = y - uHorizon; y = uHorizon + x * si + yy * co; x = x * co - yy * si; }
    // The crystal hangs over the land ahead (Dec 28, 2026, as in the Mountains scene): it has a depth, so the land nearer than it
    // stands in front of it. Not while the land lies flat as a map.
    float gemIn = uGem.x * (1.0 - uFlat), landZ = 1e3;
    vec2 gemAt = vec2(uGemDrift * sin(uBackTime * 0.07 + 2.0) / max(uGem.y, 0.1), uHorizon + uGem.z);
    vec2 gemUV = mix(vUV, 0.5 + (vec2(x, y) - gemAt) / max(uGem.w / max(uGem.y, 0.1) / 0.27, 1e-3) / vec2(aspect, 1.0), gemIn);
    vec4 crystal = crystalOnly(gemUV) * step(abs(gemUV.x - 0.5), 0.5) * step(abs(gemUV.y - 0.5), 0.5);
    // Drawn in the land's own lines (Dec 30, 2026; the crystal cast per scene): the crystal's light and dark become contour
    // lines, like the land's, with a line round its outline, so it belongs to the drawing. uGemLines.x at 0: as it was.
    {
        float lum = dot(crystal.rgb, vec3(0.299, 0.587, 0.114)) / max(crystal.a, 1e-3), v = lum * uGemLines.y;
        float line = 1.0 - smoothstep(0.0, uGemLines.z, abs(fract(v) - 0.5) / max(fwidth(v), 1e-4));
        float rim = 1.0 - smoothstep(0.0, uGemLines.z * 1.5, abs(crystal.a - 0.5) / max(fwidth(crystal.a), 1e-4));
        vec3 ink = mix(uColor2, uColor3, clamp(lum * 1.4, 0.0, 1.0)) * (0.55 + 0.9 * lum);
        crystal.rgb = mix(crystal.rgb, (uColor0 * 0.05 + ink * max(line, rim)) * crystal.a, uGemLines.x * step(1e-3, crystal.a));
    }
    vec3 color;
    float d = uHorizon - y;
    if (d <= 0.0) {
        // The sky: the picture, soft and dim, with a glow along the horizon.
        // and above it bands of thin mist, and stars.
        color = textureLod(uPicture, backAt(vUV), uSkySoft).rgb * uSky + heightColor(0.6) * uHaze * (exp(d * 14.0) + 0.35 * exp(d * 4.0) * (0.6 + 0.4 * sin(y * 55.0 + 2.0 * sin(x * 2.3 + uBackTime * 0.05))));
        vec2 s = vec2(x, y) * 110.0;
        color += uStars * step(0.988, hash2(floor(s))) * smoothstep(0.38, 0.0, length(fract(s) - 0.5)) * smoothstep(0.03, 0.3, -d);
        // Two curtains of light over the horizon: each hangs from a wavering edge and is made of fine upright rays.
        for (int a = 0; a < 2; a++) {
            float fa = float(a), cx = x * 1.3 + fa * 1.7;
            float edge = 0.10 + 0.09 * fa + 0.05 * sin(cx * 1.9 + uBackTime * 0.07 + fa) + 0.03 * sin(cx * 4.3 - uBackTime * 0.05);
            float up = -d - edge;
            float rays = 0.72 + 0.28 * sin(cx * 13.0 + 3.0 * sin(cx * 2.1 + uBackTime * 0.11));
            color += mix(uColor2, uColor3, 0.3 + 0.5 * fa) * uAurora * 0.3 * smoothstep(0.0, 0.05, up) * exp(-up * 5.0) * rays;
        }
    } else {
        float w = uLineWidth / uRes.y;
        // Only the lines between these two depths can pass through this pixel or hide it.
        float zNear = (uCamera - uLift) / d, zFar = uCamera / d;
        // Far off, more lines could pass than there is time to look at: there only every 2nd,
        // 4th, 8th... line is drawn (the same lines of the land each time, so none jumps), and
        // the ones about to be left out fade first.
        float level = log2(max((zFar - zNear) * uRows / 28.0, 1.0));
        float every = exp2(floor(level)), leaving = fract(level);
        float first = ceil((zNear + uScroll) * uRows / every) * every, last = floor((zFar + uScroll) * uRows);
        float line = 0.0, lineH = 0.0, lineZ = zFar, bodyH = 0.0, lineK = 0.0, pY = y - 1.0, pH = 0.0, pZ = zNear, surfH = 0.0, surfZ = zFar, rise = 0.0, nearLine = 9.0, found = 0.0, rowK = 0.0, rowH = 0.0;
        for (int i = 0; i < 58; i++) {
            float k = first + float(i) * every;
            if (k > last) break;
            float z = k / uRows - uScroll;
            float dry = landAt(vec2(x * z + uSide, k / uRows));
            float h = min(dry + landLive(x * z + uSide, z, 1.0 - smoothstep(uSea, uSea + 0.06, dry)) * (1.0 - uFlat), 1.0);
            float yk = uHorizon - (uCamera - uLift * h) / z;
            float wk = w * (1.0 + uBold * exp(-z * 0.6));                   // the nearest lines are bolder
            if (yk > y + 1.5 * wk) {                                          // behind a nearer ridge
                bodyH = h; lineZ = z;
                // Where between the last line and this one the pixel lies on the land: its own height and depth.
                float t = i == 0 ? 1.0 : clamp((y - pY) / max(yk - pY, 1e-5), 0.0, 1.0);
                surfH = mix(pH, h, t); surfZ = mix(pZ, z, t); rise = i == 0 ? 0.0 : (h - pH) / max(z - pZ, 1e-3); nearLine = min(y - pY, yk - y) / w; found = 1.0; rowK = k; rowH = h;
                break;
            }
            float on = 1.0 - smoothstep(0.5 * wk, 1.5 * wk, abs(yk - y));
            if (on > 0.0) {
                float odd = mod(k / every, 2.0);
                line = on * (1.0 - leaving * step(0.5, odd)); lineH = h; lineZ = z; lineK = k;
                surfH = h; surfZ = z; rise = i == 0 ? 0.0 : (h - pH) / max(z - pZ, 1e-3); nearLine = 0.0; found = 1.0; rowK = k; rowH = h; break;
            }
            pY = yk; pH = h; pZ = z;
        }
        // Far lines lie closer than a pixel: they fade into an even glow, and all are lost in the haze.
        float gap = uCamera / (lineZ * lineZ) / uRows * every / w;          // the space between lines here, in line widths
        float clear = 1.0 - smoothstep(uFar * 0.45, uFar, lineZ);
        float fine = smoothstep(0.6, 2.0, gap);
        vec3 between = textureLod(uPicture, backAt(vUV) + vec2(0.0, bodyH * uBend), 1.0).rgb * uPictureShow * (0.35 + 0.65 * clear);
        // The line may be broken into dashes that run along it, and bands of colour may travel through the lines.
        line *= mix(1.0, smoothstep(0.3, 0.6, 0.5 + 0.5 * sin((x * lineZ + uSide) * 46.0 + lineK * 1.7 + uBackTime * 3.0)), uDash);
        lineH = mix(lineH, 0.5 + 0.5 * sin(lineK * 0.3 - uBackTime * 1.5), uSweep);
        // The land's body: tinted in steps by its height, in shade where it faces the viewer; water where it is low; mist far off in the valleys.
        float steps = surfH * uBands, band = floor(steps) / uBands;
        vec3 relief = heightColor(band + 0.5 / uBands) * (0.05 + 0.30 * band) * (1.0 - 0.5 * clamp(rise * 0.8, 0.0, 1.0)) * (0.82 + 0.18 * step(0.5, fract(steps * 0.5)));
        float sea = step(surfH, uSea) * (1.0 - uFlat);
        // (Dec 23, 2026) The water is one level sheet, so its own place under this pixel is known exactly; its ripples are
        // drawn from that (they were drawn from the place between two lines, which broke them into blocks), two sets
        // crossing, travelling with the land, and fainter far off where they would be finer than a pixel.
        float seaZ = (uCamera - uLift * uSea) / max(d, 1e-3), seaX = x * seaZ + uSide, seaRow = seaZ + uScroll;
        float ripple = (0.5 + 0.5 * sin(seaRow * 38.0 + 1.6 * sin(seaX * 5.0 + uBackTime * 0.7) + uBackTime * 1.2)) * (0.5 + 0.5 * sin(seaRow * 15.0 - seaX * 3.1 - uBackTime * 0.8));
        relief = mix(relief, heightColor(0.6) * uHaze * (0.35 + 0.9 * exp(-d * 9.0)) * (0.62 + 0.55 * ripple * (1.0 - smoothstep(2.5, 6.0, seaZ))), sea);
        vec3 mist = heightColor(0.6) * uHaze * 0.7 * pow(1.0 - surfH, 3.0) * smoothstep(2.0, uFar * 0.8, surfZ) * (1.0 - uFlat);
        color = between + (relief * uRelief * (0.35 + 0.65 * clear) + mist + heightColor(surfH) * 0.22 * exp(-nearLine / 3.0) * uLineLight * clear * fine) * found
              + heightColor(lineH) * line * uLineLight * clear * fine * (0.6 + 0.8 * lineH)
              + heightColor(0.5) * uLineLight * 0.35 * clear * (1.0 - fine)
              + heightColor(0.6) * uHaze * exp(-d * 14.0)
              + (uColor2 * 0.6 + uColor3 * 0.4) * uGemGlow * gemIn * exp(-d * 7.0) * exp(-abs(x - gemAt.x) * 5.0);      // the crystal's light under it
        landZ = found > 0.5 ? surfZ : 1e3;
    }
    crystal *= mix(1.0, step(uGem.y, landZ), gemIn);          // land nearer than the crystal stands in front of it
    fragColor = vec4(crystal.rgb + color * (1.0 - crystal.a), 1.0);
}`;
// scene_drip.glsl (D42): the Drip scene, the picture melting in glossy runs. Two passes.
const DRIP_SIM = HEAD + `
uniform float uStage;
uniform sampler2D uPaint;       // R: how thick, G: how long ago it was laid, B: what stands in a pool there
uniform sampler2D uPaintFlux;
uniform sampler2D uPaintDye;
uniform sampler2D uWallShapeA;  // R, G: which way the wall faces, B: how far it stands out
uniform sampler2D uWallShapeB;
uniform float uWallMix;
uniform vec2 uPaintTexel;
uniform float uPaintAspect;
uniform float uPaintStep;       // this step, in frames of a sixtieth of a second
uniform float uPaintRun;        // how fast it runs
uniform float uPaintLean;       // how far it leans sideways
uniform float uPaintLevel;      // how strongly it levels itself out
uniform vec4 uPaintPool;        // pools: how deep the carving is against the paint's thickness (0: no pools), how much of the carving's depth a pool loses for each picture height it stands back from its lip, the deepest a pool gets, how far back from its lip at most (picture heights)
uniform vec3 uPaintFill;        // how fast a pool fills while paint runs into it, and how fast it sinks away when none does (a second); how many seconds the pools move on in this step (they are worked out once a frame: 0 in the other steps)
uniform float uPaintHold;       // how much must gather before it creeps onto dry stone
uniform float uPaintCoat;       // the coat it leaves
uniform float uPaintDry;        // how fast that goes, a second
uniform float uPaintSheet;      // a pouring over everything, in the picture's own colours: how much now
uniform float uPaintTime;
uniform vec4 uPourRow;          // the spouts along the top: how far apart, the narrowest and widest (half, picture heights), how many run at once (0 to 1)
uniform vec2 uPourNow;          // how much each gives now (a step's worth), and how long one runs before it rests, in seconds
uniform vec3 uPourInk0;         // the three colours they take turns with
uniform vec3 uPourInk1;
uniform vec3 uPourInk2;
uniform float uPaintSoak;
uniform vec4 uPourBrim;         // the brim, a lip all along the top that runs over everywhere: how much it gives (against a spout), how far down the wall it lies as one sheet (a height, 0 to 1), how easily it covers stone there, how much harder that gets below
uniform float uPourKeep;        // how firmly two colours that meet keep apart
uniform float uPourPicture;     // how much of a pour's colour is the picture's
uniform vec4 uDripView;         // the camera (scene_drip.glsl)
uniform float uPaintGem;        // how large the crystal is, against its own picture

float h1(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float soft(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
vec3 wallAt(vec2 uv) {
    vec2 s = vec2((uv.x - 0.5) * uPaintAspect / 1.77778 + 0.5, uv.y); s = 1.0 - abs(1.0 - mod(s, 2.0));
    vec3 a = textureLod(uWallShapeA, s, 3.0).rgb; return uWallMix > 0.0 ? mix(a, textureLod(uWallShapeB, s, 3.0).rgb, uWallMix) : a;
}
// Pools (D78; the owner: make it pool up depending on the geometry, close to actual paint). How deep a pool can stand at
// a place: how far the stone a little way below juts out in front of it, less the further back from that lip, as on a
// wall that leans back a little: the pool's top is level, and the stone falls away behind it. A hollow, a sill, the top
// of a moulding or the crook above a crystal holds that much.
float basin(vec2 uv) {
    if (uPaintPool.x <= 0.0) return 0.0;
    vec2 s = vec2((uv.x - 0.5) * uPaintAspect / 1.77778 + 0.5, uv.y); float z0 = 0.0, b = 0.0, reach = min(0.45 / uPaintPool.y, uPaintPool.w);
    for (int j = 0; j <= 24; j++) {
        float back = reach * float(j) / 24.0; vec2 at = 1.0 - abs(1.0 - mod(s - vec2(0.0, back), 2.0));
        float z = uWallMix > 0.0 ? mix(textureLod(uWallShapeA, at, 2.0).b, textureLod(uWallShapeB, at, 2.0).b, uWallMix) : textureLod(uWallShapeA, at, 2.0).b;
        if (j == 0) z0 = z; else b = max(b, z - z0 - back * uPaintPool.y);
    }
    // (The paint stands out as the root of how much there is, scene_drip.glsl, so a corner that deep takes the square.
    // A small lip holds its corner full; a large one no more than the deepest a pool gets.)
    b *= uPaintPool.x; return uPaintPool.z * (1.0 - exp(-b * b / max(uPaintPool.z, 0.01)));
}
float gemAt(vec2 uv) {
    // (From the wall to the screen, where the crystal is: scene_drip.glsl's camera, the other way round.)
    vec2 d = ((uv - 0.5) * vec2(uPaintAspect, 1.0) - uDripView.xy) * uDripView.z; float co = cos(uDripView.w), si = sin(uDripView.w);
    vec2 c = vec2(co * d.x + si * d.y, co * d.y - si * d.x) / vec2(uPaintAspect, 1.0) / max(uPaintGem, 0.01) + 0.5; return texture(uCrystal, c).a * smoothstep(0.5, 0.4, length((c - 0.5) * vec2(uPaintAspect, 1.0))); }
// A row of spouts all along the top, each with its own width, colour and moment; it rests a little, then runs anew.
// i: the one at this place or either neighbour. Returns how much it gives here; ink: in which colour.
float poured(vec2 p, int i, out vec3 ink) {
    ink = vec3(0.0); if (p.y < 0.94 || uPourNow.x <= 0.0) return 0.0;
    float cell = floor(p.x / uPourRow.x) + float(i - 1), a = h1(vec2(cell, 3.0)), turn = uPaintTime / (uPourNow.y * (0.7 + 0.6 * a)) + a * 7.0, n = floor(turn), f = turn - n;
    float b = h1(vec2(cell, n + 11.0)), c = h1(vec2(cell + 40.0, n)), on = smoothstep(0.0, 0.08, f) * smoothstep(uPourRow.w, uPourRow.w - 0.12, f);
    float x = (cell + 0.5 + 0.5 * (b - 0.5)) * uPourRow.x, half0 = mix(uPourRow.y, uPourRow.z, c * c);
    ink = fract(b * 7.3) < 0.34 ? uPourInk0 : fract(b * 7.3) < 0.67 ? uPourInk1 : uPourInk2;
    vec2 q = (p - vec2(x, 0.985)) / vec2(half0, 0.022); float edge = 1.0 + 0.35 * (soft(vec2(p.x * 38.0, uPaintTime * 0.35)) - 0.5);
    return uPourNow.x * on * smoothstep(1.0, 0.55, length(q / edge) * 0.5 + max(abs(q.x), abs(q.y)) * 0.5);
}
// The brim: the whole top runs over, a little more here, a little less there, slowly shifting. ink: its colour there, in wide bands.
float brim(vec2 p, out vec3 ink) {
    float c = soft(vec2(p.x * 2.6, uPaintTime * 0.02 + 5.0)) + 0.25 * (soft(vec2(p.x * 9.0 + 3.0, uPaintTime * 0.05)) - 0.5);
    ink = c < 0.42 ? uPourInk0 : c < 0.58 ? uPourInk1 : uPourInk2;
    if (p.y < 0.955 || uPourNow.x <= 0.0) return 0.0;
    return uPourNow.x * uPourBrim.x * smoothstep(0.955, 0.975, p.y) * (0.55 + 0.9 * soft(vec2(p.x * 7.0, uPaintTime * 0.12)));
}
float sheetAt(vec2 p) { return uPaintSheet * (0.55 + 0.9 * soft(p * vec2(9.0, 3.0) + 3.0)); }

// How much goes over the side between two places; g: what drives it that way; dry: how hard it is to enter dry stone.
float over(float here, float there, float g, float hold) {
    float d = g - uPaintLevel * (there - here), up = d > 0.0 ? here : there, down = d > 0.0 ? there : here;
    float free = max(up - uPaintCoat, 0.0), wet = smoothstep(0.02, uPaintCoat * 0.8, down);
    free *= mix(smoothstep(hold, hold * 1.25, up), 1.0, wet);
    return clamp(uPaintRun * uPaintStep * up * up * d, -0.22, 0.22) * free;
}

void main() {
    vec2 p = vUV * vec2(uPaintAspect, 1.0), e = uPaintTexel;
    int stage = int(uStage + 0.5);
    if (stage == 0) {
        float h = texture(uPaint, vUV).r, right = texture(uPaint, vUV + vec2(e.x, 0.0)).r, top = texture(uPaint, vUV + vec2(0.0, e.y)).r;
        // Gravity along the stone: straight down where it is flat, aside where it bulges, slow where a ledge faces up.
        vec2 n = (wallAt(vUV).rg - 0.5) * 2.0;
        float s = 0.02; n += vec2(gemAt(vUV - vec2(s / uPaintAspect, 0.0)) - gemAt(vUV + vec2(s / uPaintAspect, 0.0)), gemAt(vUV - vec2(0.0, s)) - gemAt(vUV + vec2(0.0, s))) * 0.75; n /= max(length(n), 1.0);
        vec2 g = vec2(n.x * n.y * 1.5 + uPaintLean, -(1.0 - 0.85 * n.y * n.y));
        // Where it finds its way onto dry stone is uneven.
        float hold = uPaintHold * (0.55 + 0.9 * soft(p * vec2(34.0, 13.0)));
        // Up by the brim it lies as one sheet; lower down it is harder to wet the stone, so there it breaks into runs.
        float low = smoothstep(uPourBrim.y + 0.06 * (soft(vec2(p.x * 5.0, 2.0)) - 0.5), uPourBrim.y - 0.3, vUV.y);
        // (Below, the easy ways down are wide and far apart, so the runs are rounded tongues and not hair-thin lines.)
        float ways = soft(vec2(p.x * 11.0, p.y * 1.5 + 7.0)); ways = 0.35 + 1.9 * smoothstep(0.3, 0.75, ways);
        hold = mix(hold * uPourBrim.z, uPaintHold * ways * (1.0 + uPourBrim.w), low);
        // (A run below the sheet spreads sideways easily, so it is a tongue with a round end, not a line one dot wide.)
        fragColor = vec4(over(h, right, g.x, hold * mix(1.5, 0.4, low)), over(h, top, g.y, hold), 0.0, 1.0);
        return;
    }
    vec2 q = texture(uPaintFlux, vUV).rg; float left = vUV.x < e.x ? 0.0 : texture(uPaintFlux, vUV - vec2(e.x, 0.0)).r, below = texture(uPaintFlux, vUV - vec2(0.0, e.y)).g;
    vec4 was = texture(uPaint, vUV); if (vUV.y < e.y) below = -0.2 * was.r; if (vUV.x > 1.0 - e.x) q.r = 0.0; if (vUV.y > 1.0 - e.y) q.g = 0.0;
    vec3 ink; float more = sheetAt(p); for (int i = 0; i < 3; i++) more += poured(p, i, ink);
    vec3 lipInk; float lip = brim(p, lipInk); more += lip;
    if (stage == 1) {
        float h = was.r - (q.r - left + q.g - below) + more;
        // The coat left behind dries away slowly and shows the stone again.
        h -= min(h, uPaintDry * uPaintStep / 60.0 * smoothstep(uPaintCoat * 2.5, uPaintCoat, h));
        h *= exp(-uPaintSoak * uPaintStep / 60.0 * smoothstep(uPourBrim.y, uPourBrim.y - 0.3, vUV.y));
        // Pools: where paint runs over a hollow or a ledge it gathers, up to what the stone there holds, and brims at the lip;
        // when no more comes, the pool sinks away slowly. (It is kept beside the running paint and takes nothing from it, so
        // the paint runs on as freely as it did: holding it back in earnest left the lower wall dry.)
        float pool = was.b;
        if (uPaintFill.z > 0.0) { float holds = basin(vUV), fed = smoothstep(0.03, 0.22, h); pool = min(pool, holds); pool += (holds - pool) * (1.0 - exp(-uPaintFill.x * fed * uPaintFill.z)); pool *= exp(-uPaintFill.y * (1.0 - fed) * uPaintFill.z); }
        fragColor = vec4(clamp(h, 0.0, 4.0), min(was.g * exp(-more * 9.0) + uPaintStep / 60.0, 60.0), pool, 1.0);
        return;
    }
    // Its colour: what stays, what comes in over each side, what is poured.
    // (Alpha: how much of it came from the spouts, against the pouring in the picture's colours.)
    vec4 here = texture(uPaintDye, vUV);
    float stay = max(was.r - max(q.r, 0.0) + min(left, 0.0) - max(q.g, 0.0) + min(below, 0.0), 0.0), a = max(-q.r, 0.0), b = max(left, 0.0), c = max(-q.g, 0.0), d = max(below, 0.0);
    // Paint that runs over a thin old coat covers it: it doesn't take up its colour.
    if (a + b + c + d > 1e-4) stay *= mix(0.06, 1.0, smoothstep(uPaintCoat * 1.1, uPaintCoat * 4.0, was.r));
    vec4 sum = here * stay + texture(uPaintDye, vUV + vec2(e.x, 0.0)) * a + texture(uPaintDye, vUV - vec2(e.x, 0.0)) * b + texture(uPaintDye, vUV + vec2(0.0, e.y)) * c + texture(uPaintDye, vUV - vec2(0.0, e.y)) * d;
    float all = stay + a + b + c + d, whole = sheetAt(p);
    sum += vec4(texture(uPicture, vUV).rgb, 0.0) * whole; all += whole;
    for (int i = 0; i < 3; i++) { float k = poured(p, i, ink); if (k > 0.0) { sum += vec4(mix(ink, textureLod(uPicture, vec2(vUV.x, fract(0.37 * floor(p.x / uPourRow.x) + uPaintTime * 0.013)), 4.0).rgb, uPourPicture), 1.0 - uPourPicture) * k; all += k; } }
    if (lip > 0.0) { sum += vec4(mix(lipInk, textureLod(uPicture, vec2(vUV.x, fract(uPaintTime * 0.013)), 4.0).rgb, uPourPicture), 1.0 - uPourPicture) * lip; all += lip; }
    sum = all > 1e-4 ? sum / all : here;
    // Thick paint lies beside thick paint and keeps an edge: where two of the colours have run together, the nearer one wins.
    vec3 d0 = sum.rgb - uPourInk0, d1 = sum.rgb - uPourInk1, d2 = sum.rgb - uPourInk2; float l0 = dot(d0, d0), l1 = dot(d1, d1), l2 = dot(d2, d2);
    vec3 own = l0 <= l1 && l0 <= l2 ? uPourInk0 : l1 <= l2 ? uPourInk1 : uPourInk2;
    fragColor = vec4(mix(sum.rgb, own, clamp(uPourKeep * uPaintStep * sum.a, 0.0, 0.5)), sum.a);
}`;
const DRIP = HEAD + `
uniform float uDripPart;
uniform sampler2D uDripBare;    // part 0, drawn already (A: how thick the paint lies)
uniform sampler2D uPaint;       // R: how thick, G: how long ago it was laid, B: what stands in a pool there
uniform sampler2D uPaintDye;
uniform vec2 uPaintTexel;
uniform sampler2D uWallShapeA;  // R, G: which way the wall faces, B: how far it stands out
uniform sampler2D uWallShapeB;
uniform sampler2D uWallLightA;  // R: a lamp high on the left, G: a softer one from the right, B: the open room (square roots)
uniform sampler2D uWallLightB;
uniform float uWallMix;
uniform sampler2D uStudio;      // the room the paint mirrors, all the way round (cube roots of a twelfth)
uniform vec4 uDripView;         // the camera: where it looks (x, y), how close, how far it leans
uniform vec2 uDripEye;          // how far the camera has stepped aside: it looks round what stands out
uniform float uDripDeep;        // how deep the carving is, in picture heights
uniform vec3 uDripLamp;         // a lamp that wanders past: where (x, y, picture heights from the middle), how bright
uniform float uDripThick;       // how far the paint stands out, in picture heights
uniform vec3 uDripPaint;          // the paint: how bright its colour is, how rich, and how much of the carving under it shows in its surface (0 to 1)
uniform float uDripGloss;
uniform float uDripFilm;        // the oil-slick colours in its shine
uniform float uDripBody;        // how quickly it hides the stone as it gets thicker
uniform vec3 uDripStone;        // the marble's colour
uniform vec3 uDripKey;          // the lamps' colours
uniform vec3 uDripFill;
uniform vec3 uDripRoom;
uniform float uPaintGem;
uniform float uDripWet;         // how much paint runs over the crystal
uniform float uPhotoDim;

vec4 crystalOnly(vec2 uv) {
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}
// A smooth reading (cubic B-spline), so the paint's highlights never show the small picture it is worked out in.
vec4 smooth4(sampler2D t, vec2 uv) {
    vec2 s = uv / uPaintTexel - 0.5, i = floor(s), f = s - i, g = 1.0 - f;
    vec2 w0 = g * g * g / 6.0, w1 = 2.0 / 3.0 - 0.5 * f * f * (2.0 - f), w2 = 2.0 / 3.0 - 0.5 * g * g * (2.0 - g), w3 = f * f * f / 6.0;
    vec2 a = w0 + w1, b = w2 + w3, u0 = (i - 0.5 + w1 / a) * uPaintTexel, u1 = (i + 1.5 + w3 / b) * uPaintTexel;
    return (textureLod(t, u0, 0.0) * a.x + textureLod(t, vec2(u1.x, u0.y), 0.0) * b.x) * a.y + (textureLod(t, vec2(u0.x, u1.y), 0.0) * a.x + textureLod(t, u1, 0.0) * b.x) * b.y;
}
// The paint's outline stands up round, as a wet edge does.
float stands(float h) { return sqrt(max(h - 0.035, 0.0) + 0.0004) - 0.02; }
// All the paint at a place: what runs there and what stands in a pool.
float lies(vec2 uv) { vec4 p = smooth4(uPaint, uv); return p.r + p.b; }
vec3 room(vec3 d, float lod) { vec3 c = textureLod(uStudio, vec2(0.5 - atan(d.x, d.z) / 6.2831853, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.1415927), lod).rgb; return c * c * c * 12.0; }
vec3 wall(sampler2D a, sampler2D b, vec2 s, float lod) { vec3 c = textureLod(a, s, lod).rgb; return uWallMix > 0.0 ? mix(c, textureLod(b, s, lod).rgb, uWallMix) : c; }

// How far the wall stands out at a place (0 to 1).
vec2 across(vec2 c) { vec2 s = vec2(c.x / 1.77778 + 0.5, c.y + 0.5); return 1.0 - abs(1.0 - mod(s, 2.0)); }
float outAt(vec2 c, float lod) { return wall(uWallShapeA, uWallShapeB, across(c), lod).b; }

void main() {
    float aspect = uRes.x / uRes.y;
    if (uDripPart < 0.5) {
        vec2 c0 = (vUV - 0.5) * vec2(aspect, 1.0); float co = cos(uDripView.w), si = sin(uDripView.w);
        c0 = vec2(co * c0.x - si * c0.y, si * c0.x + co * c0.y) / uDripView.z + uDripView.xy;
        // The wall has real depth: the line of sight goes in until it meets the carving. (Half way out, it meets the flat
        // picture, so the paint and the crystal agree on where they are.)
        vec2 slant = ((c0 - uDripView.xy) * 0.55 + uDripEye) * uDripDeep; float gone;
        float near0 = 1.0, deep0 = 0.0;
        for (int i = 1; i < 33; i++) { float z = 1.0 - float(i) / 32.0; if (outAt(c0 + slant * (0.5 - z), 1.0) >= z) { deep0 = z; break; } near0 = z; }
        for (int i = 0; i < 6; i++) { float z = 0.5 * (near0 + deep0); if (outAt(c0 + slant * (0.5 - z), 1.0) >= z) deep0 = z; else near0 = z; }
        gone = deep0;
        c0 += slant * (0.5 - gone);
        vec2 uv = c0 / vec2(aspect, 1.0) + 0.5, s = across(c0);
        uv = 1.0 - abs(1.0 - mod(uv, 2.0));
        vec3 rd = normalize(vec3((c0 - uDripView.xy) * 0.42 + uDripEye * 0.5, -1.0));
        vec4 paint = smooth4(uPaint, uv); float h = paint.r + paint.b, high = stands(h);
        vec2 e = uPaintTexel * 1.25; float px = uPaintTexel.y * 1.25;
        vec2 rise = vec2(stands(lies(uv + vec2(e.x, 0.0))) - stands(lies(uv - vec2(e.x, 0.0))), stands(lies(uv + vec2(0.0, e.y))) - stands(lies(uv - vec2(0.0, e.y)))) * uDripThick / (2.0 * px);
        float cover = 1.0 - exp(-max(h - 0.02, 0.0) * uDripBody), on = smoothstep(0.02, 0.10, h);
        // The stone, as rendered; under the paint its small marks are filled in.
        vec3 shape = wall(uWallShapeA, uWallShapeB, s, 0.0), fill0 = wall(uWallShapeA, uWallShapeB, s, mix(2.2, 0.9, uDripPaint.z) + mix(2.4, 1.5, uDripPaint.z) * clamp(h, 0.0, 1.2) + 2.0 * clamp(paint.b, 0.0, 1.0)), lit = wall(uWallLightA, uWallLightB, s, 0.0), under = wall(uWallLightA, uWallLightB, s, 3.4); lit *= lit; under *= under;
        vec2 b0 = (shape.rg - 0.5) * 2.0, b1 = (fill0.rg - 0.5) * 2.0;
        vec3 n0 = normalize(vec3(b0, sqrt(max(1.0 - dot(b0, b0), 0.04)))), n1 = vec3(b1, sqrt(max(1.0 - dot(b1, b1), 0.04)));
        vec3 n = normalize(vec3(n1.xy / n1.z - rise, 1.0));
        vec3 key = normalize(vec3(-3.4, 3.6, 3.0)), fill = normalize(vec3(4.0, 0.8, 2.6));
        // The paint's own shade on the stone below and beside it.
        vec2 to = vec2(key.x / aspect, key.y); float nearby = (dot(texture(uPaint, uv + to * 0.008).rb, vec2(1.0)) + dot(texture(uPaint, uv + to * 0.016).rb, vec2(1.0)) + dot(texture(uPaint, uv + to * 0.026).rb, vec2(1.0))) / 3.0, shade = 1.0 - 0.62 * smoothstep(0.15, 0.9, nearby - h) * (1.0 - on);
        vec3 stone = uDripStone * (uDripKey * lit.r * 1.35 * shade + uDripFill * lit.g * 0.55 + uDripRoom * lit.b * 0.62 * mix(1.0, shade, 0.5));
        // The wandering lamp, and the shadows the carving throws as it passes; hollows lie deeper in shade.
        vec3 here = vec3(c0, gone * uDripDeep), lamp = vec3(uDripLamp.xy, 0.55) - here; float away = length(lamp), free = 1.0; lamp /= away;
        for (int i = 1; i < 13; i++) { float k = float(i) / 12.0 * 0.30; vec3 at = here + lamp * k; if (at.z > uDripDeep) break; free = min(free, 1.0 - clamp((outAt(at.xy, 2.0) * uDripDeep - at.z) * 26.0 / (0.6 + 3.0 * k), 0.0, 1.0)); }
        float lampOn = uDripLamp.z * free / (0.35 + 2.2 * away * away), hollow = mix(0.42, 1.08, smoothstep(0.0, 0.65, shape.b + 0.6 * (shape.b - outAt(c0, 5.0))));
        stone = stone * hollow + uDripStone * uDripKey * lampOn * max(dot(n0, lamp), 0.0) * 0.9;
        vec3 r0 = reflect(rd, n0); float f0 = 0.035 + 0.5 * pow(1.0 - max(dot(-rd, n0), 0.0), 5.0); stone += room(r0, 4.5) * f0 * 0.55 * lit.b;
        // The paint: lit as the stone under it is, but as its own rounded surface faces.
        vec3 dye = max(smooth4(uPaintDye, uv).rgb, 0.0); float lum = dot(dye, vec3(0.2126, 0.7152, 0.0722)), most = max(dye.r, max(dye.g, dye.b));
        dye = max(mix(vec3(lum), dye, uDripPaint.y), 0.0) * (0.62 + 0.38 / max(most, 0.42)) * uDripPaint.x; dye = pow(dye, vec3(1.0 + 0.22 * clamp(h, 0.0, 2.0)));
        float again = clamp((max(dot(n, key), 0.0) + 0.06) / (max(dot(n1, key), 0.0) + 0.06), 0.15, 2.2), againF = clamp((max(dot(n, fill), 0.0) + 0.06) / (max(dot(n1, fill), 0.0) + 0.06), 0.15, 2.2);
        vec3 body = dye * (uDripKey * min(under.r * again, 1.0) * 1.55 + uDripFill * min(under.g * againF, 1.0) * 0.75 + uDripRoom * under.b * 0.70 + 0.035);
        body = body * mix(1.0, hollow, mix(0.6, 0.95, uDripPaint.z)) + dye * uDripKey * lampOn * max(dot(n, lamp), 0.0) * 0.8;
        // Light goes into it and comes out again beside a thin edge.
        body += dye * dye * 0.22 * exp(-h * 1.6) * on * (under.r + under.b);
        vec3 r = reflect(rd, n); float facing = max(dot(-rd, n), 0.0), fres = 0.045 + 0.955 * pow(1.0 - facing, 5.0);
        vec3 slick = 0.5 + 0.5 * cos(6.2831853 * ((0.9 + 0.9 * min(h, 1.5)) * (0.35 + 0.65 * facing) * 1.6 + vec3(0.0, 0.33, 0.67)));
        float sees = mix(0.35, 1.0, smoothstep(0.02, 0.35, under.b));
        float curl = length(dFdx(n)) + length(dFdy(n)); vec3 shine = min(room(r, clamp(1.0 + log2(1.0 + curl * 24.0), 1.0, 5.0)), vec3(3.2)) * smoothstep(0.07, 0.30, h) * (fres * uDripGloss + slick * uDripFilm * 0.16 * (0.4 + 0.6 * fres)) * sees;
        vec3 c = mix(stone, body, cover * on) + shine * on;
        // A shoulder on the brightest light that keeps its colour: the whole colour is drawn down together, so bright
        // paint stays paint and does not burn out to white.
        { float top = max(c.r, max(c.g, c.b)); if (top > 0.6) c *= (1.0 - 0.4 * exp(-(top - 0.6) / 0.4)) / top; }
        fragColor = vec4(c, clamp(h * 0.5, 0.0, 1.0));
        return;
    }
    // The crystal, set in the wall. The paint is pushed up a little round it and runs over it from above.
    vec2 cu = (vUV - 0.5) / max(uPaintGem, 0.01) + 0.5, around = vec2(0.0); float round0 = smoothstep(0.48, 0.36, length((cu - 0.5) * vec2(aspect, 1.0))), under = 0.0;
    for (int i = 0; i < 24; i++) {
        float an = float(i) * 2.39996, far = 0.010 + 0.050 * sqrt((float(i) + 0.5) / 24.0); vec2 d = vec2(cos(an), sin(an));
        float k = texture(uCrystal, clamp(cu + d * vec2(1.0 / aspect, 1.0) * far + vec2(-0.004, 0.010), 0.0, 1.0)).a; under += k / 24.0; around += k * d / 24.0;
    }
    under *= round0; around *= round0;
    vec4 crystal = crystalOnly(cu) * round0, bare = texture(uDripBare, vUV - around * vec2(1.0 / aspect, 1.0) * 0.03);
    vec3 c = bare.rgb * (1.0 - 0.60 * under * (1.0 - crystal.a));
    if (crystal.a > 0.0) {
        float edge = clamp(length(around) * 1.9, 0.0, 1.0); vec3 glass = crystal.rgb / max(crystal.a, 0.05); float shine = dot(glass, vec3(0.2126, 0.7152, 0.0722));
        glass *= 1.0 - 0.40 * smoothstep(0.35, 0.9, edge);
        float film = smoothstep(0.10, 0.34, bare.a) * mix(0.55, 1.0, edge) * (1.0 - 0.8 * smoothstep(0.55, 0.9, shine)) * uDripWet;
        glass = mix(glass, bare.rgb * (0.75 + 0.45 * shine), film);
        crystal = vec4(glass, 1.0) * crystal.a;
    }
    fragColor = vec4(crystal.rgb + c * (1.0 - crystal.a), 1.0);
}`;
// picture_move.glsl (D39): the Dive and Orbit buttons' moves, applied to the picture.
const PICTURE_MOVE = HEAD + `
uniform sampler2D sIn0;
uniform float uDive;        // how many doublings the dive has gone, 0 at rest
uniform float uSlide;       // how far the picture has slid sideways, in picture widths
uniform vec2 uCentre;       // where the dive goes in, 0 to 1 across and up the picture

vec3 mirrored(vec2 uv) { return texture(sIn0, 1.0 - abs(1.0 - mod(uv, 2.0))).rgb; }

void main() {
    vec2 uv = vUV + vec2(uSlide, 0.0);
    float phase = fract(uDive);
    vec2 p = uv - uCentre;
    vec3 big = mirrored(uCentre + p / exp2(phase));
    vec3 small = mirrored(uCentre + p / exp2(phase - 1.0));
    // The small copy shows first in the middle and reaches the corners as the doubling ends.
    float through = smoothstep(0.0, 1.0, phase * 2.5 - length(vUV - uCentre) * 2.0);
    fragColor = vec4(mix(big, small, through), 1.0);
}`;
// scene_liquid.glsl (D25): the Liquid glass scene. The picture seen through flowing ribbons of
const LIQUID = HEAD + `
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform float uTime;
uniform float uFlow;        // the music's flow: it runs on all the time, faster when the music is busier
uniform float uMids;
uniform float uPulse;       // the beat, fading from 1 to 0
uniform float uDrop;        // a drop, fading from 1 to 0
uniform float uFormA;       // the form the glass leaves: 0 drops, 1 streams, 2 a pool with rings
uniform float uFormB;       // the form it takes
uniform float uMorph;       // how far from one to the other, 0 to 1
uniform float uSwell;       // the bass, smoothed, 0 to 1
uniform float uBassSwell;   // how much larger the glass is at full bass
uniform float uDrops;       // how many drops, at most 10
uniform float uDropSize;    // a drop's size, in picture heights
uniform float uRibbons;     // how many streams fit across one picture height
uniform float uRings;       // how many rings fit in one picture height
uniform float uWave;        // how far the glass waves, in picture heights
uniform float uMidsWave;    // how much further at full mids
uniform float uSpeed;       // how fast it travels, against the flow
uniform float uTwist;       // how far a kick shivers it
uniform float uWhirl;       // how far a drop winds it round the crystal, radians
uniform float uBend;        // how far the glass bends the picture, in picture heights
uniform float uSplit;       // how far red and blue part in the glass
uniform float uGloss;       // the highlight's brightness
uniform float uShine;       // its sharpness
uniform float uRim;         // how dark the glass's steep edge is
uniform float uTint;        // how much of the palette's colour the thick glass takes
uniform float uShade;       // the soft shade's strength
uniform float uPictureShow; // the picture's brightness through the glass
uniform float uOutside;     // the picture's brightness where there is no glass, against that
uniform float uShadow;      // the shade the glass casts on the picture beside it
uniform float uShadowFar;   // how far off that shade falls, in picture heights
uniform float uCaustic;     // the light the glass gathers inside its far rim, and the bright line on its lit rim
uniform float uMeander;     // how far the streams wander from side to side, in picture heights
uniform float uCentreX;     // where the crystal is across the picture, 0 to 1
uniform vec3 uColor2;       // the palette
uniform vec3 uColor3;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 spectrum(float x) {
    float h = fract(x);
    return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
}

// A rounded top: 0 at the edge, 1 in the middle, steep at the rim like a bead of water.
float dome(float x) { x = clamp(x, 0.0, 1.0); return sqrt(1.0 - (1.0 - x) * (1.0 - x)); }

// One form's height at a place p (picture heights from the crystal), 0 where there is no glass.
float form(float which, vec2 p, float aspect) {
    float t = uFlow * uSpeed, swell = 1.0 + uBassSwell * uSwell, wave = uWave * (1.0 + uMidsWave * clamp(uMids, 0.0, 1.0));
    if (which < 0.5) {
        // Drops: each wanders on its own path; where two come close they join.
        float field = 0.0;
        int count = int(clamp(uDrops, 1.0, 10.0) + 0.5);
        for (int i = 0; i < 10; i++) {
            if (i >= count) break;
            float fi = float(i);
            vec2 h = vec2(hash(vec2(fi, 3.1)), hash(vec2(fi, 9.7))), k = vec2(hash(vec2(fi, 5.3)), hash(vec2(fi, 1.9)));
            vec2 at = vec2(0.5 * aspect * sin(t * (0.5 + 0.7 * h.x) + 6.283 * k.x) + wave * sin(t * 1.9 + fi),
                           0.46 * sin(t * (0.4 + 0.6 * h.y) + 6.283 * k.y) + wave * cos(t * 1.6 + fi * 2.0));
            float size = uDropSize * (0.6 + 0.9 * k.x) * swell * (1.0 + uTwist * uPulse * sin(fi * 2.4));
            vec2 d = p - at;
            field += size * size / (dot(d, d) + 1e-4);
        }
        return dome((field - 1.0) / 1.6);
    }
    if (which < 1.5) {
        // Streams: bands of glass running down the picture, each with swells travelling along it.
        // (Dec 23, 2026) They wander like water running down a window, each stretch its own way, not straight bands.
        float x = p.x + uMeander * (noise(vec2(p.y * 1.3 - t * 0.35, p.x * 0.9)) - 0.5) * 2.0 + wave * sin(p.y * 2.1 + t * 1.3) + 0.4 * wave * sin(p.y * 5.3 - t * 2.1) + uTwist * uPulse * 0.4 * sin(p.y * 9.0);
        float band = x * uRibbons, id = floor(band), across = abs(fract(band) - 0.5) * 2.0;        // 0 mid-stream, 1 between two
        float run = p.y * 1.4 + t * (1.2 + 1.6 * hash(vec2(id, 4.0)));
        float wide = (0.22 + 0.62 * noise(vec2(run * 1.4, id * 7.0))) * swell;
        return dome((wide - across) / max(wide, 0.05));
    }
    // A pool: the glass covers the picture, with rings spreading from the crystal and from a second place.
    float r = length(p), r2 = length(p - vec2(0.55 * sin(t * 0.31), 0.3 * cos(t * 0.23)));
    float rings = sin(r * uRings * 6.283 - t * 4.0) * exp(-r * 0.7) + 0.6 * sin(r2 * uRings * 0.7 * 6.283 - t * 3.1) * exp(-r2 * 1.5);
    rings += uTwist * uPulse * 3.0 * sin(r * uRings * 12.566 - t * 6.0) * exp(-r * 2.5);
    return 0.5 + 0.5 * clamp(rings * swell * (1.5 + wave * 4.0), -1.0, 1.0);
}

// The glass's height: one form, or two while it melts from one into the other.
float glass(vec2 p, float aspect) {
    // A drop winds everything round the crystal, most near it.
    float r = length(p), turn = uDrop * uWhirl * exp(-r * 1.6);
    float co = cos(turn), si = sin(turn);
    p = vec2(co * p.x - si * p.y, si * p.x + co * p.y);
    if (uMorph <= 0.001) return form(uFormA, p, aspect);
    if (uMorph >= 0.999) return form(uFormB, p, aspect);
    return mix(form(uFormA, p, aspect), form(uFormB, p, aspect), uMorph);
}

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here
// (as in the Ink and Drip scenes). Without this the photo was added a second time over the whole scene.
vec4 crystalOnly(vec2 uv) {
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}
void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUV - vec2(uCentreX, 0.5)) * vec2(aspect, 1.0);
    float e = 2.0 / uRes.y;
    float h = glass(p, aspect);
    vec2 slope = vec2(glass(p + vec2(e, 0.0), aspect) - glass(p - vec2(e, 0.0), aspect),
                      glass(p + vec2(0.0, e), aspect) - glass(p - vec2(0.0, e), aspect)) / (2.0 * e) * 0.08;
    slope = clamp(slope, -2.5, 2.5);
    float steep = clamp(length(slope) * 0.5, 0.0, 1.0), cover = smoothstep(0.0, 0.06, h);
    // Each colour is bent a little differently, so the rim splits into a rainbow.
    vec2 bend = slope * uBend / vec2(aspect, 1.0);
    vec3 through = vec3(texture(uPicture, vUV - bend * (1.0 - uSplit)).r,
                        texture(uPicture, vUV - bend).g,
                        texture(uPicture, vUV - bend * (1.0 + uSplit)).b);
    vec3 normal = normalize(vec3(-slope, 1.0));
    vec3 light = normalize(vec3(-0.45, 0.6, 0.66));
    through *= 1.0 + uShade * (dot(normal, light) - light.z);
    // Thick glass takes a little of the palette's colour; its steep rim is dark.
    through *= mix(vec3(1.0), mix(uColor3, uColor2, h) * 1.6, uTint * h);
    through *= 1.0 - uRim * smoothstep(0.35, 1.0, steep);
    float glint = pow(max(dot(normal, normalize(light + vec3(0.0, 0.0, 1.0))), 0.0), uShine) * steep
                + 0.6 * pow(max(dot(normal, normalize(vec3(0.5, -0.4, 0.75) + vec3(0.0, 0.0, 1.0))), 0.0), uShine * 0.5) * steep;
    // (Dec 23, 2026) What makes a bead of clear glass read on a dark picture: the shade it casts beside it, away from the
    // light; the light it gathers in a crescent inside its far rim; and a thin bright line on the rim that faces the light.
    vec2 sun = normalize(light.xy), lean = slope / max(length(slope), 1e-4);
    float thrown = smoothstep(0.0, 0.25, glass(p + sun * uShadowFar, aspect)) * (1.0 - cover) * uShadow;
    float gather = smoothstep(0.15, 0.85, dot(lean, sun)) * smoothstep(0.06, 0.35, h) * (1.0 - smoothstep(0.80, 1.0, h)) * smoothstep(0.03, 0.2, steep);
    float line = smoothstep(0.15, 0.85, -dot(lean, sun)) * smoothstep(0.0, 0.05, h) * (1.0 - smoothstep(0.06, 0.22, h));
    vec3 color = mix(texture(uPicture, vUV).rgb * uOutside * (1.0 - thrown), through, cover) * uPictureShow + vec3(glint * uGloss) * cover;
    color += (mix(vec3(1.0), uColor2, 0.45) * gather * 0.22 + mix(vec3(1.0), uColor3, 0.3) * line * 0.16) * uCaustic * cover;
    // And a broad soft sheen over the whole bead on its lit side, so its body shows, not only its outline.
    color += mix(uColor3, vec3(1.0), 0.5) * 0.05 * uCaustic * cover * h * (0.5 - 0.5 * dot(lean, sun) * min(steep * 4.0, 1.0));
    vec4 crystal = crystalOnly(vUV);
    fragColor = vec4(crystal.rgb + color * (1.0 - crystal.a), 1.0);
}`;
// scene_terrain.glsl (D20): the Sound terrain scene. The music builds a landscape over time:
const TERRAIN = HEAD + `
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform sampler2D uHistory;  // the land: a row for each moment of music, a column for each place across
uniform float uHistoryRows; // how much of the image one unit of depth takes, 0 to 1
uniform float uTerraces;    // how many steps the land is cut into (0: smooth)
uniform float uBody;        // how bright a face is in its height's colour
uniform float uHorizon;     // where the land ends, 0 (bottom) to 1 (top)
uniform float uCamera;      // the camera's height over the land
uniform float uLift;        // the tallest land's height (always under uCamera)
uniform float uRows;        // lines for each unit of depth
uniform float uScroll;      // how far the land has slid toward the viewer
uniform float uSpan;        // how wide the land is; past its edge it is mirrored
uniform float uFar;         // the depth where the lines are lost in the haze
uniform vec4 uGem;          // the crystal's place over the land: x how much it is there (0: the flat picture over the scene, as it was), y how far off it hangs (the land's own depth), z how far above the horizon its middle is (picture heights), w its radius at depth 1
uniform float uGemDrift;    // how far it drifts to either side, at depth 1
uniform float uGemGlow;     // its light on the land under it
uniform float uLineWidth;   // a line's width, in pixels
uniform float uLineLight;   // a line's brightness
uniform float uPictureShow; // how much of the picture shows between the lines
uniform float uBend;        // how far the land's height shifts the picture, in picture heights
uniform float uSky;         // the picture's brightness above the horizon
uniform float uSkySoft;     // how far out of focus it is
uniform float uHaze;        // the glow along the horizon
uniform float uBackA;       // how the picture behind moves now: 0 it slides sideways, 1 it waves, 2 it pushes in, 3 it steps in strips
uniform float uBackB;       // how it moves next
uniform float uBackMorph;   // how far from one to the other, 0 to 1
uniform float uBackSlide;   // how far it has slid sideways, in pictures (it runs on, faster with the mids)
uniform float uBackWave;    // how far it waves, in pictures (further with the bass)
uniform float uBackZoom;    // how far it is pushed in (with the bass)
uniform float uBackStrips;  // how many strips across
uniform float uBackStrip;   // how far a strip steps at a full level, in pictures
uniform vec3 uBackLevels;   // the bass, mids and treble, smoothed
uniform float uBackTime;    // a clock for the waves and the dashes
uniform float uDash;        // 0 solid lines, 1 lines broken into dashes that run along them
uniform float uSweep;       // 0 a line's colour is its height's, 1 bands of colour travel through the lines
uniform float uSide;        // how far the camera has moved sideways over the land
uniform float uShade;       // how much a face is lit and shaded by its slope
uniform float uWaveAt;      // a kick sends a wave through the land, away from the viewer: the depth it has reached
uniform float uWaveHigh;    // how high the wave lifts the land (fading as it goes)
uniform float uWaveWide;    // how deep the wave is
uniform float uQuiver;      // the treble makes the land quiver this much
uniform float uRoll;        // how far the camera leans, in radians (with the mids)
uniform vec3 uColor0;       // the palette, dark to bright
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

uniform float uStars;       // the stars' light
uniform float uSun;         // a low sun on the horizon, behind the land and to the right (0: none)
uniform float uMist;        // mist lying in the low land, thicker far off
uniform float uPeak;        // over 1: the heights stand up sharper and the low land lies flatter
uniform float uCrag;        // (Dec 30, 2026) sharp ridges and gullies cut into the high land, so it reads as mountains and not as mounds (0: none, as before)
uniform float uWater;       // land under this height is still water that mirrors the sky's glow and the sun (0: none)
uniform float uZoom;        // the lens: over 1 a long one (the land drawn larger, about the middle of the horizon), under 1 a wide one (0 counts as 1)
uniform vec2 uSunShift;     // how far the sun has moved from where it stood: x picture heights to the right, y up (far enough down and it has set)
uniform float uAurora;      // curtains of light in the sky (0: none)
uniform float uAuroraAt;    // how far their folds have travelled (it runs on, faster with the mids)
uniform float uSnow;        // snow on the heights: 0 only the very highest ground is pale, 1 a snow line under half way up
uniform float uStepMore;    // more (over 0) or less (under 0) of the land cut into terraces than is written in it
uniform float uSwell;       // how far the live music swells the land: each part of it grows with its own band
uniform vec3 uLive;         // the bass, mids and treble right now, quick to rise and slow to fall
#define SUN_X (0.42 + uSunShift.x)
vec3 sunLight() { return uColor3 * 0.55 + vec3(0.5, 0.44, 0.36); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Ridges: a pattern of sharp crests, fixed to the land (it travels with it), in two sizes.
float cragNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y); }
float landAt(vec2 xz) {
    float u = xz.x / uSpan + 0.5;
    u = 1.0 - abs(1.0 - mod(u, 2.0));                   // past an edge the land is mirrored
    vec2 land = textureLod(uHistory, vec2(u, xz.y * uHistoryRows), 0.0).rg;
    float h = min(0.45 * pow(land.r / 0.45, uPeak), 1.0);     // about the middle height: what is over it rises, what is under it sinks
    if (uCrag > 0.0) {
        float r1 = 1.0 - abs(2.0 * cragNoise(xz * vec2(2.1, 1.7)) - 1.0), r2 = 1.0 - abs(2.0 * cragNoise(xz * vec2(5.3, 4.1) + 7.1) - 1.0);
        // crests stand up, gullies cut in; the low land is left smooth, and so are the tops of the tallest walls and mesas (they keep their clean edge)
        h = clamp(h * (1.0 + uCrag * smoothstep(0.2, 0.6, h) * (1.0 - 0.85 * smoothstep(0.7, 0.92, h)) * (r1 * r1 + 0.4 * r2 * r2 - 0.55)), 0.0, 1.0);
    }
    // Cut into terraces, each with a short slope up to the next; only where the land is stepped (its second number).
    if (uTerraces > 0.5) { float s = h * uTerraces, f = fract(s); h = mix(h, (floor(s) + smoothstep(0.35, 0.65, f)) / uTerraces, clamp(land.g * (1.0 + uStepMore), 0.0, 1.0)); }
    return h;
}
// What the music adds to the land's height right now: the kick's wave and the treble's quiver.
float landLive(float across, float z) {
    float w = (z - uWaveAt) / max(uWaveWide, 0.01);
    return uWaveHigh * exp(-w * w) + uQuiver * sin(across * 31.0 + uBackTime * 7.0) * sin(z * 9.0 - uBackTime * 5.0);
}
// How much a place across the land swells with the music right now: the valley's rim with the treble, the slopes with
// the mids, the outer ranges with the bass. Quiet, the land lies lower by uSwell; loud, it stands at its height and a little over.
float swellAt(float across) {
    float f = clamp(abs(across - uSide) / (uSpan * 0.42), 0.0, 1.0);
    float level = f < 0.5 ? mix(uLive.z, uLive.y, f * 2.0) : mix(uLive.y, uLive.x, f * 2.0 - 1.0);
    return mix(1.0 - uSwell, 1.0 + 0.15 * uSwell, clamp(level, 0.0, 1.0));
}
// The picture behind moves with the music, in one of four ways; it melts from one way to the next.
vec2 backMove(float way, vec2 uv) {
    if (way < 0.5) return vec2(uBackSlide, 0.0);
    if (way < 1.5) return uBackWave * vec2(sin(uv.y * 9.0 + uBackTime * 2.0), cos(uv.x * 7.0 - uBackTime * 1.6));
    if (way < 2.5) return (uv - 0.5) * (1.0 / (1.0 + uBackZoom) - 1.0);
    // Strips, like a level meter: the bass in the middle, the treble at the sides.
    float f = abs((floor(uv.x * uBackStrips) + 0.5) / uBackStrips - 0.5) * 2.0;
    float level = f < 0.5 ? mix(uBackLevels.x, uBackLevels.y, f * 2.0) : mix(uBackLevels.y, uBackLevels.z, f * 2.0 - 1.0);
    return vec2(0.0, -uBackStrip * level);
}
vec2 backAt(vec2 uv) {
    uv += mix(backMove(uBackA, uv), backMove(uBackB, uv), uBackMorph);
    return 1.0 - abs(1.0 - mod(uv, 2.0));               // past an edge the picture is mirrored
}
uniform float uFarHills;    // how high the far hills on the horizon stand, in picture heights (0: none)
// (Dec 23, 2026) Far hills along the horizon: where the lines end the land was a flat band of haze. One smooth wavering
// outline for each of two ranges; way: which range (0 the farther, 1 the nearer).
float farHill(float across, float way) {
    float a = across * (2.2 + 1.3 * way) + 13.7 * way, i = floor(a), f = fract(a); f = f * f * (3.0 - 2.0 * f);
    float broad = mix(hash2(vec2(i, 7.0 + way)), hash2(vec2(i + 1.0, 7.0 + way)), f);
    float b = a * 3.7, j = floor(b), g = fract(b); g = g * g * (3.0 - 2.0 * g);
    float soft = broad * 0.75 + 0.25 * mix(hash2(vec2(j, 3.0 + way)), hash2(vec2(j + 1.0, 3.0 + way)), g);
    // (Dec 30, 2026) With crags the far ranges are mountains too: pointed tops in two sizes on the wavering outline.
    float c = a * 2.6, k = floor(c), t = fract(c), e = c * 2.9 + 3.3, k2 = floor(e), t2 = fract(e);
    float tops = mix(hash2(vec2(k, 11.0 + way)), hash2(vec2(k + 1.0, 11.0 + way)), t) * (1.0 - 0.6 * abs(2.0 * t - 1.0)) + 0.35 * mix(hash2(vec2(k2, 17.0 + way)), hash2(vec2(k2 + 1.0, 17.0 + way)), t2) * (1.0 - abs(2.0 * t2 - 1.0));
    return soft + min(uCrag, 1.5) * 0.45 * (tops - 0.3) * broad;
}
vec3 heightColor(float h) {
    h = clamp(h, 0.0, 1.0) * 2.0;
    return h < 1.0 ? mix(uColor1, uColor2, h) : mix(uColor2, uColor3, h - 1.0);
}

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here
// (as in the Ink and Drip scenes). Without this the photo was laid over the whole scene, through the buildings and the land.
vec4 crystalOnly(vec2 uv) {
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}
void main() {
    float aspect = uRes.x / uRes.y;
    float x = (vUV.x - 0.5) * aspect, y = vUV.y;
    // The camera leans: the land turns about the middle of the horizon.
    { float co = cos(uRoll), si = sin(uRoll), yy = y - uHorizon; y = uHorizon + x * si + yy * co; x = x * co - yy * si; }
    // The lens: a long one draws the land larger about the middle of the horizon, a wide one smaller.
    float zoom = uZoom > 0.0 ? uZoom : 1.0;
    x /= zoom; y = uHorizon + (y - uHorizon) / zoom;
    // The crystal hangs over the land ahead (Dec 28, 2026, the owner: "the more I watch the scenes the less I like the crystals
    // interaction"): it has a depth, so the ridges nearer than it pass in front of it as the land comes by, like a moon behind hills.
    vec2 gemAt = vec2(uGemDrift * sin(uBackTime * 0.07 + 2.0) / max(uGem.y, 0.1), uHorizon + uGem.z);
    float gemSize = uGem.w / max(uGem.y, 0.1) / 0.27, landZ = 1e3;
    vec2 gemUV = mix(vUV, 0.5 + (vec2(x, y) - gemAt) / max(gemSize, 1e-3) / vec2(aspect, 1.0), uGem.x);
    vec4 crystal = crystalOnly(gemUV) * step(abs(gemUV.x - 0.5), 0.5) * step(abs(gemUV.y - 0.5), 0.5);
    vec3 color;
    float d = uHorizon - y, landFound = 0.0;
    if (d <= 0.0) {
        // The sky: the picture, soft and dim, with a glow along the horizon.
        // and above it bands of thin mist, and stars.
        color = textureLod(uPicture, backAt(vUV), uSkySoft).rgb * uSky + heightColor(0.6) * uHaze * (exp(d * 14.0) + 0.35 * exp(d * 4.0) * (0.6 + 0.4 * sin(y * 55.0 + 2.0 * sin(x * 2.3 + uBackTime * 0.05))));
        vec2 s = vec2(x, y) * 110.0;
        color += uStars * step(0.988, hash2(floor(s))) * smoothstep(0.38, 0.0, length(fract(s) - 0.5)) * smoothstep(0.03, 0.3, -d);
        // The sun, low on the horizon: its disc, the glow round it and a wide soft light.
        // Curtains of light: two folds that sway, each rising from a wavering foot in fine upright rays.
        if (uAurora > 0.0) {
            for (int a = 0; a < 2; a++) {
                float fa = float(a);
                float foot = 0.04 + 0.10 * fa + 0.06 * sin(x * (1.7 + fa) + uAuroraAt * (0.6 + 0.3 * fa) + fa * 2.1) + 0.03 * sin(x * 5.3 - uAuroraAt * 1.1 + fa);
                float up = -d - foot;
                float curtain = smoothstep(0.0, 0.02, up) * exp(-up * (9.0 - 2.5 * fa));
                // (its rays are soft and uneven, and the curtain is there in some parts of the sky and not in others)
                float rays = 0.72 + 0.28 * sin(x * 33.0 + 4.0 * sin(x * 6.0 + uAuroraAt * 0.9) + fa * 1.3) * sin(x * 11.0 - uAuroraAt * 0.4 + fa);
                float there = smoothstep(-0.2, 0.6, sin(x * 1.3 + uAuroraAt * 0.3 + fa * 4.0));
                color += mix(uColor2, uColor3, 0.35 + 0.5 * fa) * uAurora * 0.42 * curtain * rays * there;
            }
        }
        float sd = length(vec2(x - SUN_X, y - uHorizon - 0.03 - uSunShift.y));
        color += sunLight() * uSun * (0.9 * smoothstep(0.036, 0.030, sd) + 0.5 * exp(-sd * 9.0) + 0.22 * exp(-sd * 2.5));
    } else {
        float w = uLineWidth / uRes.y / zoom;
        // Only the lines between these two depths can pass through this pixel or hide it.
        float zNear = (uCamera - uLift) / d, zFar = uCamera / d;
        // Far off, more lines could pass than there is time to look at: there only every 2nd,
        // 4th, 8th... line is drawn (the same lines of the land each time, so none jumps), and
        // the ones about to be left out fade first.
        float level = log2(max((zFar - zNear) * uRows / 28.0, 1.0));
        float every = exp2(floor(level)), leaving = fract(level);
        float first = ceil((zNear + uScroll) * uRows / every) * every, last = floor((zFar + uScroll) * uRows) + every;   // one line past the lowest land, so level ground at height 0 is still found
        float line = 0.0, lineH = 0.0, lineZ = zFar, bodyH = 0.0, lineK = 0.0, pY = y - 1.0, pH = 0.0, pZ = zNear, surfH = 0.0, surfZ = zFar, rise = 0.0, nearLine = 9.0, found = 0.0, rowK = 0.0, rowH = 0.0;
        for (int i = 0; i < 58; i++) {
            float k = first + float(i) * every;
            if (k > last) break;
            float z = k / uRows - uScroll;
            float h = min(landAt(vec2(x * z + uSide, k / uRows)) * swellAt(x * z + uSide) + landLive(x * z + uSide, z), 1.0);
            float yk = uHorizon - (uCamera - uLift * h) / z;
            if (yk > y + 1.5 * w) {                                          // behind a nearer ridge
                bodyH = h; lineZ = z;
                // Where between the last line and this one the pixel lies on the land: its own height and depth.
                float t = i == 0 ? 1.0 : clamp((y - pY) / max(yk - pY, 1e-5), 0.0, 1.0);
                surfH = mix(pH, h, t); surfZ = mix(pZ, z, t); rise = i == 0 ? 0.0 : (h - pH) / max(z - pZ, 1e-3); nearLine = min(y - pY, yk - y) / w; found = 1.0; rowK = k; rowH = h;
                break;
            }
            float on = 1.0 - smoothstep(0.5 * w, 1.5 * w, abs(yk - y));
            if (on > 0.0) {
                float odd = mod(k / every, 2.0);
                line = on * (1.0 - leaving * step(0.5, odd)); lineH = h; lineZ = z; lineK = k;
                surfH = h; surfZ = z; rise = i == 0 ? 0.0 : (h - pH) / max(z - pZ, 1e-3); nearLine = 0.0; found = 1.0; rowK = k; rowH = h; break;
            }
            pY = yk; pH = h; pZ = z;
        }
        // Far lines lie closer than a pixel: they fade into an even glow, and all are lost in the haze.
        float gap = uCamera / (lineZ * lineZ) / uRows * every / w;          // the space between lines here, in line widths
        float clear = 1.0 - smoothstep(uFar * 0.45, uFar, lineZ);
        float fine = smoothstep(0.6, 2.0, gap);
        // The land's body, solid: lit by a low sun behind and to the right, so the tops and far slopes catch the light and
        // the faces turned to the viewer lie in shade; layered like rock; pale on the heights; lost in haze far off.
        // (the swell is taken back out of the height a face is coloured by: the music moves the land and does not light it)
        float across = x * surfZ + uSide, swell = swellAt(across), tintH = min(surfH / swell, 1.0);
        float dhdx = (landAt(vec2(across + 0.07, rowK / uRows)) * swell - rowH) / 0.07 * uLift * uShade, dhdz = rise * uLift * uShade;
        vec3 n = normalize(vec3(-dhdx, 1.0, -dhdz));
        float sun = max(dot(n, normalize(vec3(0.45 + 1.07 * uSunShift.x, 0.40, 0.80))), 0.0), rim = pow(clamp(1.0 - n.y, 0.0, 1.0), 2.0) * step(dhdz, 0.0);
        float strata = 0.86 + 0.14 * step(0.5, fract(tintH * 34.0 + 0.4 * sin(across * 3.1) + 0.3 * sin(rowK * 0.21)));
        float snowLine = 0.8 - 0.45 * uSnow;                                 // pale only on the very highest ground; with snow, from lower down and whiter
        vec3 rock = mix(heightColor(tintH), mix(uColor3 * 1.15, vec3(0.92, 0.95, 1.0), min(0.6 * uSnow + 0.45 * min(uCrag, 1.0) * step(0.001, uSnow), 1.0)), (0.7 + 0.25 * uSnow) * smoothstep(snowLine, snowLine + 0.2, tintH) * n.y * n.y);
        vec3 solid = (mix(uColor0, uColor1, 0.6) * 0.13 + rock * (1.0 * sun * sun * 2.3 + 0.6 * rim) * (0.45 + 0.6 * tintH)) * strata;
        solid = 1.0 - exp(-solid * 1.25);                                    // a soft shoulder, so no sunlit face burns out to white
        // The sunlit faces take the sun's colour; mist lies in the low land; the lowest land is still water.
        solid *= mix(vec3(1.0), sunLight() * 1.25, min(uSun, 1.0) * 0.7 * sun);
        solid = mix(solid, heightColor(0.6) * uHaze * 1.7 + sunLight() * 0.04 * uSun, uMist * exp(-tintH * 6.0) * (1.0 - exp(-surfZ * 0.35)));
        float wet = uWater > 0.0 ? 1.0 - smoothstep(uWater * 0.6, uWater, tintH) : 0.0;
        float ripple = 0.5 + 0.5 * sin(surfZ * 90.0 - uBackTime * 1.5 + 2.0 * sin(across * 23.0));
        vec3 water = mix(uColor0, uColor1, 0.5) * 0.2 + heightColor(0.6) * uHaze * (0.7 + 0.3 * ripple) + sunLight() * uSun * 0.8 * exp(-abs(x - SUN_X) * 7.0) * pow(ripple, 5.0);
        solid = mix(solid, water, wet);
        line *= 1.0 - 0.85 * wet;
        solid = mix(heightColor(0.6) * uHaze * 0.9, solid, exp(-surfZ * 0.24)) * found;
        vec3 between = (textureLod(uPicture, backAt(vUV) + vec2(0.0, bodyH * uBend), 1.0).rgb * uPictureShow) * (0.35 + 0.65 * clear) + solid * uBody;
        // The line may be broken into dashes that run along it, and bands of colour may travel through the lines.
        line *= mix(1.0, smoothstep(0.3, 0.6, 0.5 + 0.5 * sin((x * lineZ + uSide) * 46.0 + lineK * 1.7 + uBackTime * 3.0)), uDash);
        lineH = mix(min(lineH / swell, 1.0), 0.5 + 0.5 * sin(lineK * 0.3 - uBackTime * 1.5), uSweep);
        color = between + heightColor(lineH) * line * uLineLight * clear * fine
              + heightColor(0.5) * uLineLight * 0.35 * clear * (1.0 - fine)
              + heightColor(0.6) * uHaze * exp(-d * 14.0)
              + sunLight() * uSun * 0.3 * exp(-d * 10.0) * exp(-abs(x - SUN_X) * 2.5)
              + (uColor2 * 0.6 + uColor3 * 0.4) * uGemGlow * uGem.x * exp(-d * 7.0) * exp(-abs(x - gemAt.x) * 5.0);      // the crystal's light on the land under it
        // (how much of this pixel is land near enough to show its lines; far land is only haze, and the far hills stand in it)
        landFound = found * (1.0 - smoothstep(uFar * 0.55, uFar * 0.95, surfZ));
        landZ = found > 0.5 ? surfZ : 1e3;
    }
    if (uFarHills > 0.0) {
        // The two ranges, the farther one paler: each a dark shape against the glow, with light along its top. Land that
        // is drawn (near enough for its lines) stands in front of them.
        float open = 1.0 - landFound;
        for (int r = 0; r < 3; r++) {
            float way = float(r), top = uHorizon + uFarHills * (farHill(x + uSide * (0.02 + 0.03 * way), way) * (1.0 - 0.3 * way) - 0.55 * way);
            float under = smoothstep(0.0, 2.5 / uRes.y, top - y);
            vec3 hill = mix(heightColor(0.6) * uHaze * 1.3, mix(uColor0, uColor1, 0.5) * 0.22, 0.4 + 0.25 * way);
            hill += heightColor(0.75) * uHaze * 0.9 * exp(-(top - y) * 90.0);
            hill = mix(hill, vec3(0.62, 0.68, 0.78) * (0.25 + 0.5 * uHaze), min(uCrag, 1.0) * uSnow * 0.7 * smoothstep(uHorizon + uFarHills * 0.45, uHorizon + uFarHills * 0.8, y) * (1.0 - 0.4 * way));   // snow on the far tops
            color = mix(color, hill, under * open);
        }
    }
    crystal *= mix(1.0, step(uGem.y, landZ), uGem.x);          // land nearer than the crystal stands in front of it
    fragColor = vec4(crystal.rgb + color * (1.0 - crystal.a), 1.0);
}`;
// scene_vortex.glsl (D24): the Twin vortex scene. Two rings of glowing particles circle the
const VORTEX = HEAD + `
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform float uTime;
uniform float uSpin;        // how far the rings have turned, in turns: it steps on each beat
uniform float uWiden;       // the bass, smoothed, 0 to 1
uniform float uTreble;
uniform float uDrop;        // a drop, fading from 1 to 0
uniform float uRadius;      // a ring's radius, in picture heights
uniform float uReach;       // (Dec 30, 2026) the figure's size against its own: under 1 while a build pulls it in round the crystal, over 1 as the drop throws it out
uniform float uBassWiden;   // how much wider at full bass (0.3: nearly a third)
uniform float uThick;       // how thick a ring is, as a share of its radius
uniform float uTilt;        // how far each ring leans from face-on, radians (the two lean opposite ways)
uniform float uCross;       // how far each is turned in the picture, radians (opposite ways)
uniform float uLayers;      // rows of particles in a ring's thickness, at most 8
uniform float uCount;       // particles round the innermost row
uniform float uSize;        // a particle's size, in picture heights
uniform float uStreak;      // how much longer than wide a particle is, along its path
uniform float uLight;       // a particle's brightness
uniform float uTremble;     // how far the treble shakes a particle, as a share of the ring's thickness
uniform float uPictureShow; // the picture's brightness behind
uniform float uPictureSoft; // how far out of focus it is
uniform float uPool;        // how much a bright picture is shaded round the crystal, so the vortex shows on it (0: not at all)
uniform float uPoolReach;   // how far out that shade reaches, in picture heights
uniform vec2 uFigFrom;     // the figure each set leaves: 0 rings, 1 funnels, 2 orbits, 3 disc, 4 columns, 5 spindle, 6 halo, 7 flower
uniform vec2 uFigTo;       // the figure each set takes
uniform vec2 uMorph;       // how far each set is from one to the other, 0 to 1
uniform vec2 uSpin2;       // how far each set has turned, in turns
uniform float uBreath;     // how deep the ripple through the rows is, as a share of a row's radius
uniform float uSway;       // how far the whole figure has turned in the picture, radians
uniform float uRush;       // how fast the particles are stepping just now, 0 to 1
uniform float uRushStreak; // how many times longer a particle is at full rush
uniform float uTwist;      // how far the picture is wound at the crystal, radians (either way)
uniform float uTwistReach; // how far out the winding reaches, in picture heights
uniform float uTrail;      // the thin line of light each row of particles runs along
uniform float uHalo;       // the soft glow round each particle, and how much brighter the few large ones are
uniform float uCentreX;     // where the crystal is across the picture, 0 to 1
uniform float uDust;        // a wide disc of fine dust in two spiral arms, turning with the beat, the inner dust faster (0: none)
uniform float uCore;        // the soft light at the middle, behind the crystal
uniform float uBand;        // the soft band of light each row of particles lies in
uniform float uClear;       // the space kept clear round the crystal, in picture heights: no row of particles runs through it (0: as before)
uniform float uBothSides;   // 1: in the tall figures (funnels, columns, spindle) a set's rows go above and below the crystal in turn; 0: one set up, the other down
uniform float uGlass;       // how much of the vortex's light the crystal holds (0: none)
uniform float uGlassLens;   // how much smaller the picture of the vortex inside the crystal is
uniform float uFace;        // how much fainter the near half of a ring is where it crosses the crystal's face (0: as bright as anywhere)
uniform vec2 uWind2;       // a kick winds each set round the crystal like a spring and lets it go: how far just now, in turns (the inner rows most)
uniform float uCam;        // how close the camera is: 1 as before, more is closer (it comes in as the music fills, and a little on each kick)
uniform vec2 uDropMove;     // a drop: x how far the figure is pulled in through the crystal (0.92 until Dec 28, 2026), y how far it is blown open instead
uniform vec4 uGems;         // the shaped particles (Dec 29, 2026): x the share of the particles that are shaped (0: all dots, as before), y their size, in dots' sizes, z their light, w how fast they tumble, turns a second
uniform vec2 uGemFrom;      // the shape each set's particles leave: 1 a sparkle, 2 a ring, 3 a shard of crystal, 4 a hexagon, 5 a comet, 6 a crescent (0: a dot)
uniform vec2 uGemTo;        // the shape they take (as far as uMorph has come)
uniform vec2 uGemDir;       // which way each set is turning just now, -1 to 1: a comet's tail trails behind it
uniform vec4 uView;         // the camera's place (Dec 29, 2026): x how far above the figure it is (0: as before, 1: straight down on it), y how edge-on the figure is seen (1: as before, less: more from the side), z how much of its height shows (1: as before), w the camera's roll, radians
uniform vec3 uColor1;       // the palette
uniform vec3 uColor2;
uniform vec3 uColor3;

const float TAU = 6.2831853;
vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }

// Where one row of particles sits in a figure. f: the row, 0 (innermost) to 1; way: +1 or -1, which set.
// x: its radius, as a share of uRadius; y: how face-on its circle is (1 a circle, near 0 edge-on);
// z: how far it is turned in the picture, radians; w: how far above the crystal, as a share of uRadius.
vec4 figure(float fig, float f, float way) {
    if (fig < 0.5) return vec4(1.0 + uThick * (2.0 * f - 1.0), max(cos(uTilt), 0.15), way * uCross, 0.0);   // two tilted rings
    if (fig < 1.5) return vec4(0.3 + 1.0 * f, 0.24, way * 0.1, way * (0.08 + 0.8 * f));                      // two funnels
    if (fig < 2.5) return vec4(1.12, 0.3, way * (0.2 + 1.37 * f), 0.0);                                     // a cage of orbits
    if (fig < 3.5) return vec4(0.42 + 1.5 * f + 0.1 * step(way, 0.0), 0.8, way * 0.08, 0.0);                // one wide disc
    if (fig < 4.5) return vec4(0.5 + 0.12 * sin(f * 6.283), 0.2, way * 0.05, way * (0.1 + 1.15 * f));       // two columns
    if (fig < 5.5) return vec4(1.35 - 1.05 * f, 0.24, way * 0.1, way * (0.06 + 0.9 * f));                   // a spindle: wide at the crystal
    if (fig < 6.5) return way > 0.0 ? vec4(1.25 + 0.3 * f, 0.92, 0.0, 0.0) : vec4(0.5 + 0.25 * f, 0.14, 0.5, 0.0);   // a halo round a tight ring
    return vec4(0.75 + 0.55 * f, 0.72, way * 0.3, 0.0);                                                    // a flower
}
// How a figure's rows wave in and out round their circle: x how many times, y how far (a share of the radius).
vec2 petals(float fig) {
    if (fig > 6.5) return vec2(5.0, 0.28);
    if (fig > 2.5 && fig < 3.5) return vec2(2.0, 0.14);
    if (fig > 5.5) return vec2(3.0, 0.06);
    return vec2(0.0, 0.0);
}

// A shaped particle (Dec 29, 2026; the owner: "particle vortex needs more interesting particle shapes"). u: the place, in the
// particle's own sizes, turned with its tumble; c: the same place along its path (x ahead, y across), for the comet. Every
// shape lies within two sizes of its middle.
float gem(float kind, vec2 u, vec2 c) {
    vec2 a = abs(u); float r = length(u);
    if (kind < 0.5) return exp(-r * r * 2.0);                                                         // a dot
    if (kind < 1.5) return exp(-r * r * 3.0) + 0.9 * exp(-r * 1.6) / (1.0 + 60.0 * a.x * a.y);        // a four-point sparkle
    if (kind < 2.5) { float d = (r - 1.1) / 0.2; return exp(-d * d) + 0.35 * exp(-r * r * 8.0); }     // a ring with a point in it
    if (kind < 3.5) {                                                                                  // a shard of crystal: a long diamond, each of its faces lit its own way
        float d = a.x / 0.75 + a.y / 1.5 - 1.0;
        return smoothstep(0.1, -0.05, d) * (0.3 + 0.35 * step(0.0, u.x) + 0.35 * step(0.0, u.x * u.y)) + 0.7 * exp(-d * d * 90.0);
    }
    if (kind < 4.5) { float d = max(a.x * 0.866 + a.y * 0.5, a.y) - 1.1; return exp(-d * d * 45.0) + 0.18 * smoothstep(0.05, -0.1, d); }   // a hexagon, drawn in line
    // A comet, its tail behind it. (The tail's numbers are only worked out behind the head: ahead of it they ran past what a
    // number can hold, and nothing times that is not nothing but a hole, which showed as black wedges. Dec 30, 2026.)
    if (kind < 5.5) { float rc = length(c), tail = min(c.x, 0.0); return exp(-rc * rc * 2.2) + 0.75 * step(c.x, 0.0) * exp(tail * 1.5) * exp(-c.y * c.y * (3.0 - 1.2 * tail)); }
    return smoothstep(0.08, -0.08, r - 1.15) * smoothstep(-0.08, 0.08, length(u - vec2(0.55, 0.0)) - 1.0);                                // a crescent
}

// One set's light at a place p (picture heights from the crystal). gemSet: its particles' shapes (x the one they leave, y the
// one they take) and z which way it is turning. way: +1 or -1, which way it
// leans and turns. front: the light of its near half; back: of its far half.
void ring(vec2 p, float way, float figFrom, float figTo, float morph, float spin, float wind, vec3 tintA, vec3 tintB, vec3 gemSet, out vec3 front, out vec3 back) {
    front = vec3(0.0); back = vec3(0.0);
    // A drop pulls the figure in through the crystal and lets it out again.
    float radius = uRadius * (1.0 + uBassWiden * uWiden) * (1.0 + (uDropMove.y - uDropMove.x) * sin(uDrop * 3.14159)) * uReach;
    float jitter = max(radius * uThick * 0.14, 0.004);
    float streak = uStreak * (1.0 + (uRushStreak - 1.0) * uRush);
    int layers = int(clamp(uLayers, 1.0, 8.0) + 0.5);
    for (int l = 0; l < 8; l++) {
        if (l >= layers) break;
        float fl = float(l), f = (fl + 0.5) / float(layers);
        vec4 g = mix(figure(figFrom, f, way), figure(figTo, f, way), morph);
        // (Dec 28, 2026; the owner: "it doesn't work well with the crystal") One set's tall figure hung under the crystal like
        // a string: its rows now go above and below in turn, so the crystal sits in the middle of it.
        if (uBothSides > 0.5 && mod(fl, 2.0) > 0.5) g.w = -g.w;
        g.y *= 0.85 + 0.25 * sin(uSway * 0.7 + f * 2.0);                // each row's lean rocks a little
        // The camera's place: from above the rows open into circles; from the side the open ones close up (a row that is already
        // nearly a line is left as it is, or it would be a white streak across the crystal).
        g.y = mix(g.y * mix(1.0, uView.y, smoothstep(0.15, 0.5, g.y)), 1.0, uView.x); g.w *= uView.z;
        // Into this row's own plane: lifted, turned in the picture, then its lean undone.
        vec2 d = p - vec2(0.0, g.w * radius);
        float co = cos(g.z + uSway), si = sin(g.z + uSway);
        vec2 q = vec2(co * d.x + si * d.y, -si * d.x + co * d.y);
        q.y /= g.y;
        float r = length(q), a = atan(q.y, q.x);
        // The row waves in and out round its circle (petals), and a ripple runs through the rows.
        vec2 pa = petals(figFrom), pb = petals(figTo);
        float turnedBy = (spin + wind) * TAU * 0.5;
        float waveIn = mix(pa.y * sin(pa.x * (a - turnedBy)), pb.y * sin(pb.x * (a - turnedBy)), morph);
        float rl = radius * g.x * (1.0 + waveIn + uBreath * sin(f * 6.283 - spin * TAU * 2.0));
        // Nothing runs through the crystal: a row that would pass inside the space kept clear round it goes round it instead.
        float lift = g.w * radius;
        rl = sqrt(rl * rl + max(uClear * uClear - lift * lift, 0.0));
        // (A shaped particle faces the camera, so on a row seen edge-on it reaches further across the row than a dot does.)
        if (abs(r - rl) > max(jitter + uSize * 6.0 * streak, uGems.x > 0.0 ? uSize * uGems.y * 2.6 / g.y : 0.0)) continue;
        float depth = -q.y / max(r, 1e-4);                              // 1 nearest, -1 farthest
        float near = smoothstep(-0.12, 0.12, depth);
        float count = floor(uCount * (0.7 + 0.6 * f) + 0.5);
        // Each row turns at its own pace, the outer ones slower, all with the beat.
        float turned = a / TAU - spin * (1.0 - 0.35 * f) - wind * (1.0 - 0.8 * f) + fl * 0.37;
        float cell = floor(turned * count);
        // (Dec 23, 2026) Each row runs along a thin line of light, brighter and fainter round its circle, so the figure
        // reads as rings of light with sparks on them and not as loose dust.
        float thin = uSize * 1.1, off = r - rl;
        vec3 path = mix(tintA, tintB, f) * exp(-off * off / (thin * thin)) * (0.3 + 0.7 * (0.5 + 0.5 * sin(turned * TAU * 3.0 + fl * 1.7))) * uTrail * mix(0.6, 1.2, depth * 0.5 + 0.5);
        path += mix(tintA, tintB, f) * exp(-off * off / (thin * thin * 60.0)) * 0.12 * uBand * mix(0.5, 1.0, depth * 0.5 + 0.5);
        front += path * near; back += path * (1.0 - near) * 0.7;
        for (int n = -1; n <= 1; n++) {
            float c = cell + float(n);
            vec2 h = hash2(vec2(mod(c, count), fl + 17.0 * (way + 2.0)));
            float at = (c + 0.2 + 0.6 * h.x) / count;
            float shake = uTremble * uTreble * sin(uTime * (9.0 + 7.0 * h.y) + h.x * 40.0);
            float pr = rl + jitter * (2.0 * h.y - 1.0 + shake);
            // The particle, in the row's plane: along its path and across it.
            float along = (turned - at) * TAU * pr, across = r - pr;
            float size = uSize * (0.6 + 0.8 * h.y) * mix(0.75, 1.3, depth * 0.5 + 0.5);     // nearer particles are larger
            // A longer streak is dimmer by as much, so a particle's light is the same stepping or still.
            float glow = exp(-(along * along / (streak * streak) + across * across) / (size * size)) * uStreak / streak;
            // One particle in seven is a large bright one; each has a soft glow round it.
            float hero = smoothstep(0.84, 0.92, fract(h.x * 7.3 + h.y * 3.1));
            glow = glow * (1.0 + 1.5 * hero * uHalo) + exp(-(along * along / (streak * streak) + across * across) / (size * size * 12.0)) * uStreak / streak * 0.10 * (1.0 + 3.0 * hero) * uHalo;
            // (Dec 29, 2026) Some of the particles are small shaped things and not dots. Each faces the camera, is larger than a
            // dot, and tumbles at its own pace; where its path runs straight toward the camera it is a dot again.
            if (uGems.x > 0.0 && fract(h.y * 11.3 + h.x * 5.7) < uGems.x) {
                float ap = a - (turned - at) * TAU;                                        // where the particle is round its row
                vec2 middle = pr * vec2(cos(ap), sin(ap)), sd = vec2(q.x - middle.x, (q.y - middle.y) * g.y);   // from it to here, as the camera sees it
                vec2 tangent = vec2(-sin(ap), cos(ap) * g.y); float tl = length(tangent);
                float gs = max(min(uSize * uGems.y * (0.75 + 0.5 * h.x) * mix(0.8, 1.2, 0.5 - 0.5 * sin(ap)), pr * TAU / count * 0.45), 1e-4);
                float tumble = h.x * TAU + uTime * uGems.w * TAU * (0.5 + h.y) * (h.x > 0.5 ? 1.0 : -1.0), cs = cos(tumble), sn = sin(tumble);
                vec2 u = vec2(cs * sd.x + sn * sd.y, -sn * sd.x + cs * sd.y) / gs;
                vec2 t = tangent / max(tl, 1e-3) * (gemSet.z < 0.0 ? -1.0 : 1.0);
                vec2 c2 = vec2(dot(sd, t), sd.x * t.y - sd.y * t.x) / gs;
                u = clamp(u, -40.0, 40.0); c2 = clamp(c2, -40.0, 40.0);                    // far from the particle every shape is nothing; keep the numbers small there
                float shape = mix(gem(gemSet.x, u, c2), gem(gemSet.y, u, c2), morph) * smoothstep(1.2, 0.9, abs(turned - at) * count);
                glow = mix(glow, shape * uGems.z * (1.0 + 0.8 * hero), smoothstep(0.2, 0.45, tl));
            }
            vec3 tint = mix(mix(tintA, tintB, h.x), vec3(1.0), 0.35 * hero);
            front += tint * glow * near;
            back += tint * glow * (1.0 - near) * 0.7;
        }
    }
}

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here
// (as in the Ink and Drip scenes). Without this the photo was added a second time over the whole scene.
vec4 crystalOnly(vec2 uv) {
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}
void main() {
    float aspect = uRes.x / uRes.y;
    float cam = max(uCam, 0.5);
    vec2 p = (vUV - vec2(uCentreX, 0.5)) * vec2(aspect, 1.0) / cam;        // the camera: the vortex, the crystal and the picture behind, all as one
    { float cr = cos(uView.w), sr = sin(uView.w); p = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y); }      // its roll: the vortex and the picture turn, the crystal stays upright
    vec3 frontA, backA, frontB, backB;
    ring(p, 1.0, uFigFrom.x, uFigTo.x, uMorph.x, uSpin2.x, uWind2.x, uColor2, uColor3, vec3(uGemFrom.x, uGemTo.x, uGemDir.x), frontA, backA);
    ring(p, -1.0, uFigFrom.y, uFigTo.y, uMorph.y, uSpin2.y, uWind2.y, uColor3, uColor1 * 0.5 + uColor2 * 0.5, vec3(uGemFrom.y, uGemTo.y, uGemDir.y), frontB, backB);
    // The picture behind, wound into a whirlpool round the crystal: most at the crystal, none far out.
    float wind = uTwist / (1.0 + dot(p, p) / max(uTwistReach * uTwistReach, 1e-4));
    vec2 w = vec2(cos(wind) * p.x - sin(wind) * p.y, sin(wind) * p.x + cos(wind) * p.y);
    vec2 at = vec2(uCentreX, 0.5) + w / vec2(aspect, 1.0);
    at = 1.0 - abs(1.0 - mod(at, 2.0));        // past its edge the picture comes back mirrored (the camera can stand further off now)
    // Where the picture is bright it is shaded softly round the crystal, so the lines of the vortex show on any picture; a dark picture is left alone.
    float bright = smoothstep(0.15, 0.55, dot(textureLod(uPicture, at, 5.0).rgb, vec3(0.2126, 0.7152, 0.0722)));
    float shade = 1.0 - uPool * bright * exp(-dot(p, p) / max(uPoolReach * uPoolReach, 1e-4));
    vec3 color = textureLod(uPicture, at, uPictureSoft).rgb * uPictureShow * shade + (backA + backB) * uLight;
    // The dust: a wide tilted disc of fine points in rings, each ring turning at its own pace and the inner ones faster,
    // gathered into two spiral arms; and a soft light at the middle. All of it lies behind the crystal.
    {
        float co = cos(uSway * 0.3), si = sin(uSway * 0.3);
        vec2 dp = vec2(co * p.x + si * p.y, (-si * p.x + co * p.y) / mix(0.5 * uView.y, 1.0, uView.x));
        float rr = length(dp) * (1.0 + 2.0 * uDropMove.x / 0.92 * sin(uDrop * 3.14159)) / (1.0 + uDropMove.y * sin(uDrop * 3.14159)), aa = atan(dp.y, dp.x) / TAU;
        float ringAt = floor(rr * 46.0), rh = fract(sin(ringAt * 12.9898) * 43758.5453);
        float count = floor(ringAt * 5.0 + 9.0), turn = aa + uSpin * (0.5 + 0.5 * rh) / (0.6 + (ringAt + 0.5) / 46.0 * 2.5);
        float cell = floor(turn * count);
        vec2 h = hash2(vec2(mod(cell, count), ringAt + 3.0));
        vec2 away = vec2((fract(turn * count) - 0.2 - 0.6 * h.x) / count * TAU * rr, rr - (ringAt + 0.15 + 0.7 * h.y) / 46.0);
        float arms = pow(0.5 + 0.5 * sin((aa + 0.5 * log(rr + 0.03) - uSpin * 0.2) * TAU * 2.0), 2.0);
        float reach = smoothstep(0.12, 0.3, rr) * exp(-rr * 2.4);
        float keep = fract(h.x * 13.7 + h.y * 5.3);                 // most places are empty; the arms hold more
        float mote = exp(-dot(away, away) / (uSize * uSize * (0.08 + 0.7 * keep * keep))) * step(0.8, keep + arms * 0.5) * (0.4 + 1.2 * fract(keep * 7.1));
        vec3 tint = mix(uColor2, uColor3, h.y);
        color += uDust * reach * (tint * mote * 1.6 + mix(uColor1, uColor2, 0.5) * arms * 0.10);
        color += uCore * mix(uColor2, uColor3, 0.5) * exp(-dot(p, p) / 0.05);
    }
    vec4 crystal = crystalOnly(vec2(uCentreX, 0.5) + (vUV - vec2(uCentreX, 0.5)) / cam);
    // The crystal holds the vortex's light, as a glass ball holds a small upside-down picture of what is round it: the
    // rings show inside it, turned over and smaller, and its own facets break them up. (Worked out only where the crystal is.)
    vec3 glass = vec3(0.0);
    if (uGlass > 0.0 && crystal.a > 0.02) {
        vec3 fa, ba, fb, bb; vec2 inside = -p * uGlassLens;
        ring(inside, 1.0, uFigFrom.x, uFigTo.x, uMorph.x, uSpin2.x, uWind2.x, uColor2, uColor3, vec3(uGemFrom.x, uGemTo.x, uGemDir.x), fa, ba);
        ring(inside, -1.0, uFigFrom.y, uFigTo.y, uMorph.y, uSpin2.y, uWind2.y, uColor3, uColor1 * 0.5 + uColor2 * 0.5, vec3(uGemFrom.y, uGemTo.y, uGemDir.y), fb, bb);
        float facet = dot(crystal.rgb, vec3(0.2126, 0.7152, 0.0722));
        glass = (fa + fb + (ba + bb) / 0.7) * uLight * uGlass * crystal.a * (0.3 + 1.7 * facet);
    }
    color = crystal.rgb + glass + color * (1.0 - crystal.a);
    fragColor = vec4(color + (frontA + frontB) * uLight * (1.0 - uFace * crystal.a), 1.0);
}`;
// The Ink scene's fluid and its picture (shaders/ink_sim.glsl, shaders/scene_ink.glsl, word for word).
const INK_SIM = HEAD + `
// STAGE: the app builds one small program for each stage (Dec 28, 2026), and with the stage a plain number the rest of
// this file is left out of it. With the stage a uniform, a laptop chip did every stage's work in each of the 23 drawings
// a frame (the 18 small pressure drawings alone took 28 ms on an Intel UHD 770). The picture is the same either way.
#ifndef STAGE
uniform float uStage;
#endif
uniform float uAspect;          // the picture's width over its height
uniform float uDt;
uniform float uTime;
uniform vec2 uTexel;            // one pixel of the texture being read
uniform sampler2D uFlowIn;      // the flow, in picture heights a second
uniform sampler2D uInkIn;       // the inks: R, G, B how much of each; A: soap
uniform sampler2D uPress;
uniform sampler2D uDiv;
uniform sampler2D uPathIn;
uniform sampler2D uNoise;
uniform vec4 uDrop0;            // x, y in picture heights, its reach, its strength now
uniform vec4 uDrop1;
uniform vec4 uDrop2;
uniform vec4 uDrop3;
uniform vec4 uDrop4;
uniform vec4 uDrop5;
uniform vec3 uKindA;            // which ink each is: 0, 1, 2; 3: clear oil, which carries none
uniform vec3 uKindB;
uniform vec3 uFormA;            // what each does: 0 a drop, 1 a splatter of droplets, 2 a brush stroke, 3 a pool with lobes, 4 a ring, 5 a comb's
                                // parallel lines, 6 a burst of spikes, 7 a string of beads, 8 a spiral; its fraction makes each one differ
uniform vec3 uFormB;
uniform vec3 uLoadA;            // how much pigment is in it: 1 thick, 0.4 a thin wash
uniform vec3 uLoadB;
uniform float uDrag;            // how fast the flow dies away, per second
uniform float uStir;            // the slow currents that keep it moving
uniform vec3 uMove;             // how it moves: one way, the next, and how far it has gone over to that
uniform float uEye;             // the whirl the crystal sits in the eye of: how hard, and which way round
uniform vec4 uBeatRing;        // the last beat's ring, running outward from the crystal: how far it has come, how hard it shoves; and the one before
uniform vec4 uTwirl;            // the beat's own eddy: x, y, how wide, how hard (and which way)
uniform float uMoveAt;          // how far that movement has come, moved on by the music
uniform float uCurl;            // how strongly small eddies are kept alive
uniform float uSoap;            // how hard soap pulls the ink outward
uniform float uWell;            // how hard new ink pushes
uniform float uSpin;            // the crystal's turning, which stirs the ink round it
uniform float uMiddle;          // where the crystal is, across the picture
uniform float uSharp;           // how sharply inks keep their edges
uniform float uFade;            // how fast ink fades, per second
uniform float uFresh;           // 1: start again from a first pouring
uniform vec2 uLetGo;            // 1 for the layer of paths that starts again now

float hash1(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
// Noise that repeats every n cells.
float tiled(vec2 u, float n, float seed) {
    vec2 g = u * n, i = floor(g), f = g - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    #define H(X, Y) hash1(mod(i + vec2(X, Y), n) + seed * 17.31)
    return mix(mix(H(0, 0), H(1, 0), f.x), mix(H(0, 1), H(1, 1), f.x), f.y);
}
float cloudy(vec2 u, float n, float seed) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * tiled(u, n, seed + float(i)); n *= 2.0; a *= 0.5; } return s / 0.984; }

vec4 dropAt(int i) { return i == 0 ? uDrop0 : i == 1 ? uDrop1 : i == 2 ? uDrop2 : i == 3 ? uDrop3 : i == 4 ? uDrop4 : uDrop5; }
float pick(vec3 a, vec3 b, int i) { return i == 0 ? a.x : i == 1 ? a.y : i == 2 ? a.z : i == 3 ? b.x : i == 4 ? b.y : b.z; }
float kindOf(int i) { return pick(uKindA, uKindB, i); }
float formOf(int i) { return pick(uFormA, uFormB, i); }
vec2 flowAt(vec2 uv) { return texture(uFlowIn, uv).xy / vec2(uAspect, 1.0); }
// Where the liquid now at uv was one step ago.
vec2 before(vec2 uv) { return uv - uDt * flowAt(uv - 0.5 * uDt * flowAt(uv)); }

// A smooth reading that keeps edges crisp (Catmull-Rom), in five looks.
vec4 crisp(sampler2D t, vec2 uv) {
    vec2 s = uv / uTexel, c = floor(s - 0.5) + 0.5, f = s - c;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w = w1 + w2, a = (c - 1.0) * uTexel, b = (c + w2 / w) * uTexel, d = (c + 2.0) * uTexel;
    vec4 r = textureLod(t, vec2(b.x, a.y), 0.0) * w.x * w0.y + textureLod(t, vec2(a.x, b.y), 0.0) * w0.x * w.y + textureLod(t, b, 0.0) * w.x * w.y
           + textureLod(t, vec2(d.x, b.y), 0.0) * w3.x * w.y + textureLod(t, vec2(b.x, d.y), 0.0) * w.x * w3.y;
    return r / (w.x * w0.y + w0.x * w.y + w.x * w.y + w3.x * w.y + w.x * w3.y);
}

// How much of a drop is at p: round, with an uneven edge that differs for each.
float wellAt(vec2 p, vec4 d, float form) {
    vec2 q = p - d.xy;
    float what = floor(form), seed = fract(form) * 40.0;
    if (what == 1.0) {
        // Flicked off a brush: many droplets, most tiny, thinning out from the middle.
        vec2 g = q / max(d.z * 0.42, 1e-4) + seed, c = floor(g), h = vec2(hash1(c + 3.1), hash1(c + 17.7));
        float big = 0.07 + 0.36 * pow(hash1(c + 41.3), 3.0), far = length((c + 0.5 - seed) * 0.42);
        return smoothstep(big, big * 0.6, length(g - c - mix(vec2(big), vec2(1.0 - big), h))) * step(hash1(c + 71.9), 1.1 * exp(-far * far * 0.22)) * d.w;
    }
    float ca = cos(seed * 5.7), sa = sin(seed * 5.7); vec2 l = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y) / max(d.z, 1e-4);      // its own way round, in its own sizes
    float grain0 = texture(uNoise, q * 2.1 + seed * 0.23).r - 0.5;
    if (what == 4.0) {
        // A ring, as a wet drop leaves when it dries: thicker on one side.
        float r = length(l * vec2(1.0, 0.82 + 0.3 * fract(seed))) * (1.0 + 0.5 * grain0), w = 0.10 + 0.16 * (0.5 + 0.5 * sin(atan(l.y, l.x) + seed));
        return exp(-pow((r - 1.25) / w, 2.0)) * d.w;
    }
    if (what == 5.0) {
        // A comb drawn through: parallel lines, each ending raggedly.
        l.y += 0.55 * grain0 + 0.16 * sin(l.x * 1.7 + seed); float n = 1.7 + mod(seed, 1.6), i = floor(l.y * n), end = 0.8 + 1.8 * hash1(vec2(i, seed));
        return smoothstep(0.46, 0.06, abs(fract(l.y * n) - 0.5) + 0.22 * hash1(vec2(i, seed + 2.0))) * smoothstep(end, end * 0.6, abs(l.x)) * smoothstep(1.6, 1.3, abs(l.y)) * d.w;
    }
    if (what == 6.0) {
        // A burst: blown outward with a straw, in spikes of every length.
        float n = 9.0 + floor(mod(seed, 8.0)), a = (atan(l.y, l.x) / 6.2831853 + 0.5 + 0.05 * grain0) * n, i = floor(a), r = length(l);
        float reach = 0.45 + 2.3 * pow(hash1(vec2(i, seed)), 2.0), x = abs(fract(a) - 0.5) * 2.0;
        return max(smoothstep(0.60, 0.35, r * (1.0 + grain0)), smoothstep(0.75 * (1.0 - r / reach), 0.35 * (1.0 - r / reach) - 0.02, x) * step(r, reach)) * d.w;
    }
    if (what == 8.0) {
        // A spiral, poured in one turn after another.
        float r = length(l) * (1.0 + 0.35 * grain0), a = atan(l.y, l.x) / 6.2831853, t = fract((seed > 20.0 ? a : -a) + r * 1.15);
        return smoothstep(0.30, 0.16, abs(t - 0.5)) * smoothstep(2.3, 1.9, r) * d.w;
    }
    if (what == 7.0) {
        // A string of beads, let fall along a curve, each a different size.
        l.y += 0.22 * l.x * l.x * (fract(seed * 3.0) - 0.5); float i = clamp(floor(l.x * 1.3 + 0.5), -4.0, 4.0), s0 = 0.12 + 0.34 * hash1(vec2(i, seed));
        vec2 b = vec2(l.x - i / 1.3, l.y - 0.5 * (hash1(vec2(seed, i)) - 0.5));
        return smoothstep(s0, s0 * 0.6, length(b) * (1.0 + 0.6 * grain0)) * d.w;
    }
    if (what == 3.0) q *= 1.0 + 0.38 * sin(atan(q.y, q.x) * (3.0 + floor(mod(seed, 4.0))) + seed * 3.0 + 1.3 * sin(atan(q.y, q.x) * 2.0 + seed));
    float ragged = 1.0 + 1.1 * (texture(uNoise, q * 1.3 + seed * 0.37 + uTime * 0.02).r - 0.5) + 0.9 * (texture(uNoise, q * 3.0 + seed * 0.19 - uTime * 0.03).g - 0.35);
    return exp(-dot(q, q) / max(d.z * d.z * ragged * ragged, 1e-6)) * d.w;
}

// How hard each kind of mark pushes what is there aside.
float pushOf(float what) { return what == 0.0 || what == 3.0 ? 1.0 : what == 4.0 || what == 6.0 ? 0.5 : what == 8.0 ? 0.35 : what == 7.0 ? 0.4 : 0.2; }
// The ways the whole liquid moves, one at a time.
vec2 moves(float kind, vec2 p) {
    vec2 c = p - vec2(uMiddle * uAspect, 0.5); float T = uMoveAt, r = length(c);
    if (kind < 0.5) {
        // Slow currents, never two the same.
        vec2 q = p * 1.35, s = p * 3.1;
        return vec2(cos(q.y * 2.1 + T * 0.9) + 0.5 * cos(s.y * 1.7 - q.x * 1.3 + T * 1.4), -cos(q.x * 1.9 - T * 0.8) - 0.5 * cos(s.x * 1.5 + q.y * 1.6 - T * 1.1));
    }
    if (kind < 1.5) {
        // Two great wheels side by side, turning against each other and wandering.
        vec2 a = c - vec2(0.45 + 0.12 * sin(T * 0.7), 0.16 * cos(T * 0.9)), b = c + vec2(0.45 + 0.12 * cos(T * 0.6), 0.16 * sin(T * 0.8));
        return 5.5 * (vec2(-a.y, a.x) * exp(-dot(a, a) * 5.0) - vec2(-b.y, b.x) * exp(-dot(b, b) * 5.0));
    }
    if (kind < 2.5) return vec2(1.7 * sin(p.y * 13.0 + 1.2 * sin(T * 0.5) + 0.8 * sin(p.x * 2.0)), 0.5 * sin(p.x * 4.0 + T * 0.7));      // bands sliding past each other, as a comb leaves them
    if (kind < 3.5) { float a = T * 0.22, co = cos(a), si = sin(a); vec2 e = vec2(co * c.x + si * c.y, co * c.y - si * c.x) * vec2(2.6, -2.6); return vec2(co * e.x - si * e.y, si * e.x + co * e.y) / (1.0 + 1.5 * r); }      // drawn out one way and pressed in the other
    if (kind < 4.5) { float a = atan(c.y, c.x), k = exp(-pow((r - 0.38) / 0.26, 2.0)); return k * (normalize(c + 1e-4) * 1.9 * cos(5.0 * a + T * 0.6) - vec2(-c.y, c.x) / (r + 0.05) * 1.3 * sin(5.0 * a + T * 0.6)); }      // a flower: five petals out, five in
    if (kind > 5.5 && kind < 6.5) {
        // A whirlpool with two arms, drawing everything in.
        float a = atan(c.y, c.x), arm = 0.65 + 0.55 * cos(2.0 * a + 5.0 * log(r + 0.08) - T * 1.2);
        return 3.4 * arm * r / (0.10 + 2.2 * r * r) * (vec2(-c.y, c.x) - 0.34 * c) / (r + 0.02);
    }
    if (kind > 6.5 && kind < 7.5) {
        // A floor of wheels, each turning against its neighbours, drifting along together.
        vec2 q = vec2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y) * 8.5 + vec2(T * 0.5, 0.6 * sin(T * 0.4)), v = vec2(sin(q.x) * cos(q.y), -cos(q.x) * sin(q.y)) * 2.1;
        return vec2(0.8 * v.x + 0.6 * v.y, -0.6 * v.x + 0.8 * v.y);
    }
    if (kind > 7.5 && kind < 8.5) {
        // A pinwheel: six eddies on a ring, the ring itself turning.
        vec2 v = vec2(0.0);
        for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472 + T * 0.35; vec2 d = c - vec2(cos(a), sin(a)) * (0.42 + 0.06 * sin(T + float(i))); v += vec2(-d.y, d.x) * exp(-dot(d, d) * 34.0) * 13.0; }
        return v + vec2(c.y, -c.x) * 0.9;
    }
    if (kind > 8.5) return 1.9 * vec2(sin(p.y * 7.5 + T) + 0.5 * cos(p.y * 3.1 - 0.7 * T), sin(p.x * 6.0 + T * 0.8) + 0.5 * cos(p.x * 2.7 + 0.5 * T));      // folded over and over, into scrolls
    return vec2(0.35 * sin(p.y * 5.0 + T), -0.5 - 1.9 * texture(uNoise, vec2(p.x * 0.8 + 0.02 * T, 0.31)).r * (0.5 + 0.5 * sin(p.x * 17.0 + T * 0.3)));      // it runs down, in rivulets
}

void main() {
    vec2 p = vUV * vec2(uAspect, 1.0);
#ifdef STAGE
    const int stage = STAGE;
#else
    int stage = int(uStage + 0.5);
#endif
    if (stage == 0) {
        vec2 v = texture(uFlowIn, before(vUV)).xy * exp(-uDt * uDrag);
        v += uDt * uStir * mix(moves(uMove.x, p), moves(uMove.y, p), uMove.z);
        // Eddies kept alive.
        float l = texture(uFlowIn, vUV - vec2(uTexel.x, 0.0)).z, rr = texture(uFlowIn, vUV + vec2(uTexel.x, 0.0)).z, b = texture(uFlowIn, vUV - vec2(0.0, uTexel.y)).z, t = texture(uFlowIn, vUV + vec2(0.0, uTexel.y)).z;
        vec2 g = vec2(abs(rr) - abs(l), abs(t) - abs(b)); g /= length(g) + 1e-3;
        v += uDt * uCurl * vec2(g.y, -g.x) * clamp(texture(uFlowIn, vUV).z, -6.0, 6.0);
        // Soap draws the ink from where there is much to where there is little: feathers. Grain in the liquid splits them.
        vec2 e = uTexel * 2.0;
        vec2 s = vec2(texture(uInkIn, vUV + vec2(e.x, 0.0)).a - texture(uInkIn, vUV - vec2(e.x, 0.0)).a, texture(uInkIn, vUV + vec2(0.0, e.y)).a - texture(uInkIn, vUV - vec2(0.0, e.y)).a) / (2.0 * e.y);
        v -= uDt * uSoap * clamp(s, -8.0, 8.0) * (0.25 + 1.5 * texture(uNoise, p * 2.3).g);
        // The crystal stirs what is round it.
        vec2 c = p - vec2(uMiddle * uAspect, 0.5); float far = length(c);
        v += uDt * uSpin * vec2(-c.y, c.x) / (far + 0.05) * exp(-pow((far - 0.27) / 0.12, 2.0));
        float eye = length(c * vec2(1.0, 1.15));
        v += uDt * uEye * (vec2(-c.y, c.x) - (uEye > 0.0 ? 0.22 : -0.22) * c) / (eye + 0.03) * smoothstep(0.03, 0.13, eye) * exp(-eye * eye * 11.0);
        // Each beat shoves the liquid outward in a ring.
        vec2 ring = vec2(uBeatRing.y * exp(-pow((far - uBeatRing.x) / 0.07, 2.0)) + uBeatRing.w * exp(-pow((far - uBeatRing.z) / 0.07, 2.0)), 0.0);
        v += uDt * ring.x * c / (far + 0.02);
        vec2 tw = p - uTwirl.xy; float tr = length(tw) / max(uTwirl.z, 1e-3); v += uDt * uTwirl.w * vec2(-tw.y, tw.x) / max(uTwirl.z, 1e-3) * exp(-tr * tr);
        float speed = length(v); v *= min(1.0, 2.4 / max(speed, 1e-4));
        // z: how fast it turns there.
        float vx0 = texture(uFlowIn, vUV - vec2(0.0, uTexel.y)).x, vx1 = texture(uFlowIn, vUV + vec2(0.0, uTexel.y)).x, vy0 = texture(uFlowIn, vUV - vec2(uTexel.x, 0.0)).y, vy1 = texture(uFlowIn, vUV + vec2(uTexel.x, 0.0)).y;
        fragColor = vec4(v, ((vy1 - vy0) - (vx1 - vx0)) / (2.0 * uTexel.y) * 0.05, 1.0);
    } else if (stage == 1) {
        float d = (texture(uFlowIn, vUV + vec2(uTexel.x, 0.0)).x - texture(uFlowIn, vUV - vec2(uTexel.x, 0.0)).x + texture(uFlowIn, vUV + vec2(0.0, uTexel.y)).y - texture(uFlowIn, vUV - vec2(0.0, uTexel.y)).y) * 0.5;
        for (int i = 0; i < 6; i++) d -= wellAt(p, dropAt(i), formOf(i)) * uWell * uTexel.y * pushOf(floor(formOf(i)));
        fragColor = vec4(d, 0.0, 0.0, 1.0);
    } else if (stage == 2) {
        // Nothing holds the liquid in at the picture's edge: it runs out.
        float s = 0.0;
        for (int i = 0; i < 4; i++) { vec2 u = vUV + (i == 0 ? vec2(uTexel.x, 0.0) : i == 1 ? vec2(-uTexel.x, 0.0) : i == 2 ? vec2(0.0, uTexel.y) : vec2(0.0, -uTexel.y)); s += u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0 ? 0.0 : texture(uPress, u).r; }
        fragColor = vec4((s - texture(uDiv, vUV).r) * 0.25, 0.0, 0.0, 1.0);
    } else if (stage == 3) {
        vec4 v = texture(uFlowIn, vUV);
        v.xy -= 0.5 * vec2(texture(uPress, vUV + vec2(uTexel.x, 0.0)).r - texture(uPress, vUV - vec2(uTexel.x, 0.0)).r, texture(uPress, vUV + vec2(0.0, uTexel.y)).r - texture(uPress, vUV - vec2(0.0, uTexel.y)).r);
        fragColor = v;
    } else if (stage == 4) {
        if (uFresh > 0.5) {
            // A first pouring, so the picture is never empty.
            vec2 w = p + 0.35 * vec2(texture(uNoise, p * 0.35).r, texture(uNoise, p * 0.35 + 0.5).r);
            vec3 n = vec3(texture(uNoise, w * 0.42).r, texture(uNoise, w * 0.47 + 0.31).a, texture(uNoise, w * 0.60 + 0.63).r);
            fragColor = vec4(smoothstep(0.50, 0.56, n.x), smoothstep(0.55, 0.60, n.y), smoothstep(0.60, 0.64, n.z), 0.0);
            return;
        }
        vec2 from = before(vUV);
        vec4 ink = crisp(uInkIn, from);
        vec4 a = textureLod(uInkIn, from + vec2(uTexel.x, 0.0), 0.0), b = textureLod(uInkIn, from - vec2(uTexel.x, 0.0), 0.0), c = textureLod(uInkIn, from + vec2(0.0, uTexel.y), 0.0), d = textureLod(uInkIn, from - vec2(0.0, uTexel.y), 0.0);
        vec4 lo = min(min(a, b), min(c, d)), hi = max(max(a, b), max(c, d));
        // Oil and water: an edge draws itself together again instead of blurring away.
        ink.rgb += (ink.rgb - 0.25 * (a + b + c + d).rgb) * uSharp;
        ink = clamp(ink, lo - 0.002, hi + 0.002);
        for (int i = 0; i < 6; i++) {
            vec4 drop = dropAt(i); float kind = kindOf(i), k = clamp(wellAt(p, drop, formOf(i)) * uDt * 9.0, 0.0, 1.0);
            vec3 want = kind < 0.5 ? vec3(1.0, 0.0, 0.0) : kind < 1.5 ? vec3(0.0, 1.0, 0.0) : kind < 2.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0);
            // A thin wash tints what is there; thick ink covers it.
            float load = pick(uLoadA, uLoadB, i); want = kind > 2.5 ? want : mix(ink.rgb * 0.8, want, 0.25 + 0.75 * load) * (0.45 + 0.55 * load);
            ink.rgb = mix(ink.rgb, want, k);
            ink.a += k * (kind > 2.5 ? 0.35 : 1.0);
        }
        ink.rgb *= exp(-uDt * uFade); ink.a = clamp(ink.a * exp(-uDt * 1.1), 0.0, 1.5);
        fragColor = clamp(ink, 0.0, 1.5);
    } else if (stage == 5) {
        // Two layers of "how far it has come", started again in turn, so the threads never smear away.
        vec2 from = before(vUV);
        vec4 d = texture(uPathIn, from) + vec4(from - vUV, from - vUV);
        // New ink brings its own fine threads: where it wells up, the way behind it is forgotten.
        float fresh = 0.0; for (int i = 0; i < 6; i++) fresh += wellAt(p, dropAt(i), formOf(i));
        d *= 1.0 - clamp(fresh * uDt * 14.0, 0.0, 1.0);
        d.xy *= 1.0 - uLetGo.x; d.zw *= 1.0 - uLetGo.y;
        fragColor = d;
    } else {
        // R, A: soft clouds; G: fine ridges; B: grain.
        vec2 u = vUV;
        float ridge = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { float n = 1.0 - abs(2.0 * tiled(u, 6.0 * exp2(float(i)), 40.0 + float(i)) - 1.0); ridge += a * n * n; a *= 0.5; }
        fragColor = vec4(cloudy(u, 5.0, 1.0), ridge, cloudy(u, 64.0, 70.0), cloudy(u + 0.13, 6.0, 20.0));
    }
}`;
const INK = HEAD + `
uniform sampler2D uInkIn;       // R, G, B: how much of each ink; A: soap
uniform sampler2D uPathIn;      // how far the liquid here has come, in two layers (xy, zw)
uniform sampler2D uNoise;       // R, A: clouds; G: ridges; B: grain
uniform vec2 uInkTexel;
uniform float uPathMix;         // which of the two layers shows
uniform float uTime;
uniform vec3 uInk0;             // the three inks' colours, and what is under them
uniform vec3 uInk1;
uniform vec3 uInk2;
uniform vec3 uUnder;
uniform vec4 uLook;             // x: feathers, y: marbling, z: glitter
uniform float uPictureMelt;     // how far the flow carries it off: 0 it lies still under the ink, 1 it goes all the way
uniform float uPictureShow;     // how much of the loaded picture is in the ink (0 with no picture)
uniform float uWash;            // how much like watercolour: thin washes, pigment gathered at the edges, grain, colours bleeding
uniform float uGloss;
uniform float uDetail;          // how strongly the fine threads show
uniform float uCrystalSize;
uniform float uCrystalInk;      // how much the ink takes the crystal in: it runs over the glass, and the glass takes its colours
uniform vec4 uBeatRing;         // the beats' rings: how far each has come from the crystal, how strongly it bends the ink
uniform vec4 uView;             // the camera over the liquid: how far it has turned, how close it is, and how it leans (sideways, up)
uniform float uBareOut;         // 1: draw only the ink, which the second drawing lays the crystal into
uniform sampler2D uInkBare;     // that first drawing; also what the crystal bends
uniform float uPhotoDim;        // how much of the photo is behind the crystal in its picture

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here.
vec4 crystalOnly(vec2 uv) {
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}

// Two inks run together, kept as pure as the two were (a plain mix of opposites turns to mud).
vec3 run(vec3 a, vec3 b, float k) {
    vec3 c = mix(a, b, k); float lo = min(c.r, min(c.g, c.b)), hi = max(c.r, max(c.g, c.b)), keep = mix(min(a.r, min(a.g, a.b)), min(b.r, min(b.g, b.b)), k), top = mix(max(a.r, max(a.g, a.b)), max(b.r, max(b.g, b.b)), k);
    return keep + (c - lo) * (top - keep) / max(hi - lo, 0.12);
}
vec3 picAt(vec2 u) { u = (u - 0.5) / 0.86 + 0.5; return texture(uPicture, 1.0 - abs(1.0 - mod(u, 2.0))).rgb; }      // past its edge it is mirrored
float total(vec3 k) { return dot(k, vec3(0.9, 1.0, 1.1)); }

// The ink at a place: its colour; high: how thick it lies.
vec3 inkAt(vec2 uv, float aspect, out float high) {
    vec4 ink = texture(uInkIn, uv), way = texture(uPathIn, uv);
    vec2 a = (uv + way.xy) * vec2(aspect, 1.0), b = (uv + way.zw) * vec2(aspect, 1.0);
    // The noise lies in the liquid where it started, so it is drawn out into threads with it.
    vec4 n = mix(texture(uNoise, a * 0.9), texture(uNoise, b * 0.9 + 0.37), uPathMix), f = mix(texture(uNoise, a * 3.3), texture(uNoise, b * 3.3 + 0.21), uPathMix);
    // Where it has been drawn out so far that the threads would blur, finer ones take over.
    vec2 e = uInkTexel * 6.0;
    vec4 gx = (texture(uPathIn, uv + vec2(e.x, 0.0)) - texture(uPathIn, uv - vec2(e.x, 0.0))) / (2.0 * e.x), gy = (texture(uPathIn, uv + vec2(0.0, e.y)) - texture(uPathIn, uv - vec2(0.0, e.y))) / (2.0 * e.y);
    vec2 area = abs((1.0 + gx.xz) * (1.0 + gy.yw) - gx.yw * gy.xz);       // how much the liquid here was before it spread, in each layer
    float wide = smoothstep(0.9, 0.15, mix(area.x, area.y, uPathMix));
    vec4 f2 = mix(texture(uNoise, a * 11.0), texture(uNoise, b * 11.0 + 0.11), uPathMix); f = mix(f, f2, 0.7 * wide); n = mix(n, f, 0.5 * wide);
    float thread = mix(n.g, f.g, 0.55), soft = mix(n.r, f.a, 0.45), tear = ((soft - 0.5) * 1.1 + (thread - 0.35) * 0.8) * uLook.x;
    vec3 k = smoothstep(vec3(0.20), vec3(0.20) + mix(0.34, 0.16, uLook.y), ink.rgb + tear * (0.35 + 0.65 * smoothstep(0.02, 0.5, ink.rgb)) - 0.05);
    // Marbling: thin bands of one ink inside another, following the same threads.
    float band = 0.5 + 0.5 * sin((soft * 2.0 + thread * 0.6 + ink.r * 0.7 + ink.g * 0.4) * 21.0);
    k = mix(k, k * vec3(0.35 + 0.65 * band, 1.0, 1.0) + vec3(0.0, 0.55, 0.0) * k.x * (1.0 - band), uLook.y * 0.8);
    // Each ink has its own depth: dark where thin, then its colour, then almost white where it lies thick.
    // Fresh ink is thick and bright; as it spreads and ages it thins to a deep, dark tone.
    float broad = mix(texture(uNoise, a * 0.33 + 0.5).a, texture(uNoise, b * 0.33 + 0.1).a, uPathMix) - 0.5;
    vec3 light = clamp(0.03 + 0.09 * uWash + 0.50 * pow(clamp(ink.rgb, 0.0, 1.2), vec3(1.5)) + uDetail * (1.8 * broad + 1.7 * (soft - 0.5) + 1.15 * (thread - 0.32)) + 0.10 * ink.a, 0.0, 1.3);
    vec3 c = uUnder * (0.5 + soft);
    // Colours bleed into their neighbours, differently from place to place.
    float bleed = smoothstep(-0.10, 0.22, broad + 0.35 * (soft - 0.5)) * 0.55 * uWash, back = smoothstep(0.08, -0.22, broad) * 0.45 * uWash;
    // The picture, lying in the liquid: carried along since its layer began, a new one coming up as the old one melts.
    vec3 pic = vec3(0.0), in0 = uInk0, in1 = uInk1, in2 = uInk2;
    if (uPictureShow > 0.0) {
        pic = mix(picAt(uv + way.xy * uPictureMelt), picAt(uv + way.zw * uPictureMelt), uPathMix);
        float most = max(pic.r, max(pic.g, pic.b)); vec3 paint = pic * (0.55 + 0.45 / max(most, 0.25));      // as pigment: its dark parts keep their colour
        in0 = mix(in0, paint, uPictureShow); in1 = mix(in1, paint, uPictureShow * 0.65); in2 = mix(in2, paint, uPictureShow);
        c = mix(c, pic * pic * 0.45 * (0.6 + 0.8 * soft), uPictureShow);
    }
    vec3 ink0 = run(run(in0, in1, bleed), in2, back), ink1 = run(run(in1, in2, bleed), in0, back), ink2 = run(run(in2, in0, bleed), in1, back);
    // Watercolour dries with its pigment gathered in a line at the edge, and thin inside.
    vec3 dried = exp(-pow((ink.rgb + tear * 0.35 - 0.34) / 0.085, vec3(2.0)));
    light = max(light - uWash * 0.10 * smoothstep(0.45, 0.8, ink.rgb) * (1.0 - smoothstep(0.75, 1.0, ink.rgb)), 0.0) + uWash * 0.30 * dried;
    vec3 i0 = mix(ink0 * ink0 * 0.10, ink0, smoothstep(0.0, 0.62, light.x)) + (mix(ink0, ink1 * 0.5 + 0.5, 0.60) - ink0) * smoothstep(0.52, 1.0, light.x);
    vec3 i1 = mix(ink1 * ink1 * 0.10, ink1, smoothstep(0.0, 0.60, light.y)) + (mix(ink1, vec3(1.0), 0.45) - ink1) * smoothstep(0.55, 1.05, light.y);
    vec3 i2 = mix(ink2 * ink2 * 0.10, ink2, smoothstep(0.0, 0.60, light.z)) + (mix(ink2, vec3(1.0), 0.40) - ink2) * smoothstep(0.60, 1.05, light.z);
    c = mix(c, i0, clamp(k.x, 0.0, 1.0) * 0.96);
    c = mix(c, i1, clamp(k.y, 0.0, 1.0) * 0.90);
    c = mix(c, i2, clamp(k.z, 0.0, 1.0) * 0.92);
    // The picture shows through the ink, lit and shaded by it.
    c = mix(c, max(mix(vec3(dot(pic, vec3(0.2126, 0.7152, 0.0722))), pic, 1.22), 0.0) * (0.55 + 0.95 * max(light.x * k.x, max(light.y * k.y, light.z * k.z))), uPictureShow * 0.70);
    // Where two inks meet, a thin dark line; the ink's own edge burns a little brighter, as light caught in it.
    vec3 rim = k * (1.0 - k) * 4.0;
    c *= 1.0 - 0.38 * max(min(k.x, k.y), max(min(k.y, k.z), min(k.x, k.z))) * max(rim.x, max(rim.y, rim.z));
    c += (ink0 * rim.x + ink1 * rim.y + ink2 * rim.z) * 0.14 * (1.0 - uLook.y);
    high = clamp(total(ink.rgb), 0.0, 1.4) * 0.6 + 0.16 * soft + 0.10 * thread;
    // Pigment settles in the paper's hollows: a fine grain, strongest where the wash is thin.
    float grain = texture(uNoise, uv * vec2(aspect, 1.0) * 2.1).b - 0.5;
    c *= 1.0 + uWash * 1.0 * grain * smoothstep(0.05, 0.4, total(k)) * (1.0 - 0.6 * clamp(max(light.x * k.x, max(light.y * k.y, light.z * k.z)), 0.0, 1.0));
    // Glitter: specks lying in the ink, thickest where it is, each catching the light at its own angle.
    vec2 g = mix(a, b, step(0.5, uPathMix)) * 190.0, gi = floor(g);
    vec3 h = fract(sin(vec3(dot(gi, vec2(12.99, 78.23)), dot(gi, vec2(39.35, 11.14)), dot(gi, vec2(73.16, 52.24)))) * 43758.55);
    vec2 d = g - gi - 0.25 - 0.5 * h.xy;
    float there = smoothstep(0.35, 0.75, n.b * 0.5 + f.g) * smoothstep(0.1, 0.6, total(k));
    c += mix(uInk1, vec3(1.0), 0.7) * step(0.80, h.z) * exp(-dot(d, d) * 26.0) * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (0.5 + h.x) + h.y * 40.0), 3.0)) * there * uLook.z * 1.1;
    return c;
}

void main() {
    float aspect = uRes.x / uRes.y, high, h1, h2;
    if (uBareOut > 0.5) {
        // The bare ink, seen from where the camera is. A little of the liquid lies outside the picture, so nothing is
        // ever seen coming in over its edge.
        vec2 scr = (vUV - 0.5) * vec2(aspect, 1.0), q = scr / (uView.y * (1.0 + dot(scr, uView.zw)));
        // The beat's ring passes as a swell through the liquid: it bends what lies under it, and leans the surface.
        float out0 = length(scr), w1 = (out0 - uBeatRing.x) / 0.075, w2 = (out0 - uBeatRing.z) / 0.075;
        q -= scr / (out0 + 0.02) * (uBeatRing.y * w1 * exp(-w1 * w1) + uBeatRing.w * w2 * exp(-w2 * w2)) / uView.y;
        float vc = cos(uView.x), vs = sin(uView.x);
        q = vec2(vc * q.x - vs * q.y, vs * q.x + vc * q.y);
        vec2 uv = q / vec2(aspect, 1.0) * 0.86 + 0.5; uv = 1.0 - abs(1.0 - mod(uv, 2.0));
        vec2 at = uv;
        vec3 c = inkAt(at, aspect, high);
        // Wet: how the surface leans, from the ink's own thickness, and two long soft lamps in it.
        vec2 e = uInkTexel * 1.5;
        float l = total(texture(uInkIn, at - vec2(e.x, 0.0)).rgb), r = total(texture(uInkIn, at + vec2(e.x, 0.0)).rgb), b = total(texture(uInkIn, at - vec2(0.0, e.y)).rgb), t = total(texture(uInkIn, at + vec2(0.0, e.y)).rgb);
        vec2 lean = clamp(vec2(l - r, b - t), -1.0, 1.0) * 1.3 + vec2(dFdx(high), dFdy(high)) * -5.0;
        vec3 n = normalize(vec3(lean, 1.0)), rr = reflect(vec3((uv - 0.5) * vec2(aspect, 1.0) * 0.35, -1.0), n);
        float lamp = smoothstep(0.10, 0.0, abs(rr.y - 0.62 - 0.20 * rr.x)) + 0.6 * smoothstep(0.08, 0.0, abs(rr.x + 0.66 - 0.15 * rr.y));
        c *= 0.88 + 0.22 * dot(n, normalize(vec3(-0.4, 0.6, 0.7)));
        c += mix(vec3(1.0), uInk1, 0.25) * lamp * uGloss * smoothstep(0.1, 0.6, high) * 0.55;
        fragColor = vec4(c, clamp(high * 0.6, 0.0, 1.0));      // A: how thick it lies
        return;
    }
    vec2 cu = (vUV - 0.5) / max(uCrystalSize, 0.01) + 0.5, around = vec2(0.0);
    float round0 = smoothstep(0.48, 0.34, length((cu - 0.5) * vec2(aspect, 1.0))), under = 0.0, through = 0.0;
    for (int i = 0; i < 24; i++) {
        float an = float(i) * 2.39996, far = 0.012 + 0.052 * sqrt((float(i) + 0.5) / 24.0); vec2 d = vec2(cos(an), sin(an)), o = d * vec2(1.0 / aspect, 1.0);
        float k = texture(uCrystal, clamp(cu + o * far, 0.0, 1.0)).a; under += k / 24.0; around += k * d / 24.0;
        if (i < 8) through += texture(uCrystal, clamp(cu + o * 0.028 + vec2(-0.03, 0.055), 0.0, 1.0)).a / 8.0;
    }
    under *= round0; through *= round0; around *= round0;
    // The liquid climbs the glass a little where it meets it, and bends what lies under it there.
    vec4 crystal = crystalOnly(cu) * smoothstep(0.48, 0.37, length((cu - 0.5) * vec2(aspect, 1.0)));
    float edge = clamp(length(around) * 1.9, 0.0, 1.0);
    vec4 bare = texture(uInkBare, vUV - around * vec2(1.0 / aspect, 1.0) * 0.045);
    vec3 c = bare.rgb;
    // Light falls through the crystal onto the ink beside it, and the ink is darker where it goes under the glass.
    c += c * 0.45 * through * (1.0 - under);
    c *= 1.0 - 0.45 * under * (1.0 - crystal.a) * (1.0 - 0.5 * edge);
    if (crystal.a > 0.0 && uCrystalInk > 0.0) {
        // What the glass bends is the bare ink itself. Its rim turns dark, as thick glass does in a liquid; threads of
        // ink run over it, thickest at the rim; its brightest glints stay clear on top, so it looks wet and sunk in.
        vec3 glass = crystal.rgb / max(crystal.a, 0.05), dye = c / max(max(c.r, max(c.g, c.b)), 0.12);
        float shine = dot(glass, vec3(0.2126, 0.7152, 0.0722));
        glass = mix(glass, glass * (0.35 + 0.75 * dye), 0.45 * uCrystalInk) * (1.0 - 0.45 * uCrystalInk * smoothstep(0.30, 0.85, edge));
        vec4 over = texture(uInkBare, vUV + (cu - 0.5) * vec2(1.0, 1.0) * 0.16 * edge + vec2(0.035, -0.028));
        float film = smoothstep(0.35, 0.62, over.a + 0.26 * edge * edge) * mix(0.55, 1.0, edge) * (1.0 - 0.85 * smoothstep(0.50, 0.85, shine)) * uCrystalInk;
        glass = mix(glass, over.rgb * (0.75 + 0.5 * shine), film * 0.85);
        crystal = vec4(glass, 1.0) * crystal.a * (1.0 - 0.55 * smoothstep(0.60, 1.0, edge) * uCrystalInk);      // its outline softens into the liquid
    }
    c = mix(c, 1.0 - 0.40 * exp(-(c - 0.60) / 0.40), step(0.60, c));
    fragColor = vec4(crystal.rgb + c * (1.0 - crystal.a), 1.0);
}`;
// scene_doodle.glsl: the Doodle eye scene (D55).
const DOODLE = HEAD + `
uniform sampler2D uPage;
uniform sampler2D uNext;
uniform sampler2D uLids;        // 7 eyes across; 9 rows down: place x, y, size, tilt | half width, height up, height down, open
                                // | slant up, slant down, how pointed, brow | gaze x, y, pupil, iris size
                                // | kind, the kind it becomes, how far, swirl | iris colour, rings | how anime it is, the way it faces, the style of it, how straight-cut its lids are
                                // | the pen technique (0 hatching, 1 stipple, 2 cross-hatching, 3 lines that follow the lids, 4 scribble), how warm its paper, how heavy the pen
                                // | an animal's eye (settings doodle.beasts): how far it is one, its coat (1 fur, 2 feathers, 3 scales, 4 spotted skin),
                                //   its iris (0 the usual one, 1 a net of veins, 2 facets, 3 rings of scales), how many times as big its iris is
uniform float uPageRows;        // the page's height in pixels
uniform float uZoom;            // how close the page is, 1: it fills the height
uniform float uDive;            // how far the camera is into the pupil, 0 to 1
uniform float uFlowTime;        // the page's own clock, in turns
uniform float uSwayAmount;      // how far the page flows
uniform float uTwist;           // how far it is wrung round the middle, radians
uniform vec4 uRings;            // how far out the beat's rings are
uniform vec4 uRingPower;
uniform float uRingPush;
uniform vec4 uLamp;             // the light in the eye: where it stands (x, y), the form it has and the one it becomes
uniform float uLampMix;
uniform float uPhotoShow;       // an opened picture in the pupil and the iris, 0 to 1
uniform float uPhotoRing;       // how far a beat's ring uncovers the picture itself, 0 to 1
uniform float uPhotoClear;      // how much of the picture itself shows through the drawings all the time, 0 to 1
uniform float uBandPush;        // how far the music's bands push the page out round the middle
uniform float uCrystalSize;     // the crystal's size in the pupil
uniform vec2 uCrystalOut;       // falling in: x by how far into the fall the crystal is gone, y how much bigger it gets as it flies out past the camera
uniform vec4 uDiveTrip;         // falling into the pupil: the camera's roll (radians; whole turns by the end), how far the page inside is turned against it (radians), the weave (x, y on screen)
uniform float uDiveKick;        // falling: how much closer the bass throws the camera
uniform float uAnimeReal;       // how much of the finer drawing the anime eyes have, 0 to 1
uniform vec4 uBandsA;
uniform vec4 uBandsB;
uniform vec4 uBandsC;
uniform vec4 uBandsD;
const float PI = 3.14159265;
const float IRIS = 0.232;
const float COVER = 2.06;               // from the middle of a page to its corner
const vec3 PAPER = vec3(0.965, 0.955, 0.925);
const vec3 INK = vec3(0.018, 0.020, 0.030);

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float noise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
float band(int i) { return i < 4 ? uBandsA[i] : i < 8 ? uBandsB[i - 4] : i < 12 ? uBandsC[i - 8] : uBandsD[i - 12]; }
// How loud the music is at a place round the iris: bass at the bottom, treble at the top, the same on both sides.
float bandAt(float turn) {
    float at = (1.0 - abs(turn * 2.0 - 1.0)) * 15.0, f = fract(at); int i = int(at);
    return mix(band(i), band(min(i + 1, 15)), f * f * (3.0 - 2.0 * f));
}
// How much of a pixel lies inside an edge: d is how far inside, px a pixel's size.
float inside(float d, float px) { return smoothstep(-0.75 * px, 0.75 * px, d); }

vec2 flowed(vec2 p) {
    float r = length(p * vec2(0.62, 1.0)), away = smoothstep(0.10, 0.75, r), t = uFlowTime * 2.0 * PI;
    vec2 out_ = p / max(length(p), 1e-3);
    for (int i = 0; i < 4; i++) { float d = (r - uRings[i]) / 0.15; p -= out_ * exp(-d * d) * uRingPower[i] * uRingPush * smoothstep(0.10, 0.45, r); }
    // The page stands out round the middle like a round level meter: the bass below, the treble above.
    p -= out_ * uBandPush * bandAt(fract(atan(p.x, -p.y) / (2.0 * PI) + 0.5)) * smoothstep(0.12, 0.55, r) * exp(-0.8 * max(r - 0.55, 0.0));
    float a = uTwist * away * exp(-1.1 * r) * 2.2, c = cos(a), s = sin(a);
    p = mat2(c, s, -s, c) * p;
    vec2 w = vec2(sin(p.y * 3.1 + t) + 0.6 * sin(p.y * 6.7 - p.x * 2.3 + 2.0 * t + 1.3), sin(p.x * 2.7 - t + 2.1) + 0.6 * sin(p.x * 5.9 + p.y * 3.1 + 3.0 * t + 4.0));
    return p + w * uSwayAmount * away;
}

// The kinds of pupil: how far each reaches at every angle. 0 round, 1 a cat's slit, 2 a goat's bar, 3 a star, 4 a flower,
// 5 a gecko's beaded slit, 6 a cross, 7 a tall oval, 8 a heart, 9 a frog's lying lozenge, 10 an octopus's bar, pinched
// in the middle, 11 a cuttlefish's W, 12 a vine snake's keyhole.
float pupilAt(int kind, float a) {
    float c = cos(a), s = sin(a);
    if (kind == 1) return 1.0 / sqrt(c * c / 0.13 + s * s / 2.9);
    if (kind == 2) return pow(pow(abs(c) / 1.65, 3.0) + pow(abs(s) / 0.55, 3.0), -0.3333);
    if (kind == 3) return 0.88 + 0.38 * cos(5.0 * (a - 0.5 * PI));
    if (kind == 4) return 1.0 + 0.20 * cos(8.0 * a);
    if (kind == 5) { float w = 0.34 + 0.14 * cos(s * 15.0); return 1.0 / sqrt(c * c / (w * w) + s * s / 3.0); }
    if (kind == 7) return 1.12 / sqrt(c * c / 0.62 + s * s / 1.25);
    if (kind == 8) { float b = 0.50 * abs(c) + 0.30 * s; return 1.25 * (s > 0.0 ? b + sqrt(max(b * b - 0.012, 0.0)) : 0.755 / (0.747 * abs(c) - 0.664 * s)); }
    if (kind == 6) return 0.62 + 0.75 * pow(abs(cos(2.0 * a)), 5.0);
    if (kind == 9) return pow(pow(abs(c) / 1.5, 1.4) + pow(abs(s) / 0.62, 1.4), -0.7143);
    if (kind == 10) { float h = 0.26 + 0.38 * c * c * c * c; return 1.0 / sqrt(c * c / 2.6 + s * s / (h * h)); }
    if (kind == 11) { float up = a - 0.5 * PI, horn = (abs(up) - 1.0) / 0.20, mid = up / 0.22; return 1.0 / sqrt(c * c / 2.2 + s * s / 0.05) + step(0.0, s) * (0.9 * exp(-horn * horn) + 0.42 * exp(-mid * mid)); }
    if (kind == 12) return max(0.52, 1.0 / sqrt(c * c / 2.6 + s * s / 0.022));
    return 1.0;
}

// The iris, in strokes of white ink on its colour. q: the place in it, 1 at its rim; pr: how far the pupil reaches here.
vec3 iris(vec2 q, float px, float pr, vec3 tone, float swirl, float rings, float seed) {
    float r = length(q), t = (r - pr) / max(1.0 - pr, 0.05);    // 0 at the pupil, 1 at the rim
    float turn = fract(atan(q.x, -q.y) / (2.0 * PI) + 0.5 + swirl * 0.16 * t * t);
    vec3 colour = tone * (0.75 + 1.1 * smoothstep(0.0, 0.7, t));
    float ink = 0.0;
    for (int k = 0; k < 4; k++) {
        float fk = float(k), n = k == 0 ? 150.0 : k == 1 ? 96.0 : k == 2 ? 210.0 : 64.0;
        float bend = 0.010 * sin(t * (5.0 + 2.0 * fk) + fk * 2.0 + 12.0 * noise(turn * 9.0 + fk * 7.0)) + 0.004 * sin(t * 17.0 + fk);
        float u = fract(turn + bend + 0.5) * n, cell = floor(u), h = hash(cell + fk * 57.0 + seed * 31.0), h2 = hash(cell + fk * 91.0 + 400.0);
        float loud = bandAt((cell + 0.5) / n);
        // The first two sets grow out from the pupil with the music; the others come in from the rim.
        float a = k < 2 ? 0.02 + 0.10 * h : mix(0.95, 0.30, (0.25 + 0.75 * h) * (0.55 + 0.6 * loud));
        float b = k < 2 ? a + (0.16 + 0.30 * h2) + loud * (0.35 + 0.35 * h) : 0.97;
        float wide = (0.16 + 0.20 * h2) * (1.0 - 0.55 * smoothstep(a, b, t) * (k < 2 ? 1.0 : -0.6));
        float cellPx = px * n / (2.0 * PI * max(r, 0.02));
        float line = smoothstep(0.75 * cellPx, -0.75 * cellPx, abs(fract(u) - 0.5 - 0.25 * (h - 0.5)) - wide * 0.5) * step(0.12, h2);
        line *= smoothstep(a - 0.01, a + 0.02, t) * (1.0 - smoothstep(b - 0.10, b, t));
        ink = max(ink, line * (0.75 + 0.25 * h));
    }
    // A wreath of small ink loops round the pupil; rings within rings, for the kinds that have them.
    float wreath = abs(abs(t - 0.10 - 0.035 * sin(turn * 2.0 * PI * 26.0) - 0.02 * sin(turn * 2.0 * PI * 11.0 + uFlowTime * 12.0)) - 0.016) - 0.006;
    ink = max(ink, inside(-wreath, px * 1.4) * 0.9);
    float hoop = (abs(fract(t * 5.0 - uFlowTime * 20.0) - 0.5) - 0.5 + 0.22 * rings) / 5.0;
    ink = max(ink * (1.0 - 0.5 * rings), inside(hoop, px) * step(0.01, rings));
    ink *= 1.0 - smoothstep(0.90, 0.97, r);
    return mix(colour, PAPER, ink);
}

// The forms of the light the eye mirrors, as distances (under 0 inside): a window of four panes, a ring light, a row of
// stage spots, a tall soft lamp. One melts into the next.
float lampForm(int form, vec2 p) {
    if (form == 0) { vec2 b = abs(p) - vec2(0.215, 0.250); float box = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.02; return max(box, 0.016 - min(abs(p.x), abs(p.y + 0.03))); }
    if (form == 1) return abs(length(p) - 0.20) - 0.045;
    if (form == 2) { p.x = p.x - 0.205 * clamp(floor(p.x / 0.205 + 0.5), -1.0, 1.0); return length(p) - 0.068; }
    vec2 b = abs(p) - vec2(0.085, 0.30); return length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.035;
}
float lamp(vec2 p) { return mix(lampForm(int(uLamp.z + 0.5), p), lampForm(int(uLamp.w + 0.5), p), uLampMix); }
// The light in the wet of the eye. q: the place on the iris, which the clear front of the eye stands out over like a dome: at
// each place it mirrors its own part of the room. The glass spreads the light's edge into colours, and a fainter one glints
// low on the other side, from the back of the lens.
vec4 gleam(vec2 q, float px) {
    float r2 = dot(q, q) * 0.46; if (r2 > 0.60) return vec4(0.0);
    vec2 room = 1.36 * q * sqrt(1.0 - r2); float soft = px * 1.4;
    vec3 light = vec3(0.0), far = vec3(0.0);
    for (int i = 0; i < 3; i++) {
        vec2 d = room * (1.0 + 0.030 * float(i - 1)) - uLamp.xy; float s = lamp(d);
        light[i] = smoothstep(soft + 0.012, -soft, s) * (0.80 + 0.20 * smoothstep(0.35, -0.35, d.y - 0.5 * d.x)) + 0.16 * exp(-max(s, 0.0) / 0.10);
        far[i] = 0.15 * smoothstep(0.22, -0.16, lamp((room + uLamp.xy * 0.92) * -1.75));
    }
    light = min(light + far, vec3(1.0)) * smoothstep(0.47, 0.34, r2);
    return vec4(light, max(light.r, max(light.g, light.b)));
}

// What the pupil holds: the opened picture, deep and dim, and the crystal.
vec3 deep(vec2 q, vec2 gaze, float dive, vec3 tone) {
    float r = length(q);
    vec3 colour = INK + tone * 0.35 * max(1.0 - r, 0.0);
    if (uPhotoShow > 0.0) {
        vec2 uv = 0.5 + (q * 0.42 * (1.0 + 0.5 * r * r) - gaze * 0.10) * vec2(0.75, 1.0);
        colour = mix(colour, textureLod(uPicture, clamp(uv, 0.0, 1.0), 2.0).rgb * (0.85 - 0.55 * min(r * r, 1.0)), uPhotoShow);
    }
    // (Dec 28, 2026; the owner: "the shards are going on top of the eye layer") A drop breaks the crystal and starts the fall,
    // and the pieces used to hang over the page inside while it showed through. Now they fly out past the camera, growing as
    // they come, and are gone before the way in opens.
    float gone = smoothstep(0.0, max(uCrystalOut.x, 0.01), dive);
    vec2 cu = q / (max(uCrystalSize, 0.05) * (1.0 + uCrystalOut.y * gone)) * vec2(uRes.y / uRes.x, 1.0) * 0.5 + 0.5;
    if (all(greaterThan(cu, vec2(0.0))) && all(lessThan(cu, vec2(1.0)))) {
        vec4 crystal = textureLod(uCrystal, cu, 0.0) * (1.0 - gone);
        colour = colour * (1.0 - crystal.a) + crystal.rgb;
    }
    return colour;
}

// A colour turned round the colour wheel by so many radians: an iris's second colour.
vec3 hueTurn(vec3 c, float a) { const vec3 k = vec3(0.57735); float co = cos(a), si = sin(a); return c * co + cross(k, c) * si + k * dot(k, c) * (1.0 - co); }
// A four-pointed glint and a heart, as the lights in an anime eye are drawn: how far inside each a place is.
float glint(vec2 p, float size) { return size - pow(pow(abs(p.x), 0.55) + pow(abs(p.y), 0.55), 1.818) * 0.36; }
float heart(vec2 p, float size) {                               // size: its height
    p = p / size + vec2(0.0, 0.5); p.x = abs(p.x);
    if (p.y + p.x > 1.0) return (0.353553 - length(p - vec2(0.25, 0.75))) * size;
    vec2 a = p - vec2(0.0, 1.0), b = p - 0.5 * max(p.x + p.y, 0.0); return -sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y) * size;
}
// An anime iris: dark above and bright below in flat steps, a pool of light at the bottom, and rays the music draws.
// look (settings doodle.anime_looks; the owner, Dec 28, 2026: "even more realistic and different anime eyes like the girls"):
// 0 the plain one, 1 an idol's, with little stars in it, 2 two colours, one over the other, 3 cut like a gem, 4 a night sky,
// 5 a flower round the pupil. uAnimeReal: how much of the finer drawing every one has (the fibres, a second colour coming up
// from below, the lid's hard shadow across the top, a rim of light round the bottom); at 0 the plain one is the eye as it was.
vec3 animeIris(vec2 q, float px, float pr, vec3 tone, int look, float seed) {
    float r = length(q), turn = fract(atan(q.x, -q.y) / (2.0 * PI) + 0.5), t = smoothstep(0.60, -0.85, q.y + 0.06 * sin(q.x * 9.0)); t = mix(t, floor(t * 4.0 + 0.5) / 4.0, 0.65);
    float real = uAnimeReal, way = hash(seed + 21.0) < 0.5 ? -1.0 : 1.0, line = q.y + 0.10 - 0.05 * sin(q.x * 7.0 + seed);
    vec3 bright = min(tone * 3.2 + 0.10, vec3(1.0)), dark = tone * 0.30, low = clamp(hueTurn(bright, way * (look == 2 ? 1.5 : 0.55)), 0.0, 1.0);
    vec3 lit = mix(bright, low, look == 2 ? inside(-line, px * 2.0) : 0.6 * real * smoothstep(0.25, -0.75, q.y));
    if (look == 4) { dark = tone * 0.10; lit = mix(min(tone * 1.5 + 0.03, vec3(1.0)), low, 0.7 * smoothstep(0.1, -0.8, q.y)); }
    vec3 c = mix(dark, lit, t);
    float n = 72.0, u = turn * n, h = hash(floor(u) + 3.0), far = 1.0 - (0.12 + 0.50 * bandAt((floor(u) + 0.5) / n)) * (0.5 + 0.5 * h), wide = (0.5 - abs(fract(u) - 0.5)) * 2.0 * PI * r / n;
    c = mix(c, mix(lit, PAPER, 0.45), inside(min(wide - 0.010, (r - far) * 0.3), px) * smoothstep(0.35, -0.10, q.y) * 0.85);
    if (real > 0.0) {                                           // fine fibres from the pupil outward, and the ragged ring part of the way out
        float fibre = noise(turn * 170.0 + seed * 3.0) - 0.5, body = smoothstep(pr + 0.02, pr + 0.22, r) * (1.0 - smoothstep(0.70, 0.88, r));
        c *= 1.0 + 0.45 * real * fibre * body;
        float collar = pr + 0.20 + 0.035 * sin(turn * 2.0 * PI * 13.0 + seed) + 0.02 * sin(turn * 2.0 * PI * 31.0);
        c = mix(c, mix(lit, PAPER, 0.35), real * 0.45 * inside(0.016 - abs(r - collar), px) * smoothstep(0.45, -0.20, q.y));
    }
    if (look == 1) {                                            // an idol's: little stars low in it, each coming and going in its own time
        for (int i = 0; i < 5; i++) {
            float fi = float(i), a = PI * (1.12 + 0.19 * fi) + 0.3 * (hash(seed + fi * 7.0) - 0.5), out_ = 0.50 + 0.22 * hash(seed + fi * 3.0 + 1.0);
            float twinkle = 0.55 + 0.45 * sin(uFlowTime * 2.0 * PI * (3.0 + fi) + fi * 2.1);
            c = mix(c, vec3(1.0), 0.9 * inside(glint(q - out_ * vec2(cos(a), sin(a)), 0.030 + 0.022 * twinkle), px));
        }
    }
    if (look == 2) c = mix(c, mix(lit, vec3(1.0), 0.6), 0.7 * inside(0.014 - abs(line), px) * step(pr + 0.04, r));     // two colours: a wavy line of light where they meet
    if (look == 3) {                                            // cut like a gem: two rings of facets, each lit by how it faces the lamp
        float cuts = 14.0, outer = step(0.55, r), ft = turn * cuts + 0.5 * outer, facet = floor(ft), across = abs(fract(ft) - 0.5);
        float th = 2.0 * PI * ((facet + 0.5 - 0.5 * outer) / cuts - 0.5), shine = 0.5 + 0.5 * dot(vec2(sin(th), -cos(th)), normalize(uLamp.xy + 1e-4)) * (outer * 2.0 - 1.0);
        c = mix(c * 0.55, mix(lit, vec3(1.0), 0.35), smoothstep(0.15, 0.95, shine + 0.25 * (hash(facet + 9.0 * outer + seed) - 0.5)));
        c = mix(c, mix(lit, PAPER, 0.6), 0.55 * inside(0.008 - min((0.5 - across) * 2.0 * PI * r / cuts, abs(r - 0.55)), px) * step(pr + 0.03, r));
    }
    if (look == 4) {                                            // a night sky: small stars, more of them low down, and a pale band across
        vec2 g = q * 11.0 + seed, cell = floor(g); float hs = hash(cell.x * 7.3 + cell.y * 91.7), spot = length(fract(g) - 0.5 - 0.3 * (vec2(hs, hash(hs * 57.0)) - 0.5));
        c = mix(c, vec3(1.0), 0.85 * inside((0.10 * hs * hs - spot) / 11.0, px) * step(pr + 0.05, r) * smoothstep(0.5, -0.3, q.y));
        float band_ = (q.y + 0.25 + 0.35 * q.x) / 0.16; c += lit * 0.22 * exp(-band_ * band_) * (0.6 + 0.4 * noise(q.x * 6.0 + seed));
    }
    if (look == 5) {                                            // a flower: petals round the pupil
        float lobe = 0.5 + 0.5 * cos(turn * 2.0 * PI * 7.0 + seed), reach = pr + 0.14 + 0.38 * pow(lobe, 0.7);
        c = mix(c, mix(lit, PAPER, 0.30), 0.60 * inside(reach - r, px) * step(pr + 0.02, r));
        c = mix(c, dark, 0.5 * inside(0.010 - abs(r - reach), px));
    }
    c = mix(c, mix(lit, vec3(1.0), 0.45), inside(1.0 - length((q - vec2(0.0, -0.60)) / vec2(0.52, 0.22)), px * 3.0) * 0.75);
    c = mix(c, tone * 0.22, inside(0.075 - abs(r - pr - 0.06), px) * 0.8);
    if (real > 0.0) {                                           // the upper lid's shadow across the top, hard-edged as a cel is painted, and a rim of light round the bottom
        c = mix(c, dark * 0.6, real * 0.60 * inside(q.y - 0.30 + 0.10 * q.x * q.x + 0.03 * sin(q.x * 5.0 + seed), px * 2.0));
        c = mix(c, mix(lit, vec3(1.0), 0.55), real * 0.6 * inside(0.016 - abs(r - 0.80), px) * smoothstep(-0.15, -0.65, q.y));
    }
    return mix(c, INK, inside(r - 0.90 + 0.13 * smoothstep(-0.1, 0.9, q.y), px));
}
// The same in ink alone. 1: ring in ring. 2: all black, a thin light along the bottom. 3: ink running down from the lid in
// strokes the music lengthens. 4: a black dot.
vec3 inkIris(vec2 q, float px, float pr, vec3 tone, int style) {
    float r = length(q), n = 58.0, u = fract(atan(q.x, -q.y) / (2.0 * PI) + 0.5) * n, h = hash(floor(u) + 5.0), loud = bandAt((floor(u) + 0.5) / n), wide = (0.5 - abs(fract(u) - 0.5)) * 2.0 * PI * r / n;
    vec3 wash = mix(PAPER, min(tone * 2.6 + 0.12, vec3(1.0)), 0.55); float ink = inside(r - 0.84 - 0.02 * sin(u * 0.65), px);
    if (style == 1) { ink = max(ink, inside(0.026 + 0.016 * q.y - abs(r - 0.60), px)); ink = max(ink, inside(0.018 - abs(r - pr - 0.09), px)); ink = max(ink, inside(min(wide - 0.030, (r - 0.60) * (0.80 - r) * 4.0), px) * step(h, 0.25 + 0.6 * loud)); ink = max(ink, inside(min(0.012 - abs(fract(q.y * 9.0 + 0.4 * q.x) - 0.5) / 9.0 + 0.010, q.y - 0.22), px)); }
    if (style == 2) ink = max(ink, 1.0 - inside(min(0.055 + 0.05 * loud - abs(r - 0.70), -q.y - 0.25 - 0.1 * h), px));
    if (style == 3) ink = max(ink, inside(min(wide - 0.016, r - 1.0 + mix(0.16 + 0.34 * loud * h, 1.1, smoothstep(-0.25, 0.35, q.y + 0.25 * (h - 0.5)))), px));
    if (style == 4) ink = 1.0;
    return mix(wash, INK, ink);
}
// The lights in an anime eye: a great oval the way the light stands, a small one across from it, and a four-pointed glint.
// Each look has its own: an idol's a second glint and a row of bubbles, the two-coloured one a window with its bars, the gem
// a lozenge, the night sky a crescent moon, the flower a heart.
float sparkle(vec2 q, float px, int style, int look) {
    vec2 at = uLamp.xy * vec2(0.80, 0.92), d = q - at, s = q - vec2(-at.x * 0.85, 0.20 + at.y * 0.3); float c = cos(0.35), n = sin(0.35);
    d = vec2(c * d.x - n * d.y, n * d.x + c * d.y); float big = 0.21 - length(d * vec2(1.0, 0.72)), small = 0.10 - length(q + at * vec2(0.85, 0.95)), star = 0.060 - pow(pow(abs(s.x), 0.55) + pow(abs(s.y), 0.55), 1.818) * 0.36;
    if (style == 0 && look == 1) { star = max(star, glint(q + at * vec2(0.25, 0.55) + vec2(0.0, 0.42), 0.045)); for (int i = 0; i < 3; i++) small = max(small, 0.030 - 0.006 * float(i) - length(d + vec2(0.05 + 0.085 * float(i), 0.27 + 0.03 * float(i)))); }
    if (style == 0 && look == 2) big = min(0.17 - max(abs(d.x), abs(d.y) * 0.8), min(abs(d.x), abs(d.y)) - 0.014);
    if (style == 0 && look == 3) { big = 0.20 - (abs(d.x) + abs(d.y) * 0.75); vec2 e = q + at * vec2(0.85, 0.95); small = 0.085 - (abs(e.x) + abs(e.y)); }
    if (style == 0 && look == 4) big = min(0.19 - length(d), length(d - vec2(0.075, 0.05)) - 0.155);
    if (style == 0 && look == 5) big = heart(d, 0.44);
    return max(max(inside(big, px), inside(small, px)), style == 0 ? inside(star, px) : 0.0);
}
// An animal's iris, where it is not the usual one (the owner, Dec 29, 2026: "some animal eyes in the same style"). 1: a net of
// dark veins over a bright ground with pale flecks, as a snake's or a frog's; the veins run out from the pupil as far as their
// band of the music is loud. 2: facets, as a fly's, each with a glint that swells with its band. 3: rings of small scales in
// stripes of two colours with only a hole to see through, as a chameleon's; the stripes go slowly round.
vec3 beastIris(vec2 q, float px, float pr, vec3 tone, int pattern, float seed) {
    float r = length(q), t = (r - pr) / max(1.0 - pr, 0.05), turn = fract(atan(q.x, -q.y) / (2.0 * PI) + 0.5), loud = bandAt(turn);
    vec3 colour = tone * (1.25 + 1.0 * smoothstep(0.0, 0.8, t));
    if (pattern == 2) {
        vec2 u = q * (1.0 + 0.35 * r * r) * 10.0; const vec2 hx = vec2(1.0, 1.7320508);
        vec2 a = mod(u, hx) - 0.5 * hx, b = mod(u - 0.5 * hx, hx) - 0.5 * hx, gv = dot(a, a) < dot(b, b) ? a : b, id = u - gv;
        float h = hash(id.x * 7.3 + id.y * 91.7 + seed), edge = 0.5 - max(abs(gv.x), dot(abs(gv), vec2(0.5, 0.8660254))), far = length(id) / 10.0;
        float own = bandAt(fract(atan(id.x, -id.y) / (2.0 * PI) + 0.5)), cellPx = px * 10.0;
        colour = mix(tone * (0.85 + 1.5 * h), hueTurn(tone, 0.9) * 1.7, 0.5 * hash(h * 57.0)) * (0.45 + 0.55 * smoothstep(pr, pr + 0.55, far));
        colour = mix(colour, PAPER, inside(0.06 + 0.10 * own - length(gv - vec2(-0.13, 0.15)), cellPx));
        return mix(colour, INK, inside(0.075 - edge, cellPx) * 0.9);
    }
    if (pattern == 3) {
        float rings = t * 6.0, k = floor(rings), n = 14.0 + 7.0 * k, u = turn * n + 0.5 * mod(k, 2.0), bump = 0.13 + 0.07 * bandAt(fract((floor(u) + 0.5) / n));
        vec2 f = vec2(fract(u) - 0.5, fract(rings) - 0.5); float d = length(max(abs(f) - 0.25, 0.0)) - bump;
        float soft = max(px * 6.0 / max(1.0 - pr, 0.05), px * n / (2.0 * PI * max(r, 0.05)));
        float stripe = smoothstep(-0.25, 0.25, sin(turn * 2.0 * PI * 5.0 + 0.6 * k + uFlowTime * 2.0 * PI * 6.0));
        colour = mix(tone * (1.0 + 0.25 * k), hueTurn(tone, 1.2) * 1.9, stripe) * (0.8 + 0.4 * hash(floor(u) * 7.3 + k * 91.7 + seed));
        colour = mix(INK, colour, inside(-d - 0.03, soft));
        colour = mix(colour, PAPER, inside(0.07 - length(f - vec2(-0.09, 0.11)), soft) * 0.85);
        return mix(colour, PAPER, inside(0.035 - abs(t - 0.05), px / max(1.0 - pr, 0.05)));
    }
    // The net: the lines between jittered cells, drawn out long the way the iris runs.
    vec2 g = vec2(turn * 40.0, r * 7.0), cell = floor(g), f = fract(g); float near = 9.0, next = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 o = vec2(float(i), float(j)); float id = mod(cell.x + o.x, 40.0) * 7.3 + (cell.y + o.y) * 91.7 + seed;
        vec2 at = o + 0.5 + 0.76 * (vec2(hash(id), hash(id + 13.7)) - 0.5) - f; at.x *= max(1.1 * r, 0.25);
        float far = dot(at, at); if (far < near) { next = near; near = far; } else next = min(next, far);
    }
    float vein = sqrt(next) - sqrt(near), reach = 0.40 + 0.75 * loud;
    colour = mix(colour, PAPER, 0.6 * smoothstep(0.13, 0.03, sqrt(near)));
    colour = mix(colour, INK, inside(0.085 - vein, px * 7.0) * (1.0 - smoothstep(reach - 0.18, reach, t)) * 0.9);
    colour = mix(colour, mix(tone * 2.4, PAPER, 0.45), inside(0.016 - abs(t - 0.05), px / max(1.0 - pr, 0.05)) * 0.8);
    return mix(colour, tone * 0.5, smoothstep(0.86, 0.97, r));
}

// The coat round an animal's eye, in ink on the page. kind: 1 fur, 2 feathers, 3 scales, 4 spotted skin. at: the place along the
// eye, -1 to 1; g: how far out from the lid; side: 1 over the eye, -1 under it; round_: 1 at the middle of the eye, 0 at its
// corners. It moves a little with the music: fur stands longer, feathers ruffle, spots swell, each with its own band.
vec3 coat(vec3 page, int kind, float at, float g, float side, float round_, float fp, float seed) {
    float reach = (kind == 2 ? 0.30 : kind == 3 ? 0.15 : 0.20) * (side > 0.0 ? 1.0 : 0.72) * pow(round_, 0.35);
    if (g > reach + 0.07) return page;
    float loud = bandAt(0.5 * abs(at)), mark = 0.0, bare = 0.0;     // bare: how much of the page is cleared to paper here
    if (kind == 1) {
        // Fur: short strokes that lean away from the middle of the eye; the coat ends in tufts.
        float tips = reach * (0.62 + 0.38 * noise(at * 70.0 + seed * 7.0)), far = g / max(tips, 1e-3); bare = inside(tips - g, fp);
        for (int k = 0; k < 2; k++) {
            float fk = float(k), n = k == 0 ? 54.0 : 37.0, lean = 0.4 * at + 0.15 * sin(uFlowTime * 2.0 * PI * 3.0 + at * 3.0 + fk * 2.0);
            float u = at * n - g * 60.0 * lean + fk * 0.37, line = floor(u), h = hash(line * 7.3 + fk * 57.0 + seed * 31.0);
            float rows = g / 0.058 + h, along = fract(rows), h2 = hash(line * 91.7 + floor(rows) * 13.1 + fk * 5.0), len = 0.50 + 0.38 * loud, lpx = fp * n * 2.0;
            mark = max(mark, smoothstep(0.75 * lpx, -0.75 * lpx, abs(fract(u) - 0.5) - 0.20 * (1.0 - along / len)) * step(along, len) * step(h2, 1.0 - 0.6 * far));
        }
        mark *= bare;
    } else if (kind == 4) {
        // Spotted skin: dots and little rings, bigger by the lid.
        float rim = reach * (0.70 + 0.30 * noise(at * 23.0 + seed * 7.0)), far = g / max(rim, 1e-3); bare = inside(rim - g, fp);
        vec2 gq = vec2(at * 17.0, g / 0.030), cell = floor(gq); float h = hash(cell.x * 7.3 + cell.y * 91.7 + seed * 31.0), h2 = hash(h * 57.0 + 3.0);
        float dist = length(fract(gq) - 0.5 - 0.24 * (vec2(h2, hash(h2 * 91.0)) - 0.5)), size = (0.12 + 0.30 * h) * (1.0 - 0.7 * far) * (0.65 + 0.7 * loud), spx = fp / 0.030;
        mark = (h2 < 0.3 ? inside(0.06 - abs(dist - size), spx) : inside(size - dist, spx)) * bare;
    } else {
        // Feathers and scales: rows of tips that lie over one another like tiles; a feather has its shaft and its barbs.
        float high = kind == 2 ? 0.060 : 0.034, n = kind == 2 ? 11.0 : 21.0, wide = 0.5 / n, rows = g / high, row = floor(rows), wind = uFlowTime * 2.0 * PI * 4.0, sway = kind == 2 ? 0.10 * (0.3 + loud) : 0.0;
        float u = at * n + 0.5 * mod(row, 2.0) + sway * sin(wind + row * 1.7), u1 = at * n + 0.5 * mod(row + 1.0, 2.0) + sway * sin(wind + (row + 1.0) * 1.7);
        vec2 f = vec2(fract(u) - 0.5, fract(rows)), f1 = vec2(fract(u1) - 0.5, fract(rows) - 1.0);
        float tip = (length(vec2(f.x / 0.5, f.y / 0.92)) - 1.0) * 0.5 * (0.5 * wide + 0.92 * high);
        // Which are there: fewer rows where the edge of the coat comes in, so the coat ends in tips.
        float there = step(row * high, reach * (0.70 + 0.30 * noise((floor(u) + 0.5) / n * 9.0 + seed * 7.0))), there1 = step((row + 1.0) * high, reach * (0.70 + 0.30 * noise((floor(u1) + 0.5) / n * 9.0 + seed * 7.0)));
        bool own = tip < 0.0; bare = own ? there : there1; vec2 in_ = own ? f : f1;
        mark = inside(0.0032 - abs(tip), fp) * there;
        if (kind == 2) {
            float v = (in_.y * 1.6 - abs(in_.x) * 2.2) * 4.0, vpx = 4.0 * (1.6 * fp / high + 2.2 * fp / wide);
            mark = max(mark, max(smoothstep(0.75 * vpx, -0.75 * vpx, abs(fract(v) - 0.5) * 2.0 - 0.22) * 0.7, inside(0.0016 - abs(in_.x) * wide, fp)) * inside(abs(tip) - 0.004, fp) * bare);
        } else if (own) mark = max(mark, inside(0.0030 - length(vec2(f.x * wide, (f.y - 0.38) * high)), fp) * there);
    }
    return mix(mix(page, PAPER, 0.93 * bare), INK, 0.92 * mark);
}

struct Eye { vec4 seat, lid, mood, look, kind, tone, more, art, beast; };
Eye eyeOf(int i) { return Eye(texelFetch(uLids, ivec2(i, 0), 0), texelFetch(uLids, ivec2(i, 1), 0), texelFetch(uLids, ivec2(i, 2), 0), texelFetch(uLids, ivec2(i, 3), 0), texelFetch(uLids, ivec2(i, 4), 0), texelFetch(uLids, ivec2(i, 5), 0), texelFetch(uLids, ivec2(i, 6), 0), texelFetch(uLids, ivec2(i, 7), 0), texelFetch(uLids, ivec2(i, 8), 0)); }
vec2 into(vec2 p, vec4 seat) { p -= seat.xy; float c = cos(seat.w), s = sin(seat.w); return vec2(c * p.x + s * p.y, c * p.y - s * p.x) / max(seat.z, 1e-3); }
// How high the upper and the lower lid are at x along the eye. cut: lids in straight strokes, as a quick pen makes them.
vec2 lids(vec4 lid, vec4 mood, float x, float cut) {
    float s = x / lid.x, t = max(1.0 - s * s, 0.0), k = pow(t, mood.z), kUp = mix(k, min(1.0, 6.5 * (1.0 - min(abs(s), 1.0))) * (0.94 + 0.06 * t), cut), kDown = mix(k, min(1.0, 2.6 * (1.0 - min(abs(s), 1.0))), cut);
    float up = lid.y * kUp * (1.0 + mood.x * s), down = lid.z * kDown * (1.0 + mood.y * s), middle = -0.22 * down;
    return vec2(mix(middle, up, lid.w), mix(middle, -down, lid.w));
}

// One big eye. d: the place in it, in its own units; px a pixel there. hole: how much of the pixel is its pupil.
vec3 eyeball(Eye e, vec2 d, vec2 edge, float px, float dive, float seed, out float hole) {
    float within = min(edge.x - d.y, d.y - edge.y), size = IRIS * e.look.w, anime = e.more.x; int style = int(e.more.z + 0.5);
    // The eyeball: white paper, hatched where the lids shade it.
    float shade = exp(-(edge.x - d.y) / 0.050) + 0.55 * exp(-(d.y - edge.y) / 0.034) + 0.75 * smoothstep(0.72, 1.0, abs(d.x) / e.lid.x);
    float stroke = abs(fract((d.x * 0.45 + d.y) * 58.0 + 0.6 * noise(d.x * 30.0)) - 0.5) * 2.0, stroke2 = abs(fract((d.x - d.y * 0.35) * 62.0 + 0.5 * noise(d.y * 24.0)) - 0.5) * 2.0;
    float w1 = clamp(shade * 0.75 - 0.10, 0.0, 0.92), w2 = clamp(shade * 0.85 - 0.48, 0.0, 0.9), soft = px * 70.0;
    float hatch = max(smoothstep(soft, -soft, stroke - w1) * step(0.02, w1), smoothstep(soft, -soft, stroke2 - w2) * step(0.02, w2));
    // The same shade by other techniques of the pen.
    int tech = int(e.art.x + 0.5);
    if (tech == 1) { vec2 g = d * 88.0 + vec2(0.0, 0.5 * floor(d.x * 88.0)), cell = floor(g); float h = hash(cell.x * 7.3 + cell.y * 91.7); hatch = inside((0.50 * sqrt(clamp(shade * 0.85 - 0.04, 0.0, 1.0)) * (0.7 + 0.3 * h) - length(fract(g) - 0.5 + 0.22 * (vec2(h, hash(h * 57.0)) - 0.5))) / 88.0, px); }
    if (tech == 2) { float stroke3 = abs(fract(d.x * 60.0 + 0.4 * noise(d.y * 20.0)) - 0.5) * 2.0; hatch = max(max(smoothstep(soft, -soft, stroke - 0.24) * smoothstep(0.16, 0.30, shade), smoothstep(soft, -soft, stroke2 - 0.24) * smoothstep(0.50, 0.66, shade)), smoothstep(soft, -soft, stroke3 - 0.24) * smoothstep(0.95, 1.15, shade)); }
    if (tech == 3) { float follow_ = abs(fract(min(edge.x - d.y, (d.y - edge.y) * 1.3) * 34.0 + 0.3 * noise(d.x * 14.0)) - 0.5) * 2.0; hatch = smoothstep(soft * 0.6, -soft * 0.6, follow_ - clamp(shade * 0.9 - 0.08, 0.0, 0.9)) * step(0.10, shade); }
    if (tech == 4) { float loop_ = abs(fract((d.x * 0.45 + d.y) * 36.0 + 2.6 * noise(d.x * 9.0 + d.y * 7.0)) - 0.5) * 2.0, loop2 = abs(fract((d.x - d.y * 0.6) * 30.0 + 2.2 * noise(d.y * 11.0 - d.x * 5.0)) - 0.5) * 2.0; hatch = max(smoothstep(soft * 0.6, -soft * 0.6, loop_ - 0.30) * smoothstep(0.14, 0.30, shade), smoothstep(soft * 0.5, -soft * 0.5, loop2 - 0.30) * smoothstep(0.55, 0.75, shade)); }
    vec3 here = mix(mix(PAPER * 1.02, vec3(0.95, 0.90, 0.78), 0.8 * e.art.y), INK, hatch * 0.92 * (1.0 - anime * (style == 0 ? 1.0 : 0.45))); here = mix(here, vec3(0.72, 0.75, 0.86), (style == 0 ? anime : 0.0) * inside(0.060 - (edge.x - d.y), px));
    vec2 gaze = e.look.xy, seen = gaze * vec2(0.32 * e.lid.x, 0.105 * (e.lid.y + e.lid.z)), q = (d - seen) / size;
    // Turned away, the iris is seen aslant: narrower the way it looks.
    vec2 way = gaze / max(length(gaze), 1e-3); q += way * dot(q, way) * 0.16 * min(length(gaze), 1.2);
    q.y *= 1.0 - 0.20 * anime;                                  // an anime iris is taller than it is wide
    float r = length(q), a = atan(q.y, q.x), ip = px / size, edge_ = r + (0.008 * sin(a * 38.0) + 0.005 * sin(a * 91.0)) * (1.0 - anime);
    float pr = min(e.look.z * mix(pupilAt(int(e.kind.x + 0.5), a), pupilAt(int(e.kind.y + 0.5), a), e.kind.z), 0.90);
    vec3 ring = iris(q, ip, pr, e.tone.rgb, e.kind.w, e.tone.a, seed);
    if (tech == 1) {                                            // a stippled iris: dots, bigger where their band of the music is loud
        vec2 g = vec2(atan(q.x, -q.y) / (2.0 * PI) * 120.0 + 60.0, r * 30.0), cell = floor(g); float h = hash(cell.x * 7.3 + cell.y * 91.7 + seed), far = length((fract(g) - 0.5) * vec2(2.0 * PI * r / 120.0, 1.0 / 30.0));
        ring = mix(e.tone.rgb * (0.75 + 1.1 * smoothstep(0.0, 0.7, (r - pr) / max(1.0 - pr, 0.05))), PAPER, inside(0.015 * (0.35 + 0.65 * h) * (0.55 + 1.0 * bandAt((cell.x + 0.5) / 120.0)) - far, ip) * step(pr + 0.03, r) * (1.0 - smoothstep(0.90, 0.97, r)));
    }
    int look = int(e.art.w);                                    // an anime eye's look, and with it (the fraction) a number of its own
    if (anime > 0.0) ring = mix(ring, style == 0 ? animeIris(q, ip, pr, e.tone.rgb, look, seed + 100.0 * fract(e.art.w)) : inkIris(q, ip, pr, e.tone.rgb, style), anime);
    if (e.beast.x > 0.0 && e.beast.z > 0.5) ring = mix(ring, beastIris(q, ip, pr, e.tone.rgb, int(e.beast.z + 0.5), seed), e.beast.x);   // an animal's own iris
    if (uPhotoShow > 0.0) ring = mix(ring, mix(textureLod(uPicture, clamp(0.5 + q * vec2(0.36, 0.5), 0.0, 1.0), 2.0).rgb * 0.8, PAPER, smoothstep(0.35, 0.9, ring.r)), 0.55 * uPhotoShow);
    // Light that has come in through the front lands on the far side of the iris, as it does in a real eye.
    float lit = max(dot(q / max(r, 1e-3), -normalize(uLamp.xy + 1e-4)), 0.0); ring *= 0.85 + 0.85 * lit * lit * smoothstep(0.25, 0.80, r) * (1.0 - smoothstep(0.85, 1.0, r));
    ring *= 1.0 - 0.55 * exp(-max(edge.x - d.y, 0.0) / 0.040);
    here = mix(here, ring, inside(1.0 - edge_, ip));
    here = mix(here, INK, inside(0.026 - abs(edge_ - 0.985), ip));
    float pupil = inside(pr - r, ip); hole = pupil;
    here = mix(here, deep(q / e.look.z, gaze, dive, e.tone.rgb), pupil);
    // The light in the wet of it, cut off by the upper lid's lashes; it slides as the eye turns.
    // Falling in, the light goes with the crystal, before the way in opens: it used to stay half there until nearly half way
    // down, a glassy shape lying over the page inside (the owner, Dec 28, 2026: "the shards are going on top of the eye layer").
    float stays = 1.0 - smoothstep(0.0, max(uCrystalOut.x, 0.01) * 1.3, dive);
    float by = max(e.beast.w, 1.0);                             // an animal's iris is bigger: the light keeps its size on the page
    vec4 light = gleam(q * by + gaze * 0.22, ip * by) * stays;
    if (anime > 0.0) light = mix(light, vec4(sparkle(q + gaze * 0.12, ip, style, look)) * stays, anime);
    float lash = 0.030 + 0.030 * abs(fract(d.x * 26.0 + 0.3 * sin(d.x * 40.0)) - 0.5) * 2.0; light *= mix(inside(edge.x - d.y - lash, px * 2.0), 1.0, anime);
    if (uPhotoShow > 0.0) light.rgb *= mix(vec3(1.0), 0.30 + 1.1 * textureLod(uPicture, clamp(0.5 + q * vec2(0.5, 0.6), 0.0, 1.0), 2.0).rgb, 0.7 * uPhotoShow * (1.0 - anime));
    here = 1.0 - (1.0 - here) * (1.0 - light.rgb); hole *= 1.0 - light.a;
    // The tear along the lower lid, with glints that run as the light moves.
    float tear = d.y - edge.y - 0.016, glint = smoothstep(0.62, 0.80, noise(d.x * 24.0 + uLamp.x * 9.0)); here = mix(here, mix(vec3(0.62, 0.66, 0.74), vec3(1.0), glint), inside(0.0035 - abs(tear), px) * (0.35 + 0.65 * glint));
    // The lids' own edge, the upper one heavier.
    float pen = (d.y > 0.5 * (edge.x + edge.y) ? 0.012 : 0.0075) * max(e.art.z, 0.5) * (1.0 + 0.6 * e.beast.x);
    here = mix(here, INK, inside(pen - within, px)); hole *= inside(within - pen, px);
    return here;
}

void main() {
    float aspect = uRes.x / uRes.y;
    vec2 screen = (vUV - 0.5) * 2.0 * vec2(aspect, 1.0);
    // Falling, the camera rolls round (whole turns by the end, so the page inside is met upright) and weaves a little.
    { float c = cos(uDiveTrip.x), s = sin(uDiveTrip.x); screen = mat2(c, s, -s, c) * screen + uDiveTrip.zw; }
    float zoom = uZoom * max(aspect / 1.7778, 1.0);             // a wider picture than the page: come closer, so it still fills
    // Falling into the first eye's pupil: the camera closes in on one fixed point, by the same factor every moment.
    Eye first = eyeOf(0);
    vec2 seen0 = first.look.xy * vec2(0.32 * first.lid.x, 0.105 * (first.lid.y + first.lid.z)); float c0 = cos(first.seat.w), s0 = sin(first.seat.w);
    vec2 target = first.seat.xy + first.seat.z * vec2(c0 * seen0.x - s0 * seen0.y, s0 * seen0.x + c0 * seen0.y);
    float span = IRIS * first.look.w * first.look.z * first.seat.z;      // the pupil's radius on the page
    float end = COVER / span, near = min(exp(log(end) * uDive) * (1.0 + uDiveKick), end);
    vec2 p = screen / zoom / near + target * (1.0 - 1.0 / near) / (1.0 - 1.0 / end);
    float px = 2.0 / uRes.y / zoom / near;
    vec3 colour = vec3(0.0);
    float shown = 1.0;                                          // how much of this pixel is still to be painted
    for (int depth = 0; depth < 2; depth++) {
        // Which eye is this pixel in? The one it lies deepest in; a line where two meet. Outside, which lid is nearest?
        float best = -1e3, second = -1e3, close = 1e3, closeSide = 1.0, closeBrow = 0.0, closeAt = 0.0, closeSize = 1.0, closeSlant = 0.0, closeAnime = 0.0, closeWay = 1.0, closeStyle = 0.0, wing = -1.0;
        int which = 0, closeEye = 0; vec2 pull = vec2(0.0);
        for (int i = 0; i < 7; i++) {
            vec4 seat = texelFetch(uLids, ivec2(i, 0), 0); if (seat.z < 0.03) continue;
            vec4 lid = texelFetch(uLids, ivec2(i, 1), 0), mood = texelFetch(uLids, ivec2(i, 2), 0), more = texelFetch(uLids, ivec2(i, 6), 0);
            vec2 d = into(p, seat), edge = lids(lid, mood, d.x, more.w); float across = 1.0 - abs(d.x) / lid.x;
            float within = min(min(edge.x - d.y, d.y - edge.y), across * 0.5) * seat.z;
            if (within > best) { second = best; best = within; which = i; } else second = max(second, within);
            // An inked eye's upper lid runs on past the outer corner, thinning out.
            if (more.x > 0.0 && more.z > 0.5) {
                float at = (-more.y * d.x - 0.86 * lid.x) / 0.24; vec2 top = lids(lid, mood, -more.y * 0.84 * lid.x, more.w);
                if (at > 0.0 && at < 1.0) wing = max(wing, (0.026 * (1.0 - at) - abs(d.y - top.x - 0.018 + at * (0.05 + 0.04 * float(i % 3)))) * seat.z * more.x);
            }
            if (across > 0.0) {
                float side = d.y > 0.5 * (edge.x + edge.y) ? 1.0 : -1.0, gone = side > 0.0 ? d.y - edge.x : edge.y - d.y;
                if (gone > 0.0) {
                    if (gone * seat.z < close) { close = gone * seat.z; closeSide = side; closeBrow = mood.w; closeAt = d.x / lid.x; closeSize = seat.z; closeSlant = mood.x; closeAnime = more.x; closeWay = more.y; closeStyle = more.z; closeEye = i; }
                    // The page is pulled with the lids, the pull dying away outwards.
                    float k1 = pow(across * (2.0 - across), 1.12), gap = 0.285 * k1 - side * (side > 0.0 ? edge.x : edge.y), k = clamp(1.0 - gone / max(0.6, 4.4 * abs(gap)), 0.0, 1.0);
                    pull += vec2(-sin(seat.w), cos(seat.w)) * side * gap * k * k * seat.z;
                }
            }
        }
        vec3 here = INK; float hole = 0.0, cover = inside(best, px);
        if (cover < 1.0) {
            vec2 drawn = flowed(p + pull), uv = vec2(drawn.x / 3.5556, drawn.y * 0.5) + 0.5;
            float lod = max(log2(px * uPageRows * 0.5) - 0.35, 0.0);
            here = depth == 0 ? textureLod(uPage, uv, lod).rgb : textureLod(uNext, uv, lod).rgb;
            if (uPhotoRing + uPhotoClear > 0.0) {               // the picture shows through the ink: a little all over, more in windows that drift and open with the bass, most in a beat's ring
                float r = length(p), t = uFlowTime * 2.0 * PI, open_ = sin(p.x * 2.1 + t * 2.0 + 1.5 * sin(p.y * 1.7 - t)) * sin(p.y * 2.6 - t * 3.0 + 1.2 * sin(p.x * 1.9 + t * 2.0)), bare = uPhotoClear * (1.0 + 0.8 * smoothstep(0.05, 0.75, open_ + 0.45 * uBandsA.y)); for (int i = 0; i < 4; i++) { float d = (r - uRings[i]) / 0.17; bare = max(bare, exp(-d * d) * min(uRingPower[i] * 1.3, 1.0) * uPhotoRing); }
                vec3 photo = textureLod(uPicture, uv, 0.0).rgb; photo = max(mix(vec3(dot(photo, vec3(0.30, 0.59, 0.11))), photo, 1.15), 0.0);
                photo = min(0.03 + 1.06 * mix(photo, sqrt(photo), 0.25), vec3(1.0)); bare = min(bare, 0.92);
                // The pen's lines stay black over it, until a window is wide open.
                float line = smoothstep(0.10, 0.75, dot(here, vec3(0.3, 0.59, 0.11)) / max(dot(photo, vec3(0.3, 0.59, 0.11)), 0.06));
                here = mix(here, photo * mix(line, 1.0, smoothstep(0.55, 0.92, bare)), bare);
            }
            // Folds of skin along the lids, the page dark where it goes under them, and a brow when there is a mood for it.
            float g = close / closeSize, round_ = max(1.0 - closeAt * closeAt, 0.0), fp = px / closeSize;
            if (close < 1.0) {
                float fold = closeSide > 0.0 ? 0.046 : 0.036, tuck = fold * sqrt(round_);
                float hairs = abs(fract(closeAt * 46.0 + g * 9.0) - 0.5) * 2.0;
                vec3 bare = here;
                here = mix(here, mix(PAPER, INK, smoothstep(fp * 90.0, -fp * 90.0, hairs - 0.75 * (1.0 - smoothstep(0.0, max(tuck, 1e-3), g)))), inside(tuck - g, fp));
                here = mix(here, INK, inside(0.0035 - abs(g - tuck), fp));
                if (closeSide > 0.0 && abs(closeBrow) > 0.02) {
                    float middle = 0.135 - 0.062 * max(closeBrow, 0.0) + 0.05 * max(-closeBrow, 0.0), inner = -closeAt * sign(closeSlant + 1e-4);
                    float thick = 0.036 * min(abs(closeBrow) * 1.6, 1.0) * pow(round_, 0.6) * (1.0 + 0.45 * inner);
                    float strand = abs(fract(closeAt * 34.0 - g * 16.0) - 0.5) * 2.0;
                    here = mix(here, mix(INK, PAPER, smoothstep(0.78, 0.92, strand)), inside(thick - abs(g - middle) + 0.012 * (strand - 0.5), fp) * step(0.006, thick));
                }
                if (closeAnime > 0.0) {                         // an anime eye: solid lashes that flick up at the outer corner, a crease, a thin brow
                    float outer = -closeAt * closeWay, flick = smoothstep(0.10, 0.95, outer), lash = (0.030 + 0.026 * flick) * pow(round_, 0.28);
                    bool inked = closeStyle > 0.5; float rough = noise(closeAt * 17.0 + 3.0);
                    if (inked) lash = closeSide > 0.0 ? (0.026 + 0.034 * smoothstep(-0.9, 0.7, outer)) * (0.80 + 0.35 * rough) * smoothstep(0.0, 0.12, round_) : 0.013 * smoothstep(0.35, 0.75, rough + 0.35 * outer + 0.2);
                    else if (closeSide > 0.0) lash += 0.075 * flick * pow(round_, 0.15) * max(1.0 - fract(outer * 6.5) * 1.5, 0.0); else lash = 0.010 * pow(round_, 0.4) + 0.020 * flick * max(1.0 - fract(outer * 9.0) * 2.0, 0.0);
                    vec3 drawn_ = mix(bare, PAPER, inside((closeSide > 0.0 ? 0.088 : 0.020) * sqrt(round_) - g, fp)); drawn_ = mix(drawn_, INK, inside(lash - g, fp));
                    if (closeSide > 0.0) { drawn_ = mix(drawn_, INK, inside(0.0045 - abs(g - 0.085 * sqrt(round_)), fp) * step(closeAt * closeAt, 0.82)); float high = 0.175 - 0.07 * max(closeBrow, 0.0) + 0.05 * max(-closeBrow, 0.0); drawn_ = mix(drawn_, INK, inside(0.016 * sqrt(round_) * (1.0 - 0.5 * outer) - abs(g - high), fp)); }
                    if (inked && closeSide > 0.0) drawn_ = mix(drawn_, INK, inside(0.0035 - abs(g - 0.112 * sqrt(round_) - 0.02 * outer), fp) * smoothstep(0.30, 0.45, noise(closeAt * 6.0 + 9.0)));
                    here = mix(here, drawn_, closeAnime);
                }
                vec4 beast = texelFetch(uLids, ivec2(closeEye, 8), 0);   // an animal's eye: its coat round the lids
                if (beast.x > 0.0 && beast.y > 0.5) here = mix(here, coat(here, int(beast.y + 0.5), closeAt, g, closeSide, round_, fp, float(closeEye)), beast.x);
                here *= 1.0 - 0.45 * exp(-g / 0.030);
            }
        }
        here = mix(here, INK, inside(wing, px) * step(-0.5, wing) * (1.0 - cover));
        if (cover > 0.0) {
            Eye e = eyeOf(which); vec2 d = into(p, e.seat); float h;
            vec3 eye = eyeball(e, d, lids(e.lid, e.mood, d.x, e.more.w), px / e.seat.z, depth == 0 ? uDive : 0.0, float(which) * 3.0 + 1.0, h);
            float seam = inside(0.010 - (best - second), px) * step(0.0, second); eye = mix(eye, INK, seam);
            here = mix(here, eye, cover); hole = which == 0 ? h * cover * (1.0 - seam) : 0.0;
        }
        // The page inside sinks into the dark of the pupil's wall.
        here = mix(here, INK, smoothstep(1.48, 1.70, length(p)));
        // Inside the pupil the next page comes up out of the dark as the camera falls.
        float through = depth == 0 ? hole * smoothstep(max(0.02, 0.8 * uCrystalOut.x), 0.30, uDive) : 0.0;
        colour += shown * here * (1.0 - through); shown *= through;
        if (shown < 0.004) break;
        p = (p - target) / span * COVER; px *= COVER / span;
        // The page inside turns against the camera, and is level when the camera gets there.
        { float c = cos(uDiveTrip.y), s = sin(uDiveTrip.y); p = mat2(c, s, -s, c) * p; }
    }
    // The page falls away into shade towards the edges of the picture.
    vec2 v = (vUV - 0.5) * 2.0; colour *= 1.0 - 0.12 * smoothstep(0.6, 1.5, length(v));
    fragColor = vec4(colour, 1.0);
}`;

// doodle_ribbon_vertex.glsl (D55).
const DOODLE_RIBBON_VERTEX = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uHalf;         // the page's half size, in page units
uniform float uPx;          // a page pixel, in page units
uniform vec3 uOrder;        // hidden ink (Dec 29, 2026): x this layer's first place in the order the doodles are drawn; y how many places there are in all (0: no depth, as it was); z how far toward the eye this drawing sits, in places
invariant gl_Position;      // the same place to the last bit in both drawings of a page (doodle_ribbon_depth.glsl, doodle_ribbon.glsl)
uniform float uMorph;       // the clock of change: a whole number is a wave of it
uniform float uTimeNow;
uniform float uSway;
uniform vec4 uRings;
uniform vec4 uRingPower;
uniform vec3 uHand;
uniform sampler2D uLids;    // the big eyes (scene_doodle.glsl)
uniform sampler2D uPicture;             // the opened picture; every doodle takes its colours from the place it lies on
uniform vec4 uBandsA;        // how hard each of 16 bands of the music is hitting; every doodle moves with one of them
uniform vec4 uBandsB;
uniform vec4 uBandsC;
uniform vec4 uBandsD;
uniform float uPump;
uniform vec2 uDrift;        // the layers slide a little over one another, the deep ones one way and the top ones the other
uniform float uCrawlAt;     // the crawl's clock, in steps
uniform vec3 uCrawl;        // how far each creeps (a share of its size), how far the round ones rock, the wriggle along these (radians)
uniform vec4 uReact;        // with the sound: (the round ones' swell), how far each hops with its own band and how far it jumps on a beat (shares of its size), how much more these wriggle with their band
uniform float uBeatNow;     // the beat's kick now, 0 to 1
uniform vec4 uFocus;         // the reaction gathers into patches that wander over the page: how much of it (0: everywhere alike), a patch's size, the clock (turns, starts again at 10), how much stronger inside one
uniform float uArrive;      // the page inside the pupil grows in as the camera falls to it: its doodles' size, 1 when it has arrived
layout(location = 0) in vec4 aPlace;    // x, y, the way it lies, its length
layout(location = 1) in vec4 aMake;     // its half width, its seed, how dark it lies, 0
out vec2 vAt;               // along it 0 to 1, and across it in page units
flat out vec4 vForm;        // the form it is, the one it becomes, how far, its seed
flat out vec3 vInk;         // how much colour has run into it, which colour, how dark it lies
out float vWide;
flat out float vLong;
flat out vec3 vPic;
out float vShade;           // how far this side faces away from the light
const float PI = 3.14159265;
const int SEG = 16;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float bandOf(float seed) { int i = int(hash(seed + 71.0) * 15.99); return i < 4 ? uBandsA[i] : i < 8 ? uBandsB[i - 4] : i < 12 ? uBandsC[i - 8] : uBandsD[i - 12]; }
// Where the page is awake to the sound just now: soft patches that wander over it, so it never all moves at once
// (the owner, Dec 28, 2026: "more music reactive", "without being too overstimulating at once").
float awakeAt(vec2 at) {
    float t = 6.28319 * uFocus.z; vec2 p = at / max(uFocus.y, 0.05);
    float w = 0.5 + 0.25 * sin(p.x + t + 1.7 * sin(0.8 * p.y - 0.6 * t)) + 0.25 * sin(1.3 * p.y - 0.8 * t + 1.3 * sin(0.7 * p.x + 0.5 * t));
    return mix(1.0, uFocus.w * smoothstep(0.35, 0.75, w), uFocus.x);
}
float caps(float u, float e) { return min(1.0, sqrt(max(u, 0.0) / e)) * min(1.0, sqrt(max(1.0 - u, 0.0) / e)); }
float profile(int form, float u) {
    if (form == 0) return pow(max(sin(PI * pow(u, 0.8)), 0.0), 0.75);
    if (form == 1) return 0.66 * caps(u, 0.06);
    if (form == 2) return 0.95 * caps(u, 0.05) * pow(1.0 - u, 0.65);
    if (form == 3) return caps(u, 0.04) * (0.14 + 0.72 * (1.0 - u));
    if (form == 4) return 1.35 * pow(max(sin(PI * pow(u, 0.62)), 0.0), 0.65);
    if (form == 6) return (0.50 * pow(min(u * 3.0, 1.0), 0.8) + 0.42 * exp(-(u - 0.92) * (u - 0.92) / 0.0025)) * caps(u, 0.02);
    if (form == 7) return 0.46 * caps(u, 0.02);
    if (form == 8) return 0.56 * caps(u, 0.01);
    if (form == 9) return 1.10 * caps(u, 0.004);
    if (form == 10) return 1.05 * pow(1.0 - u, 0.55) * caps(u, 0.01);
    if (form == 11) return 1.55 * pow(max(sin(PI * pow(u, 0.6)), 0.0), 0.8) * (0.30 + 0.70 * abs(fract(u * 8.0) * 2.0 - 1.0)) + 0.05;
    if (form == 12) return 0.60 * min(1.0, (1.0 - u) / 0.15 + 0.06) * caps(u, 0.004);
    return 0.80 * caps(u, 0.04) * (0.50 + 0.50 * abs(sin(6.0 * PI * u)));
}
// How a form bends: its angle, u along it.
float bend(int form, float u, float seed) {
    float a = hash(seed + 1.3) * 2.0 - 1.0, b = hash(seed + 2.7) * 2.0 - 1.0, way = a > 0.0 ? 1.0 : -1.0;
    if (form == 0) return a * 1.3 * (u - 0.5) + b * 0.5 * sin(2.0 * PI * u);
    if (form == 1) return a * 1.2 * u + 0.75 * sin(u * 8.5 + b * 6.0 + uTimeNow * 0.9);
    if (form == 2) return way * (0.5 + 2.0 * abs(b)) * u * u;
    if (form == 3) return a * 0.8 * u + way * 5.5 * u * u * u * u;
    if (form == 4) return a * 1.6 * (u - 0.4);
    if (form == 6) return a * 0.6 * u + 1.05 * sin(u * 12.0 + b * 6.0 - uTimeNow * 1.6);
    if (form == 7) return a * 1.9 * u + 0.9 * sin(u * 5.0 + b * 6.0);
    if (form == 8) return a * 1.6 * u + 0.5 * sin(u * 4.0 + b * 6.0 + uTimeNow * 0.5);
    if (form == 9) return a * 1.5 * (u - 0.3) + 0.35 * sin(u * 6.0 + b * 5.0 - uTimeNow * 1.1);
    if (form == 10) return 0.95 * clamp(sin(u * 15.0 + b * 3.0) * 5.0, -1.0, 1.0);
    if (form == 11) return a * 1.2 * u * u;
    if (form == 12) return 0.0;
    return b * 1.4 * u + 0.4 * sin(u * 6.0 + a * 5.0 - uTimeNow * 0.7);
}
float longer(int form) { return form == 2 ? 0.75 : form == 3 ? 1.20 : form == 4 ? 0.95 : 1.0; }
void main() {
    vec2 at = aPlace.xy + uDrift * (aMake.z * 2.0 - 0.3); float seed = aMake.y, r = length(at);
    // The wave of change spreads outward, each shape a little out of step with its neighbours.
    float clock = uMorph - 0.30 * r - 0.25 * hash(seed + 9.0), now = floor(clock), k = smoothstep(0.0, 0.45, fract(clock));
    float s0 = seed + 7.31 * mod(now, 64.0), s1 = seed + 7.31 * mod(now + 1.0, 64.0);
    float p0 = hash(s0 + 4.0), p1 = hash(s1 + 4.0);             // a third stay leaves: they hold the page together
    int a = p0 < 0.34 ? 0 : int((p0 - 0.34) / 0.66 * 11.999) + 1, b = p1 < 0.34 ? 0 : int((p1 - 0.34) / 0.66 * 11.999) + 1;
    // Near an eye it lies along the lids; under one it draws back.
    // With each change it swings round to lie another way, folding in and out again; its band of the music makes it swell and wave.
    float loud = bandOf(seed), grow = step(hash(seed + 91.0), 0.25) * smoothstep(0.80, 0.97, 0.5 + 0.5 * sin(uTimeNow * 0.12 + seed * 6.28)), lie = aPlace.z + 0.8 * mix(hash(s0 + 17.0) - 0.5, hash(s1 + 17.0) - 0.5, k), near = 0.0;
    for (int i = 0; i < 7; i++) {
        vec4 seat = texelFetch(uLids, ivec2(i, 0), 0), lid = texelFetch(uLids, ivec2(i, 1), 0);
        if (seat.z < 0.03) continue;
        vec2 d = at - seat.xy; float c = cos(seat.w), s = sin(seat.w); d = vec2(c * d.x + s * d.y, c * d.y - s * d.x) / seat.z;
        vec2 size = vec2(lid.x, max(0.5 * (lid.y + lid.z), 0.12));
        float out_ = length(d / size) - 1.0, hold = exp(-max(out_, 0.0) * 1.9) * smoothstep(0.03, 0.3, seat.z) * (1.0 - near);
        float turn = atan(-d.x / (size.x * size.x), d.y / (size.y * size.y)) + seat.w - lie;
        lie += 0.5 * sin(2.0 * turn) * hold * 1.5; near += hold;
    }
    float passing = 0.0;
    for (int i = 0; i < 4; i++) { float d = (r - uRings[i]) / 0.13; passing += exp(-d * d) * uRingPower[i]; }
    float touched = uHand.z * exp(-dot(at - uHand.xy, at - uHand.xy) / 0.05);
    int id = gl_VertexID / 2; float side = gl_VertexID % 2 == 0 ? -1.0 : 1.0;
    float u = 0.5 - 0.5 * cos(PI * float(id) / float(SEG));
    float long_ = aPlace.w * mix(longer(a), longer(b), k) * (1.0 + 0.05 * passing + 0.35 * uPump * loud) * (1.0 - 0.35 * sin(PI * k)), wide = aMake.x * mix(profile(a, u), profile(b, u), k) * (1.0 + 1.6 * uPump * loud * grow);
    long_ *= uArrive; wide *= uArrive;                           // the page inside the pupil grows in as the camera falls to it
    // Along the spine, from the root; the root stands back so the middle stays where the shape was put.
    vec2 spot = at - vec2(cos(lie), sin(lie)) * long_ * 0.45; float angle = lie, before = 0.0;
    float calm = 1.0 - 0.75 * clamp(near, 0.0, 1.0), sway = uSway * sin(uTimeNow * 0.8 + at.x * 3.0 + at.y * 2.0 + seed) + 0.5 * passing * (hash(seed) - 0.5) + 0.9 * uPump * loud * sin(uTimeNow * 1.4 + seed) + 0.5 * touched * sin(uTimeNow * 3.0 + seed);
    // It crawls: it inches along the way it lies, a step and a rest at its own pace, and a wave runs down it from
    // the root to the tip, so the whole page seems to crawl (doodle_shape_vertex.glsl has the round ones' share).
    float pace = (6.0 + floor(hash(seed + 31.0) * 7.0)) / 8.0, stepAt = uCrawlAt * pace + floor(hash(seed + 33.0) * 16.0) + hash(seed + 34.0);
    float gone = floor(stepAt) + smoothstep(0.1, 0.8, fract(stepAt));
    vec2 creep = vec2(sin(6.28319 * (gone / 8.0 + hash(seed + 35.0))) + 0.6 * sin(6.28319 * (gone / 2.0 + hash(seed + 37.0))),
                      0.5 * sin(6.28319 * (gone / 4.0 + hash(seed + 39.0))));
    spot += (vec2(cos(lie), sin(lie)) * creep.x + vec2(-sin(lie), cos(lie)) * creep.y) * uCrawl.x * 0.4 * long_ * calm;
    // With the sound: each hops its own way with its band of the music and jumps a little on every beat, and wriggles more the louder its band (below).
    float awake = awakeAt(aPlace.xy), hopTurn = 6.28319 * hash(seed + 47.0), hop = (uReact.y * loud + uReact.z * uBeatNow * (0.5 + 0.5 * hash(seed + 49.0))) * awake;
    spot += vec2(cos(hopTurn), sin(hopTurn)) * hop * 0.4 * long_ * calm;
    for (int i = 1; i <= SEG; i++) {
        if (i > id) break;
        float v = 0.5 - 0.5 * cos(PI * float(i) / float(SEG)), m = 0.5 * (v + before);
        angle = lie + calm * (mix(bend(a, m, s0), bend(b, m, s1), k) + sway * m * 1.6 + uCrawl.z * (1.0 + uReact.w * loud * awakeAt(aPlace.xy)) * sin(6.28319 * (1.5 * m - stepAt)) * smoothstep(0.0, 0.3, m));
        spot += vec2(cos(angle), sin(angle)) * (v - before) * long_; before = v;
    }
    float v1 = min(u + 0.03, 1.0); angle = lie + calm * (mix(bend(a, v1, s0), bend(b, v1, s1), k) + sway * v1 * 1.6 + uCrawl.z * (1.0 + uReact.w * loud * awakeAt(aPlace.xy)) * sin(6.28319 * (1.5 * v1 - stepAt)) * smoothstep(0.0, 0.3, v1));
    float pad = 2.0 * uPx + 0.014; vAt = vec2(u, side * (wide + pad)); vWide = wide; vLong = long_;
    vec2 tip = vec2(cos(angle), sin(angle)) * (id == 0 ? -pad : id == SEG ? pad : 0.0);
    spot += tip + vec2(-sin(angle), cos(angle)) * vAt.y;
    float h = hash(seed * 1.7 + 3.0), h2 = hash(seed * 2.3 + 11.0);
    float flood = smoothstep(h * 0.9, h * 0.9 + 0.25, passing * 0.85 + touched * 1.6 + 0.16 * (1.0 + sin(uTimeNow * 0.4 + h2 * 40.0)) * step(0.82, h2));
    flood = max(flood, step(0.80, h) * smoothstep(0.40, 0.95, loud));           // a loud note runs colour into some of them
    vShade = dot(vec2(-sin(angle), cos(angle)), vec2(0.6, -0.8));
    vForm = vec4(a, b, k, seed); vInk = vec3(flood, h2, aMake.z);
    vPic = textureLod(uPicture, at / uHalf * 0.5 + 0.5, 4.5).rgb;
    // A later doodle lies over an earlier one, so it is nearer the eye: the page keeps a depth for hidden ink to be left out by.
    gl_Position = vec4(spot / uHalf, uOrder.y > 0.5 ? 1.0 - 2.0 * (uOrder.x + float(gl_InstanceID) + 1.0 + uOrder.z) / (uOrder.y + 2.0) : 0.0, 1.0);
}
`;

// doodle_ribbon.glsl (D55).
// doodle_ribbon_depth.glsl: where a long doodle is solid, for the page's depth (hidden ink).
const DOODLE_RIBBON_DEPTH = `#version 300 es
precision highp float;
// QRTZ: hidden ink in the Doodle eye scene (Dec 29, 2026). The page's long doodles lie about twenty deep, and most of that ink is
// under other doodles: drawing it all was most of this scene's cost on a laptop chip. Before the page is inked, the upper doodles are
// drawn here into the page's depth alone, only where one is solid (doodle_ribbon.glsl covers the page whole there: its body is 1, so
// nothing under it shows). The inking then leaves out whatever lies under those places. The picture is the same; only ink nobody
// could see is not drawn. doodle_ribbon_vertex.glsl shapes them, as it does for the inking.
uniform float uPx;          // a page pixel, in page units
in vec2 vAt;
in float vWide;
void main() {
    // doodle_ribbon.glsl's body reaches 1 where this is so; a hair further in, to be sure of it.
    if (vWide - abs(vAt.y) < -0.0012 + uPx + 0.00002) discard;
}
`;
const DOODLE_RIBBON = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform float uPx;
uniform float uInk;
uniform vec3 uDye0;
uniform vec3 uDye1;
uniform vec3 uDye2;
uniform vec3 uDye3;
uniform vec2 uHalf;
uniform sampler2D uPicture;
uniform float uPhotoPage;   // how much an opened picture colours the doodles, 0 to 1
flat in vec3 vPic;
in float vShade;
in vec2 vAt;
flat in vec4 vForm;
flat in vec3 vInk;
in float vWide;
flat in float vLong;
out vec4 fragColor;
const vec3 PAPER = vec3(0.965, 0.955, 0.925);
const vec3 INK = vec3(0.018, 0.020, 0.030);
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
// The paper a doodle is drawn on: plain, as most stay, or for uPhotoPage of them a piece cut from the opened picture.
vec3 sheet(float seed) {
    if (hash(seed + 61.0) >= uPhotoPage) return PAPER;
    vec3 c = textureLod(uPicture, gl_FragCoord.xy * uPx * 0.5 / uHalf, 0.5).rgb; c = max(mix(vec3(dot(c, vec3(0.30, 0.59, 0.11))), c, 1.25), 0.0);
    return min(0.05 + 1.1 * mix(c, sqrt(c), 0.4), vec3(1.0));
}
// A stroke that many page units wide, d from its middle.
float stroke(float d, float wide) { return 1.0 - smoothstep(wide * 0.5 - 0.6 * uPx, wide * 0.5 + 0.6 * uPx, abs(d)); }
// n strokes side by side, x from 0 to 1 over the span in page units; too close to tell apart, they are an even grey.
float strokes(float x, float n, float span, float wide) {
    float gap = span / n, f = (fract(x * n) - 0.5) * gap;
    return mix(min(wide / gap, 1.0), stroke(f, wide), smoothstep(1.6, 3.2, gap / uPx));
}
float strokesOf(int form, float u, float v, float seed) {        // v: -1 to 1 across
    float w = max(vWide, 1e-4), ink = 0.0, dark = hash(seed + 5.0) < 0.5 ? v : -v, bow = u + 0.35 * (1.0 - v * v) * w / vLong;
    if (form == 0) {
        float x = pow(0.5 + 0.5 * dark, 1.35), n = 5.0 + floor(hash(seed) * 4.0), cell = floor(x * n);
        ink = strokes(x, n, 2.0 * w, 0.0019) * smoothstep(0.0, 0.08, u - 0.45 * hash(cell + seed) * step(cell, n * 0.5)) * smoothstep(0.0, 0.08, 1.0 - 0.4 * hash(cell * 3.0 + seed) - u);
        return max(ink, 0.0);
    }
    if (form == 1) { float n = vLong / 0.0075; ink = strokes(bow, n, vLong, 0.0018); return ink * max(step(0.15, dark), step(0.5, fract(bow * n * 0.333 + 0.17))); }
    if (form == 2) { float f = abs(fract(bow * 9.0) - 0.5) * 2.0, aa = 9.0 * 2.0 * uPx / vLong; return max(smoothstep(0.5 - aa, 0.5 + aa, f), strokes(bow, vLong / 0.006, vLong, 0.0014) * step(0.35, dark)); }
    if (form == 3) {
        float n = floor(vLong / 0.020), f = (fract(u * n) - 0.5) * vLong / n; float r = length(vec2(f, v * w)), size = w * 0.50;
        float dot_ = mod(floor(u * n), 2.0) < 0.5 ? 1.0 - smoothstep(size - uPx, size + uPx, r) : stroke(r - size * 0.9, 0.0020);
        return max(dot_, strokes(bow, vLong / 0.006, vLong, 0.0015) * step(0.66, dark));
    }
    if (form == 4) { ink = stroke(v * w, 0.0028); return max(ink, strokes(u * 1.0 - abs(v) * w * 1.3 / vLong, vLong / 0.0085, vLong, 0.0018) * step(0.0035, abs(v) * w)); }
    if (form == 6) {                                                // a snake: diamonds down its back, an eye each side of its head
        if (u > 0.86) return max(1.0 - smoothstep(0.0022 - uPx, 0.0022 + uPx, length(vec2((u - 0.925) * vLong, (abs(v) - 0.50) * w))), strokes(bow, vLong / 0.007, vLong, 0.0012) * step(0.6, dark));
        float n = floor(vLong / 0.024), f = abs(fract(u * n) - 0.5) * 2.0, gem = 0.80 - f - abs(v), ew = 2.0 * uPx / (vLong / n); return max(smoothstep(-ew, ew, gem) * (1.0 - smoothstep(-ew, ew, gem - 0.42)), strokes(bow, vLong / 0.006, vLong, 0.0013) * step(0.55, abs(v)) * step(gem, -0.1));
    }
    if (form == 7) { float n = floor(vLong / 0.014), t = u * n + 0.55 * v + 0.25 * sin(v * 3.0); return max(strokes(t / n, n, vLong, 0.0026), strokes(t / n, n * 3.0, vLong, 0.0011) * step(0.1, dark)); }
    if (form == 8) {                                                // a chain: links face on and edge on by turns
        float n = floor(vLong / 0.034), t = u * n, f = fract(t) - 0.5; if (mod(floor(t), 2.0) < 0.5) { float l = length(vec2(f * vLong / n / 1.6, v * w)), hole = w * 0.48; return max(1.0 - smoothstep(hole - uPx, hole + uPx, l), stroke(l - w * 0.92, 0.0022)); }
        return max(smoothstep(0.34 - uPx / w, 0.34 + uPx / w, abs(v)), stroke((v - 0.1) * w, 0.0012));
    }
    if (form == 9) {                                                // piano keys
        float n = floor(vLong / 0.013), t = u * n, f = (fract(t + 0.5) - 0.5) * vLong / n; int key = int(mod(floor(t + 0.5), 7.0)); float black = key == 0 || key == 3 ? 0.0 : 1.0 - smoothstep(0.0038 - uPx, 0.0038 + uPx, abs(f));
        return max(stroke(f, 0.0016), black * smoothstep(-0.12 - uPx / w, -0.12 + uPx / w, v));
    }
    if (form == 10) return max(smoothstep(0.10 - uPx / w, 0.10 + uPx / w, dark), strokes(bow, vLong / 0.008, vLong, 0.0013) * step(-0.35, dark));
    if (form == 11) return max(stroke(v * w, 0.0026), strokes(u - abs(v) * w * 0.5 / vLong, 24.0, vLong, 0.0014) * step(0.004, abs(v) * w) * step(0.25, fract(u * 8.0)));
    if (form == 12) {                                               // a pencil
        if (u > 0.85) return u > 0.955 ? 1.0 : strokes(0.5 + 0.5 * v, 5.0, 2.0 * w, 0.0009) * step(0.2, dark); if (u < 0.12) return u < 0.055 ? strokes(0.5 + 0.5 * v, 4.0, 2.0 * w, 0.0012) : strokes(u, vLong / 0.004, vLong, 0.0018);
        return max(stroke((abs(v) - 0.36) * w, 0.0018), dark > 0.36 ? strokes(0.5 + 0.5 * v, 12.0, 2.0 * w, 0.0012) : 0.0);
    }
    float x = fract(u * 6.0 + 0.5) - 0.5;                           // pods, a seed in each
    ink = strokes(0.5 + 0.5 * dark, 6.0, 2.0 * w, 0.0016) * step(0.1, dark);
    float r = length(vec2((fract(u * 6.0) - 0.5) * vLong / 6.0, v * w));
    return max(r < w * 0.52 ? 1.0 - smoothstep(w * 0.34 - uPx, w * 0.34 + uPx, r) : ink, stroke(r - w * 0.5, 0.0018));
}
void main() {
    float d = vWide - abs(vAt.y), end = min(vAt.x, 1.0 - vAt.x) * vLong, v = clamp(vAt.y / max(vWide, 1e-4), -1.0, 1.0);
    float body = smoothstep(-0.0012 - uPx, -0.0012 + uPx, d), shadow_ = clamp(sign(vAt.y) * vShade * 1.5, 0.0, 1.0), halo = mix(0.40, 0.62, shadow_) * smoothstep(-mix(0.004, 0.014, shadow_), 0.0, d);
    // The change runs along it from the root, a drawing hand's wet line at its front.
    float front = vForm.z * 1.08 - 0.04; int form = int((vAt.x < front ? vForm.y : vForm.x) + 0.5);
    float ink = strokesOf(form, vAt.x, v, vForm.w);
    if (vForm.z > 0.0 && vForm.z < 1.0) ink = max(ink, stroke((vAt.x - front) * vLong, 0.004));
    ink = max(ink, 1.0 - smoothstep(0.0016 * (1.0 + 1.3 * shadow_) - uPx * 0.5, 0.0016 * (1.0 + 1.3 * shadow_) + uPx, d));
    vec3 dye = vInk.y < 0.45 ? uDye0 : vInk.y < 0.70 ? uDye1 : vInk.y < 0.88 ? uDye2 : uDye3;
    vec3 paper = mix(sheet(vForm.w), dye, vInk.x * uInk * (hash(vForm.w + 61.0) < uPhotoPage ? 0.2 : 1.0)) * (1.0 - vInk.z);
    // Lit from the upper left: grey on the side away from the light, a shine on the side toward it.
    float sd = clamp(v * vShade * 1.3, -1.0, 1.0); paper *= 1.0 - 0.15 * smoothstep(0.05, 1.0, sd); paper = mix(paper, vec3(1.0), 0.40 * smoothstep(0.22, 0.0, abs(sd + 0.55)));
    float cover = max(body, halo);
    fragColor = vec4(mix(INK, mix(paper, INK, clamp(ink, 0.0, 1.0)), body) * cover, cover);
}
`;

// doodle_shape_vertex.glsl (D55).
const DOODLE_SHAPE_VERTEX = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uHalf;
uniform vec3 uOrder;        // hidden ink (Dec 29, 2026; doodle_ribbon_vertex.glsl has the same): x this layer's first place in the drawing order; y how many places in all (0: no depth); z how far toward the eye, in places
uniform float uMorph;
uniform float uTimeNow;
uniform float uSway;
uniform vec4 uRings;
uniform vec4 uRingPower;
uniform vec3 uHand;
uniform float uBassNow;
uniform sampler2D uLids;
uniform sampler2D uEyes;                // what each one's eyes do: gaze x, y, open, pupil
uniform sampler2D uPicture;             // the opened picture; every doodle takes its colours from the place it lies on
uniform vec4 uBandsA;        // how hard each of 16 bands of the music is hitting; every doodle moves with one of them
uniform vec4 uBandsB;
uniform vec4 uBandsC;
uniform vec4 uBandsD;
uniform float uPump;
uniform float uCrawlAt;                 // the crawl's clock, in steps
uniform vec3 uCrawl;                    // how far each creeps (a share of its size), how far it rocks (radians), the long ones' wriggle
uniform vec4 uReact;                    // with the sound: how far each swells with its own band, how far it hops with it and how far it jumps on a beat (shares of its size), how much more the long ones wriggle
uniform float uBeatNow;                 // the beat's kick now, 0 to 1: up quickly on the beat, back slower
uniform vec4 uFocus;                    // the reaction gathers into patches that wander over the page: how much of it (0: everywhere alike), a patch's size, the clock (turns, starts again at 10), how much stronger inside one
uniform float uArrive;                  // the page inside the pupil grows in as the camera falls to it: its doodles' size, 1 when it has arrived
layout(location = 0) in vec4 aPlace;    // x, y, its size, its tilt
layout(location = 1) in vec4 aMake;     // its seed, its number; for one that has come up out of the page: its form + 1, and how far it is turned edge on (cosine)
out vec2 vAt;
flat out vec4 vForm;
flat out vec4 vLook;
flat out vec4 vInk;                     // colour run in, which, its mouth, its size
flat out vec3 vPic;
flat out vec2 vLight;                   // the way its shadow falls, in its own turned frame
flat out float vRise;                   // 1: it has come up out of the page, and throws a shadow on it
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float bandOf(float seed) { int i = int(hash(seed + 71.0) * 15.99); return i < 4 ? uBandsA[i] : i < 8 ? uBandsB[i - 4] : i < 12 ? uBandsC[i - 8] : uBandsD[i - 12]; }
// Where the page is awake to the sound just now: soft patches that wander over it, so it never all moves at once
// (the owner, Dec 28, 2026: "more music reactive", "without being too overstimulating at once").
float awakeAt(vec2 at) {
    float t = 6.28319 * uFocus.z; vec2 p = at / max(uFocus.y, 0.05);
    float w = 0.5 + 0.25 * sin(p.x + t + 1.7 * sin(0.8 * p.y - 0.6 * t)) + 0.25 * sin(1.3 * p.y - 0.8 * t + 1.3 * sin(0.7 * p.x + 0.5 * t));
    return mix(1.0, uFocus.w * smoothstep(0.35, 0.75, w), uFocus.x);
}
// Which form it is at a turn of the clock: eyes, space helmets and anime eyes come a little more often than the others, none twice running.
float formAt(float seed, float now) { float h = hash(seed + 7.31 * mod(now, 32.0)); return h < 0.08 ? 0.0 : h < 0.21 ? 7.0 : h < 0.24 ? 3.0 : min(floor((h - 0.24) / 0.76 * 27.0), 26.0); }
float turnAt(float seed, float now) { float f = formAt(seed, now); return f == formAt(seed, now - 1.0) ? mod(f + 5.0 + floor(hash(seed + mod(now, 32.0)) * 9.0), 27.0) : f; }
void main() {
    vec2 at = aPlace.xy; float seed = aMake.x, r = length(at);
    float clock = uMorph * 0.75 - 0.15 * r - 0.5 * hash(seed + 9.0), now = floor(clock), k = smoothstep(0.0, 0.22, fract(clock));
    float f0 = turnAt(seed, now), f1 = turnAt(seed, now + 1.0), squash = 1.0, spin = 0.0, loud = bandOf(seed);
    vRise = step(0.5, aMake.z);
    if (vRise > 0.5) { f0 = f1 = aMake.z - 1.0; k = 0.0; squash = aMake.w; }
    else if (hash(seed + 83.0) < 0.5) { squash = max(abs(cos(3.14159 * k)), 0.03); k = step(0.5, k); }     // half turn over like a card, another drawing on the back
    else spin = 6.28319 * k * (hash(seed + 87.0) < 0.5 ? -1.0 : 1.0);                                       // the others spin round once as they change
    // It makes room for a big eye that comes its way.
    float room = 1.0;
    for (int i = 0; i < 7; i++) {
        vec4 seat = texelFetch(uLids, ivec2(i, 0), 0), lid = texelFetch(uLids, ivec2(i, 1), 0); if (seat.z < 0.03) continue;
        vec2 size = (vec2(lid.x, max(lid.y, lid.z)) * seat.z + aPlace.z * 0.55); room = min(room, smoothstep(0.85, 1.15, length((at - seat.xy) / size)));
    }
    // A few of them swell with their band of the music, each only now and then.
    float grow = vRise > 0.5 ? 0.0 : step(hash(seed + 91.0), 0.25) * smoothstep(0.80, 0.97, 0.5 + 0.5 * sin(uTimeNow * 0.12 + seed * 6.28));
    float passing = 0.0; for (int i = 0; i < 4; i++) { float d = (r - uRings[i]) / 0.13; passing += exp(-d * d) * uRingPower[i]; }
    float touched = uHand.z * exp(-dot(at - uHand.xy, at - uHand.xy) / 0.05);
    float size = aPlace.z * room * (1.0 + 0.05 * passing + 0.06 * sin(3.14159 * k) + uPump * 1.2 * loud * grow), turn = aPlace.w + spin + 0.22 * uPump * loud * (hash(seed + 5.0) < 0.5 ? -1.0 : 1.0) + 0.5 * uSway * sin(uTimeNow * 0.7 + seed) + 0.12 * passing * (hash(seed + 2.0) - 0.5);
    // It crawls: each one creeps a little way along a path of its own, a step and a rest at its own pace, and rocks
    // as it steps, so the whole page seems to crawl. (The paces and the path's turns are whole eighths and
    // sixteenths, so the clock can start again at 4096 without a jump.) The ones come up out of the page stay put.
    float pace = (6.0 + floor(hash(seed + 31.0) * 7.0)) / 8.0, stepAt = uCrawlAt * pace + floor(hash(seed + 33.0) * 16.0) + hash(seed + 34.0);
    float gone = floor(stepAt) + smoothstep(0.1, 0.8, fract(stepAt)), still = 1.0 - vRise;
    vec2 creep = vec2(sin(6.28319 * (gone / 8.0 + hash(seed + 35.0))) + 0.6 * sin(6.28319 * (gone / 2.0 + hash(seed + 37.0))),
                      sin(6.28319 * (gone / 4.0 + hash(seed + 39.0))) + 0.6 * sin(6.28319 * (gone / 16.0 + hash(seed + 41.0))));
    at += creep * uCrawl.x * aPlace.z * room * still;
    turn += uCrawl.y * sin(6.28319 * stepAt) * still;
    // Every one moves with the sound (the owner, Dec 28, 2026: "more auditory reactive", "every object in the scene should
    // react to the beat"): it swells with its own band of the music and hops its own way with it, and jumps a little on every beat.
    float awake = awakeAt(aPlace.xy), hopTurn = 6.28319 * hash(seed + 47.0), hop = (uReact.y * loud + uReact.z * uBeatNow * (0.5 + 0.5 * hash(seed + 49.0))) * awake;
    size *= (1.0 + (uReact.x * loud + 0.5 * uReact.z * uBeatNow) * awake * still) * mix(uArrive, 1.0, vRise);
    at += vec2(cos(hopTurn), sin(hopTurn)) * hop * aPlace.z * room * still;
    vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vAt = q * 1.35; vec2 d = vAt * size * vec2(squash, 1.0); float c = cos(turn), s = sin(turn); vLight = vec2(c * 0.6 - s * 0.8, -c * 0.8 - s * 0.6);
    vec4 look = texelFetch(uEyes, ivec2(int(aMake.y), 0), 0); vLook = vec4(c * look.x + s * look.y, c * look.y - s * look.x, look.z, look.w);
    float h = hash(seed * 1.7 + 3.0), h2 = hash(seed * 2.3 + 11.0);
    vForm = vec4(f0, f1, k, seed); vInk = vec4(smoothstep(h * 0.9, h * 0.9 + 0.25, passing * 0.8 + touched * 1.5 + 0.30 * step(0.88, h2)), h2, clamp(uBassNow * 1.1 * (0.5 + 0.5 * sin(uTimeNow * 5.0 * (0.6 + h) + seed)), 0.0, 1.0), size);
    // The ones that have come up are coloured right through; a loud note runs colour into some of the others.
    vInk.x = vRise > 0.5 ? 0.80 : max(vInk.x, step(0.70, h) * smoothstep(0.40, 0.95, loud));
    if (vRise > 0.5) vInk.y = 0.3 + 0.22 * mod(aMake.y, 4.0);       // each colour in its turn
    vPic = textureLod(uPicture, at / uHalf * 0.5 + 0.5, 4.5).rgb;
    gl_Position = vec4((at + vec2(c * d.x - s * d.y, s * d.x + c * d.y)) / uHalf, uOrder.y > 0.5 ? 1.0 - 2.0 * (uOrder.x + float(gl_InstanceID) + 1.0 + uOrder.z) / (uOrder.y + 2.0) : 0.0, 1.0);
}
`;

// doodle_shape.glsl (D55).
const DOODLE_SHAPE = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform float uPx;
uniform float uInk;
uniform vec3 uDye0;
uniform vec3 uDye1;
uniform vec3 uDye2;
uniform vec3 uDye3;
uniform vec2 uHalf;
uniform sampler2D uPicture;
uniform float uTimeNow;
uniform float uPhotoPage;   // how much an opened picture colours the doodles, 0 to 1
flat in vec3 vPic;
flat in float vRise;
flat in vec2 vLight;
in vec2 vAt;
flat in vec4 vForm;
flat in vec4 vLook;
flat in vec4 vInk;
out vec4 fragColor;
const float PI = 3.14159265;
const vec3 PAPER = vec3(0.965, 0.955, 0.925);
const vec3 INK = vec3(0.018, 0.020, 0.030);
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
// The paper a doodle is drawn on: plain, as most stay, or for uPhotoPage of them a piece cut from the opened picture.
vec3 sheet(float seed) {
    if (hash(seed + 61.0) >= uPhotoPage) return PAPER;
    vec3 c = textureLod(uPicture, gl_FragCoord.xy * uPx * 0.5 / uHalf, 0.5).rgb; c = max(mix(vec3(dot(c, vec3(0.30, 0.59, 0.11))), c, 1.25), 0.0);
    return min(0.05 + 1.1 * mix(c, sqrt(c), 0.4), vec3(1.0));
}
float px, line;                         // a pixel and a pen stroke, in the shape's own units
float stroke(float d, float w) { return 1.0 - smoothstep(0.5 * w - 0.6 * px, 0.5 * w + 0.6 * px, abs(d)); }
float fill(float d) { return smoothstep(-0.7 * px, 0.7 * px, d); }
float comb(float x, float n, float span, float w) { float gap = span / n; return mix(min(w / gap, 1.0), stroke((fract(x * n) - 0.5) * gap, w), smoothstep(1.6, 3.2, gap / px)); }
float reach(int form, float a, float seed) {
    float c = cos(a), s = sin(a), v = hash(seed + 31.0);
    if (form == 0) return pow(pow(abs(c), 1.35) + pow(abs(s) / (0.66 + 0.14 * v), 1.35), -0.74) * (1.0 + 0.03 * sin(a * 9.0 + seed));
    if (form == 1) return 0.88 + 0.10 * (fract(a / (2.0 * PI) + v)) + 0.015 * sin(a * 13.0);
    if (form == 2) return 0.93 + 0.035 * cos(a * 18.0);
    if (form == 3) return max(0.80, min(0.99 / max(abs(c), 1e-3), 0.33 / max(abs(s), 1e-3)));
    if (form == 4) return 0.60 + 0.40 * sqrt(abs(cos(a * (2.5 + floor(v * 3.0) * 0.5))) + 0.02);
    if (form == 5) { float cap = s > 0.0 ? 0.92 : 1.0 / sqrt(c * c / 0.84 + s * s / 0.05); return max(cap, s < 0.0 ? min(1.0 / max(-s, 1e-3), 0.30 / max(abs(c), 1e-3)) : 0.0); }
    if (form == 7) return 0.93 / pow(pow(abs(c), 7.0) + pow(abs(s) / 0.86, 7.0), 0.1429);
    if (form == 8) return max(0.16 * s + sqrt(0.5476 - 0.0256 * c * c), s < 0.0 ? min(0.45 / max(abs(c), 1e-3), 0.90 / max(-s, 1e-3)) : 0.0);
    if (form == 9) { float w = atan(s, abs(c)); return max(max(1.04 * pow(max(cos((w - 0.62) * 1.75), 0.0), 0.40), 0.80 * pow(max(cos((w + 0.72) * 1.9), 0.0), 0.40)), 0.24); }
    if (form == 10) return min(min(0.62 / max(s, 1e-3), 0.835 / max(0.707 * abs(c) + 0.707 * s, 1e-3)), 0.600 / max(0.776 * abs(c) - 0.631 * s, 1e-3));
    if (form == 11) return 0.92 + 0.012 * sin(a * 40.0);
    if (form == 12) return mix(0.88, min(0.62 / max(abs(c), 1e-3), 0.90 / max(abs(s), 1e-3)) + 0.05 * sin(a * 26.0), smoothstep(0.0, 0.25, -s));
    if (form == 13) { float u = c * 0.94 + s * 0.342, w = s * 0.94 - c * 0.342; return max(0.62, 1.0 / sqrt(u * u + w * w / 0.0576)); }
    if (form == 14) return pow(pow(abs(c), 1.5) + pow(abs(s) / (s > 0.0 ? 0.58 - 0.12 * exp(-c * c * 60.0) : 0.66), 1.5), -0.6667);
    if (form == 15) { float b = 0.42 * abs(c) + 0.25 * s; return s > 0.0 ? b + sqrt(max(b * b - 0.0085, 0.0)) : 0.631 / (0.747 * abs(c) - 0.664 * s); }
    if (form == 16) return 0.84 / pow(pow(abs(c), 9.0) + pow(abs(s), 9.0), 0.1111);
    if (form == 17) return 0.94;
    if (form == 19) return 0.92 + 0.012 * sin(a * 7.0 + seed);
    if (form == 20) return 0.50 / (1.0 - 0.55 * s) * (1.0 + 0.22 * smoothstep(0.1, 0.9, s) * sin(a * 7.0 + v * 6.0)) * (1.0 + 0.10 * (1.0 - abs(s)));
    if (form == 21) return 1.0 / sqrt(c * c / (s > 0.0 ? 0.70 : 0.70 - 0.42 * s * s) + s * s / (s > 0.0 ? 0.80 : 0.92));
    if (form == 22) return 1.0 / pow(pow(abs(c) / 0.62, 8.0) + pow(abs(s) / 0.92, 8.0), 0.125);
    if (form == 23) return min(0.60 / max(-s, 1e-3), 0.444 / max(0.870 * abs(c) + 0.493 * s, 1e-3));
    if (form == 24) return (0.86 + 0.05 * sin(a * 9.0 + seed) + 0.03 * sin(a * 17.0)) / sqrt(c * c + s * s / 0.62);
    if (form == 25) { float d = abs(c) - 0.73 * abs(s); return min(0.85 / max(abs(s), 1e-3), d > 0.02 ? 0.08 / d : 9.0); }
    if (form == 26) { float t = abs(atan(-c, s)); return mix(0.50, 0.30 + (0.68 - 0.12 * t) * pow(abs(cos(t * 3.2)), 0.35), smoothstep(2.3, 2.0, t)); }
    if (form == 18) return 0.96 / pow(pow(abs(c), 10.0) + pow(abs(s) / 0.64, 10.0), 0.1);
    return 0.64 + 0.36 * abs(fract(a * 13.0 / (2.0 * PI)) * 2.0 - 1.0);
}
// An eye: d from its middle in half widths; its height, open, iris size and pupil form. Alpha: how much it covers.
vec4 eyeball(vec2 d, float tall, float sharp, float open, vec2 gaze, float size, int kind, float unit) {
    float keep = px, pen = line; px /= unit; line /= unit;
    float full = tall * pow(max(1.0 - d.x * d.x, 0.0), sharp), room = full - abs(d.y); vec4 result = vec4(0.0);
    if (abs(d.x) < 1.0 && room > -px) {
        float lid = min(mix(-0.35 * full, full, open) - d.y, d.y + mix(0.35 * full, full, open));
        vec3 skin = mix(PAPER, INK, comb(d.x * 0.5 + d.y * 0.1 + 0.5, 11.0, 2.0, line * 0.8));
        vec2 g = d - gaze * vec2(1.0 - size, max(tall - size, 0.10)) * 0.9; float gr = length(g) / size, a = atan(g.y, g.x), keepPx = px; px /= size;
        float p = vLook.w * (kind == 1 ? 1.0 / sqrt(pow(cos(a) / 0.40, 2.0) + pow(sin(a) / 1.6, 2.0)) : kind == 2 ? 1.0 / sqrt(pow(cos(a) / 1.6, 2.0) + pow(sin(a) / 0.5, 2.0)) : 1.0);
        vec3 gem = mix(uDye0 * 0.75, PAPER, comb(a / (2.0 * PI) + 0.5, 26.0, 2.0 * PI * max(gr, 0.1), 0.085) * smoothstep(p, p + 0.12, gr) * (1.0 - smoothstep(0.68, 0.90, gr)));
        vec3 ball = mix(PAPER * 1.02, gem, fill(1.0 - gr)); ball = mix(ball, INK, max(stroke(gr - 0.95, 0.13), fill(p - gr)));
        ball = mix(ball, vec3(1.0), fill(0.17 - length(g / size - vec2(-0.32, 0.36)))); px = keepPx;
        vec3 c = mix(skin, ball, fill(lid)); c = mix(c, INK, stroke(lid, line * 1.5)); c = mix(c, INK, 1.0 - fill(room - line));
        result = vec4(c, fill(room));
    }
    px = keep; line = pen; return result;
}
// A form only says where its eye is; main() draws it, once. (Drawn in each form, the shader took 16 seconds to build.)
bool seen = false; vec2 eyeD, eyeGaze; vec4 eyeIs; int eyeKind; float eyeUnit;
vec3 see(vec3 under, vec2 d, float tall, float sharp, float open, vec2 gaze, float size, int kind, float unit) { seen = true; eyeD = d; eyeIs = vec4(tall, sharp, open, size); eyeGaze = gaze; eyeKind = kind; eyeUnit = unit; return under; }
// A little anime eye: p in half widths. style 0: heavy lashes, a tall iris dark above and bright below, two lights in it.
// The others are quick ink drawings with straight-cut lids: 1 rings, 2 a black iris, 3 ink running down from the lid, 4 a dot.
vec3 animeEye(vec3 c, vec2 p, float unit, float seed) {
    float keep = px, pen = line; px /= unit; line /= unit; float k = max(1.0 - p.x * p.x, 0.0), open = vLook.z, flip = hash(seed + 5.0) < 0.5 ? -1.0 : 1.0, x = p.x * flip, pick = hash(seed + 21.0);
    float shut = -0.34 * sqrt(k), up = mix(shut, (0.78 + 0.12 * x) * pow(k, 0.42), open), low = mix(shut, -0.56 * pow(k, 0.62), open), room = min(up - p.y, p.y - low);
    int style = int(min(hash(seed + 41.0) * 7.0, 6.0)); if (style > 4) style -= 4; bool inked = style > 0; float heavy = hash(seed + 43.0);
    if (inked) { float e = 1.0 - min(abs(p.x), 1.0); up = mix(shut, min(1.0, e * 6.0) * (mix(0.30, 0.62, heavy) + 0.16 * (heavy - 0.4) * x), open); low = mix(shut, -0.40 * min(1.0, e * 2.4), open); room = min(up - p.y, p.y - low); }
    vec3 tone = pick < 0.34 ? uDye1 : pick < 0.67 ? uDye2 : uDye0 * 1.6;
    if (abs(p.x) < 1.0) {
        vec3 ball = mix(vec3(1.0), vec3(0.70, 0.74, 0.86), inked ? 0.0 : fill(0.17 - (up - p.y))); vec2 q = (p - vLook.xy * vec2(0.30, 0.12) - vec2(0.0, 0.06)) / (style == 4 ? vec2(0.22, 0.26) : inked ? vec2(0.43, 0.50) : vec2(0.47, 0.60)); float r = length(q), kp = px; px /= 0.5;
        vec3 gem = mix(tone * 0.22, min(tone * 1.7 + 0.12, vec3(1.0)), smoothstep(0.35, -0.75, q.y)); gem = mix(gem, min(tone * 1.9 + 0.30, vec3(1.0)), fill(1.0 - length((q - vec2(0.0, -0.58)) / vec2(0.55, 0.24))) * 0.8);
        gem = mix(gem, INK, max(fill(0.36 + 0.2 * (vLook.w - 0.38) - length(q * vec2(1.15, 0.85))), fill(r - 0.88 + 0.10 * smoothstep(0.0, 0.9, q.y)))); gem = mix(gem, vec3(1.0), max(fill(0.25 - length((q - vec2(-0.34, 0.42)) * vec2(1.0, 0.8))), fill(0.12 - length(q - vec2(0.36, -0.40)))));
        if (inked) {
            float w = atan(q.y, q.x) / (2.0 * PI) + 0.5, n = 26.0, ink = fill(r - 0.80); ink = max(ink, fill(0.30 - r)); if (style == 1) ink = max(ink, fill(0.045 - abs(r - 0.54))); if (style == 2 || style == 4) ink = 1.0 - fill(0.07 - abs(r - 0.68)) * step(q.y, -0.25);
            if (style == 3) ink = max(ink, fill(min((0.5 - abs(fract(w * n) - 0.5)) * 2.0 * PI * r / n - 0.04, r - 1.0 + mix(0.35, 1.1, smoothstep(-0.2, 0.35, q.y + 0.3 * (hash(floor(w * n)) - 0.5))))));
            gem = mix(mix(PAPER, tone, 0.30), INK, ink); gem = mix(gem, vec3(1.0), fill(0.24 - length((q - vec2(-0.30, 0.34)) * vec2(1.0, 0.8))));
        }
        ball = mix(ball, gem, fill(1.0 - r)); px = kp; c = mix(c, ball, fill(room));
        float far = smoothstep(-0.4, 1.0, x), over_ = p.y - up, spike = abs(fract(p.x * 5.0 + 0.2) - 0.5) * 2.0, lash = (0.10 + 0.13 * far) * pow(k, 0.22) + 0.16 * far * (1.0 - spike) * step(0.0, over_);
        if (inked) lash = (0.09 + 0.11 * far) * smoothstep(1.0, 0.90, abs(x)) + 0.02; c = mix(c, INK, stroke(room, line * 1.6) * step(0.0, p.y) * step(abs(p.x), 0.97));
        c = mix(c, INK, fill(min(lash - over_, over_ + 0.05))); c = mix(c, INK, stroke(p.y - low, line * 2.0) * step(0.15, abs(p.x))); c = mix(c, INK, stroke(over_ - 0.33, line * 1.8) * step(abs(p.x), 0.72));
    }
    px = keep; line = pen; return c;
}
vec3 inside(int form, vec2 p, vec3 paper, float edge, float seed) {       // edge: 0 in the middle, 1 at the outline
    float r = length(p), a = atan(p.y, p.x), turn = a / (2.0 * PI) + 0.5, v = hash(seed + 31.0), ink = 0.0; int kind = int(hash(seed + 77.0) * 3.0);
    if (form == 0) {                                                    // folds round an eye
        float n = 4.0, e = (edge - 0.46) / 0.54 * n, f = fract(e);
        if (e > 0.0) { ink = max(stroke((min(f, 1.0 - f)) / n * 0.46, line * 1.5), comb(turn, 110.0, 2.0 * PI * r, line * 0.75) * step(f, 0.35 + 0.35 * hash(floor(turn * 110.0) + floor(e) * 9.0))); }
        return see(mix(paper, INK, ink), p / 0.50, 0.66 + 0.14 * v, 0.85, vLook.z, vLook.xy, 0.42, kind, 0.50);
    }
    if (form == 1) {                                                    // a shell, winding in
        float wind = log(max(edge, 0.02)) / log(0.62) + turn * (v < 0.5 ? 1.0 : -1.0), f = fract(wind), gap = edge * 0.48;
        ink = max(stroke(min(f, 1.0 - f) * gap, line * 1.6), comb(turn, 44.0, 2.0 * PI * r, line * 0.8) * step(f, 0.35 + 0.5 * hash(floor(turn * 44.0) + floor(wind - turn) * 5.0)));
        return mix(paper, INK, max(ink, fill(0.05 - r)));
    }
    if (form == 2) {                                                    // ring in ring
        float n = 5.0, e = edge * n, f = fract(e); int band = int(e); float many = floor(8.0 + 7.0 * float(band)), cell = fract((turn + uPx * 0.0) * many) - 0.5, span = 2.0 * PI * r / many; int how = int(hash(seed + float(band) * 3.0) * 4.0);
        ink = stroke(min(f, 1.0 - f) / n, line * 1.4); vec2 q = vec2(cell * span, (f - 0.5) / n);
        if (how == 0) ink = max(ink, comb(turn, many * 2.0, 2.0 * PI * r, line)); else if (how == 1) ink = max(ink, mod(floor(turn * many), 2.0) < 0.5 ? fill(0.36 / n - length(q)) : stroke(length(q) - 0.33 / n, line));
        else if (how == 2) ink = max(ink, stroke(abs(cell) * 2.0 * 0.8 - f * 0.8 + 0.0, line * 5.0)); else ink = max(ink, fill((f - 0.5) / n * 0.7 + (abs(cell) - 0.25) * span * 0.7));
        return mix(paper, INK, max(ink, fill(0.10 - r)));
    }
    if (form == 3) {                                                    // a space helmet in headphones, an eye behind its visor
        float x = abs(p.x); vec3 c = paper;
        ink = comb(p.y * 0.8 + p.x * 0.5, 30.0, 1.0, line * 0.9) * step(0.62, r) * step(p.x * 0.6 - p.y * 0.8, 0.30 + 0.25 * hash(floor((p.y * 0.8 + p.x * 0.5) * 30.0) + seed)) * step(p.y, 0.1);
        ink = max(ink, stroke(r - 0.79, line * 2.2));
        if (p.y > 0.05) ink = max(ink, max(fill(0.035 - abs(r - 0.725)), stroke(r - 0.665, line * 1.5)));          // the band over the top
        c = mix(c, INK, ink);
        float cup = min(0.115 - abs(x - 0.875), 0.30 - abs(p.y)); c = mix(c, mix(uDye1, INK, max(comb(p.y, 14.0, 1.0, line * 1.4) * step(0.87, x), stroke(x - 0.86, line * 2.0))), fill(cup)); c = mix(c, INK, stroke(cup, line * 2.4));
        // Level bars under the visor, as high as the bass.
        float n = floor((p.x + 0.35) / 0.10), bar = (p.x + 0.35) - (n + 0.5) * 0.10, high = 0.025 + 0.15 * vInk.z * (0.35 + 0.65 * abs(sin(n * 2.1 + vInk.z * 4.0 + seed)));
        if (n >= 0.0 && n < 7.0) c = mix(c, INK, fill(min(0.034 - abs(bar), min(p.y + 0.69, -0.69 + high - p.y))));
        vec2 b = abs(p - vec2(0.0, 0.04)) - vec2(0.36, 0.20); float glass = 0.22 - length(max(b, 0.0)) - min(max(b.x, b.y), 0.0);
        vec2 sky = p * 11.0, cell = floor(sky); float h = hash(cell.x * 3.1 + cell.y * 17.3 + seed), star = 0.16 * h - length(fract(sky) - 0.5 + 0.5 * (vec2(hash(h * 91.0), hash(h * 57.0)) - 0.5));
        vec3 dark = mix(mix(INK, uDye0 * 0.35, smoothstep(0.3, -0.4, p.y)), PAPER, fill(star / 11.0) * step(0.45, h));
        float shine = p.x * 0.80 + p.y * 0.60 + 0.30; dark = mix(dark, PAPER, 0.85 * fill(min(min(0.022 - abs(shine), glass - 0.045), p.y - 0.06))); dark = mix(dark, PAPER, 0.85 * fill(min(min(0.008 - abs(shine - 0.055), glass - 0.045), p.y - 0.06)));
        c = mix(c, INK, stroke(glass + 0.035, line * 1.6)); c = mix(c, dark, fill(glass));
        return see(c, (p - vec2(0.06, 0.02)) / 0.35, 0.84, 0.7, vLook.z, vLook.xy, 0.50, kind, 0.35);
    }
    if (form == 4) {                                                    // a flower with an eye in it
        float n = 5.0 + floor(v * 3.0); ink = comb(turn, n * 14.0, 2.0 * PI * r, line * 0.9) * step(0.42 + 0.3 * hash(floor(turn * n * 14.0)), edge); ink = max(ink, stroke(edge - 0.40, line * 2.0)); ink = max(ink, stroke(sin(a * n * 0.5 + (mod(n, 2.0) < 0.5 ? 0.0 : 0.0)) * r, line * 1.2) * step(0.42, edge) * 0.0);
        return see(mix(paper, INK, ink), p / 0.33, 0.92, 0.5, vLook.z, vLook.xy, 0.50, kind, 0.33);
    }
    if (form == 5) {                                                    // a mushroom
        if (p.y > 0.0) { vec2 g = p * 3.4 + vec2(seed, 0.5), cell = floor(g); float h = hash(cell.x * 3.0 + cell.y * 17.0 + seed); ink = stroke(length(fract(g) - 0.5) / 3.4 - 0.05 - 0.06 * h, line * 1.3); ink = max(ink, comb(turn, 90.0, 2.0 * PI * r, line * 0.8) * step(0.86, edge)); }
        else { bool gills = -p.y < 0.17 && abs(p.x) > 0.30 || -p.y < 0.13; ink = gills ? comb(p.x / (1.0 + 2.0 * -p.y) * 0.5 + 0.5, 34.0, 2.0, line) : comb(p.x * 0.5 + 0.5, 22.0, 2.0, line) * step(0.02, p.x * (v - 0.5) + 0.02); ink = max(ink, stroke(p.y + 0.13, line * 1.3) * step(abs(p.x), 0.32)); }
        ink = max(ink, stroke(p.y, line * 1.5)); return mix(paper, INK, ink);
    }
    if (form == 7) {                                                    // an anime eye, in a panel of speed lines
        float n = 70.0, h = hash(floor(turn * n) + seed); ink = fill(0.36 * 2.0 * PI * r / n * h - abs(fract(turn * n) - 0.5) * 2.0 * PI * r / n) * step(0.62 + 0.28 * hash(floor(turn * n) * 3.0), edge);
        ink = max(ink, fill(edge - 0.955)); return animeEye(mix(paper, INK, ink), (p - vec2(0.0, -0.06)) / 0.66, 0.66, seed);
    }
    if (form == 8) {                                                    // a skull
        float x = abs(p.x), socket = 1.0 - length((vec2(x, p.y) - vec2(0.30, 0.06)) / vec2(0.21, 0.23 - 0.03 * v)), nose = 0.085 - x * 1.1 - max(p.y + 0.20, 0.0) * 0.75 + min(p.y + 0.34, 0.0) * 3.0;
        float lay = p.y * 0.5 + x * x * 0.3; ink = comb(lay, 30.0, 2.0, line) * step(0.80 + 0.14 * hash(floor(lay * 30.0) + seed), edge);
        if (p.y < -0.44) ink = max(ink, max(stroke(p.y + 0.46 + 0.02 * cos(p.x * 40.0), line * 1.6), max(stroke((fract(p.x * 6.5) - 0.5) / 6.5, line * 1.5), stroke(p.y + 0.68, line * 2.0 + 0.10 * vInk.z))));
        ink = max(ink, stroke(p.x - 0.22 - 0.05 * sin(p.y * 40.0) - 0.2 * (p.y - 0.7), line * 1.4) * step(0.52, p.y)); ink = max(ink, max(fill(socket * 0.2), fill(nose)));
        vec3 c = mix(paper, INK, ink); vec2 e = vec2(x, p.y) - vec2(0.30, 0.06) - vLook.xy * vec2(sign(p.x), 1.0) * 0.06; return mix(c, mix(uDye2, PAPER, 0.4), fill((0.055 + 0.03 * vInk.z) * vLook.z - length(e)));
    }
    if (form == 9) {                                                    // a moth with eyes on its wings
        vec2 m = vec2(abs(p.x), p.y); float body = 1.0 - length(p / vec2(0.085, 0.50)), w = atan(m.y, m.x); ink = comb(w / PI + 0.5, 34.0, PI * r, line) * step(0.30 + 0.25 * hash(floor((w / PI + 0.5) * 34.0)), edge);
        ink = max(ink, fill(edge - 0.84)); ink = max(ink, stroke((w + 0.06) * r, line * 2.0)); vec3 c = mix(paper, INK, ink); c = mix(c, PAPER, fill(0.030 - length(vec2((fract(w * 5.0) - 0.5) / 5.0 * r, (edge - 0.92) * 0.9))) * step(0.3, r));
        c = see(c, (m - vec2(0.50, 0.36)) / 0.235, 0.94, 0.5, 1.0, vLook.xy * vec2(sign(p.x), 1.0), 0.52, kind, 0.235); float spot = length(m - vec2(0.36, -0.34)); c = mix(c, mix(INK, paper, stroke(spot - 0.09, 0.05)), fill(0.15 - spot));
        return mix(c, mix(INK, PAPER, comb(p.y, 18.0, 1.0, 0.018)), fill(body * 0.085));
    }
    if (form == 10) {                                                   // a cut stone
        float x = abs(p.x), table = p.y - 0.24; bool dark; ink = stroke(table, line * 1.8);
        if (table > 0.0) { ink = max(ink, max(stroke((x - 0.30 - table * 0.62) * 0.85, line * 1.5), stroke((x - 0.62 + table * 0.80) * 0.78, line * 1.5))); dark = p.x > 0.0 && x > 0.30 + table * 0.62; }
        else { float down = (p.y + 0.95) / 1.19, f = x / max(down, 0.05); ink = max(ink, max(stroke((x - 0.30 * down) * 0.95, line * 1.5), stroke((x - 0.62 * down) * 0.85, line * 1.5))); dark = p.x > 0.0 ? f < 0.30 || f > 0.62 : f > 0.30 && f < 0.62; }
        if (dark) ink = max(ink, comb(p.y * 0.5 + p.x * 0.35, 44.0, 2.0, line * 1.4)); vec3 c = mix(mix(paper, uDye1, dark ? 0.0 : 0.30), INK, ink); vec2 g = p - vec2(-0.42, 0.42); return mix(c, vec3(1.0), fill(0.0022 - abs(g.x * g.y)) * step(length(g), 0.17));
    }
    if (form == 11) {                                                   // a bar coaster: a cocktail, its olive an eye
        float x = abs(p.x), bowl = min(p.y + 0.08 - x * 0.95, 0.50 - p.y), drink = min(bowl - 0.03, 0.36 - p.y + 0.015 * sin(p.x * 18.0 + vInk.z * 5.0));
        ink = max(stroke(r - 0.80, line * 1.6), comb(turn, 64.0, 2.0 * PI * r, line * 1.5) * step(0.80, r));
        ink = max(ink, stroke(bowl, line * 2.0) * step(0.0, bowl + 0.01)); ink = max(ink, stroke(x, line * 2.2) * step(p.y, -0.08) * step(-0.52, p.y)); ink = max(ink, stroke(p.y + 0.53 - 0.5 * x * x, line * 2.0) * step(x, 0.24));
        ink = max(ink, comb(p.x * 0.7 + p.y * 0.7, 42.0, 1.0, line * 0.8) * step(0.0, drink) * step(0.0, p.x * 0.4 - p.y + 0.30));
        ink = max(ink, stroke(p.y - 0.22 - 1.6 * (p.x + 0.02), line * 1.4) * step(0.36, p.y) * step(p.y, 0.70));         // the stick
        vec3 c = mix(mix(paper, uDye2, 0.35 * fill(drink)), INK, ink);
        return see(c, (p - vec2(-0.06, 0.24)) / 0.11, 0.80, 0.7, vLook.z, vLook.xy, 0.55, kind, 0.11);
    }
    if (form == 12) {                                                   // a jellyfish
        if (p.y > 0.0) {
            ink = comb(turn, 64.0, 2.0 * PI * r, line) * step(0.80 + 0.14 * hash(floor(turn * 64.0)), edge); vec2 f = fract(vec2(a * 2.2, edge * 3.0) + seed) - 0.5; ink = max(ink, stroke(length(f) * 0.30 - 0.07, line * 1.5) * step(0.35, edge));
            ink = max(ink, stroke(p.y - 0.04 - 0.07 * abs(sin(p.x * 14.0)), line * 2.2)); return see(mix(paper, INK, ink), (p - vec2(0.0, 0.38)) / 0.25, 0.70, 0.8, vLook.z, vLook.xy, 0.46, kind, 0.25);
        }
        float way = p.x * 6.0 + 0.45 * sin(p.y * 9.0 + seed + vLook.x * 2.0), f = fract(way); ink = mod(floor(way), 2.0) < 0.5 ? 1.0 : max(stroke(min(f, 1.0 - f) / 6.0, line * 1.8), comb(p.y * 0.5, 34.0, 2.0, line) * step(f, 0.55)); return mix(paper, INK, ink);
    }
    if (form == 13) {                                                   // a ringed planet
        vec2 o = vec2(p.x * 0.94 + p.y * 0.342, p.y * 0.94 - p.x * 0.342); float hoop = length(o / vec2(1.0, 0.24));
        if (r > 0.62 || (hoop > 0.68 && hoop < 1.0 && o.y < 0.0)) { float thick = 0.32 * length(vec2(o.x, o.y * 0.24 / 0.24)) ; ink = fill((0.05 - abs(hoop - 0.86)) * max(thick, 0.12) * 2.0); ink = max(ink, stroke((hoop - 0.76) * max(thick, 0.12) * 2.0, line * 1.4)); ink = max(ink, fill((0.71 - hoop) * 0.3)); ink = max(ink, fill((hoop - 0.97) * 0.3)); return mix(mix(paper, uDye3, 0.4), INK, ink); }
        float y = o.y + 0.035 * sin(o.x * 8.0 + seed) + 0.015 * sin(o.x * 19.0), belt = y * 7.0; ink = stroke((fract(belt) - 0.5) / 7.0, line * 1.4); if (mod(floor(belt + 0.5), 3.0) < 0.5) ink = max(ink, comb(o.x * 0.5 + o.y * 0.2, 34.0, 2.0, line));
        ink = max(ink, stroke(length((o - vec2(0.18, 0.26)) / vec2(1.3, 1.0)) - 0.09, line * 2.0)); ink = max(ink, comb(p.x * 0.5 - p.y * 0.5, 34.0, 2.0, line * 1.2) * step(0.44, length(p - vec2(-0.20, 0.18)))); return mix(paper, INK, max(ink, fill(r - 0.60)));
    }
    if (form == 14) {                                                   // a singing mouth
        float bite = 0.05 + 0.34 * vInk.z, k = max(1.0 - p.x * p.x / 0.62, 0.0), up = 0.04 + bite * 0.62 * pow(k, 0.7) - 0.02 * exp(-p.x * p.x * 50.0), down = 0.04 - bite * pow(k, 0.6), hole = k > 0.0 ? min(up - p.y, p.y - down) : -1.0;
        ink = comb(p.x * 0.5 * (1.0 - 0.35 * abs(p.y)) + 0.5, 40.0, 2.0, line) * step(0.45 + 0.4 * hash(floor(p.x * 20.0) + seed), abs(edge - 0.62) * 2.6); vec3 c = mix(mix(paper, uDye2, 0.55), INK, ink); c = mix(c, vec3(1.0), fill(0.030 - length((p - vec2(-0.26, -0.40)) * vec2(0.45, 1.0))));
        vec3 in_ = mix(INK, mix(uDye2, INK, 0.25), fill(0.20 - length((p - vec2(0.0, down - 0.03)) * vec2(0.55, 1.0)))); float tooth = (fract(p.x * 7.0 + 0.5) - 0.5) / 7.0; in_ = mix(in_, PAPER, fill(0.062 - abs(tooth)) * fill(p.y - up + 0.12 + 0.02 * cos(p.x * 44.0)) * step(abs(p.x), 0.62));
        c = mix(c, in_, fill(hole)); return mix(c, INK, stroke(hole, line * 2.2) * step(abs(p.x), 0.80));
    }
    if (form == 15) {                                                   // a heart in a heart in a heart
        float e = edge * 6.0 - vInk.z * 0.8 + 6.0, f = fract(e); ink = mod(floor(e), 2.0) < 0.5 ? fill(min(f, 1.0 - f) / 6.0 * 0.8) : comb(turn, 80.0, 2.0 * PI * r, line) * step(f, 0.55); return see(mix(mix(paper, uDye2, 0.4), INK, ink), (p - vec2(0.0, 0.02)) / 0.36, 0.72, 0.8, vLook.z, vLook.xy, 0.46, kind, 0.36);
    }
    if (form == 16) {                                                   // a loudspeaker, moving with the bass
        vec2 m = abs(p) - 0.69; ink = max(stroke(length(m) - 0.055, line * 1.6), stroke(abs(m.x - m.y), line * 1.6) * step(length(m), 0.05)); ink = max(ink, comb(p.x * 0.5 + p.y * 0.5, 34.0, 2.0, line) * step(0.79, r)); float q = r / (1.0 + 0.10 * vInk.z * (1.0 - smoothstep(0.5, 0.76, r)));
        if (r < 0.79) {
            ink = fill(0.035 - abs(r - 0.755)); float e = (q - 0.30) / 0.09; if (q > 0.30 && q < 0.70) ink = max(ink, mod(floor(e), 2.0) < 0.5 ? comb(turn, 70.0, 2.0 * PI * r, line * 1.6) : stroke((fract(e) - 0.5) * 0.09, line * 1.4));
            if (q < 0.30) ink = max(stroke(q - 0.285, line * 3.0), comb(turn, 46.0, 2.0 * PI * r, line * 2.0) * step(0.10, length(p - vec2(-0.08, 0.10))));
        }
        return mix(paper, INK, ink);
    }
    if (form == 17) {                                                   // a record: grooves, a label, the light across it
        float groove = comb(r, 52.0, 1.0, line * 0.9) * step(0.34, r) * step(r, 0.90), wedge = abs(fract(turn * 2.0 + 0.12 + 0.3 * vLook.x) - 0.5) * 2.0;
        vec3 c = mix(INK, PAPER, 0.55 * groove + 0.5 * smoothstep(0.90, 1.0, wedge) * step(0.34, r)); c = mix(c, PAPER, stroke(r - 0.62, line * 2.0) * 0.8);
        c = mix(c, mix(paper, uDye1, 0.55), fill(0.31 - r)); ink = max(stroke(r - 0.24, line * 1.2), comb(turn, 26.0, 2.0 * PI * r, line * 1.6) * step(0.25, r) * step(r, 0.29)); ink = max(ink, fill(0.035 - r));
        return mix(c, INK, ink * step(r, 0.31));
    }
    if (form == 18) {                                                   // a cassette, its reels turning
        float x = abs(p.x); ink = stroke(max(x - 0.80, abs(p.y - 0.06) - 0.40), line * 2.0); bool label = max(x - 0.78, abs(p.y - 0.30) - 0.12) < 0.0; if (label) ink = max(ink, comb(p.y, 12.0, 1.0, line * 1.2));
        ink = max(ink, fill(min(0.56 - x, 0.17 - abs(p.y + 0.05)))); ink = max(ink, stroke(p.y + 0.42, line * 1.6) * step(x, 0.52)); ink = max(ink, fill(0.035 - length(vec2(x - 0.28, p.y + 0.50))));
        vec3 c = mix(mix(paper, uDye3, label ? 0.5 : 0.0), INK, ink); vec2 q = vec2(x - 0.34, p.y + 0.05); float l = length(q), w = atan(q.y, q.x) + vLook.x * 2.0; c = mix(c, PAPER, fill(0.135 - l)); return mix(c, INK, max(fill(0.075 - l) * max(step(0.25, abs(fract(w * 6.0 / (2.0 * PI)) - 0.5)), step(l, 0.045)), stroke(l - 0.10, line * 1.5)));
    }
    ink = comb(turn, 104.0, 2.0 * PI * r, line * 0.9) * step(0.62 + 0.3 * hash(floor(turn * 104.0)), edge);      // a sun with an eye
    ink = max(ink, stroke(r - 0.585, line * 2.0)); ink = max(ink, comb(turn, 60.0, 2.0 * PI * r, line * 0.8) * step(r, 0.585) * step(0.5, r));
    if (form == 23) {                                                   // a pyramid of bricks, an eye in it, rays round the eye
        vec2 e = p - vec2(0.0, 0.08); float re = length(e), row = floor((p.y + 0.6) / 0.15);
        ink = max(stroke((fract((p.y + 0.6) / 0.15) - 0.5) * 0.15, line * 1.2), stroke((fract(p.x / 0.22 + 0.5 * mod(row, 2.0)) - 0.5) * 0.22, line * 1.2) * step(0.5, fract((p.y + 0.6) / 0.15 + 0.5))) * step(0.42, re);
        ink = max(ink, comb(atan(e.y, e.x) / (2.0 * PI) + 0.5, 44.0, 2.0 * PI * re, line) * step(0.30, re) * step(re, 0.40)); ink = max(ink, stroke(re - 0.41, line * 1.5));
        return see(mix(paper, INK, ink), e / 0.27, 0.70, 0.8, vLook.z, vLook.xy, 0.46, kind, 0.27);
    }
    if (form == 24) {                                                   // a brain, an eye in the middle of its folds
        float f = p.y * 6.0 + 0.9 * sin(p.x * 9.0 + 2.0 * sin(p.y * 7.0 + seed)); ink = stroke((fract(f) - 0.5) / 6.0, line * 1.6) * step(0.30, r);
        ink = max(ink, stroke((fract(f * 3.0 + 0.3) - 0.5) / 18.0, line * 0.7) * step(0.30, r) * step(0.0, p.x * 0.5 - p.y)); ink = max(ink, stroke(r - 0.29, line * 1.6));
        return see(mix(paper, INK, ink), p / 0.24, 0.72, 0.8, vLook.z, vLook.xy, 0.46, kind, 0.24);
    }
    if (form == 25) {                                                   // an hourglass, the sand running
        vec2 g = p * 15.0; float grain = fill((0.22 - length(fract(g) - 0.5 + 0.2 * sin(g.yx * 3.0))) / 15.0), x = abs(p.x);
        ink = max(fill(abs(p.y) - 0.74), stroke(p.x, line * 1.6) * step(p.y, 0.0)); ink = max(ink, grain * (p.y > 0.0 ? step(p.y, 0.40) : step(p.y, -0.34 - 0.6 * x)));
        ink = max(ink, stroke(p.y - 0.40, line) * step(0.0, p.y)); ink = max(ink, comb(p.y * 0.5 + 0.5, 46.0, 1.0, line * 0.7) * step(0.75, edge) * step(0.0, p.x));
        return mix(paper, INK, ink);
    }
    if (form == 26) {                                                   // an open hand, an eye in its palm
        ink = max(stroke(r - 0.58, line * 1.3), stroke(r - 0.76, line * 1.3)) * step(0.0, p.y + 0.3); ink = max(ink, stroke(r - 0.29, line * 1.5));
        ink = max(ink, fill(0.022 - length(vec2((fract(turn * 16.0) - 0.5) * 2.0 * PI * 0.36 / 16.0, r - 0.36)))); ink = max(ink, comb(turn, 90.0, 2.0 * PI * r, line * 0.7) * step(0.82, edge));
        return see(mix(paper, INK, ink), p / 0.22, 0.66, 0.85, vLook.z, vLook.xy, 0.42, kind, 0.22);
    }
    if (form == 19) {                                                   // a mirror ball on its chain, glints on it
        float lat = asin(clamp(p.y / 0.86, -1.0, 1.0)), lon = asin(clamp(p.x / max(sqrt(max(0.74 - p.y * p.y, 0.0)), 1e-3), -1.0, 1.0)) + 0.6 * vLook.x; vec2 g = vec2(lon * 3.2, lat * 5.0), cell = floor(g);
        float h = hash(cell.x * 7.3 + cell.y * 31.7 + seed); ink = max(stroke((fract(g.x) - 0.5) / 3.2 * cos(lat), line * 1.2), stroke((fract(g.y) - 0.5) / 5.0, line * 1.2));
        vec3 c = mix(paper, h < 0.30 ? INK : h < 0.55 ? mix(paper, uDye0, 0.6) : h > 0.90 ? vec3(1.0) : paper * 0.86, 0.85);
        vec2 q = p - vec2(-0.30, 0.34); float star = 0.05 - pow(pow(abs(q.x), 0.5) + pow(abs(q.y), 0.5), 2.0) * 0.30; c = mix(c, vec3(1.0), fill(star));
        return mix(c, INK, ink);
    }
    if (form == 22) {                                                   // the ace of spades, an eye in the spade
        float x = abs(p.x), y = abs(p.y); vec2 h = vec2(p.x, 0.10 - p.y) / 0.42; float spade = max((reach(15, atan(h.y, h.x), 0.0) - length(h)) * 0.42, min(0.05 + 0.5 * (-0.30 - p.y) - x, p.y + 0.52));
        ink = stroke(max(x - 0.52, y - 0.82), line * 1.3); vec2 pip = vec2(x - 0.40, y - 0.68); ink = max(ink, fill(0.045 - abs(pip.x) - abs(pip.y)));
        ink = max(ink, comb(p.x * 0.7 - p.y * 0.7, 40.0, 1.0, line * 0.7) * step(0.0, p.x * 0.6 - p.y - 0.25) * step(max(x - 0.52, y - 0.82), 0.0) * step(spade, -0.03));
        vec3 c = mix(paper, INK, max(ink, fill(spade))); c = mix(c, PAPER, stroke(spade - 0.03, line * 1.0) * step(0.03, spade));
        return see(c, (p - vec2(0.0, -0.02)) / 0.17, 0.74, 0.8, vLook.z, vLook.xy, 0.50, kind, 0.17);
    }
    if (form >= 20) {                                                   // fire, and an alien
        float x = abs(p.x), contour = fract(edge * 7.0); vec3 c = paper;
        ink = stroke(min(contour, 1.0 - contour) / 7.0, line * 1.3) * step(form == 20 ? 0.0 : 0.62, edge);
        ink = max(ink, comb(p.x * 0.6 - p.y * 0.8, 34.0, 1.0, line * 0.7) * step(0.0, p.x * 0.5 - p.y) * step(edge, 0.62));
        if (form == 20) c = mix(paper, uDye1, 0.18 * (1.0 - edge));
        if (form == 21) { vec2 e = vec2(x - 0.30, p.y + 0.02); float t = -0.55; e = vec2(cos(t) * e.x - sin(t) * e.y, sin(t) * e.x + cos(t) * e.y); float eye = length(e / vec2(0.25, 0.12)) - 1.0, rr = fract(eye * 2.6 + 0.1);
                          c = mix(c, mix(INK, PAPER, stroke((rr - 0.5) * 0.05, line * 0.9) * step(eye, -0.25)), fill(-eye * 0.12)); ink = max(ink, stroke(p.y + 0.50 + 2.0 * p.x * p.x, line * 1.6) * step(x, 0.09)); }
        return mix(c, INK, ink);
    }
    return see(mix(paper, INK, ink), p / 0.50, 0.92, 0.5, vLook.z, vLook.xy, 0.46, kind, 0.50);
}
void main() {
    if (vInk.w < 0.004) discard;
    px = uPx / vInk.w; line = 0.0021 / vInk.w;
    float r = length(vAt), a = atan(vAt.y, vAt.x), k = vForm.z, seed = vForm.w; int f0 = int(vForm.x + 0.5), f1 = int(vForm.y + 0.5);
    // The outline is never quite still, and melts as one form becomes the next.
    float far = mix(reach(f0, a, seed), reach(f1, a, seed), k) * (1.0 + 0.16 * sin(PI * k) * sin(a * 4.0 + seed) + 0.022 * sin(a * 3.0 + uTimeNow * 0.25 + seed)), d = far - r;
    d /= clamp(length(vec2(dFdx(d), dFdy(d))) / px, 1.0, 5.5);          // a steep outline is nearer than it looks along the ray
    float body = fill(d + line), cover = max(body, mix(0.62, 0.80, vRise) * smoothstep(-mix(mix(0.003, 0.024, smoothstep(-0.3, 0.9, dot(vAt / max(r, 1e-3), vLight))), 0.050, vRise) / vInk.w, 0.0, d)); if (cover < 0.004) discard;
    vec3 dye = vInk.y < 0.45 ? uDye0 : vInk.y < 0.70 ? uDye1 : vInk.y < 0.88 ? uDye2 : uDye3, paper = mix(sheet(seed), dye, vInk.x * uInk * (hash(seed + 61.0) < uPhotoPage ? 0.2 : 1.0));
    float edge = clamp(r / max(far, 1e-3), 0.0, 1.0), wipe = k * 1.1;
    vec3 c = inside(edge < wipe ? f1 : f0, vAt, paper, edge, seed);
    if (seen) { vec4 eye = eyeball(eyeD, eyeIs.x, eyeIs.y, eyeIs.z, eyeGaze, eyeIs.w, eyeKind, eyeUnit); c = mix(c, eye.rgb, eye.a); }
    // Shade: light from the upper left, so it has a body: hatched and a little grey toward the lower right, where its shadow also falls.
    float lit = dot(vAt / max(r, 1e-3), vLight), shade = smoothstep(0.30, 1.0, lit * edge);
    c = mix(c, vec3(1.0), 0.75 * stroke(edge - 0.84, 0.05) * smoothstep(0.55, 0.95, -lit));         // a shine along the lit rim c = mix(c, INK, 0.75 * shade * comb((vAt.x + vAt.y) * 0.5, 38.0, 1.0, line * 0.8)) * (1.0 - 0.20 * shade);
    if (k > 0.0 && k < 1.0) c = mix(c, INK, stroke((edge - wipe) * far, line * 3.0));
    c = mix(c, INK, 1.0 - fill(d - line * (1.0 + 1.5 * smoothstep(0.0, 1.0, lit))));          // the pen presses harder on the shadow side
    fragColor = vec4(mix(INK, c, body) * cover, cover);
}
`;

// scene_shadows.glsl (D56): the Shadow dancers scene (shaders/scene_shadows.glsl, word for word).
const SHADOWS = HEAD + `
uniform float uTime;
uniform float uClock;       // the dance's clock
uniform vec2 uBob;          // the beat's phase as (cos, sin), eased
uniform float uBounce;      // how deep they dip on the beat, in body heights
uniform float uArms;        // how high the arms are held, 0..1
uniform float uForm;        // the clock the forms shift on
uniform float uForms;       // how far a form shifts, 0: people only
uniform float uJump;        // a drop: everyone leaps and comes to the glass
uniform float uDancers;     // how many
uniform float uSize;        // a dancer's height at the glass, in picture heights
uniform float uBlurNear;    // how soft a shadow's edge is at the glass, in picture heights
uniform float uBlurFar;     // and far back in the room
uniform float uDark;        // how dark a shadow at the glass is
uniform float uRibs;        // how strongly the glass's ribs shift what is behind
uniform float uRibCount;    // ribs in one picture height
uniform float uGrain;       // the frosting's grain
uniform float uPictureIn;   // how much of the light behind is the crystal over the picture
uniform float uGlow;        // the lamps in the palette's colours
uniform float uPress;       // how sharp a hand laid on the glass is
uniform float uSheen;       // the room's light on this side of the glass
uniform vec2 uFloor;        // the floor: how far under the middle the feet stand, in picture heights, and how much darker it is than the wall
uniform float uMirror;      // how plainly the floor mirrors the dancers standing on it (0: not)
uniform float uBeams;       // beams of light through the room's haze, swinging slowly with the dance (0: none)
uniform float uSplit;       // two lamps: how far a far dancer's two shadows part, in picture heights (0: one shadow)
uniform sampler2D uDance;   // the rework: the dancers' joints, a row a dancer (20 across; see demo.js ShadowDance)
uniform float uRework;      // 1: the dancers are puppets on the page's skeletons; 0: the first build's figures
uniform vec4 uStage;        // the rework's light behind: x how blurred the crystal's picture is, in picture heights; y how bright; z a thin edge of light round a shadow; w how far the ribs shift a shadow at the glass, as a share
uniform vec4 uLamp;         // the rework's lamp behind the dancers (Dec 30, 2026): x, y where it is (picture heights), z how near the dancers it stands (0.31: a far dancer's shadow is 1.45 times life size; nearer on the kick, so the shadows grow)
uniform vec2 uLampLook;     // its glow seen through the glass, and how large that is (0: not seen)
uniform vec3 uColor0;       // the palette, dark to bright
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float seg(vec2 p, vec2 a, vec2 b, float r) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0)) - r; }
float taper(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

// The knee between a hip and a foot (two bones, each len long); the foot is drawn in if it is out of reach.
vec2 kneeOf(vec2 a, inout vec2 b, float len, float side) {
    vec2 d = b - a; float far = clamp(length(d), 0.001, 2.0 * len - 0.001); vec2 n = d / max(length(d), 0.001);
    b = a + n * far;
    return a + n * far * 0.5 + vec2(-n.y, n.x) * side * 0.45 * sqrt(max(len * len - far * far * 0.25, 0.0));     // the knees bend mostly toward the glass, so only part of it shows
}

// How far q is from one dancer's outline (under 0: inside). q in body heights, the feet at y 0.
// many: the extra arms, 0..1. smoke: stretched and wavering, 0..1. hand: where the higher hand is.
// Each dancer has a build, hair and clothes of its own (id), so no two outlines are alike.
float figure(vec2 q, float t, float id, float many, float smoke, out vec2 hand) {
    q.x += smoke * 0.07 * sin(q.y * 7.0 - t * 1.3 + id) * smoothstep(0.0, 1.0, q.y);
    q.y /= 1.0 + 0.35 * smoke;
    float build = hash1(id + 2.0), hair = hash1(id + 9.0), skirt = hash1(id + 13.0);
    // The moves, each coming and going in its own time: a turn on the spot, a step from side to side, a deep groove, both arms up.
    float turnK = pow(0.5 + 0.5 * sin(t * 0.17 + id * 3.1), 6.0), stepK = smoothstep(0.1, 0.7, sin(t * 0.11 + id * 5.3));
    float deepK = smoothstep(0.0, 0.8, sin(t * 0.14 + id * 1.9)), upK = pow(0.5 + 0.5 * sin(t * 0.19 + id * 7.7), 4.0);
    float turnW = mix(1.0, 0.3 + 0.7 * abs(cos(t * 1.5 + id)), turnK);       // side on to the glass, a body is narrow
    float off = 0.7 * hash1(id + 5.0), dip = uBounce * (1.0 + 0.8 * deepK) * (0.5 + 0.5 * (uBob.x * cos(off) + uBob.y * sin(off))) + 0.035 * deepK;
    // The weight goes from one foot to the other, and the chest leans the other way to balance.
    float sway = sin(t + id) * (1.0 + 0.5 * deepK);
    float lean = -0.13 * sway + 0.08 * sin(t * 0.37 + id * 3.0) + 0.05 * sin(t * 2.0 + id);
    vec2 up = vec2(sin(lean), cos(lean)), across = vec2(up.y, -up.x);
    // The shoulders turn toward the glass and away, so they narrow and widen.
    float wide = (0.85 + 0.3 * build) * (0.8 + 0.2 * cos(0.9 * sin(t * 0.5 + id * 2.3))) * turnW;
    vec2 hip = vec2(0.065 * sway + 0.11 * stepK * sin((t + 0.8) * 0.5 + id * 2.0), 0.50 - dip), waist = hip + up * 0.12, chest = hip + up * 0.25, neck = hip + up * 0.32;
    float nod = lean * 1.6 + 0.10 * sin(t * 2.0 + id + 1.0);
    vec2 crown = vec2(sin(nod), cos(nod)), head = neck + crown * 0.095;
    float d = taper(q, chest, waist, 0.066 * wide, 0.046 + 0.012 * build);
    d = smin(d, taper(q, waist, hip - up * 0.02, 0.046 + 0.012 * build, 0.060 + 0.012 * build), 0.03);
    d = smin(d, seg(q, neck - up * 0.035 - across * 0.085 * wide, neck - up * 0.035 + across * 0.085 * wide, 0.034), 0.035);
    d = smin(d, seg(q, neck, head, 0.024), 0.02);
    d = smin(d, length((q - head) * vec2(1.0, 0.86)) - 0.055, 0.015);
    // Hair: long and swinging a little behind the beat, or tied up, or short.
    if (hair > 0.66) d = smin(d, taper(q, head + crown * 0.01, head + vec2(-0.05 * sin(t * 2.0 + id - 0.9), -0.15), 0.058, 0.036), 0.02);
    else if (hair > 0.33) d = smin(d, length(q - head - crown * 0.072) - 0.028, 0.012);
    // A skirt that swings after the hips.
    if (skirt > 0.5) d = smin(d, max(taper(q, hip + up * 0.02, hip + vec2(0.06 * sin(t * 2.0 + id - 0.8), -0.27), 0.058, 0.17), hip.y - 0.20 + 0.012 * sin(q.x * 40.0 + t * 2.0 + id) - q.y), 0.03);
    hand = neck;
    float turns = smoothstep(-0.3, 0.3, sin(t * 0.23 + id * 4.0));     // the arms move together, or by turns
    for (int k = 0; k < 2; k++) {
        float s = k == 0 ? -1.0 : 1.0;
        // A leg: the foot steps in place, lifting on every other beat of the dance's clock.
        // Stepping to the side, a foot only travels while it is off the floor.
        float u = (t * 2.0 + s * 1.57 + id) / 6.2832, tf = ((floor(u) + smoothstep(0.0, 0.5, fract(u))) * 6.2832 - s * 1.57 - id) * 0.5;
        vec2 from = hip + across * s * 0.04 * turnW, foot = vec2(s * (0.085 + 0.045 * sin(t + id + s)) * turnW + 0.11 * stepK * sin(tf * 0.5 + id * 2.0), max(0.0, 0.09 * sin(t * 2.0 + s * 1.57 + id)));
        vec2 knee = kneeOf(from, foot, 0.25, s);
        d = smin(d, taper(q, from, knee, 0.054 + 0.008 * build, 0.038), 0.03);
        d = smin(d, taper(q, knee, foot, 0.038, 0.025), 0.02);
        d = smin(d, seg(q, foot, foot + vec2(s * 0.055, 0.0), 0.02), 0.015);
        // The arms: one pair, and two more that grow out of the shoulders as the form shifts.
        for (int j = 0; j < 3; j++) {
            float w = j == 0 ? 1.0 : many; if (w < 0.02) continue;
            float fj = float(j);
            float raise = j == 0 ? clamp(uArms + 0.3 * sin(t + id * 2.0 + s * mix(0.4, 1.57, turns)) + 0.12 * sin(t * 2.0 + s + id) + 0.6 * upK, 0.0, 1.0) : j == 1 ? 0.55 + 0.12 * sin(t * 0.7 + s) : 0.18 + 0.1 * sin(t * 0.9 + s + 2.0);
            float ang = mix(-1.25, 1.35, raise), bend = (0.35 + 0.8 * (0.5 + 0.5 * sin(t * 2.0 + id + s * 2.0 + fj))) * (j == 0 ? 1.0 : 0.6);
            vec2 sh = neck - up * 0.04 + across * s * 0.10 * wide, el = sh + vec2(s * cos(ang), sin(ang)) * 0.15 * (0.4 + 0.6 * w);
            vec2 along = vec2(s * cos(ang + bend), sin(ang + bend)), hd = el + along * 0.14 * w;
            d = smin(d, taper(q, sh, el, 0.032 * w, 0.025 * w), 0.025);
            d = smin(d, taper(q, el, hd, 0.025 * w, 0.018 * w), 0.02);
            d = smin(d, length(q - hd - along * 0.012) - 0.023 * w, 0.012);
            if (j == 0) {
                // The fingers, spread: they only show where a hand is near the glass.
                vec2 fq = q - hd;
                if (dot(fq, fq) < 0.012) {
                    vec2 side = vec2(-along.y, along.x);
                    for (int f = 0; f < 4; f++) {
                        float fa = (float(f) - 1.5) * 0.36;
                        d = smin(d, seg(q, hd + along * 0.012, hd + (along * cos(fa) + side * sin(fa)) * 0.062, 0.0075), 0.006);
                    }
                }
                if (hd.y > hand.y) hand = hd;
            }
        }
    }
    return d;
}

// The rework's dancer. The joints of the one being drawn (gJ: head, neck, chest, pelvis, then left and right shoulder,
// elbow, hand, hip, knee, ankle; gToe: the two toes), its looks (gLook: build, hair, clothes, how far it is turned toward
// the glass) and its hair's and skirt's swing (gSwing).
vec2 gJ[16]; vec4 gToe, gLook, gSwing;
float oval(vec2 q, vec2 c, vec2 up, vec2 r) { vec2 d = q - c; d = vec2(dot(d, vec2(up.y, -up.x)), dot(d, up)); return (length(d / r) - 1.0) * min(r.x, r.y); }

// How far q is from the outline (under 0: inside). q in body heights, the floor at y 0. press: a hand laid on the glass.
float puppet(vec2 q, float press) {
    float build = gLook.x, hair = gLook.y, wear = gLook.z, turn = 0.55 + 0.45 * gLook.w, bw = 0.92 + 0.22 * build;
    vec2 head = gJ[0], neck = gJ[1], chest = gJ[2], pel = gJ[3], hu = normalize(head - neck), hs = vec2(hu.y, -hu.x);
    float loose = wear == 3.0 ? 1.22 : 1.0;
    // The head (a jaw narrower than the skull), the neck, the shoulders, and a trunk that narrows to the waist and widens to the hips.
    float d = oval(q, head + hu * 0.004, hu, vec2(0.050, 0.064));
    d = smin(d, oval(q, head - hu * 0.022, hu, vec2(0.040, 0.050)), 0.012);
    d = smin(d, seg(q, neck - hu * 0.012, head - hu * 0.03, 0.0205), 0.012);
    d = smin(d, seg(q, gJ[4], gJ[5], 0.033 * loose), 0.022);
    vec2 waist = mix(chest, pel, 0.6);
    d = smin(d, taper(q, mix(chest, neck, 0.25), waist, 0.080 * bw * turn * loose, (0.050 + 0.012 * build) * turn * loose), 0.03);
    d = smin(d, taper(q, waist, pel - vec2(0.0, 0.03), (0.050 + 0.012 * build) * turn * loose, (0.068 + 0.014 * build) * turn), 0.03);
    // Hair: short; tied up in a bun; long, swinging after the head; a tail to one side; a round cloud of curls; a cap with a peak.
    if (hair == 1.0) d = smin(d, length(q - head - hu * 0.078) - 0.027, 0.012);
    else if (hair == 2.0) d = smin(d, taper(q, head + hu * 0.012, head + vec2(gSwing.x, -0.165), 0.060, 0.046), 0.02);
    else if (hair == 3.0) { vec2 a = head + hu * 0.05 + hs * 0.035, b = a + hs * 0.055 + vec2(gSwing.x * 0.6, -0.03); d = smin(d, taper(q, a, b, 0.022, 0.018), 0.012); d = smin(d, taper(q, b, b + vec2(gSwing.x * 1.6, -0.11), 0.018, 0.008), 0.01); }
    else if (hair == 4.0) d = smin(d, length(q - head - hu * 0.016) - 0.086, 0.02);
    else if (hair == 5.0) { d = smin(d, oval(q, head + hu * 0.03, hu, vec2(0.056, 0.046)), 0.008); d = smin(d, seg(q, head + hu * 0.022 + hs * 0.03, head + hu * 0.016 + hs * 0.118, 0.0085), 0.008); }
    // Clothes: fitted; a skirt that swings after the hips; wide trouser legs; a loose top; a long dress.
    if (wear == 1.0 || wear == 4.0) {
        float len = wear == 1.0 ? 0.20 : 0.37, flare = wear == 1.0 ? 0.155 : 0.135;
        vec2 hem = pel + vec2(gSwing.y * (wear == 1.0 ? 1.0 : 1.6), -len);
        d = smin(d, max(taper(q, pel + vec2(0.0, 0.03), hem, 0.062 * turn, flare * (0.7 + 0.3 * turn)), hem.y + 0.035 + 0.008 * sin(q.x * 46.0 + gSwing.y * 60.0) - q.y), 0.025);
    }
    for (int k = 0; k < 2; k++) {
        vec2 sh = gJ[4 + k], el = gJ[6 + k], ha = gJ[8 + k], hip = gJ[10 + k], kn = gJ[12 + k], an = gJ[14 + k], toe = k == 0 ? gToe.xy : gToe.zw;
        // An arm, and a hand that is a hand: a palm, the fingers together, a thumb. Laid on the glass, the fingers spread.
        d = smin(d, taper(q, sh, el, 0.030 * bw * loose, 0.0235 * loose), 0.02);
        d = smin(d, taper(q, el, ha, 0.0235 * loose, 0.0165), 0.014);
        vec2 al = normalize(ha - el), sd = vec2(-al.y, al.x) * (k == 0 ? -1.0 : 1.0);
        float open = k == 1 ? press : 0.0;
        d = smin(d, taper(q, ha, ha + al * 0.030, 0.0185, 0.0205), 0.008);
        if (open > 0.05) {
            for (int f = 0; f < 4; f++) { float fa = (float(f) - 1.5) * 0.30 * open; d = smin(d, seg(q, ha + al * 0.03, ha + al * 0.03 + (al * cos(fa) + sd * sin(fa)) * 0.046, 0.0068), 0.005); }
        } else d = smin(d, taper(q, ha + al * 0.03, ha + al * 0.066, 0.0195, 0.012), 0.008);
        d = smin(d, seg(q, ha + al * 0.012 - sd * 0.012, ha + al * 0.034 - sd * (0.030 + 0.012 * open), 0.0072), 0.006);
        // A leg and a foot.
        float cuff = wear == 2.0 ? 0.056 : 0.027, calf = wear == 2.0 ? 0.045 : 0.041;
        d = smin(d, taper(q, hip, kn, (0.058 + 0.01 * build) * (0.7 + 0.3 * turn), calf + 0.002), 0.028);
        d = smin(d, taper(q, kn, an, calf, cuff), 0.018);
        d = smin(d, taper(q, an - vec2(0.0, 0.012), toe, 0.021, 0.015), 0.012);
    }
    return d;
}

void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUV - 0.5) * vec2(aspect, 1.0);
    // The glass: upright ribs, each a weak lens that shifts what is behind it sideways (more, the further back
    // that is); and a frosting whose grain is fixed to the glass, so it never crawls.
    float rib = fract(p.x * uRibCount) - 0.5, shift = uRibs * rib / uRibCount * 1.4;
    float g1 = hash2(gl_FragCoord.xy), g2 = hash2(gl_FragCoord.xy + 37.0);

    // The light behind: the crystal over the picture, far out of focus (a few taps whose scatter is the frosting),
    // and three soft lamps in the palette's colours that drift with the dance.
    vec3 light = uColor0 * 0.35 + uColor1 * 0.22;
    vec2 lp = p + vec2(shift * 2.0, 0.0);
    for (int k = 0; k < 3; k++) {
        float fk = float(k);
        vec2 at = vec2(aspect * 0.42 * sin(uClock * 0.11 * (1.0 + fk * 0.3) + fk * 2.1), 0.22 * sin(uClock * 0.09 + fk * 1.7));
        vec3 lamp = k == 0 ? uColor2 : k == 1 ? uColor3 : uColor1;
        light += lamp * uGlow * 0.5 * exp(-dot(lp - at, lp - at) / (0.16 + 0.05 * fk));
    }
    // Two beams from lamps over the picture swing slowly through the haze, each widening as it falls.
    for (int k = 0; k < 2; k++) {
        float fk = float(k), swing = 0.55 * sin(uClock * 0.17 * (1.0 + 0.4 * fk) + fk * 2.4);
        vec2 from = vec2(aspect * (fk - 0.5) * 0.7, 0.62), way = vec2(sin(swing), -cos(swing)), rel = lp - from;
        float down = max(dot(rel, way), 0.0), side = dot(rel, vec2(-way.y, way.x)), wide = 0.03 + 0.16 * down;
        light += (k == 0 ? uColor3 : uColor2) * uBeams * 0.45 * exp(-side * side / (wide * wide)) * exp(-down * 0.9) * smoothstep(0.0, 0.15, down);
    }
    // The rework's lamp is the crystal, hung in the room behind the dancers: a core of light with six soft rays, seen through
    // the glass. It moves; its brightness does not follow the music. A dancer in front of it blocks it.
    if (uRework > 0.5 && uLampLook.x > 0.0) {
        vec2 ld = lp - uLamp.xy; float lr = length(ld), big = max(uLampLook.y, 0.01);
        float rays = pow(abs(cos(atan(ld.y, ld.x) * 3.0 + uClock * 0.05)), 24.0) * exp(-lr / (big * 3.0));
        light += mix(uColor3, vec3(1.0), 0.6) * uLampLook.x * (exp(-lr * lr / (big * big)) + 0.35 * rays + 0.25 * exp(-lr / (big * 2.5)));
    }
    vec3 behind = vec3(0.0);
    for (int k = 0; k < 8; k++) {
        float a = 6.2832 * (g1 + float(k) / 8.0), r = (uRework > 0.5 ? uStage.x : 0.075) * sqrt((float(k) + g2) / 8.0);
        behind += texture(uLens, clamp(vUV + vec2(shift * 2.0 / aspect, 0.0) + vec2(cos(a) / aspect, sin(a)) * r, 0.0, 1.0)).rgb;
    }
    light = mix(light, light * 0.45 + behind / 8.0 * (uRework > 0.5 ? uStage.y : 1.0), uPictureIn);
    light *= 1.0 - 0.32 * min(dot(p, p), 1.0);
    light *= mix(1.0 - uFloor.y, 1.0, smoothstep(-0.035, 0.05, p.y + uFloor.x));     // the floor they stand on, darker than the lit wall

    // The dancers' shadows. Two lamps of different colours light the room, so each dancer throws two shadows:
    // one on another at the glass, and parting the further back the dancer is, each filled with the other lamp's colour.
    float shadeA = 0.0, shadeB = 0.0; int n = int(clamp(uDancers, 1.0, 8.0));
    float edge = 0.0;
    if (uRework > 0.5) {
        for (int i = 0; i < 8; i++) {
            if (i >= n) break;
            vec4 place = texelFetch(uDance, ivec2(18, i), 0), more = texelFetch(uDance, ivec2(19, i), 0);      // place: across (in picture widths), how far back, how high off the floor, a hand on the glass
            float z = place.y, press = uPress * place.w, smoke = more.w;
            // The shadow is thrown from the lamp: the further back the dancer, the larger it is and the further it moves
            // across the glass as the lamp swings; as the lamp comes nearer on the kick, the far shadows grow.
            float grow = 1.0 / max(1.0 - z * uLamp.z, 0.25);
            float size = uSize * more.z * grow, blur = mix(uBlurNear, uBlurFar, z) * (1.0 + 5.0 * smoke);
            vec2 q = (p + vec2(shift * (uStage.w + 1.6 * z), 0.0) - vec2(uLamp.x + (place.x * aspect - uLamp.x) * grow, -uFloor.x)) / size;
            float under = step(q.y, 0.0), mirrored = mix(1.0, uMirror * exp(-abs(q.y) * 4.0), under);
            q.y = abs(q.y) - place.z * (1.0 - under);
            float apart = uSplit * z / size;
            if (abs(q.x) > 0.80 + apart || q.y > 1.5) continue;      // nowhere near this dancer
            // Smoke: the shadow wavers and thins as one person leaves it and another gathers.
            q.x += smoke * 0.09 * sin(q.y * 7.0 - uTime * 1.3 + float(i) * 2.0) * smoothstep(0.0, 1.0, q.y);
            for (int j = 0; j < 16; j++) gJ[j] = texelFetch(uDance, ivec2(j, i), 0).xy;
            gToe = texelFetch(uDance, ivec2(16, i), 0); gLook = texelFetch(uDance, ivec2(17, i), 0); gSwing = vec4(more.xy, 0.0, 0.0);
            float dA = puppet(q + vec2(apart, 0.0), press) * size, hand = length(q - gJ[9] - vec2(0.0, 0.03));
            float soft = blur * mix(1.0, 0.25, press * smoothstep(0.22, 0.0, hand));
            float dither = (g1 - 0.5) * soft * uGrain, dark = uDark * mix(1.0, 0.6, z) * mirrored * (1.0 - 0.55 * smoke);
            float sA = smoothstep(soft, -soft, dA + dither) * dark, sB = sA;
            if (apart > 0.004) sB = smoothstep(soft, -soft, puppet(q - vec2(apart, 0.0), press) * size + dither) * dark;
            shadeA = 1.0 - (1.0 - shadeA) * (1.0 - sA);
            shadeB = 1.0 - (1.0 - shadeB) * (1.0 - sB);
            // The light gets round a body's edge: a thin band of it just outside the shadow, plainest at the glass.
            edge = max(edge, exp(-max(dA, 0.0) / (0.012 + 2.0 * soft)) * step(0.0, dA) * (1.0 - 0.7 * z) * (1.0 - under) * (1.0 - smoke));
        }
    }
    for (int i = 0; i < 8; i++) {
        if (i >= n || uRework > 0.5) break;
        float id = float(i), h = hash1(id + 3.0), h2 = hash1(id + 11.0);
        float t = uClock * (0.85 + 0.3 * h) + h * 40.0;
        // A hand laid on the glass, now and then: the dancer comes up to it, and the hand shows sharp.
        float press = uPress * pow(0.5 + 0.5 * sin(uClock * 0.4 + h * 20.0), 6.0);
        // How far back in the room: everyone wanders to the glass and away; a drop brings them all up to it.
        float z = (0.5 + 0.5 * sin(uClock * 0.13 * (0.7 + h2) + h * 6.2832)) * (1.0 - 0.6 * uJump) * (1.0 - 0.85 * press);
        float size = uSize * (1.0 + 0.45 * z), blur = mix(uBlurNear, uBlurFar, z);
        float x = ((id + 0.5) / float(n) - 0.5) * aspect * 0.85 + 0.10 * aspect * sin(uClock * 0.21 * (0.6 + h) + h2 * 6.2832);
        vec2 q = (p + vec2(shift * (0.4 + 1.6 * z), 0.0) - vec2(x, -uFloor.x)) / size;
        q.y -= 0.10 * uJump * (0.6 + 0.8 * h);
        // Under the floor line the floor mirrors the dancer, fainter the further from the feet.
        float under = step(q.y, 0.0), mirrored = mix(1.0, uMirror * exp(-abs(q.y) * 4.0), under);
        q.y = abs(q.y);
        float apart = uSplit * z / size;
        if (abs(q.x) > 0.85 + apart || q.y < -0.25 || q.y > 2.0) continue;      // nowhere near this dancer
        // Its form: a person, then six-armed, then smoke, and round again, each dancer in its own time.
        float f = uForm * (0.8 + 0.4 * h2) + h * 3.0, fi = mod(floor(f), 3.0), fk = smoothstep(0.55, 1.0, fract(f));
        float many = uForms * (fi == 1.0 ? 1.0 - fk : fi == 0.0 ? fk : 0.0), smoke = uForms * (fi == 2.0 ? 1.0 - fk : fi == 1.0 ? fk : 0.0);
        vec2 hand, hand2; float who = id * 1.3 + h * 5.0;
        float dA = figure(q + vec2(apart, 0.0), t, who, many, smoke, hand) * size;
        float soft = blur * mix(1.0, 0.2, press * smoothstep(0.22, 0.0, length(q - hand)));
        float dither = (g1 - 0.5) * soft * uGrain, dark = uDark * mix(1.0, 0.6, z) * mirrored;
        float sA = smoothstep(soft, -soft, dA + dither) * dark, sB = sA;
        if (apart > 0.004) sB = smoothstep(soft, -soft, figure(q - vec2(apart, 0.0), t, who, many, smoke, hand2) * size + dither) * dark;
        shadeA = 1.0 - (1.0 - shadeA) * (1.0 - sA);
        shadeB = 1.0 - (1.0 - shadeB) * (1.0 - sB);
    }
    // Each lamp's share of the light, colour by colour; where one lamp is blocked the other's colour is left.
    vec3 lampA = max(mix(vec3(dot(uColor2, vec3(0.3333))), uColor2, 1.5), 0.0) + 0.06, lampB = max(mix(vec3(dot(uColor3, vec3(0.3333))), uColor3, 1.5), 0.0) + 0.06;
    vec3 c = light * (lampA * (1.0 - shadeA) + lampB * (1.0 - shadeB)) / (lampA + lampB) + uColor0 * 0.05 * max(shadeA, shadeB);
    c += light * uStage.z * edge * (1.0 - max(shadeA, shadeB));

    // This side of the glass: each rib's lit and shaded edge, the frosting's grain, and a soft band of the room's light.
    c *= 1.0 + uRibs * (0.07 * smoothstep(0.30, 0.5, rib) - 0.09 * smoothstep(0.30, 0.5, -rib));
    c += (g2 - 0.5) * 0.03 * uGrain;
    c += uSheen * 0.05 * smoothstep(0.0, 1.0, 1.0 - abs(p.x * 0.6 + p.y - 0.15) * 2.2);
    fragColor = vec4(max(c, 0.0), 1.0);
}`;

// scene_funhouse.glsl (D81): the Funhouse scene (shaders/scene_funhouse.glsl, word for word).
const FUNHOUSE = HEAD + `
uniform float uTime;
uniform vec3 uColor0;        // the palette, darkest to brightest
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec2 uWalk;         // where the camera is: how far past the last post it has come (in hall half-widths), and which mirror that is (it counts on)
uniform vec4 uHead;         // the camera: how far aside it is, how far its head is turned, tipped and rolled (radians)
uniform vec3 uSeed;         // which funhouse this is (every visit another), the one it is melting into, and how far (0 to 1)
uniform vec2 uBend;         // how strongly the mirrors bend what they show, and how far they bow just now with the beat
uniform vec4 uHall;         // the hall: half its width, half its height, how long one mirror with its post is, the glass's share of that
uniform vec4 uGem;          // the crystal: how far ahead of the camera it floats, half its size, how much of its picture's height that takes in, how much it shows
uniform vec4 uLook;         // the lens, the haze's thickness, the floor's gloss, the ceiling lamps' brightness
uniform vec4 uGlow;         // the neon tubes' brightness, the lamps' size, how much light a mirror keeps at each bounce, floor tiles along one mirror
uniform vec2 uFinish;       // how bright the whole is, and lines of sight per pixel (1, or 4 for smooth edges)
uniform sampler2D uMaze;    // the maze, one dot a cell: red a mirror wall on the cell's +x edge, green one on its +z edge
uniform vec4 uMazeOn;       // x 1: the maze (0: the straight hall), y how many cells it is each way (then it comes round), z a cell's size, w how many times a line of sight may go from mirror to mirror
uniform vec2 uAt;           // where the walker is in the maze (x and z)
uniform vec3 uGemAt;        // where the crystal floats in the maze
uniform vec4 uBulbs;        // (Dec 30, 2026) the string of bulbs round every mirror: x their light (0: none), y how far the lit ones have run round the frame (in bulbs; it runs on with the beat), z a bulb's spacing (a share of a cell), w its size (a share of the spacing)
uniform vec4 uDoor;         // the mirror that is sinking into the floor: its cell (x, z), which edge of it (0 its +x edge, 1 its +z edge), how far it has sunk (0 to 1)

const int BOUNCES = 6;      // how many times a line of sight goes from mirror to mirror before it is lost in the haze
const int STEPS = 8;        // how many cells of the maze a line of sight crosses before it is lost in the haze

vec4 hash4(vec2 p) { vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }

// Which mirror or post this is, counted from the start of the hall (the count comes round after 4096, far out of sight).
float which(float k) { return mod(k + uWalk.y, 4096.0); }

// One funhouse's bend of one mirror: how far its surface leans along the hall and upward at a place on it (-1 to 1 each way).
// No two mirrors alike: a bulge or a hollow each way (it makes thin or fat, tall or short), which the beat bows further,
// and waves down it and across it.
vec2 bendOf(float id, float side, vec2 uv, float seed) {
    vec4 h = hash4(vec2(id + side * 57.0, seed)), g = hash4(vec2(id * 1.7 + side * 31.0 + 5.0, seed + 3.0));
    float bow = uBend.y * (h.w > 0.5 ? 1.0 : -1.0);
    float along = ((h.x - 0.5) * 1.6 + bow) * uv.x + (g.x - 0.5) * 0.8 * sin(uv.y * (2.0 + 5.0 * g.y) + g.z * 6.2832);
    float upward = ((h.y - 0.5) * 1.6 - 0.6 * bow) * uv.y + (g.w - 0.5) * 0.8 * sin(uv.y * (2.0 + 6.0 * h.z) + g.x * 6.2832) + (h.w - 0.5) * 0.4 * sin(uv.x * (2.0 + 4.0 * g.z) + h.x * 6.2832);
    return vec2(along, upward);
}
vec2 bend(float id, float side, vec2 uv) {
    vec2 b = bendOf(id, side, uv, uSeed.x);
    if (uSeed.z > 0.0) b = mix(b, bendOf(id, side, uv, uSeed.y), uSeed.z);
    // (Flat at the glass's very edge, where it sits in its frame.)
    return b * uBend.x * smoothstep(1.0, 0.8, max(abs(uv.x), abs(uv.y)));
}

// The colour of the neon tube on a post.
vec3 tubeColor(float post, float side) {
    float h = hash4(vec2(which(post) + side * 13.0, 7.0)).x; vec3 c = h < 0.34 ? uColor1 : h < 0.67 ? uColor2 : uColor3;
    return max(mix(vec3(dot(c, vec3(0.3333))), c, 1.4), 0.0) + 0.04;
}
vec3 lampColor() { return mix(vec3(1.0, 0.84, 0.64), uColor3, 0.25) * uLook.w; }

// The light that reaches a matte place: from the lamps in the ceiling and from the neon tubes on the posts nearby.
vec3 lightAt(vec3 p) {
    float W = uHall.x, H = uHall.y, L = uHall.z, zl = (floor(p.z / L) + 0.5) * L, post = floor(p.z / L + 0.5);
    vec3 warm = lampColor(), sum = vec3(0.0);
    for (int i = -1; i <= 1; i++) {
        vec3 d = vec3(0.0, H, zl + float(i) * L) - p; sum += warm / (1.0 + 1.6 * dot(d, d));
        float q = post + float(i), dz = q * L - p.z;
        sum += uGlow.x * 0.5 * (tubeColor(q, 1.0) / (1.0 + 5.0 * ((W - p.x) * (W - p.x) + dz * dz)) + tubeColor(q, -1.0) / (1.0 + 5.0 * ((W + p.x) * (W + p.x) + dz * dz)));
    }
    return sum;
}

// What one line of sight sees: it goes down the hall from mirror to mirror, and each mirror bends it its own way.
vec3 hall(vec3 ro, vec3 rd, float aspect) {
    float W = uHall.x, H = uHall.y, L = uHall.z, glass = uHall.w, thru = 1.0;
    vec3 col = vec3(0.0), gemAt = vec3(0.0, 0.0, uWalk.x + uGem.x), haze = uColor0 * 0.22 + uColor1 * 0.03;
    vec2 flip = vec2(1.0); float calm = 1.0;
    // (One way out of the loop, at its top, and no jumping on inside it: some graphics drivers lose a line of sight otherwise.)
    for (int b = 0; b < BOUNCES; b++) {
        if (thru <= 0.0) break;
        float rx = abs(rd.x) < 1e-5 ? 1e-5 : rd.x, ry = abs(rd.y) < 1e-5 ? 1e-5 : rd.y;
        float tw = ((rx > 0.0 ? W : -W) - ro.x) / rx, tf = ((ry > 0.0 ? H : -H) - ro.y) / ry, t = min(tw, tf);
        // The crystal, floating ahead of the camera: it faces every line of sight, so each mirror shows it whole.
        float tc = dot(gemAt - ro, rd);
        if (tc > 0.05 && tc < t) {
            vec3 pc = ro + rd * tc - gemAt, right = normalize(vec3(rd.z, 0.0, -rd.x) + vec3(1e-5, 0.0, 0.0)), upv = cross(rd, right);
            vec2 g = vec2(dot(pc, right), dot(pc, upv)) * flip / (2.0 * uGem.y) * uGem.z;
            if (abs(g.x) < 0.5 * aspect && abs(g.y) < 0.5) {
                vec4 c = textureLod(uCrystal, vec2(g.x / aspect, g.y) + 0.5, 0.0); float a = c.a * uGem.w;
                col += thru * exp(-uLook.y * tc) * c.rgb * a; thru *= 1.0 - a;
            }
        }
        float keep = exp(-uLook.y * t); col += thru * (1.0 - keep) * haze; thru *= keep;
        vec3 p = ro + rd * t;
        if (tw < tf) {
            float side = rx > 0.0 ? 1.0 : -1.0, zl = p.z / L, k = floor(zl), u = (zl - k - 0.5) * 2.0, v = p.y / H;
            if (abs(u) < glass && v > -0.84 && v < 0.9) {
                // A mirror: the line of sight goes on, bent by this mirror's own shape.
                // (A mirror seen in a mirror bends it less each time, or the far reflections would break up into sparks.)
                vec2 uv = vec2(u / glass, (v - 0.03) / 0.87), tb = bend(which(k), side, uv) * calm; calm *= 0.6;
                vec3 n = normalize(vec3(-side, tb.y, tb.x));
                float edge = max(abs(uv.x), abs(uv.y)); col += thru * (uColor3 * 0.5 + 0.2) * 0.10 * smoothstep(0.955, 0.99, edge);   // its bevelled edge catches the light
                rd = reflect(rd, n); if (rd.x * side > -0.02) rd.x = -0.02 * side; rd = normalize(rd);
                ro = p - vec3(side * 1e-3, 0.0, 0.0); thru *= uGlow.z; flip.x = -flip.x;
            } else {
                // The post between two mirrors, with its neon tube; and the frame above and below the glass.
                float post = u > 0.0 ? k + 1.0 : k, off = (1.0 - abs(u)) * 0.5 * L;      // how far from the tube, along the hall
                vec3 tube = tubeColor(post, side);
                float lit = smoothstep(0.040, 0.026, off) * step(abs(v), 0.93);
                col += thru * (vec3(0.035, 0.035, 0.04) * lightAt(p) + tube * uGlow.x * (lit * 1.6 + 0.35 * exp(-off * 16.0)));
                thru = 0.0;
            }
        } else if (ry < 0.0) {
            // The floor: polished tiles, dark and light by turns. It mirrors the hall, more so at a low angle.
            float ts = L / max(2.0 * floor(uGlow.w * 0.5 + 0.5), 2.0); vec2 tile = floor(vec2(p.x + W, p.z) / ts);
            float chk = mod(tile.x + tile.y, 2.0), soft = exp(-0.09 * t);
            vec3 albedo = mix(vec3(0.07), mix(vec3(0.02), vec3(0.2, 0.19, 0.18), chk), soft);
            col += thru * albedo * lightAt(p);
            float graze = 1.0 - abs(rd.y); thru *= uLook.z * (0.18 + 0.82 * graze * graze * graze);
            rd.y = -rd.y; ro = p + vec3(0.0, 1e-3, 0.0); flip.y = -flip.y;
        } else {
            // The ceiling: dark, with a round lamp over the middle of each mirror.
            float zc = (floor(p.z / L) + 0.5) * L, away = length(vec2(p.x, p.z - zc));
            col += thru * (vec3(0.02) * lightAt(p) + lampColor() * (2.2 * smoothstep(uGlow.y, uGlow.y * 0.8, away) + 0.5 * exp(-away * away / (uGlow.y * uGlow.y * 6.0))));
            thru = 0.0;
        }
    }
    return col + thru * haze;
}

// The maze. A cell's walls; the neon tube on the post at a corner of four cells; the light at a matte place.
vec4 cellOf(vec2 c) { return texelFetch(uMaze, ivec2(mod(c, uMazeOn.y)), 0); }
vec3 tubeAt(vec2 corner) {
    float h = hash4(mod(corner, uMazeOn.y) + vec2(3.0, 11.0)).x; vec3 c = h < 0.34 ? uColor1 : h < 0.67 ? uColor2 : uColor3;
    return max(mix(vec3(dot(c, vec3(0.3333))), c, 1.4), 0.0) + 0.04;
}
vec3 mazeLight(vec3 p) {
    float S = uMazeOn.z; vec2 c = floor(p.xz / S);
    vec3 d = vec3((c.x + 0.5) * S, uHall.y, (c.y + 0.5) * S) - p, sum = lampColor() / (1.0 + 1.6 * dot(d, d));
    for (int i = 0; i < 4; i++) {
        vec2 k = c + vec2(float(i & 1), float(i >> 1)), e = k * S - p.xz;
        sum += uGlow.x * 0.5 * tubeAt(k) / (1.0 + 5.0 * dot(e, e));
    }
    return sum + mix(vec3(1.0, 0.85, 0.6), uColor3, 0.3) * uBulbs.x * 0.05;          // the bulbs round the mirrors light the room a little, evenly
}

// What one line of sight sees in the maze: it crosses the cells to the first mirror wall, and each mirror bends it its own way.
vec3 maze(vec3 ro, vec3 rd, float aspect) {
    float S = uMazeOn.z, H = uHall.y, glass = uHall.w, thru = 1.0;
    vec3 col = vec3(0.0), haze = uColor0 * 0.22 + uColor1 * 0.03;
    vec2 flip = vec2(1.0); float calm = 1.0; int most = int(uMazeOn.w + 0.5);
    // (One way out of each loop, at its top, and no jumping on inside it, as in the hall.)
    for (int b = 0; b < BOUNCES; b++) {
        if (thru <= 0.0 || b >= most) break;
        float rx = abs(rd.x) < 1e-5 ? 1e-5 : rd.x, ry = abs(rd.y) < 1e-5 ? 1e-5 : rd.y, rz = abs(rd.z) < 1e-5 ? 1e-5 : rd.z;
        float tf = ((ry > 0.0 ? H : -H) - ro.y) / ry;
        vec2 cell = floor(ro.xz / S), go = vec2(rx > 0.0 ? 1.0 : -1.0, rz > 0.0 ? 1.0 : -1.0);
        vec2 tNext = ((cell + max(go, 0.0)) * S - ro.xz) / vec2(rx, rz), tStep = S / abs(vec2(rx, rz));
        float tw = 1e9; bool onX = true, met = false; vec2 keeper = cell;
        for (int s = 0; s < STEPS; s++) {
            if (!met) {
                bool xs = tNext.x < tNext.y; float th = xs ? tNext.x : tNext.y;
                if (th > tf) met = true;                             // the floor or the ceiling comes first
                else {
                    // The wall on the edge it is about to cross is kept by the cell on the lower side of that edge.
                    vec2 k = xs ? vec2(cell.x + min(go.x, 0.0), cell.y) : vec2(cell.x, cell.y + min(go.y, 0.0));
                    vec4 m = cellOf(k); bool wall = (xs ? m.r : m.g) > 0.5;
                    // The mirror that is sinking into the floor lets a line of sight over its top.
                    vec2 dk = mod(k, uMazeOn.y) - uDoor.xy;
                    if (wall && uDoor.w > 0.0 && dot(dk, dk) < 0.25 && (xs ? uDoor.z < 0.5 : uDoor.z > 0.5) && ro.y + rd.y * th > H * (1.0 - 2.0 * uDoor.w)) wall = false;
                    if (wall) { met = true; tw = th; onX = xs; keeper = k; }
                    else if (xs) { cell.x += go.x; tNext.x += tStep.x; }
                    else { cell.y += go.y; tNext.y += tStep.y; }
                }
            }
        }
        float t = met ? min(tw, tf) : min(min(tNext.x, tNext.y), tf);
        // The crystal, floating on ahead: it faces every line of sight, so each mirror shows it whole.
        float tc = dot(uGemAt - ro, rd);
        if (tc > 0.05 && tc < t) {
            vec3 pc = ro + rd * tc - uGemAt, right = normalize(vec3(rd.z, 0.0, -rd.x) + vec3(1e-5, 0.0, 0.0)), upv = cross(rd, right);
            vec2 g = vec2(dot(pc, right), dot(pc, upv)) * flip / (2.0 * uGem.y) * uGem.z;
            if (abs(g.x) < 0.5 * aspect && abs(g.y) < 0.5) {
                vec4 c = textureLod(uCrystal, vec2(g.x / aspect, g.y) + 0.5, 0.0); float a = c.a * uGem.w;
                col += thru * exp(-uLook.y * tc) * c.rgb * a; thru *= 1.0 - a;
            }
        }
        float keep = exp(-uLook.y * t); col += thru * (1.0 - keep) * haze; thru *= keep;
        vec3 p = ro + rd * t;
        if (!met) {
            col += thru * haze; thru = 0.0;                          // too far through the maze: lost in the haze
        } else if (tw < tf) {
            float side = onX ? go.x : go.y, u = ((onX ? p.z / S - keeper.y : p.x / S - keeper.x) - 0.5) * 2.0, v = p.y / H;
            if (abs(u) < glass && v > -0.84 && v < 0.9) {
                // A mirror: the line of sight goes on, bent by this mirror's own shape, less each time.
                float id = mod(keeper.x * 61.0 + keeper.y * 17.0 + (onX ? 0.0 : 7.0), 4096.0);
                vec2 uv = vec2(u / glass, (v - 0.03) / 0.87), tb = bend(id, side, uv) * calm; calm *= 0.6;
                vec3 n = onX ? normalize(vec3(-side, tb.y, tb.x)) : normalize(vec3(tb.x, tb.y, -side));
                float edge = max(abs(uv.x), abs(uv.y)); col += thru * (uColor3 * 0.5 + 0.2) * 0.10 * smoothstep(0.955, 0.99, edge);
                // (Dec 30, 2026) A carnival mirror: a string of bulbs round its frame. One in four is lit at a time and the lit
                // ones run round the frame with the beat, each mirror out of step with the next; the same number are lit at
                // every moment, so the light moves and never pumps.
                if (uBulbs.x > 0.0) {
                    vec2 inFrom = (1.0 - abs(uv)) * vec2(glass * S * 0.5, 0.87 * H);
                    bool onSide = inFrom.x < inFrom.y;
                    float din = onSide ? inFrom.x : inFrom.y, along = onSide ? uv.y * 0.87 * H : uv.x * glass * S * 0.5;
                    float pitch = max(uBulbs.z * S, 1e-3), kb = floor(along / pitch), fb = (fract(along / pitch) - 0.5) * pitch;
                    float dist = length(vec2(din - pitch * 0.6, fb)), rad = pitch * uBulbs.w;
                    float run = fract((kb * (onSide ? -sign(uv.x) : sign(uv.y)) + id * 0.37 - uBulbs.y) * 0.25);
                    float lit = smoothstep(0.0, 0.12, run) * smoothstep(0.5, 0.3, run);
                    col += thru * mix(vec3(1.0, 0.85, 0.6), uColor3, 0.3) * uBulbs.x * (0.1 + 0.9 * lit) * (smoothstep(rad, rad * 0.5, dist) + 0.3 * exp(-dist * dist / (rad * rad * 5.0)));
                }
                rd = reflect(rd, n);
                if (onX) { if (rd.x * side > -0.02) rd.x = -0.02 * side; } else { if (rd.z * side > -0.02) rd.z = -0.02 * side; }
                rd = normalize(rd);
                ro = p - (onX ? vec3(side, 0.0, 0.0) : vec3(0.0, 0.0, side)) * 1e-3; thru *= uGlow.z; flip.x = -flip.x;
            } else {
                // The post at the corner, with its neon tube; and the frame above and below the glass.
                float off = (1.0 - abs(u)) * 0.5 * S, far = u > 0.0 ? 1.0 : 0.0;
                vec3 tube = tubeAt(onX ? vec2(keeper.x + 1.0, keeper.y + far) : vec2(keeper.x + far, keeper.y + 1.0));
                float lit = smoothstep(0.040, 0.026, off) * step(abs(v), 0.93);
                col += thru * (vec3(0.035, 0.035, 0.04) * mazeLight(p) + tube * uGlow.x * (lit * 1.6 + 0.35 * exp(-off * 16.0)));
                thru = 0.0;
            }
        } else if (ry < 0.0) {
            // The floor: polished tiles. It mirrors the maze, more so at a low angle.
            float ts = S / max(2.0 * floor(uGlow.w * 0.5 + 0.5), 2.0); vec2 tile = floor(p.xz / ts);
            float chk = mod(tile.x + tile.y, 2.0), soft = exp(-0.09 * t);
            vec3 albedo = mix(vec3(0.07), mix(vec3(0.02), vec3(0.2, 0.19, 0.18), chk), soft);
            col += thru * albedo * mazeLight(p);
            float graze = 1.0 - abs(rd.y); thru *= uLook.z * (0.18 + 0.82 * graze * graze * graze);
            rd.y = -rd.y; ro = p + vec3(0.0, 1e-3, 0.0); flip.y = -flip.y;
        } else {
            // The ceiling: dark, with a round lamp over the middle of each cell.
            float away = length(p.xz - (floor(p.xz / S) + 0.5) * S);
            col += thru * (vec3(0.02) * mazeLight(p) + lampColor() * (2.2 * smoothstep(uGlow.y, uGlow.y * 0.8, away) + 0.5 * exp(-away * away / (uGlow.y * uGlow.y * 6.0))));
            thru = 0.0;
        }
    }
    return col + thru * haze;
}

void main() {
    float aspect = uRes.x / uRes.y;
    int rays = uFinish.y > 1.5 ? 4 : 1;
    vec3 sum = vec3(0.0);
    for (int s = 0; s < 4; s++) {
        if (s >= rays) break;
        vec2 o = rays == 1 ? vec2(0.0) : s == 0 ? vec2(-0.375, -0.125) : s == 1 ? vec2(0.125, -0.375) : s == 2 ? vec2(-0.125, 0.375) : vec2(0.375, 0.125);
        vec2 p = (vUV + o / uRes - 0.5) * 2.0 * vec2(aspect, 1.0);
        vec3 rd = normalize(vec3(p, uLook.x));
        // The head: rolled, tipped, turned.
        float cr = cos(uHead.w), sr = sin(uHead.w); rd.xy = vec2(rd.x * cr - rd.y * sr, rd.x * sr + rd.y * cr);
        float cp = cos(uHead.z), sp = sin(uHead.z); rd.yz = vec2(rd.y * cp + rd.z * sp, rd.z * cp - rd.y * sp);
        float cy = cos(uHead.y), sy = sin(uHead.y); rd.xz = vec2(rd.x * cy + rd.z * sy, rd.z * cy - rd.x * sy);
        if (uMazeOn.x > 0.5) sum += maze(vec3(uAt.x + uHead.x * cy, 0.0, uAt.y - uHead.x * sy), rd, aspect);
        else sum += hall(vec3(uHead.x, 0.0, uWalk.x), rd, aspect);
    }
    vec3 c = sum / float(rays) * uFinish.x;
    // A soft shoulder, so the lamps and the tubes keep their colour.
    fragColor = vec4(1.0 - exp(-c), 1.0);
}`;

// fibre_spray_vertex.glsl, fibre_spray.glsl, fibre_back.glsl: Fibre optics as real strands (Dec 28, 2026).
const FIBRE_SPRAY_VERTEX = `#version 300 es
precision highp float;
precision highp sampler2D;
// QRTZ - fibre_spray_vertex.glsl
// Fibre optics, rebuilt Dec 28, 2026 (the owner: "neeed to work on the fiber optics for sure", "how can we elevate every
// scene to the same level as doodle eye", "add more organic movement based on the beats"). The first build
// (scene_fibre.glsl, kept, and still drawn if this one can't be) worked a tree of 88 strands out pixel by pixel, and
// it was thin: mostly black. This one is real geometry: hundreds of fine glass strands (uCount) leave the crystal, each
// a ribbon of uSegs points with a point of light at its tip, and loose motes hang in the air. A lens with a short depth
// of field looks at them, so whatever is off the crystal's distance opens into soft discs of light.
//
// The strands move like something alive. A slow wind leans neighbours together. Every kick travels out along every
// strand, from the root to the tip (uFlex: the kick at four places along it, each a moment after the last), bowing it
// outward and letting it fall back, so the tips follow the roots like the arms of an anemone. The bundle takes one
// form after another (uForm, uForm2: a lamp's fountain, a ball, an anemone, a willow, a whirl, a comet, a bud that
// the kick opens), melting from one into the next, and a drop blows every strand out straight (uBurst).
//
// Music as motion only: nothing here is brighter for a beat. Every strand always carries the same pulses of light.
// This is the vertex shader for the strands and, with TIPS defined, for the tips and the motes; fibre_spray.glsl
// lights them, fibre_back.glsl draws what is behind them and the crystal among them. The app and the web demo
// (scenes.js FIBRE_SPRAY_VERTEX).

uniform sampler2D uPicture;
uniform vec2 uView;         // the picture being drawn, in pixels
uniform float uTime;
uniform float uCount;       // strands
uniform float uSegs;        // points along a strand's ribbon
uniform float uYaw;         // the camera's way round the bundle, in radians
uniform float uPitch;       // its height: 0 level, positive from above
uniform float uRoll;        // its lean, in radians
uniform float uZoom;        // 1: the bundle fills the picture's height; larger is closer
uniform vec2 uPan;          // where the crystal sits, in picture heights from the middle
uniform float uDist;        // how far off the camera is, in bundle sizes: smaller is a wider lens
uniform float uReach;       // the bundle's size, in picture heights, at zoom 1
uniform vec4 uForm;         // the form: x how far the roots gather upward (0 all round, 1 a fountain), y how flat (1 a disc), z a strand's length in bundle sizes, w how far its weight hangs it
uniform vec4 uForm2;        // x how far a strand winds round the middle, y the slow wave along it, z how far all are combed to one side, w how far the tips tuck back in (a bud; the kick opens it)
uniform vec4 uFlex;         // the kick on its way along a strand: at the root, a third along, two thirds, at the tip (0 to 1 each)
uniform vec3 uMove;         // x how far a kick bows a strand outward, in strand lengths; y how far the slow wind leans it; z how much longer a kick makes it
uniform float uBurst;       // a drop: 1 at the hit, easing to 0
uniform float uWidth;       // a fine strand's half width, in picture heights at zoom 1
uniform float uCables;      // the share of the strands that are thick cables
uniform float uTipSize;     // a tip's radius in focus, in picture heights at zoom 1
uniform vec3 uFocus;        // x the distance in focus, in bundle sizes from the camera; y how fast things blur off it; z how much of its light a point keeps as it spreads into a disc (0 all of it at every size, 1 only what its area leaves)
uniform float uBokeh;       // how many times its own size a point fully out of focus is drawn
uniform float uFog;         // how much the far strands fade
uniform float uTravel;      // how far the pulses have run along the strands; the music moves it on
uniform float uPulses;      // pulses of light on a strand at once
uniform float uColorTurn;   // the colours' turn round the bundle
uniform float uBands;       // how many times the palette goes round the bundle
uniform vec3 uColor1;       // the palette
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform float uFromPicture; // how much of a tip's colour is the picture's there
uniform float uTip;         // the tips' brightness
uniform float uMote;        // the motes' brightness
uniform float uMaxPoint;    // the largest point the graphics chip draws, in pixels
uniform vec3 uRideWay;      // the leading cable's path: x how far out it starts, in bundle sizes; y how far it winds sideways on its way in; z how far up and down
uniform vec4 uRide;         // the ride: x how much of the tree is still drawn back into the crystal (0: all of it is out), y how much the leading cable shows (0: none), z how far it has grown toward the crystal (0 its far end, 1 there), w the side it comes from, radians

out vec3 vColor;
out vec4 vAt;               // x along the strand (0 the root, 1 the tip), y across it (-1 to 1), z the strand's place in its pulses, w how thick (0 fine, 1 a cable)
out vec2 vSeen;             // x its light after distance and thinness; y how far in front of the crystal it is (0 behind, 1 in front)
out float vBlur;            // how far out of focus (0 sharp, 1 a full disc)

const float HUB = 0.1;      // the strands start this far from the middle, inside the crystal
const float SPRIGS = 48.0;  // the leading cable and the sprigs along it are the first strands

float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

// The palette as a wheel: the colours go round the bundle as on a fibre lamp's turning disc.
vec3 wheel(float h) {
    h = fract(h) * 3.0;
    vec3 a = h < 1.0 ? uColor1 : h < 2.0 ? uColor2 : uColor3, b = h < 1.0 ? uColor2 : h < 2.0 ? uColor3 : uColor1;
    float t = fract(h);
    vec3 c = mix(a, b, t * t * (3.0 - 2.0 * t));
    return max(mix(vec3(dot(c, vec3(0.3333))), c, 1.35), 0.0);     // a little richer, so thin lines keep their colour
}

// The kick, s along a strand: it is at the tip a moment after it was at the root.
float flexAt(float s) {
    float k = clamp(s, 0.0, 1.0) * 3.0;
    return k < 1.0 ? mix(uFlex.x, uFlex.y, k) : k < 2.0 ? mix(uFlex.y, uFlex.z, k - 1.0) : mix(uFlex.z, uFlex.w, k - 2.0);
}

// The way strand i leaves the crystal: spread evenly over a ball, gathered upward by the form, pressed flat by it.
vec3 rootWay(float i) {
    float up = 1.0 - 2.0 * (i + 0.5) / uCount, round = i * 2.39996 + 0.7;
    up = mix(up, 0.15 + 0.85 * (0.5 + 0.5 * up), uForm.x);
    float ring = sqrt(max(1.0 - up * up, 0.0));
    return normalize(vec3(ring * cos(round), up * (1.0 - 0.94 * uForm.y), ring * sin(round)) + vec3(0.0, 1e-5, 0.0));
}

// The leading cable's path, u along it (0 its far end, 1 the crystal): it winds a little on its way in.
vec3 leaderAt(float u) {
    float w = uRide.w, left = 1.0 - u;
    vec3 from = normalize(vec3(cos(w), 0.22, sin(w))), side = normalize(cross(from, vec3(0.0, 1.0, 0.0))), up = cross(side, from);
    return from * (HUB + uRideWay.x * left) + (side * uRideWay.y * sin(u * 7.5 + w) + up * uRideWay.z * sin(u * 5.0 + 1.0 + w)) * left;
}
bool leading(float i) { return uRide.y > 0.0 && i < 0.5; }
bool onLead(float i) { return uRide.y > 0.0 && i < SPRIGS; }
// How far the tree has grown out of the crystal, for strand i: some are ahead of others.
float sproutOf(float i) { float g = clamp((1.0 - uRide.x) * 1.4 - 0.4 * hash1(i * 3.1 + 9.2), 0.0, 1.0); return g * g * (3.0 - 2.0 * g); }
// A sprig leaves the cable once the cable has grown past its place.
float sprigGrown(float i) { float g = clamp((uRide.z - (0.04 + 0.92 * hash1(i + 1.7))) / 0.05, 0.0, 1.0); return g * g * (3.0 - 2.0 * g); }
vec3 sprigAt(float i, float s) {
    float h1 = hash1(i + 1.7), h2 = hash1(i * 3.1 + 9.2), h3 = hash1(i * 7.3 + 4.4), f = flexAt(s);
    float u = 0.04 + 0.92 * h1;
    vec3 root = leaderAt(u), ahead = normalize(leaderAt(u + 0.02) - root + vec3(1e-5));
    vec3 side = normalize(cross(ahead, vec3(0.31, 1.0, 0.17)) + vec3(1e-5)), side2 = cross(ahead, side);
    vec3 off = side * cos(h2 * 6.283) + side2 * sin(h2 * 6.283);
    float len = (0.22 + 0.4 * h3) * sprigGrown(i) * (1.0 + uMove.z * f);
    vec3 p = root + (off * s + ahead * 0.55 * s * s) * len;          // out from the cable, bending the way it grows
    p += off * uMove.x * f * len * s;                                // a kick bows it out, and the bow travels to its tip
    return p + side * sin(s * 5.0 - uTime * 0.7 + h1 * 6.283) * 0.06 * len * s;
}

// Where strand i is, s along it (0 the root, 1 the tip), in bundle sizes from the crystal's middle.
vec3 strandAt(float i, float s, vec3 way) {
    // The leading cable: its points lie closer together toward its growing end, where the camera is.
    if (leading(i)) return leaderAt(uRide.z * (1.0 - pow(1.0 - clamp(s, 0.0, 1.0), 2.2)));
    if (onLead(i)) return sprigAt(i, s);
    float h1 = hash1(i + 1.7), h2 = hash1(i * 3.1 + 9.2), h3 = hash1(i * 7.3 + 4.4);
    float f = flexAt(s), calm = 1.0 - uBurst;
    float len = uForm.z * (0.65 + 0.7 * h1) * (1.0 + uMove.z * f + 0.6 * uBurst) * sproutOf(i);      // the tree grows out of the crystal
    vec3 p = way * (HUB + len * s);
    // It winds round the middle, more toward its tip.
    p.xz = turned(p.xz, uForm2.x * s * s * (0.6 + 0.8 * h2) * calm);
    // Its own weight hangs it.
    p.y -= uForm.w * len * s * s * (0.6 + 0.8 * h3) * calm;
    // A slow wave runs out along it, as along a tentacle.
    vec3 side = normalize(cross(way, vec3(0.31, 1.0, 0.17)) + vec3(1e-5)), side2 = cross(way, side);
    float clock = uTime * 0.7 + h1 * 6.283;
    p += (side * sin(s * 5.0 - clock) + side2 * cos(s * 4.0 - clock * 0.8)) * uForm2.y * len * s * calm;
    // The slow wind leans neighbours together, the tips furthest.
    vec3 wind = vec3(sin(uTime * 0.31 + way.y * 2.3 + way.z * 1.7), 0.6 * sin(uTime * 0.27 + way.x * 2.1 + 1.3), sin(uTime * 0.23 + way.x * 1.9 + way.y * 1.3 + 2.1));
    p += wind * uMove.y * len * s * s;
    // All combed to one side, and the side goes slowly round.
    p.xz += vec2(cos(uTime * 0.05), sin(uTime * 0.05)) * uForm2.z * len * s * s * calm;
    // The tips tuck back in toward the middle line, a bud; the kick opens it.
    p.xz *= 1.0 - 0.92 * uForm2.w * s * s * s * calm * (1.0 - 0.75 * f);
    // A kick bows the strand outward from the middle, and the bow travels to the tip.
    p += normalize(vec3(p.x, 0.35 * p.y, p.z) + vec3(1e-5)) * uMove.x * f * len * s;
    return p;
}

// A point of the bundle as the camera sees it: xy on the picture in the camera's own frame, z its distance.
vec3 seen(vec3 p) {
    p.xz = turned(p.xz, uYaw);
    p.yz = turned(p.yz, uPitch);
    float z = max(uDist - p.z, 0.05);
    return vec3(p.xy * uZoom * uReach * uDist / z, z);
}
vec4 placed(vec2 inFrame) {
    vec2 onPicture = turned(inFrame, uRoll) + uPan;
    return vec4(onPicture * 2.0 / vec2(uView.x / uView.y, 1.0), 0.0, 1.0);
}

void main() {
#ifdef TIPS
    // A tip's point of light, or (past the last strand) a mote in the air.
    float i = float(gl_VertexID);
    bool mote = i >= uCount;
    vec3 way, P;
    if (!mote) {
        way = rootWay(i);
        P = strandAt(i, 1.0, way);
    } else {
        float m = i - uCount;
        way = normalize(vec3(hash1(m * 1.3 + 0.2), hash1(m * 2.7 + 5.1), hash1(m * 4.1 + 8.6)) * 2.0 - 1.0 + vec3(1e-4));
        P = way * (0.4 + 1.5 * hash1(m * 5.9 + 3.3)) + 0.14 * vec3(sin(uTime * 0.11 + m), sin(uTime * 0.13 + m * 1.3), sin(uTime * 0.09 + m * 0.7));
        P *= 1.0 + 0.05 * uFlex.z + 0.25 * uBurst;          // the air moves with the kick too, a little
    }
    vec3 A = seen(P);
    float size = uZoom * uDist / A.z;                        // nearer things are larger
    float blur = clamp(abs(A.z - uFocus.x) * uFocus.y, 0.0, 1.0);
    bool lead = !mote && leading(i);
    float r = uTipSize * size * (mote ? 0.5 : 1.0) * (lead ? 3.2 : 0.7 + 0.6 * hash1(i * 9.1 + 0.4));
    float R = r * (1.0 + uBokeh * blur);
    gl_PointSize = clamp(2.0 * R * uView.y, 1.5, uMaxPoint);
    gl_Position = placed(A.xy);
    float h1 = hash1(i + 1.7);
    vec3 own = wheel(atan(way.z, way.x) / 6.28318 * uBands + uColorTurn + 0.1 * hash1(i * 7.3 + 4.4) + 0.2 * way.y);
    own = mix(own, textureLod(uPicture, gl_Position.xy * 0.5 + 0.5, 0.0).rgb + 0.06, uFromPicture);
    float run = uTravel * (0.8 + 0.4 * h1) + h1 * 7.0;
    float reach = exp(-fract(run - uPulses) / 0.45);         // 1 as a pulse arrives at the tip, fading after
    float fog = clamp(1.0 - uFog * (A.z - uDist + 1.0) * 0.5, 0.15, 1.0);
    // A point out of focus spreads its light over its disc.
    float spread = pow(r * r / max(R * R, 1e-9), uFocus.z);
    bool ours = !mote && onLead(i);
    float grown = mote ? 1.0 : lead ? uRide.y : ours ? uRide.y * sprigGrown(i) : sproutOf(i);       // a tip is lit once its strand is there
    vColor = own * (mote ? uMote : uTip * (lead ? 1.6 : 0.35 + 0.65 * reach)) * grown * (ours ? 1.0 : fog) * spread;
    vAt = vec4(1.0, 0.0, run, mote ? 0.0 : 1.0);
    vSeen = vec2(1.0, smoothstep(0.0, 0.25, uDist - A.z) * smoothstep(0.3, 0.6, length(P)));
    vBlur = blur;
#else
    // A strand's ribbon: two points across at each of uSegs places along it.
    float v = float(gl_VertexID), i = float(gl_InstanceID);
    float s = floor(v * 0.5) / max(uSegs - 1.0, 1.0), edge = mod(v, 2.0) * 2.0 - 1.0;
    vec3 way = rootWay(i);
    vec3 P = strandAt(i, s, way);
    vec3 A = seen(P), B = seen(strandAt(i, s + 0.03, way));
    vec2 along = B.xy - A.xy;
    float long2 = length(along);
    vec2 across = long2 > 1e-6 ? vec2(-along.y, along.x) / long2 : vec2(0.0, 1.0);
    float size = uZoom * uDist / A.z;
    float blur = clamp(abs(A.z - uFocus.x) * uFocus.y, 0.0, 1.0);
    bool lead = leading(i);
    float cable = lead ? 1.0 : step(hash1(i * 5.7 + 2.2), uCables);
    float w = uWidth * size * (1.0 + 3.0 * cable) * (lead ? 2.2 : 0.7 + 0.6 * hash1(i * 2.3 + 6.1));
    float wide = w * (1.0 + 0.5 * uBokeh * blur);            // out of focus a strand is wider and fainter
    float drawn = max(wide, 0.8 / uView.y);                  // never under a pixel wide: fainter instead, so it does not crawl
    gl_Position = placed(A.xy + across * edge * drawn * 1.5);
    float h1 = hash1(i + 1.7);
    vColor = wheel(atan(way.z, way.x) / 6.28318 * uBands + uColorTurn + 0.1 * hash1(i * 7.3 + 4.4) + 0.2 * way.y);
    float fog = clamp(1.0 - uFog * (A.z - uDist + 1.0) * 0.5, 0.15, 1.0);
    vAt = vec4(s, edge, uTravel * (0.8 + 0.4 * h1) + h1 * 7.0, cable);
    vSeen = vec2((lead ? 1.5 * uRide.y : onLead(i) ? uRide.y : fog) * w / drawn, smoothstep(0.0, 0.25, uDist - A.z) * smoothstep(0.3, 0.6, length(P)));
    vBlur = blur;
#endif
}
`;

const FIBRE_SPRAY = `#version 300 es
precision highp float;
// QRTZ - fibre_spray.glsl
// Fibre optics (rebuilt Dec 28, 2026): the light of the strands and, with TIPS defined, of the tips and the motes,
// which fibre_spray_vertex.glsl places. Each is added to the picture: glass strands are faint along their length and
// brighter toward the tip, where the light leaks out; pulses of light run out along them with the music (the same
// number on every strand always, so the light in the picture stays the same while it moves); a tip in focus is a
// point, one out of focus a soft disc with a brighter rim, as a lens draws it.
// Drawn twice: what is behind the crystal (uFront 0), then, over the crystal, what is in front of it (uFront 1).
// The app and the web demo (scenes.js FIBRE_SPRAY).

uniform float uFront;       // 0: draw what is behind the crystal; 1: what is in front of it
uniform float uFrontLight;  // how bright the part in front of the crystal is, so the crystal stays the thing looked at
uniform float uStrand;      // how bright an unlit strand is
uniform float uPulses;      // pulses of light on a strand at once
uniform float uPulseLen;    // a pulse's tail, as a share of the gap to the next pulse
uniform float uPulse;       // a pulse's brightness
uniform float uHot;         // how white a pulse's head is

in vec3 vColor;
in vec4 vAt;
in vec2 vSeen;
in float vBlur;
out vec4 fragColor;

void main() {
    float part = uFront > 0.5 ? vSeen.y * uFrontLight : 1.0 - vSeen.y;
#ifdef TIPS
    float d = length(gl_PointCoord * 2.0 - 1.0);
    float point = exp(-d * d * 5.0) * (1.0 - smoothstep(0.85, 1.0, d));
    float disc = (1.0 - smoothstep(0.84, 1.0, d)) * (0.7 + 0.6 * smoothstep(0.45, 0.95, d));
    fragColor = vec4(vColor * mix(point, disc, smoothstep(0.04, 0.4, vBlur)) * part, 0.0);
#else
    float line = 1.0 - smoothstep(0.3, 1.0, abs(vAt.y));
    float after = fract(vAt.z - vAt.x * uPulses);                    // 0 at a pulse's head, rising along its tail
    float pulse = exp(-after / max(uPulseLen, 1e-3)) * smoothstep(0.0, 0.05, after);
    float root = smoothstep(0.0, 0.1, vAt.x);                        // nothing at the root, inside the crystal
    vec3 light = vColor * (uStrand * (0.3 + 0.7 * vAt.x * vAt.x) * (1.0 + 0.6 * vAt.w) + uPulse * pulse)
               + vec3(uHot * uPulse * pulse * pulse);
    fragColor = vec4(light * line * root * vSeen.x * part, 0.0);
#endif
}
`;

const FIBRE_BACK = HEAD + `
// QRTZ - fibre_back.glsl
// Fibre optics (rebuilt Dec 28, 2026): what is behind the strands (the picture, dimmed, and the light the bundle throws
// into the air round the crystal), and, with CRYSTAL defined, the crystal by itself, drawn over the strands behind it
// before the ones in front are added. The strands: fibre_spray_vertex.glsl, fibre_spray.glsl.
// uCrystal is the crystal over the dimmed photo; uPicture is the photo. The app and the web demo (scenes.js FIBRE_BACK).

uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
uniform float uRoll;        // the camera's lean, in radians
uniform float uZoom;        // 1: the bundle fills the picture's height; larger is closer
uniform vec2 uPan;          // where the crystal sits, in picture heights from the middle
uniform float uReach;       // the bundle's size, in picture heights, at zoom 1
uniform float uBack;        // the picture behind
uniform float uAir;         // the bundle's light in the air round the crystal
uniform float uColorTurn;   // the colours' turn round the bundle
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform sampler2D uLight;   // the strands' and tips' light, added up: what is behind the crystal, or (CRYSTAL) what is in front of it
uniform vec3 uTone;         // x 1 when uLight is there (0: the strands were added straight onto the picture); y how fast the light fills up; z how far the hottest light goes toward white

vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

// The strands' light, brought into range with a soft shoulder that keeps its colour: a hundred strands across one
// another glow in their colour, where plain adding went to flat white and buried the crystal.
vec3 toned(vec3 light) {
    float most = max(max(light.r, light.g), light.b);
    if (most <= 1e-5) return vec3(0.0);
    vec3 kept = light * ((1.0 - exp(-most * uTone.y)) / most);
    return mix(kept, 1.0 - exp(-light * uTone.y), uTone.z) * uTone.x;
}

// The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here.
vec4 crystalOnly(vec2 uv) {
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
    vec4 c = texture(uCrystal, uv);
    return vec4(max(c.rgb - texture(uPicture, uv).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a), c.a);
}

void main() {
    vec2 shape = vec2(uRes.x / uRes.y, 1.0);
    vec2 q = turned((vUV - 0.5) * shape - uPan, -uRoll);       // this pixel, in the camera's own frame
#ifdef CRYSTAL
    vec4 crystal = crystalOnly(0.5 + q / (shape * max(uZoom, 0.01)));
    fragColor = vec4(crystal.rgb + toned(texture(uLight, vUV).rgb), crystal.a);     // over what is behind it; the light in front of it added
#else
    vec3 back = texture(uPicture, vUV).rgb * uBack * (1.0 - 0.5 * smoothstep(0.2, 0.9, length((vUV - 0.5) * shape)));
    float far = length(q) / max(uReach * uZoom, 1e-3), round = atan(q.y, q.x);
    vec3 air = mix(mix(uColor1, uColor2, 0.5 + 0.5 * sin(uColorTurn * 6.28318 + round)), uColor3, 0.5 + 0.5 * sin(uColorTurn * 4.4 + 2.0 * round + 1.0));
    fragColor = vec4(back + air * uAir * exp(-far * far * 1.6) + toned(texture(uLight, vUV).rgb), 1.0);
#endif
}
`;

// garden_vertex.glsl and garden_point.glsl (D89): the Garden scene's plants, points of light (shaders/, word for word).
// garden_back.glsl: the Garden's ground, a bed of forest floor with a cut rim, mist and far trunks (Dec 30, 2026).
const GARDEN_BACK = HEAD + `
uniform float uBack;        // the picture behind: in the mist over the ground (uBed.x 0: the whole backdrop)
uniform float uAir;         // the crystal's light in the air round it
uniform float uColorTurn;   // the colours' turn
uniform float uYaw;         // the camera's way round the garden, radians
uniform float uPitch;       // how far above it looks down from, radians
uniform float uDist;        // how far the camera is from the crystal, in picture heights
uniform float uZoom;        // the lens: the crystal's size in the picture
uniform float uReach;       // the garden's size, in picture heights, at zoom 1
uniform vec2 uCentre;       // where the crystal stands, in picture heights from the middle
uniform vec4 uLife;         // z the garden's radius, w how far under the crystal the ground lies
uniform vec4 uBed;          // x 1: the ground is drawn, y the bed's radius in garden radii, z how high its cut rim stands over the forest floor round it, w how strongly the crystal lights the ground
uniform vec4 uFloor;        // x how much of the ground is moss, y how many fallen leaves, z the mist, w the far trunks
uniform float uMoon;        // the light from above that is on everything
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform sampler2D uLight;   // the plants' light behind the crystal, added up
uniform vec3 uTone;         // x 1 when uLight is there; y how fast the light fills up; z how far the hottest light goes toward white

vec3 toned(vec3 light) {
    float most = max(max(light.r, light.g), light.b);
    if (most <= 1e-5) return vec3(0.0);
    vec3 kept = light * ((1.0 - exp(-most * uTone.y)) / most);
    return mix(kept, 1.0 - exp(-light * uTone.y), uTone.z) * uTone.x;
}

// Numbers of chance from a place (no sines: see garden_vertex.glsl h3).
float h21(vec2 p) { vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
vec2 h22(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }
float soft(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float cloud(vec2 p) { return 0.5 * soft(p) + 0.25 * soft(p * 2.03 + 17.1) + 0.125 * soft(p * 4.1 + 51.7) + 0.0625 * soft(p * 8.3 + 9.2); }

// The forest floor at a place on the ground: soil, cushions of moss, fallen leaves, pebbles. high: its relief, 0 to 1.
vec3 forestFloor(vec2 x, out float high) {
    float big = cloud(x * 1.7 + 3.0), fine = cloud(x * 9.0), grit = soft(x * 46.0);
    vec3 col = mix(vec3(0.050, 0.034, 0.022), vec3(0.105, 0.072, 0.045), fine) * (0.75 + 0.5 * grit);
    high = 0.35 * fine + 0.1 * grit;
    float mossAt = smoothstep(0.62 - 0.4 * uFloor.x, 0.74 - 0.4 * uFloor.x, big + 0.25 * (fine - 0.5));
    float fuzz = soft(x * 70.0) * soft(x * 31.0 + 9.0);
    col = mix(col, mix(vec3(0.022, 0.055, 0.016), vec3(0.085, 0.150, 0.040), min(fuzz * 1.6 + 0.25 * fine, 1.0)), mossAt);
    high = mix(high, 0.5 + 0.3 * big + 0.2 * fuzz, mossAt);
    // Fallen leaves: at most one to a square of two grids, each turned its own way, with a midrib; fewer on the moss.
    for (int layer = 0; layer < 2; layer++) {
        vec2 g = x * (layer == 0 ? 9.0 : 14.0) + float(layer) * 31.7, cell = floor(g), f = fract(g) - 0.5, r = h22(cell + 0.5);
        float there = step(1.0 - uFloor.y * (0.55 - 0.3 * mossAt), h21(cell + 7.3)), a = r.x * 6.28318;
        vec2 at = f - (r - 0.5) * 0.36, l = vec2(cos(a) * at.x + sin(a) * at.y, -sin(a) * at.x + cos(a) * at.y);
        float big2 = 0.45 + 0.55 * r.y, along = l.x / (0.28 * big2), wide = 0.11 * big2 * (1.0 - along * along) * (1.0 + 0.25 * sin(along * 9.0 + r.x * 20.0));     // a pointed oval, its edge wavy
        float leaf = there * smoothstep(0.0, 0.02, wide - abs(l.y));
        vec3 tint = mix(mix(vec3(0.085, 0.050, 0.022), vec3(0.150, 0.100, 0.032), r.y), vec3(0.090, 0.036, 0.020), step(0.7, r.x));
        tint *= (0.65 + 0.35 * smoothstep(0.0, 0.025, abs(l.y))) * (0.8 + 0.4 * grit);       // the midrib is darker
        col = mix(col, tint, leaf);
        high = mix(high, 0.6 + 0.3 * abs(l.y) / max(wide, 0.01), leaf);
    }
    // Pebbles.
    vec2 g = x * 6.0 + 11.0, cell = floor(g), f = fract(g) - 0.5, r = h22(cell);
    float d = length(f - (r - 0.5) * 0.6), size = 0.05 + 0.1 * r.x * r.y;
    float stone = step(0.8, h21(cell + 3.1)) * smoothstep(size, size * 0.7, d);
    col = mix(col, vec3(0.13, 0.13, 0.12) * (0.7 + 0.6 * r.y), stone);
    high = mix(high, 0.95 - 0.4 * d / size, stone);
    return col;
}

// The cut rim of the bed: x is the way round it, in picture heights; u how far down it, 0 at the top to 1.
vec3 soilCut(float x, float u) {
    vec2 at = vec2(x, u * uBed.z);
    float fine = cloud(at * vec2(14.0, 30.0)), grit = soft(at * 90.0);
    float layer = u + 0.14 * (cloud(vec2(x * 3.0, 2.0)) - 0.5);                                // the layers wander
    vec3 col = mix(vec3(0.040, 0.027, 0.018), vec3(0.095, 0.060, 0.036), smoothstep(0.12, 0.3, layer));     // dark humus over loam
    col = mix(col, vec3(0.125, 0.085, 0.055), smoothstep(0.55, 0.8, layer) * (0.5 + 0.5 * fine));          // over paler clay
    col *= 0.7 + 0.6 * fine * (0.6 + 0.8 * grit);
    vec2 g = at * 18.0, cell = floor(g), f = fract(g) - 0.5, r = h22(cell + 5.0);
    float d = length(f - (r - 0.5) * 0.5), size = 0.12 + 0.22 * r.x * r.y;
    float stone = step(0.72, h21(cell + 1.7)) * smoothstep(size, size * 0.6, d) * smoothstep(0.1, 0.3, u);
    col = mix(col, vec3(0.15, 0.145, 0.135) * (0.6 + 0.7 * r.y) * (1.0 - 0.5 * d / size), stone);
    // The hair roots of the moss above: fine pale threads down from the top.
    float id = floor(x * 55.0), len = 0.15 + 0.4 * h21(vec2(id, 3.0));
    float thread = step(0.55, h21(vec2(id, 9.0))) * smoothstep(0.2, 0.0, abs(fract(x * 55.0) - 0.5 + 0.12 * sin(u * 40.0 + id))) * smoothstep(len, len * 0.4, u);
    col = mix(col, vec3(0.16, 0.13, 0.085), 0.6 * thread);
    // Moss hangs over the top edge; the cut is in its own shadow lower down.
    col = mix(col, vec3(0.05, 0.11, 0.03) * (0.6 + 0.8 * grit), smoothstep(0.07 + 0.05 * fine, 0.0, u));
    return col * mix(1.0, 0.5, u);
}

void main() {
    vec2 shape = vec2(uRes.x / uRes.y, 1.0), s = (vUV - 0.5) * shape - uCentre;
    float far = length(s) / max(uReach * uZoom, 1e-3), round = atan(s.y, s.x);
    vec3 glow = mix(mix(uColor1, uColor2, 0.5 + 0.5 * sin(uColorTurn * 6.28318 + round)), uColor3, 0.5 + 0.5 * sin(uColorTurn * 4.4 + 2.0 * round + 1.0));
    vec3 lightOn = toned(texture(uLight, vUV).rgb);
    if (uBed.x < 0.5) {
        vec3 back = texture(uPicture, vUV).rgb * uBack * (1.0 - 0.5 * smoothstep(0.2, 0.9, length((vUV - 0.5) * shape)));
        fragColor = vec4(back + glow * uAir * exp(-far * far * 1.6) + lightOn, 1.0);
        return;
    }
    // This pixel's line of sight, in the garden's own frame (place() in garden_vertex.glsl, undone).
    float cy = cos(uYaw), sy = sin(uYaw), cp = cos(uPitch), sp = sin(uPitch);
    vec3 dc = normalize(vec3(s / max(uZoom * uDist, 1e-3), -1.0));
    vec3 d1 = vec3(dc.x, cp * dc.y + sp * dc.z, -sp * dc.y + cp * dc.z);
    vec3 rd = vec3(cy * d1.x - sy * d1.z, d1.y, sy * d1.x + cy * d1.z), ro = vec3(-sy * cp, sp, cy * cp) * uDist;
    float top = -uLife.w, low = top - uBed.z, bed = uLife.z * uBed.y;
    // The crystal is the lamp: its colours, half way to warm white.
    vec3 lamp = mix(mix(mix(uColor1, uColor2, 0.5 + 0.5 * sin(uColorTurn * 6.28318)), uColor3, 0.5 + 0.5 * sin(uColorTurn * 4.4 + 1.0)), vec3(1.0, 0.94, 0.84), 0.5);
    vec3 moon = vec3(0.55, 0.72, 0.9) * uMoon;
    vec3 mist = vec3(0.040, 0.062, 0.068) * (0.6 + 0.8 * uMoon) + lamp * 0.012;
    vec3 col;
    float hit = -1.0;                                           // how far along the line the ground is (-1: it goes off into the air)
    if (rd.y < -1e-4) {
        float t = (top - ro.y) / rd.y;
        vec2 x = ro.xz + rd.xz * t;
        float rim = bed * (1.0 + 0.035 * (soft(vec2(atan(x.y, x.x) * 2.5, 1.0)) - 0.5));
        if (dot(x, x) < rim * rim) {
            // The top of the bed.
            float high, r2 = dot(x, x) + uLife.w * uLife.w;
            vec3 ground = forestFloor(x, high);
            float lit = uBed.w * (uLife.w / sqrt(r2)) / (1.0 + 1.2 * r2);
            col = ground * (0.55 + 0.9 * high) * (moon + lamp * lit * 3.0);
            col *= mix(0.6, 1.0, smoothstep(0.0, 0.08, rim - length(x)));        // its edge falls away
            col = mix(col, mist, 1.0 - exp(-max(t - uDist - 0.3, 0.0) * 0.3 * uFloor.z));      // further off than the crystal, into the mist
            hit = t;
        } else {
            // Its cut rim, or the forest floor round it.
            float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - bed * bed, disc = b * b - a * c;
            float tw = disc > 0.0 ? (-b - sqrt(disc)) / max(a, 1e-6) : -1.0, yw = ro.y + rd.y * tw;
            if (tw > 0.0 && yw < top && yw > low) {
                vec2 xw = ro.xz + rd.xz * tw;
                col = soilCut(atan(xw.y, xw.x) * bed, (top - yw) / uBed.z) * (moon * 1.5 + lamp * 0.25);
                hit = tw;
            } else {
                float tf = (low - ro.y) / rd.y;
                vec2 xf = ro.xz + rd.xz * tf;
                float high, out_ = length(xf) - bed;
                vec3 ground = forestFloor(xf * 0.8 + 40.0, high);
                col = ground * (0.55 + 0.9 * high) * (moon + lamp * 0.35 / (1.0 + 1.5 * dot(xf, xf)));
                col *= mix(0.3, 1.0, smoothstep(0.0, 0.3, abs(out_)));           // the bed's shadow at its foot
                col = mix(col, mist, 1.0 - exp(-max(tf - 1.2, 0.0) * 0.3 * uFloor.z));
                hit = tf;
            }
        }
    } else {
        col = mist;
    }
    // Off the ground: mist, darker up into the canopy, with the picture faintly through it.
    if (hit < 0.0) {
        float up = clamp(rd.y, 0.0, 1.0);
        col = mix(mist * 1.6, vec3(0.006, 0.010, 0.010), smoothstep(0.0, 0.6, up));
        col += texture(uPicture, vUV).rgb * uBack * (0.25 + 0.75 * smoothstep(0.0, 0.35, up));
    }
    // Trunks, on three rings round the garden, each further into the mist; a trunk widens to its foot.
    for (int ring = 2; ring >= 0; ring--) {
        float reach = ring == 0 ? 2.0 : ring == 1 ? 3.0 : 4.6, count = ring == 0 ? 14.0 : ring == 1 ? 22.0 : 34.0, foot = reach < bed ? top : low;
        float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - reach * reach;
        float t = (-b + sqrt(max(b * b - a * c, 0.0))) / max(a, 1e-6);
        vec3 x = ro + rd * t;
        if (x.y > foot && (hit < 0.0 || t < hit)) {
            float round2 = atan(x.z, x.x) / 6.28318 * count + float(ring) * 0.37, id = floor(round2), f = fract(round2) - 0.5;
            vec2 r = h22(vec2(id, float(ring) * 7.0 + 1.0));
            float wide = (0.06 + 0.13 * r.x) * (1.0 + 0.9 * exp(-(x.y - foot) * 7.0)), lean = (r.y - 0.5) * 0.05 * (x.y - foot);
            float trunk = step(0.35, h21(vec2(id, float(ring) + 4.0))) * smoothstep(wide, wide * 0.8, abs(f - (r.y - 0.5) * 0.4 - lean));
            float bumps = soft(vec2(round2 * 9.0, x.y * 3.0)), side = 0.5 + 0.5 * (f - (r.y - 0.5) * 0.4 - lean) / wide;       // 0 one edge, 1 the other
            vec3 bark = vec3(0.045, 0.036, 0.028) * (0.5 + 0.9 * bumps) * (moon * (0.35 + 0.9 * side) + lamp * 0.5 / (1.0 + 0.5 * reach * reach));
            bark += vec3(0.010, 0.030, 0.008) * moon * smoothstep(0.5, 0.0, x.y - foot) * bumps;                               // moss up its foot
            col = mix(col, mix(bark, mist * 1.2, 1.0 - exp(-max(t - uDist, 0.0) * 0.22 * uFloor.z)), trunk * uFloor.w);
        }
    }
    fragColor = vec4(col + glow * uAir * exp(-far * far * 1.6) + lightOn, 1.0);
}
`;

const GARDEN_VERTEX = `#version 300 es
precision highp float;
// garden_vertex.glsl (D89, Dec 28, 2026): the Garden scene's plants, drawn as points of light. The owner: "make a scene
// where it's plants growing to the beat", "particle style with colors", "from seed to plant growth", "show the life cycle".
// Every plant lives one life after another, each at its own age: a seed comes down and lands, roots feel their way into
// the soil, the stem gets longer with every beat and leans to the crystal's light, leaves unfold as it passes them, a bud
// swells and opens in a sunflower's spiral, the new seeds lift off and blow away, and the plant sinks back into the soil.
// Nothing is stored: where a point is follows from its number and the garden's clock, which leaps on each beat.
// Dec 29, 2026 (the owner: "garden has promise but needs to be more accurate looking plants and they need to actually grow and
// die"): five kinds of plant, each built as that plant is (a daisy's disc and separate petals, a tulip's cup and long leaves,
// a fern's fronds unrolling from coils, wheat's blades and hanging ear, a dandelion's rosette, flower and ball of down); the
// garden lives together, in rings out from the crystal; and a plant dies where it stands: it wilts, drops its petals, turns
// brown, falls and is dust. uKinds says how much of each; all at 0 is the first build.
uniform vec2 uView;        // the picture's size, in pixels
uniform float uPlants;     // how many plants
uniform float uPer;        // points in one plant
uniform float uMotes;      // points on the ground and in the air
uniform float uClock;      // the garden's clock, in beats
uniform float uTime;
uniform float uYaw;        // the camera's way round the garden, radians
uniform float uPitch;      // how far above it looks down from, radians
uniform float uDist;       // how far the camera is from the crystal, in picture heights
uniform float uZoom;       // the lens: the crystal's size in the picture
uniform vec2 uCentre;      // where the crystal stands, in picture heights from the middle: the garden is round it
uniform vec4 uFlex;        // the kick on its way up a stem: at the root, a third up, two thirds up, at the tip
uniform vec4 uLife;        // a life's length in beats (x the shortest, y the longest), z the garden's radius, w how far under the crystal the ground lies
uniform vec4 uSize;        // x a plant's height, y a leaf's length, z a flower's radius, w how deep the roots go
uniform vec4 uMove;        // x how far the kick sways a stem, y the wind, z how far a stem leans to the crystal, w how far the seeds blow
uniform vec4 uGlow;        // the light of x the stems, y the leaves, z the flowers, w the seeds, roots and motes
uniform vec3 uFocus;       // x the distance in focus, y how fast a point goes out of focus, z how much of its light a point out of focus keeps
uniform float uBokeh;      // how many times wider a point fully out of focus is
uniform float uPointSize;  // a point's radius in focus, in picture heights
uniform float uMaxPoint;   // the widest point the graphics chip draws, in pixels
uniform float uBurst;      // a drop: every plant in flower lets its seeds go
uniform float uColorTurn;  // the colours' turn
uniform vec4 uKinds;       // x 1: the five kinds of plant (0: every plant the first build's), y 1: the plants live together, in rings out from the crystal (0: each at its own age), z how far apart in a life the inner and the outer plants are, w 1: a plant wilts, falls and is dust (0: it only fades and sinks)
uniform vec2 uFill;        // (Dec 30, 2026) x how much of a leaf's or a petal's points lie across its whole face and not on its edges and midrib (0: drawn in outline, as before), y the soil specks' light (1: as before)
uniform vec4 uBed;         // (Dec 30, 2026) the ground (garden_back.glsl): x 1 when it is drawn, y the bed's radius in garden radii; the soil swallows a root's light
uniform float uRootSpread; // (Dec 30, 2026) how far a side root runs out over the forest floor, in root depths
uniform vec3 uNear;        // (Dec 30, 2026) x: nearer the camera than this share of its distance to the crystal a point starts to fade, y: gone at this share (so a plant right in front of the lens does not cover the garden); z how fast soil swallows a root's light, per picture height of soil
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
out vec4 vColor;
out vec2 vSeen;            // x how far out of focus (0 to 1), y in front of the crystal (1) or behind it (0)

// Three numbers of chance, 0 to 1, from one number. Whole-number arithmetic (Dec 30, 2026), which every graphics chip does
// exactly. Before, it was the sine of n times a few hundred: for all but the first plants that is a number in the millions,
// where a chip rounds the sine off to a handful of values, so a plant's points fell on about twenty spots and its stem
// was a row of bright beads. (n is never negative here; two n's a hundredth apart or more get different numbers.)
vec3 h3(float n) {
    uvec3 v = uvec3(uint(abs(n) * 100.0 + 0.5)) * uvec3(1597334677u, 3812015801u, 2798796415u) + uvec3(0u, 1013904223u, 374761393u);
    v ^= v >> 16u; v *= 2246822519u; v ^= v >> 13u; v *= 3266489917u; v ^= v >> 16u;
    return vec3(v >> 8u) * (1.0 / 16777216.0);
}
vec3 wheel(float x) {
    x = fract(x) * 3.0;
    return x < 1.0 ? mix(uColor1, uColor2, x) : x < 2.0 ? mix(uColor2, uColor3, x - 1.0) : mix(uColor3, uColor1, x - 2.0);
}
float flexAt(float s) {
    float x = clamp(s, 0.0, 1.0) * 3.0;
    return x < 1.0 ? mix(uFlex.x, uFlex.y, x) : x < 2.0 ? mix(uFlex.y, uFlex.z, x - 1.0) : mix(uFlex.z, uFlex.w, x - 2.0);
}

// A point in the garden, through the lens: where it is in the picture, how wide and how bright.
void place(vec3 p, float size, vec3 light) {
    float cy = cos(uYaw), sy = sin(uYaw), cp = cos(uPitch), sp = sin(uPitch);
    p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
    p = vec3(p.x, cp * p.y - sp * p.z, sp * p.y + cp * p.z);      // the camera is above, looking down
    float d = uDist - p.z;
    if (uNear.x > 0.0) light *= smoothstep(uNear.y * uDist, uNear.x * uDist, d);      // a point close to the lens fades out
    if (d < 0.25 || dot(light, light) <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; vColor = vec4(0.0); vSeen = vec2(0.0); return; }
    float k = uZoom * uDist / d;
    vec2 s = p.xy * k + uCentre;
    gl_Position = vec4(s.x * 2.0 * uView.y / uView.x, s.y * 2.0, 0.0, 1.0);
    float sharp = max(size * uPointSize * k * uView.y * 2.0, 0.01), shown = max(sharp, 1.6);      // across, in pixels; never under 1.6 (fainter instead)
    float blur = clamp(abs(d - uFocus.x) * uFocus.y, 0.0, 1.0);
    float wide = min(shown * (1.0 + uBokeh * blur), min(uMaxPoint, 56.0));
    gl_PointSize = wide;
    vColor = vec4(light * (sharp * sharp) / (shown * shown) * pow((shown * shown) / (wide * wide), uFocus.z), 1.0);
    vSeen = vec2(blur * step(shown * 1.5, wide), smoothstep(-0.04, 0.04, p.z));
}

// How much of a root's light comes out of the soil to the camera: the further it has to go through the bed (in by its top,
// or by the cut rim where that is nearer), the less. A root near the cut shows clearly; one deep under the middle is a glow.
float soilKeeps(vec3 p) {
    float ground = -uLife.w, bed = uLife.z * uBed.y;
    if (uBed.x < 0.5 || p.y >= ground || dot(p.xz, p.xz) > bed * bed) return 1.0;
    float cy = cos(uYaw), sy = sin(uYaw), cp = cos(uPitch), sp = sin(uPitch);
    vec3 eye = vec3(-sy * cp, sp, cy * cp) * uDist, way = p - eye;
    float t = clamp((ground - eye.y) / min(way.y, -1e-4), 0.0, 1.0);          // where the way in crosses the top of the bed
    vec2 at = eye.xz + way.xz * t;
    if (dot(at, at) > bed * bed) {
        float a = dot(way.xz, way.xz), b = dot(eye.xz, way.xz), c = dot(eye.xz, eye.xz) - bed * bed, disc = b * b - a * c;
        if (disc > 0.0 && a > 1e-6) t = clamp((-b - sqrt(disc)) / a, t, 1.0);   // in by the cut rim
    }
    return exp(-(1.0 - t) * length(way) * uNear.z);
}

// The plant this point belongs to: its root, the way to the crystal, its height, its own numbers.
vec3 gRoot, gToC, gSide, gR, gR2;
float gH, gKind, gOld;     // gKind: what it is (-1 the first build's plant, 0 a daisy, 1 a tulip, 2 a fern, 3 wheat, 4 a dandelion); gOld: how far it has wilted, 0 to 1
// How far the kick on its way up and the wind move a plant at s of its height, for each unit of height.
vec3 swayAt(float s) {
    vec3 swayWay = gSide * cos(gR.x * 40.0) + gToC * sin(gR.x * 40.0);
    return swayWay * (uMove.x * flexAt(s) + uMove.y * sin(uTime * (0.5 + gR2.x) + gR.y * 9.0 + s * 2.0));
}
// Where across a leaf or a petal a point sits, -1 to 1: most of them on its two edges and its midrib, so it reads as a leaf
// drawn in light and not as a cloud; the rest fill it. (The first build's plant: anywhere across, as before.)
float acrossOf(float r) {
    if (gKind < -0.5) return (r - 0.5) * 2.0;
    if (fract(r * 13.7) < uFill.x) return (fract(r * 91.3) - 0.5) * 2.0;            // a filled leaf: this point lies anywhere across it
    return r < 0.3 ? -1.0 : r < 0.6 ? 1.0 : r < 0.78 ? 0.0 : (r - 0.89) / 0.11;
}
vec3 stemAt(float s) {
    float bendy = (abs(gKind - 1.0) < 0.5 || abs(gKind - 4.0) < 0.5) ? 0.3 : 1.0;         // a tulip's and a dandelion's stalk is nearly straight
    vec3 p = gRoot + vec3(0.0, gH * s, 0.0);
    p += gToC * uMove.z * gH * s * s * (0.4 + gR2.x) * bendy;                             // it leans to the crystal's light
    p += gSide * gH * 0.16 * sin(s * (2.0 + 3.0 * gR2.y) + gR2.z * 6.28318) * s * bendy;  // its own winding
    p += swayAt(s) * gH * s;                                                              // the kick on its way up, and the wind
    // Wilting, it bows over: the top comes down and out to one side.
    p += ((gSide * cos(gR.x * 40.0) + gToC * sin(gR.x * 40.0)) * 0.45 - vec3(0.0, 0.7, 0.0)) * gH * s * s * gOld;
    return p;
}

void main() {
    float id = float(gl_VertexID), all = uPlants * uPer, ground = -uLife.w;
    vec3 q = h3(id * 0.37 + 5.0);                      // this point's own numbers
    vec3 up = vec3(0.0, 1.0, 0.0);
    if (id >= all) {
        // Specks on the soil, which give the ground its plane, and motes drifting up through the garden.
        float m = id - all;
        vec3 a = h3(m * 1.31 + 77.0);
        float ang = a.x * 6.28318, rad = uLife.z * 1.25 * sqrt(a.y);
        if (m < uMotes * 0.6) {
            place(vec3(cos(ang) * rad, ground, sin(ang) * rad), 0.7, wheel(a.z + uColorTurn) * uGlow.w * 0.22 * uFill.y * (1.0 - 0.6 * a.y));
        } else {
            float rise = fract(a.z + uTime * 0.012 * (0.5 + q.x));
            vec3 p = vec3(cos(ang) * rad, ground + rise * 1.1, sin(ang) * rad);
            p.xz += 0.05 * vec2(sin(uTime * 0.4 * (0.5 + q.y) + m), cos(uTime * 0.33 * (0.5 + q.z) + m * 1.7));
            place(p, 1.0, mix(wheel(a.x + uColorTurn), vec3(1.0), 0.4) * uGlow.w * 0.5 * sin(3.14159 * rise));
        }
        return;
    }
    float plant = floor(id / uPer), f = (id - plant * uPer) / uPer;
    vec3 r0 = h3(plant + 1.0);
    // (Dec 29, 2026) Living together: every plant has the same length of life, the ones nearest the crystal are furthest on
    // in it and the outer ones follow, so growth, flower and death go out through the garden as rings, round after round.
    float together = step(0.5, uKinds.y), ringAt = sqrt(r0.z);
    float lifeOwn = mix(uLife.x, uLife.y, r0.x), life = mix(lifeOwn, 0.5 * (uLife.x + uLife.y), together);
    float age = uClock + mix(r0.y * lifeOwn * 7.0, life * (4.0 - uKinds.z * ringAt + 0.05 * r0.y), together);
    float gen = floor(age / life), t = age / life - gen;
    gR = h3(plant * 13.0 + mod(gen, 512.0) * 7.0 + 2.0);
    gR2 = h3(plant * 5.0 + mod(gen, 512.0) * 3.0 + 9.0);
    float ang = gR.x * 6.28318, rad = uLife.z * mix(0.3, 1.0, mix(sqrt(gR.y), ringAt, together));
    gRoot = vec3(cos(ang) * rad, ground, sin(ang) * rad);
    gToC = normalize(vec3(-gRoot.x, 0.0, -gRoot.z));
    gSide = vec3(-gToC.z, 0.0, gToC.x);
    // What it is: a daisy, a tulip, a fern, wheat or a dandelion (-1: the first build's plant, when uKinds.x is 0).
    gKind = uKinds.x > 0.5 ? floor(fract(gR.z * 17.31 + gR2.x * 3.7) * 5.0) : -1.0;
    bool daisy = abs(gKind) < 0.5, tulip = abs(gKind - 1.0) < 0.5, fern = abs(gKind - 2.0) < 0.5, wheat = abs(gKind - 3.0) < 0.5, dandelion = abs(gKind - 4.0) < 0.5;
    gH = uSize.x * mix(0.55, 1.3, gR.z) * (tulip ? 0.75 : dandelion ? 0.6 : 1.0);
    // Its life, from seed to seed.
    float landed = smoothstep(0.0, 0.07, t), there = step(0.07, t);
    float rootG = smoothstep(0.07, 0.34, t), grow = smoothstep(0.1, 0.56, t), bud = smoothstep(0.4, 0.52, t), bloom = smoothstep(0.52, 0.68, t);
    float seedOut = max(smoothstep(0.74, 0.92, t), uBurst * bloom), wither = smoothstep(0.88, 1.0, t);
    // (Dec 29, 2026; the owner: "they need to actually grow and die") Dying, where it shows: from three quarters of its life
    // it wilts (it bows over, its leaves hang, its petals drop, its colour drains to brown); then it falls to the soil point
    // by point; last, the dust goes. uKinds.w at 0: it only fades and sinks, as before.
    float dying = step(0.001, uKinds.w);
    gOld = dying * smoothstep(0.76, 0.9, t);
    float fall = dying * smoothstep(0.9, 0.985, t);
    float hue = gR.z + uColorTurn, alive = there * mix(1.0 - wither, 1.0 - smoothstep(0.955, 1.0, t), dying), size = 1.0;
    vec3 p, light, tip = fern ? gRoot + up * gH * 0.4 * grow : stemAt(grow);
    if (f < 0.12) {
        // Roots (Dec 30, 2026; the owner: "a scene on a forest floor or garden growing, the roots as well"): a taproot that goes down
        // first, and seven side roots that set out one after another over the forest floor, where the camera can see them: each
        // winds its way out, in and out of the soil (which dims it), forks, and goes under at its end. A root is pale; its growing
        // end is the brightest part of it, and on the beat a band of light sets out along it. Before: four straight lines down.
        float deep = uSize.w * mix(0.6, 1.2, gR2.x), v = q.y, along, grown, band = 0.0;
        if (q.x < 0.16) {
            along = v; grown = rootG;
            p = gRoot + vec3(0.07 * sin(v * 7.0 + gR.x * 20.0) * v, -v, 0.07 * cos(v * 5.0 + gR.y * 20.0) * v) * deep;
            size = mix(1.0, 0.55, v);
        } else {
            float m = floor((q.x - 0.16) / 0.84 * 7.0);
            vec3 rm = h3(plant * 3.0 + m * 17.0 + mod(gen, 512.0) + 40.0);
            grown = clamp((rootG - 0.07 * m) / 0.5, 0.0, 1.0);                         // one after another
            float a = m * 2.39996 + gR.x * 6.28318 + (rm.y - 0.5), len = uSize.w * uRootSpread * mix(0.5, 1.0, rm.z);
            vec3 away = vec3(cos(a), 0.0, sin(a)), across = vec3(-away.z, 0.0, away.x);
            float forked = step(0.62, q.z), k = floor(fract(q.z * 7.7) * 4.0), v0 = mix(v, (k + 0.7) / 5.0, forked);
            float under = 0.4 * (0.5 - 0.5 * cos(v0 * (7.0 + 4.0 * rm.x))) * smoothstep(0.0, 0.2, v0) + 0.6 * smoothstep(0.7, 1.0, v0);
            p = gRoot + (away * v0 + across * (0.10 * sin(v0 * 7.0 + m * 3.0) + 0.04 * sin(v0 * 19.0 + m))) * len + up * (0.004 - deep * 0.45 * under);
            // A fork: a finer root off to one side of it, which goes under.
            float reach = len * 0.32 * (1.0 - 0.5 * v0), turn = mod(k, 2.0) * 2.0 - 1.0;
            p += forked * ((across * turn * 0.7 + away * 0.5 + across * 0.12 * sin(v * 11.0 + k)) * reach * v - up * deep * 0.4 * v);
            along = v0 + forked * 0.25 * v;
            size = mix(mix(0.85, 0.45, v0), 0.4, forked);
            band = 0.7 * smoothstep(0.10, 0.0, abs(fract(uClock * 0.25 + rm.x) - along));
        }
        float shown = step(along, grown), end = smoothstep(0.12, 0.0, grown - along) * step(grown, 0.999);
        light = mix(wheel(hue + 0.3), vec3(1.0, 0.86, 0.62), 0.6) * uGlow.w * 0.5 * alive * shown * (1.0 + 2.0 * end + band);
        light *= soilKeeps(p);
    } else if (f < 0.88 && fern) {
        // A fern: fronds from one crown, each unrolling from a coil as it grows, its leaflets in pairs, the longest low down.
        float fronds = 4.0 + floor(gR2.x * 2.0), j = floor(q.x * fronds), jr = fract(gR2.y * 7.0 + j * 0.37);
        float a = j * 6.28318 / fronds + gR.x * 6.28318 + (jr - 0.5) * 0.5, L = gH * mix(0.8, 1.2, jr);
        float start = j / fronds * 0.4, outF = smoothstep(start, start + 0.6, grow);          // how far this frond has unrolled
        vec3 away = vec3(cos(a), 0.0, sin(a)), across = vec3(-away.z, 0.0, away.x);
        bool midrib = f < 0.22;
        float pairs = 10.0, k = floor(q.y * pairs), u = midrib ? q.y : (k + 0.5) / pairs, which = q.z < 0.5 ? -1.0 : 1.0, v = fract(q.z * 2.0);
        float uu = min(u, outF), lift = 1.0 - 0.75 * gOld;
        vec3 rib = gRoot + away * L * 0.62 * pow(uu, 1.4) + up * L * (0.95 * uu - 0.55 * uu * uu) * lift;
        rib += swayAt(uu) * L * uu;
        vec3 tangent = normalize(away * 0.868 * pow(max(uu, 0.02), 0.4) + up * (0.95 - 1.1 * uu) * lift);
        vec3 inward = normalize(cross(across, tangent));                                    // toward the crown: the way a young frond curls
        float rest = max(u - outF, 0.0), wound = rest / max(1.0 - outF, 0.05);              // 0 where the coil begins, 1 at its heart
        float rc = L * 0.085 * sqrt(max(1.0 - outF, 0.0)) + 0.004, phi = wound * 6.28318 * (1.2 + 1.6 * (1.0 - outF));
        vec3 coil = (inward * (1.0 - cos(phi)) + tangent * sin(phi)) * rc * (1.0 - 0.7 * wound) * step(0.0001, rest);
        float unrolled = smoothstep(u - 0.04, u + 0.1, outF);
        float len = L * 0.3 * pow(1.0 - u, 0.8) * smoothstep(0.0, 0.12, u) * unrolled * (1.0 - 0.3 * gOld);
        p = rib + coil + (q.yzx - 0.5) * 0.006;
        if (!midrib) p += (across * which + tangent * 0.3) * len * v - up * len * (0.2 + 0.8 * gOld) * v * v;
        light = wheel(hue + 0.1 + 0.1 * u) * uGlow.y * alive * smoothstep(0.0, 0.05, outF) * (midrib ? 0.9 : (0.5 + 0.5 * (1.0 - v)) * unrolled) * (1.0 + 0.6 * step(0.0001, rest));
        size = 0.85;
    } else if (f < 0.34) {
        // The stem: longer with every beat; the growing tip glows until the flower opens. (A young stem is thin.)
        float s = q.x * grow;
        p = stemAt(s) + (q.yzx - 0.5) * 0.012 * gH * (1.0 - 0.6 * q.x) * (gKind < -0.5 ? 1.0 : mix(0.35, 1.0, grow));
        light = wheel(hue) * uGlow.x * alive * smoothstep(0.0, 0.05, grow) * (0.6 + 1.6 * smoothstep(0.85, 1.0, q.x) * (1.0 - bloom));
    } else if (f < 0.6) {
        float v = q.y, w = acrossOf(q.z), lit = gKind < -0.5 ? 0.55 + 0.45 * (1.0 - abs(w)) : 0.5 + 0.5 * abs(w);
        if (tulip) {
            // A tulip's leaves: two or three, long and broad, from low on the stem, rising nearly straight and bending out at the tip.
            float count = 2.0 + floor(gR2.x * 2.0), j = floor(q.x * count), at = 0.05 + 0.04 * j;
            float open = smoothstep(0.02 + 0.1 * j, 0.5 + 0.1 * j, grow);
            float a = j * 2.6 + gR.x * 6.28318, len = gH * mix(0.6, 0.85, fract(gR2.y * 7.0 + j * 0.37)) * open * (1.0 - 0.2 * gOld);
            vec3 away = vec3(cos(a), 0.0, sin(a)), across = vec3(-away.z, 0.0, away.x);
            p = stemAt(at * grow) + up * len * (0.95 * v - 0.25 * v * v) * (1.0 - 0.6 * gOld) + away * len * (0.12 * v + 0.3 * v * v * v + 0.5 * gOld * v * v)
                + across * len * 0.11 * sin(3.14159 * pow(v, 0.8)) * w + swayAt(v) * len * v;
            light = wheel(hue + 0.1 + 0.08 * v) * uGlow.y * alive * open * lit;
        } else if (wheat) {
            // Wheat's leaves: a tuft of thin blades from the foot, arching over.
            float count = 7.0 + floor(gR2.x * 4.0), j = floor(q.x * count), jr = fract(gR2.y * 7.0 + j * 0.37);
            float open = smoothstep(0.05 * jr, 0.45 + 0.3 * jr, grow);
            float a = j * 2.39996 + gR.x * 6.28318, len = gH * mix(0.45, 0.9, jr) * open * (1.0 - 0.15 * gOld);
            vec3 away = vec3(cos(a), 0.0, sin(a));
            p = gRoot + away * len * (0.08 * v + 0.42 * pow(v, 2.2) * (1.0 + 1.2 * gOld)) + up * len * (0.98 * v - 0.42 * v * v) * (1.0 - 0.55 * gOld)
                + (q.zxy - 0.5) * 0.006 + swayAt(v) * len * v;
            light = wheel(hue + 0.1 + 0.08 * v) * uGlow.y * alive * open * 0.8;
        } else if (dandelion) {
            // A dandelion's leaves: a flat rosette on the ground, each leaf toothed.
            float count = 6.0 + floor(gR2.x * 4.0), j = floor(q.x * count);
            float open = smoothstep(0.0, 0.35, grow);
            float a = j * 2.39996 + gR.x * 6.28318, len = uSize.y * 1.25 * mix(0.7, 1.2, fract(gR2.y * 7.0 + j * 0.37)) * open * (1.0 - 0.25 * gOld);
            vec3 away = vec3(cos(a), 0.0, sin(a)), across = vec3(-away.z, 0.0, away.x);
            float teeth = 0.45 + 0.55 * abs(sin(v * 16.0));
            p = gRoot + away * len * v + up * len * (0.22 * sin(3.14159 * v) * (1.0 - gOld) + 0.02) + across * len * 0.16 * sin(3.14159 * pow(v, 1.5)) * teeth * w;
            light = wheel(hue + 0.1 + 0.08 * v) * uGlow.y * alive * open * lit;
        } else {
            // Leaves: each unfolds as the stem passes it, round the stem by the golden angle. Wilting, they hang and curl.
            float count = 3.0 + floor(gR2.x * 5.0), j = floor(q.x * count), at = (j + 1.0) / (count + 1.0) * 0.88;
            float open = smoothstep(at * 0.9, at * 0.9 + 0.22, grow) * (1.0 + 0.1 * flexAt(at));
            float a = j * 2.39996 + gR.x * 6.28318, len = uSize.y * mix(0.6, 1.2, fract(gR2.y * 7.0 + j * 0.37)) * (1.0 - 0.45 * at) * open * (1.0 - 0.25 * gOld);
            vec3 away = vec3(cos(a), 0.45, sin(a)), across = normalize(cross(away, up));
            p = stemAt(at * grow) + away * len * v + across * len * mix(0.12, 0.34, gR2.z) * sin(3.14159 * v) * w - up * len * 0.55 * v * v * (1.0 + 2.2 * gOld);
            light = wheel(hue + 0.1 + 0.08 * v) * uGlow.y * alive * open * lit;
        }
        size = 0.85;
    } else if (f < 0.88) {
        float count = 0.28 * uPer, n = floor((f - 0.6) * uPer + 0.5);
        vec3 heart = mix(wheel(hue + 0.7), vec3(1.0), 0.45);
        // It faces up, toward the crystal and a little its own way.
        vec3 face = normalize(gToC * 0.4 + up * 0.7 + 0.45 * vec3(cos(gR2.y * 6.28318), 0.0, sin(gR2.y * 6.28318))), e1 = normalize(cross(face, up)), e2 = cross(face, e1);
        float shedOf = -1.0;                                    // which petal this point is on, where petals drop
        if (daisy) {
            // A daisy: a disc of florets in a sunflower's spiral, and a ring of separate petals that open flat from over it.
            float R = uSize.z * mix(0.8, 1.4, gR2.x) * (0.16 * bud + bloom * (1.0 + 0.1 * flexAt(1.0)));
            if (n < 0.3 * count) {
                float ring = sqrt((n + 0.5) / (0.3 * count)) * 0.36, a = n * 2.39996;
                p = tip + (e1 * cos(a) + e2 * sin(a)) * ring * R + face * (R * 0.1 * (1.0 - ring * ring * 7.7) + 0.01);
                light = heart * uGlow.z * alive * bud * (1.0 - 0.75 * seedOut);
            } else {
                float petals = 13.0 + floor(gR2.z * 9.0), k = floor(q.x * petals), v = q.y, w = acrossOf(q.z);
                float th = (k + 0.5 + 0.42 * w * sin(3.14159 * pow(v, 0.7))) / petals * 6.28318, rr = R * (0.36 + 0.64 * v);
                p = tip + (e1 * cos(th) + e2 * sin(th)) * rr * mix(0.4, 1.0, bloom) + face * (uSize.z * 0.7 * v * bud * (1.0 - bloom) + R * 0.12 * v * v + 0.01);
                light = wheel(hue + 0.45 + 0.1 * v) * uGlow.z * alive * bud;
                shedOf = k;
            }
        } else if (tulip) {
            // A tulip: six petals in a cup, three outside and three inside; a closed egg in bud, a goblet open.
            float k = floor(q.x * 6.0), v = q.y, w = acrossOf(q.z), inner = mod(k, 2.0);
            float th = (k + 0.5) / 6.0 * 6.28318 + gR.x * 6.28318 + w * 0.62 * sin(3.14159 * pow(v, 0.6));
            float big = mix(0.8, 1.2, gR2.x) * (0.3 + 0.7 * bud), Hc = uSize.z * 1.9 * big, Rc = uSize.z * 0.8 * big;
            float flare = bloom * (0.25 + 0.75 * v * v) * (1.0 - 0.3 * inner);
            float rr = Rc * (0.25 + 0.75 * sin(min(v * 1.25, 1.0) * 1.5708) - 0.45 * v * v * (1.0 - bloom) + 0.9 * flare * v) * (1.0 - 0.12 * inner);
            vec3 axis = normalize(up + gToC * 0.15), b1 = normalize(cross(axis, vec3(0.3, 0.1, 0.9))), b2 = cross(axis, b1);
            p = tip + axis * Hc * v * (1.0 - 0.25 * flare) + (b1 * cos(th) + b2 * sin(th)) * rr;
            light = mix(heart, wheel(hue + 0.45 + 0.1 * v), smoothstep(0.08, 0.3, v)) * uGlow.z * alive * bud * (0.6 + 0.4 * abs(w));
            shedOf = k;
        } else if (wheat) {
            // Wheat's ear: grains in two rows up the top of the stalk, each with its bristle; ripe, the ear hangs.
            float grains = 14.0, g = floor(q.x * grains), se = (g + 0.5) / grains, sideOf = mod(g, 2.0) * 2.0 - 1.0;
            float ripe = smoothstep(0.6, 0.8, t);
            vec3 dir = normalize(tip - stemAt(grow * 0.9) + vec3(0.0, 1e-4, 0.0)), sideV = normalize(cross(dir, gToC + vec3(0.0, 0.0, 1e-3)));
            float earLen = uSize.z * 3.2 * mix(0.8, 1.2, gR2.x) * bud;
            vec3 at = tip + dir * earLen * se - up * earLen * se * se * 0.5 * ripe;
            bool awn = q.y > 0.6;
            p = at + sideV * sideOf * earLen * 0.045 * (1.0 - 0.5 * se) + (q.zxy - 0.5) * earLen * 0.035;
            if (awn) p = at + (dir * 0.8 + sideV * sideOf * 0.45) * earLen * 0.42 * (q.y - 0.6) / 0.4 * bloom;
            light = mix(wheel(hue + 0.7), vec3(1.0, 0.9, 0.6), 0.35 + 0.4 * ripe) * uGlow.z * alive * bud * (awn ? 0.5 : 1.0) * (1.0 - 0.6 * seedOut);
        } else if (dandelion) {
            // A dandelion: a flat head of fine rays; it closes, and opens again as a ball of down, each seed on its own thread;
            // then the seeds leave on the wind.
            float puff = smoothstep(0.64, 0.74, t), closed = smoothstep(0.58, 0.64, t) * (1.0 - puff);
            vec3 faceUp = normalize(up + gToC * 0.2), d1 = normalize(cross(faceUp, vec3(0.3, 0.1, 0.9))), d2 = cross(faceUp, d1);
            float R = uSize.z * mix(0.8, 1.2, gR2.x) * (0.2 * bud + 0.8 * bloom), a = q.x * 6.28318, rr = sqrt(q.y);
            vec3 flat_ = tip + (d1 * cos(a) + d2 * sin(a)) * rr * R * (1.0 - 0.8 * closed) + faceUp * (0.01 + R * 0.9 * rr * closed);
            vec3 ball = tip + faceUp * R * 0.6 + normalize(h3(id * 0.91 + 3.0) - 0.5) * R * 1.15 * (0.3 + 0.7 * q.z);
            float go = clamp((seedOut - q.x * 0.55) / 0.45, 0.0, 1.0) * puff, windAt = uTime * 0.05 + r0.z * 0.6;
            p = mix(flat_, ball, puff) + (vec3(cos(windAt), 0.0, sin(windAt)) * (0.5 + q.y) + up * (0.25 + 0.6 * q.z)) * go * uMove.w;
            light = mix(mix(wheel(hue + 0.7), vec3(1.0), 0.3), vec3(0.85, 0.9, 1.0), puff) * uGlow.z * alive * bud * mix(1.0, 0.55, puff) * sqrt(1.0 - go);
        } else {
            // The flower: a bud that swells, then opens in a sunflower's spiral, facing the crystal.
            float ring = sqrt((n + 0.5) / count), a = n * 2.39996;
            float petals = 5.0 + floor(gR2.z * 8.0), petal = mix(1.0, 0.5 + 0.5 * abs(cos(a * petals * 0.5)), smoothstep(0.3, 0.45, ring));
            float R = uSize.z * mix(0.7, 1.35, gR2.x) * (0.16 * bud + bloom * (1.0 + 0.1 * flexAt(1.0)));
            p = tip + (e1 * cos(a) + e2 * sin(a)) * ring * petal * R + face * (uSize.z * 0.45 * ring * bud * (1.0 - bloom) + R * 0.4 * ring * ring + 0.01);
            vec3 leafy = wheel(hue + 0.45 + 0.12 * ring);
            light = mix(heart, leafy, smoothstep(0.25, 0.4, ring)) * uGlow.z * alive * bud * (1.0 - 0.75 * seedOut * (1.0 - step(0.3, ring)));
        }
        // Wilting, a flower drops its petals one at a time: each comes down turning and lies on the soil.
        if (shedOf >= 0.0 && dying > 0.5) {
            float shedAt = 0.79 + 0.1 * fract(shedOf * 0.618 + gR.x * 5.0), s = smoothstep(shedAt, shedAt + 0.07, t);
            p = mix(p, vec3(p.x + 0.1 * sin(shedOf * 3.0 + s * 9.0), ground + 0.005, p.z + 0.1 * cos(shedOf * 5.0 + s * 7.0)), s * s);
        }
    } else {
        // The seed: it comes down, lands and starts the plant. A life later the new seeds lift off the flower and blow away.
        vec3 ball = (q - 0.5) * 0.03, pale = mix(wheel(hue + 0.45), vec3(1.0), 0.6);
        if (t < 0.5) {
            float high = (1.0 - landed) * (1.0 - landed);
            p = gRoot + ball * (1.0 - 0.7 * landed) + vec3(0.3 * sin(high * 5.0 + gR.x * 6.0) * high, 1.3 * high, 0.3 * cos(high * 4.0 + gR.y * 6.0) * high);
            light = pale * uGlow.w * 1.6 * smoothstep(0.0, 0.015, t) * (1.0 - smoothstep(0.07, 0.2, t));
        } else {
            float go = clamp((seedOut - q.x * 0.55) / 0.45, 0.0, 1.0), windAt = uTime * 0.05 + r0.z * 0.6;
            vec3 wind = vec3(cos(windAt), 0.0, sin(windAt));
            p = tip + ball * 0.6 + (wind * (0.5 + q.y) + up * (0.25 + 0.6 * q.z)) * go * uMove.w
                + 0.04 * go * vec3(sin(go * 9.0 + q.x * 6.28318), cos(go * 7.0 + q.y * 6.28318), sin(go * 8.0 + q.z * 6.28318));
            light = pale * uGlow.w * 1.3 * bloom * sqrt(1.0 - go);
        }
        place(p, 1.1, light);
        return;
    }
    if (dying > 0.5) {
        // Its colour drains as it wilts; then it falls to the soil, point by point, and lies there as dust until that goes too.
        float lum = dot(light, vec3(0.3, 0.5, 0.2));
        light = mix(light, vec3(0.6, 0.38, 0.2) * lum * 1.6, 0.85 * gOld) * mix(1.0, 0.5, gOld);
        float fi = clamp((fall - 0.45 * q.y) / 0.55, 0.0, 1.0);
        p.y = mix(p.y, ground + 0.004 * q.x, fi * fi * step(ground, p.y));
        p.xz += (q.xz - 0.5) * 0.1 * fi;
    } else {
        // At the end of its life it sinks back into the soil, point by point.
        float sink = wither * wither;
        p.y = mix(p.y, ground - 0.02 * q.x, sink * step(ground, p.y));
        p.xz += (q.xz - 0.5) * 0.12 * sink;
    }
    place(p, size, light);
}
`;
const CIRCUIT_VERTEX = `#version 300 es
// QRTZ - circuit_vertex.glsl
// Fibre optics as a circuit (Dec 30, 2026; the owner: "fiber optics needs to be closer to garden. in how it grows and moves.
// lets change it to follow the wire as it grows into a complex circuit network"). One lead wire, a bus of three traces,
// grows over a board a segment on every beat, turning by eighths of a turn; the camera rides with its tip, where the
// crystal is. As the tip passes a joint a branch sets out sideways from it, and four side wires from the branch; every
// joint of a branch gets a solder pad, a branch ends in a chip and a side wire in a lamp (and, from Dec 31, 2026, a joint
// can send a second branch out on its other side: uNet). Signals run out along the
// traces, a kick lifts the wires in a wave that travels out from the tip, and the oldest part of the network fades away
// behind. All points of light, drawn as the Garden's are (garden_point.glsl), over fibre_back.glsl. The engine lays the
// lead wire's path (demo.js, circuitGrow) and hands its joints over; the branches' paths are worked out here.
// The app and the web demo (scenes.js CIRCUIT_VERTEX).
precision highp float;
precision highp int;
uniform vec2 uView;          // the picture's size, in pixels
uniform float uTime;
uniform vec3 uJoint[66];     // the lead wire's joints, from the first one drawn: x, y its place on the board in cells, z its heading as it arrives there (eighths of a turn)
uniform float uFirst;        // the number of the first of those joints
uniform float uHead;         // how far the lead wire has grown, in joints
uniform float uWindow;       // how many joints back from its tip are drawn
uniform vec2 uHeadAt;        // the tip's place on the board, in cells
uniform float uTrunkPoints;  // points on the lead wire
uniform float uSlotPoints;   // points in one branch with its side wires, pads, chip and lamps
uniform float uCell;         // one cell of the board, in picture heights at distance 1 with a lens of 1
uniform vec2 uCentre;        // where the middle of the view sits, in picture heights from the middle of the picture
uniform vec3 uEye;           // the camera
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uFwd;
uniform float uLensC;        // its lens: larger is closer
uniform vec4 uFlex;          // the kick on its way out along the wires: at the tip, and three steps further out
uniform vec4 uMove;          // x how high a kick lifts a wire, in cells; y how far the signals have run; z how bright a signal is; w how far apart the lead wire's three traces lie, in cells
uniform vec4 uNet;           // the network (Dec 31, 2026): x how many of the lead wire's joints send out a branch, 0 to 1; y how fast a branch grows, in segments for each joint the lead wire grows; z the share of a joint's points that make a second branch on its other side (0: none); w the light of the board's dots
uniform vec4 uGlow;          // the light of x the lead wire, y branches and side wires, z pads and chips, w lamps and the board's dots
uniform vec3 uFocus;         // x the distance in focus, y how fast a point goes out of focus, z how much of its light a point out of focus keeps
uniform float uBokeh;
uniform float uPointSize;
uniform float uMaxPoint;
uniform float uColorTurn;
uniform float uGemDepth;     // how far off the crystal is: points nearer than it are drawn over it
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
out vec4 vColor;
out vec2 vSeen;              // x how far out of focus (0 to 1), y in front of the crystal (1) or behind it (0)

const float BRANCH = 9.0, SIDE = 6.0;      // segments in a branch, and in a side wire

// A number of chance, 0 to 1, from a whole number (up to 16 million): whole-number arithmetic, the same on every graphics chip.
float h1(float n) {
    uint v = uint(abs(n) + 0.5) * 1597334677u;
    v ^= v >> 16u; v *= 2246822519u; v ^= v >> 13u; v *= 3266489917u; v ^= v >> 16u;
    return float(v >> 8u) * (1.0 / 16777216.0);
}
vec3 wheel(float x) {
    x = fract(x) * 3.0;
    return x < 1.0 ? mix(uColor1, uColor2, x) : x < 2.0 ? mix(uColor2, uColor3, x - 1.0) : mix(uColor3, uColor1, x - 2.0);
}
float flexAt(float s) {
    float x = clamp(s, 0.0, 1.0) * 3.0;
    return x < 1.0 ? mix(uFlex.x, uFlex.y, x) : x < 2.0 ? mix(uFlex.y, uFlex.z, x - 1.0) : mix(uFlex.z, uFlex.w, x - 2.0);
}
// One cell's step in a heading (eighths of a turn): along the grid or across its diagonal.
vec2 dir8(float k) { float a = k * 0.7853982; return vec2(round(cos(a)), round(sin(a))); }
// A wire's next turn off its own way: it keeps on, or turns an eighth either way, and never more than a quarter turn off.
float turnOf(float d, float n) {
    float hh = h1(n), t = hh < 0.3125 ? -1.0 : hh > 0.6875 ? 1.0 : 0.0, nd = d + t;
    return abs(nd) > 2.5 ? d - t : nd;
}
vec3 jointAt(float j) { return uJoint[int(clamp(j - uFirst, 0.0, 65.0))]; }
// A branch's or a side wire's place x segments along it, from p, setting out in heading "head"; n0: its own number.
vec2 wireAt(vec2 p, float head, float n0, float longest, float x, out float headNow) {
    float r = 0.0;
    for (int m = 0; m < 10; m++) {
        float fm = float(m);
        if (fm >= x) break;
        r = turnOf(r, n0 + fm * 2.0);
        p += dir8(head + r) * (1.0 + floor(h1(n0 + 1.0 + fm * 2.0) * longest)) * min(x - fm, 1.0);
    }
    headNow = head + r;
    return p;
}
// A point on the board (in cells, y up), through the lens.
void place(vec3 w, float size, vec3 light) {
    vec3 r = w * uCell - uEye, c = vec3(dot(r, uRight), dot(r, uUp), dot(r, uFwd));
    float d = c.z;
    light *= smoothstep(0.12, 0.4, d);                           // right in front of the lens a point fades out
    if (d < 0.08 || dot(light, light) <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; vColor = vec4(0.0); vSeen = vec2(0.0); return; }
    float k = uLensC / d;
    vec2 s = c.xy * k + uCentre;
    gl_Position = vec4(s.x * 2.0 * uView.y / uView.x, s.y * 2.0, 0.0, 1.0);
    float sharp = max(size * uPointSize * k * uView.y * 2.0, 0.01), shown = max(sharp, 1.6);      // across, in pixels; never under 1.6 (fainter instead)
    float blur = clamp(abs(d - uFocus.x) * uFocus.y, 0.0, 1.0);
    float wide = min(shown * (1.0 + uBokeh * blur), min(uMaxPoint, 56.0));
    gl_PointSize = wide;
    vColor = vec4(light * (sharp * sharp) / (shown * shown) * pow((shown * shown) / (wide * wide), uFocus.z), 1.0);
    vSeen = vec2(blur * step(shown * 1.5, wide), step(d, uGemDepth));
}
// A signal: a short run of brighter light, at "along" on its way out through the network.
float signal(float along) { float x = max(1.0 - abs(fract(along * 0.2 - uMove.y) - 0.5) * 8.0, 0.0); return uMove.z * x * x; }

void main() {
    float id = float(gl_VertexID);
    vec3 q = vec3(h1(id * 3.0 + 1.0), h1(id * 3.0 + 2.0), h1(id * 3.0 + 3.0));        // this point's own numbers
    vec3 copper = vec3(1.0, 0.72, 0.38);
    if (id < uTrunkPoints) {
        // The lead wire: three traces side by side. Its tip is the brightest part of it.
        float from = max(uHead - uWindow, uFirst), x = from + q.y * (uHead - from), j = floor(x), lane = floor(q.x * 3.0) - 1.0;
        vec3 a = jointAt(j), b = jointAt(j + 1.0);
        vec2 way = b.xy - a.xy, p = a.xy + way * (x - j) + vec2(-way.y, way.x) / max(length(way), 1e-3) * lane * uMove.w;
        float age = uHead - x, lift = uMove.x * flexAt(age / 10.0) * (0.6 + 0.4 * sin(x * 2.4 + uTime * 2.0));
        float tip = smoothstep(1.2, 0.0, age), old = 1.0 - smoothstep(uWindow - 8.0, uWindow - 1.0, age);
        vec3 light = mix(copper, wheel(uColorTurn + 0.03 * x), 0.35) * uGlow.x * old * (1.0 + 2.5 * tip + signal(x));
        place(vec3(p.x, 0.02 + max(lift, 0.0), p.y), mix(0.9, 1.5, tip), light);
        return;
    }
    id -= uTrunkPoints;
    float slots = uWindow, slotsPoints = slots * uSlotPoints;
    if (id >= slotsPoints) {
        // The board's own dots, one to a cell, round the tip: they give the board its plane.
        float m = id - slotsPoints, across = 61.0;
        vec2 cell = floor(uHeadAt) + vec2(mod(m, across) - 30.0, floor(m / across) - 24.0);
        float far = length(cell - uHeadAt) / 24.0;
        place(vec3(cell.x, 0.0, cell.y), 0.6, wheel(uColorTurn + 0.5) * uGlow.w * uNet.w * (1.0 - smoothstep(0.55, 1.0, far)));
        return;
    }
    // A branch: the one that sets out from joint j of the lead wire. Each slot takes the newest joint that falls to it.
    float slot = floor(id / uSlotPoints), f = (id - slot * uSlotPoints) / uSlotPoints;
    float newest = floor(uHead), j = newest - mod(newest - slot, slots);
    float age = uHead - j, seed = mod(j, 4096.0) * 211.0 + 3.0;
    float sideWay = h1(seed + 1.0) < 0.5 ? 1.0 : -1.0;
    // A second branch on the joint's other side takes uNet.z of its points: a path, a chip and lamps of its own.
    if (h1(id * 5.0 + 11.0) < uNet.z) { seed += 97.0; sideWay = -sideWay; }
    if (j < uFirst || h1(seed) > uNet.x) { place(vec3(0.0), 1.0, vec3(0.0)); return; }
    vec3 at0 = jointAt(j);
    vec2 p0 = at0.xy;
    float hue = h1(seed + 5.0) + uColorTurn;
    float head = at0.z + sideWay * 2.0, reach = age * uNet.y, grown = clamp(reach, 0.0, BRANCH), old = 1.0 - smoothstep(uWindow - 8.0, uWindow - 1.0, age), headNow;
    vec3 p, light; float size = 0.8;
    if (f < 0.38) {
        // The branch's own trace (f under 0.3) and the solder pads on its joints.
        bool pad = f >= 0.3;
        float x = pad ? floor(q.y * BRANCH) + 1.0 : q.y * BRANCH;
        vec2 at = wireAt(p0, head, seed + 10.0, 3.0, x, headNow);
        if (pad) at += 0.26 * sqrt(q.x) * vec2(cos(q.z * 6.28318), sin(q.z * 6.28318));
        float lift = uMove.x * flexAt(0.3 + 0.7 * x / BRANCH) * 0.7;
        p = vec3(at.x, 0.01 + max(lift, 0.0), at.y);
        float tip = smoothstep(0.8, 0.0, grown - x) * step(grown, BRANCH - 0.01);
        light = (pad ? copper * uGlow.z : mix(copper, wheel(hue), 0.6) * uGlow.y * (1.0 + 2.0 * tip + signal(j + 2.0 + x * 0.7))) * step(x, grown);
    } else if (f < 0.5) {
        // The chip at its end: a box in outline, with legs down its long sides.
        vec2 at = wireAt(p0, head, seed + 10.0, 3.0, BRANCH, headNow), way = dir8(headNow), across = vec2(-way.y, way.x);
        float there = smoothstep(BRANCH - 1.0, BRANCH, grown), u = q.y * 4.0, edge = floor(u), along = fract(u) * 2.0 - 1.0;
        vec2 on = edge < 1.0 ? vec2(along, 1.0) : edge < 2.0 ? vec2(1.0, along) : edge < 3.0 ? vec2(along, -1.0) : vec2(-1.0, along);
        float leg = step(0.7, q.x), up = leg > 0.5 ? 0.0 : q.x < 0.35 ? 0.5 : 0.0;
        if (leg > 0.5) on = vec2((floor(q.y * 6.0) + 0.5) / 3.0 - 1.0, (q.z < 0.5 ? 1.0 : -1.0) * (1.0 + 0.4 * fract(q.z * 2.0)));
        at += way * (1.6 + on.x * 1.3 * there) + across * on.y * 0.8 * there;
        p = vec3(at.x, 0.01 + up * there, at.y);
        light = mix(copper, wheel(hue + 0.2), leg > 0.5 ? 0.1 : 0.7) * uGlow.z * there * (1.0 + signal(j + 9.0));
    } else {
        // Its four side wires (f under 0.9), to either side by turns, and the lamp each ends in.
        bool lamp = f >= 0.9;
        float which = lamp ? floor(q.x * 4.0) : floor((f - 0.5) / 0.1), leaves = 1.0 + which * 2.0 + floor(h1(seed + 40.0 + which) * 2.0);
        vec2 from = wireAt(p0, head, seed + 10.0, 3.0, leaves, headNow);
        float grownSide = clamp((reach - leaves) * 0.9, 0.0, SIDE), sideHead = headNow + (mod(which, 2.0) < 0.5 ? 2.0 : -2.0), x = lamp ? SIDE : q.y * SIDE, h2;
        vec2 at = wireAt(from, sideHead, seed + 60.0 + which * 30.0, 2.0, x, h2);
        float lit = smoothstep(SIDE - 1.0, SIDE, grownSide), stalk = lamp ? q.y : 0.0, bulb = lamp ? step(0.7, q.y) : 0.0;
        float lift = uMove.x * flexAt(0.6 + 0.4 * x / SIDE) * 0.5;
        p = vec3(at.x + bulb * 0.2 * (q.z - 0.5), 0.01 + max(lift, 0.0) + stalk * 1.2, at.y + bulb * 0.2 * (fract(q.z * 7.0) - 0.5));
        float tip = smoothstep(0.8, 0.0, grownSide - x) * step(grownSide, SIDE - 0.01);
        light = lamp ? mix(wheel(hue + 0.4), vec3(1.0), 0.3 * bulb) * uGlow.w * lit * (0.5 + 2.5 * bulb) * (1.0 + signal(j + 12.0))
                     : mix(copper, wheel(hue + 0.4), 0.7) * uGlow.y * 0.8 * step(x, grownSide) * (1.0 + 2.0 * tip + signal(j + 6.0 + x * 0.7));
        size = lamp ? mix(0.7, 1.6, bulb) : 0.65;
    }
    place(p, size, light * old);
}
`;
const GARDEN_POINT = `#version 300 es
precision highp float;
// garden_point.glsl (D89): one point of the Garden's plants. In focus it is a soft point; out of focus a disc with a
// brighter rim, as a lens draws it. Drawn twice: the points behind the crystal, then the ones in front of it.
uniform float uFront;       // 0: the points behind the crystal; 1: the ones in front
uniform float uFrontLight;  // how bright the ones in front are, against the ones behind
in vec4 vColor;
in vec2 vSeen;
out vec4 fragColor;
void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float d = dot(c, c);
    if (d > 1.0) discard;
    float soft = mix(exp(-d * 3.5), (1.0 - smoothstep(0.75, 1.0, d)) * (0.55 + 0.45 * smoothstep(0.35, 0.95, d)), vSeen.x);
    float part = uFront > 0.5 ? vSeen.y * uFrontLight : 1.0 - vSeen.y;
    fragColor = vec4(vColor.rgb * soft * part, 1.0);
}
`;

// The Supernova scene, the drop's own (shaders/scene_supernova.glsl, word for word).
const SUPERNOVA = HEAD + `
uniform float uTime;
uniform vec3 uColor0;        // the palette, darkest to brightest
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform float uPhotoDim;     // how much of the picture the crystal's own pass leaves round it (taken out again here)
uniform vec4 uNova;          // the flight: how far the camera has flown (in layers of shards; it counts on), its speed now (-1 falling back to the crystal, 1 full), the charge (0 to 1), beats since the detonation
uniform vec4 uNovaCam;       // the camera: its roll (radians), where the tunnel's far end leans (x, y, picture heights), which field of shards this is
uniform vec4 uNovaField;     // the shards: the share of places that hold one, half a shard's length (of its place), how far speed draws one out, the clear tunnel's radius
uniform vec4 uNovaRing;      // the shock ring: its radius now (picture heights), its strength (0 to 1), its width, the bloom of light at the crystal (0 to 1)
uniform vec4 uNovaLook;      // how much of the picture shows behind, how far the haze dims the far shards, how bright the whole is, how far a shard bends the picture
uniform vec2 uNovaLayers;    // how many layers of shards are drawn, from the camera to the far end (fewer on the light setting), and how many places for a shard lie across one unit of a layer (more there, so the field stays as full)
uniform float uNovaLines;    // how bright the fine lines of light are that stream out at speed
uniform float uNovaStreakDim; // how much fainter a shard is as speed draws it out (0: as bright however long, 1: its light spread over its length)
uniform vec2 uNovaBeat;      // the beat's kick now (0 to 1), and how far it turns and swells each shard
uniform vec4 uNovaGas;       // (Dec 30, 2026) the star's gas, the scene's story told in glowing gas: x its light (0: none, as before), y the star's radius now (picture heights; the charge draws it in, the beat swells it a little), z how far the gas has turned round the crystal (radians), w how much of the star is there (it goes into the shell on the blast and gathers again later)
uniform vec4 uNovaShell;     // the shell of gas the blast throws out: x its radius now, y its light (fading as it thins), z its thickness
uniform vec4 uNovaPulsar;    // the pulsar the blast leaves: x its two beams' light (0: none), y the angle they have swept to (radians), z a beam's width (radians), w how far it has come up (0 to 1)

const int LAYERS = 16;       // the most layers of shards there can be (uNovaLayers says how many there are)
const float Z_NEAR = 0.25;   // how near the nearest layer is, and how far the farthest
const float Z_FAR = 5.0;
#define PLACES uNovaLayers.y

vec4 hash4(vec2 p) { vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash1(i), hash1(i + vec2(1.0, 0.0)), f.x), mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUV - 0.5) * vec2(aspect, 1.0);
    float r = length(p);
    vec2 away = p / max(r, 1e-4);
    float cr = cos(uNovaCam.x), sr = sin(uNovaCam.x);
    vec2 pr = vec2(p.x * cr - p.y * sr, p.x * sr + p.y * cr);          // the picture as the rolled camera sees it
    float charge = uNova.z, fast = clamp(abs(uNova.y), 0.0, 1.0);
    // The crystal's light: a little always, more as it charges, most as it blooms on the drop.
    float light = 0.35 + 0.45 * charge + 0.9 * uNovaRing.w;
    // The shock ring: a band that runs out from the crystal and pushes the picture before it.
    float band = (r - uNovaRing.x) / max(uNovaRing.z, 1e-3);
    float ring = uNovaRing.y * exp(-band * band);

    // Behind everything, the picture: drawn out toward the camera by the speed, drawn in toward the crystal by the
    // charge, pushed by the ring, and darker toward the far end of the tunnel.
    vec2 uv = vUV - away * ring * 0.05 / vec2(aspect, 1.0);
    uv = 0.5 + (uv - 0.5) * (1.0 + 0.2 * charge * exp(-r * 2.5));
    vec3 back = vec3(0.0);
    float draw = 0.2 * fast, grain = hash1(gl_FragCoord.xy);
    for (int k = 0; k < 6; k++) back += texture(uPicture, 0.5 + (uv - 0.5) * (1.0 - draw * (float(k) + grain) / 6.0)).rgb;
    vec3 col = back / 6.0 * uNovaLook.x * mix(0.45, 1.0, smoothstep(0.05, 0.9, r));

    // The shards, layer by layer, the far ones first.
    float travel = uNova.x, whole = floor(travel), part = travel - whole;
    float layers = clamp(floor(uNovaLayers.x), 1.0, float(LAYERS));
    for (int k = LAYERS - 1; k >= 0; k--) {
        if (float(k) >= layers) continue;
        float z = (float(k) + 1.0 - part) / layers;                   // 0 at the camera, 1 at the far end
        float show = smoothstep(1.0, 0.82, z) * smoothstep(0.0, 0.1, z);
        if (show <= 0.0) continue;
        float id = mod(float(k) + whole, 4096.0);                      // which layer this is: it keeps its shards as it comes nearer
        float depth = Z_NEAR + z * (Z_FAR - Z_NEAR);
        vec2 shift = hash4(vec2(id, uNovaCam.w)).xy * 7.0;
        vec2 q = (pr - uNovaCam.yz * z) * depth * PLACES + shift;
        vec2 cell = floor(q);
        vec4 h = hash4(cell + vec2(id * 17.0, uNovaCam.w)), g = hash4(cell * 1.31 + vec2(uNovaCam.w + 7.0, id * 3.0));
        if (h.x > uNovaField.x) continue;                              // no shard in this place
        vec2 centre = (h.yz - 0.5) * 0.4;
        vec2 world = (cell + 0.5 + centre - shift) / PLACES;           // where the shard is, across the tunnel
        float dist = length(world);
        if (dist < uNovaField.w) continue;                             // the tunnel down the middle stays clear
        vec2 e = world / dist, l = q - cell - 0.5 - centre;
        // Speed draws a shard out along the flight, and lays it along it.
        float drawn = 1.0 + uNovaField.z * fast * (0.5 + g.y);
        vec2 lr = vec2(dot(l, e) / drawn, dot(l, vec2(-e.y, e.x)));
        float kick = uNovaBeat.x * uNovaBeat.y;
        float a = (g.x * 6.2832 + travel * (g.z - 0.5) * 1.5 + kick * (g.w - 0.5) * 2.0) * (1.0 - 0.85 * fast);
        float ca = cos(a), sa = sin(a);
        vec2 s = vec2(lr.x * ca - lr.y * sa, lr.x * sa + lr.y * ca);
        float len = uNovaField.y * (0.55 + 0.9 * h.w) * (1.0 + 0.25 * kick), wid = len * (0.22 + 0.3 * g.w);
        float d = abs(s.x) / len + abs(s.y) / wid - 1.0;               // a long four-sided shard: under 0 inside it
        float soft = 1.5 * depth * PLACES / (uRes.y * wid);
        float inside = smoothstep(soft, -soft, d);
        if (inside <= 0.0) continue;
        // Its four facets meet along its two axes; each leans its own way.
        vec2 n = normalize(vec2(sign(s.x) * wid, sign(s.y) * len));
        vec2 nr = vec2(n.x * ca + n.y * sa, -n.x * sa + n.y * ca);
        vec2 nw = e * nr.x + vec2(-e.y, e.x) * nr.y;
        vec2 ns = vec2(nw.x * cr + nw.y * sr, -nw.x * sr + nw.y * cr);  // back in the picture's own frame
        // (textureLod, not texture: with the level given, the chip can truly skip the places that hold no shard, which is most of them)
        vec3 through = textureLod(uPicture, vUV + ns * uNovaLook.w * (0.4 + 0.6 * (1.0 - z)) / vec2(aspect, 1.0), 1.0).rgb;
        float facing = 0.5 - 0.5 * dot(nw, e);                         // the facets that face the crystal catch its light
        vec3 tint = mix(mix(uColor1, uColor2, g.z), uColor3, facing * facing);
        vec3 body = through * (0.3 + 0.5 * facing) + tint * (0.08 + 0.6 * facing * facing * light);
        body += tint * 0.3 * smoothstep(-0.25, 0.0, d) * light;                                   // its bright edge
        body += mix(tint, vec3(1.0), 0.5) * 0.25 * smoothstep(3.0 * soft, 0.0, abs(s.y) / wid) * facing;   // the ridge down its middle
        float haze = mix(1.0, 0.3, smoothstep(0.25, 1.0, z) * uNovaLook.y);
        col = mix(col, body * haze / mix(1.0, drawn, uNovaStreakDim), inside * show);
    }

    // At speed: fine lines of light streaming out from the tunnel's far end.
    vec2 round_ = pr / max(length(pr), 1e-4);
    float lines = vnoise(round_ * 23.0 + uNovaCam.w) * vnoise(round_ * 61.0 - uNovaCam.w);
    lines = pow(clamp(lines * 1.9, 0.0, 1.0), 5.0) * (0.5 + 0.5 * sin(r * 16.0 - travel * 9.0 + vnoise(round_ * 9.0) * 30.0));
    col += mix(uColor3, vec3(1.0), 0.4) * lines * fast * fast * uNovaLines * smoothstep(0.12, 0.6, r);

    // (Dec 30, 2026) The gas. Calm: a star of glowing gas round the crystal, its filaments turning slowly. The build winds it into a
    // spiral and draws it in. The blast throws it out as a shell that grows, thins and fades, and leaves a pulsar: two beams from
    // the crystal that sweep round with the beat. The light of each is steady: the music moves the gas, it does not flash it.
    if (uNovaGas.x > 0.001) {
        // (each part is worked out only where it shows: near the star, near the shell)
        float ang = atan(pr.y, pr.x) + uNovaGas.z, starR = max(uNovaGas.y, 0.02), thick = max(uNovaShell.z, 1e-3);
        if (uNovaGas.w > 0.004 && r < starR * 2.2) {
            vec2 d1 = vec2(cos(ang + 9.0 * charge * r), sin(ang + 9.0 * charge * r));
            float filS = 0.6 * vnoise(d1 * 2.6 + vec2(r * 4.0, uNovaCam.w)) + 0.4 * vnoise(d1 * 6.1 - vec2(r * 9.0, uNovaCam.w * 1.7));
            float corona = exp(-pow(r / starR, 2.0) * 1.4) * (0.3 + 1.2 * filS * filS) * uNovaGas.w;
            col += mix(uColor2, uColor3, 0.4 + 0.6 * exp(-r / starR * 2.0)) * corona * uNovaGas.x;
        }
        if (uNovaShell.y > 0.004 && abs(r - uNovaShell.x) < thick * 4.5) {
            vec2 d0 = vec2(cos(ang), sin(ang));
            float fil = 0.6 * vnoise(d0 * 2.6 + vec2(r * 4.0, uNovaCam.w)) + 0.4 * vnoise(d0 * 6.1 - vec2(r * 9.0, uNovaCam.w * 1.7));
            float sb = (r - uNovaShell.x) / (thick * (0.6 + 0.9 * fil));
            col += mix(uColor1, mix(uColor2, uColor3, 0.5), fil) * uNovaShell.y * exp(-sb * sb) * (0.2 + 1.4 * fil * fil) * uNovaGas.x;
        }
        float da = abs(mod(atan(pr.y, pr.x) - uNovaPulsar.y + 1.5708, 3.14159) - 1.5708);          // the angle to the nearer of the two beams
        float beam = exp(-pow(da / max(uNovaPulsar.z, 1e-3), 2.0)) * exp(-r * 1.5) * smoothstep(0.03, 0.14, r);
        col += mix(uColor3, vec3(1.0), 0.5) * beam * uNovaPulsar.x * uNovaPulsar.w;
    }

    // The light at the crystal (more as it charges, most on the drop), the ring's bright edge, and the dark the charge draws in.
    vec3 glow = mix(uColor2, uColor3, 0.6);
    col *= 1.0 - 0.45 * charge * smoothstep(0.15, 0.95, r);
    col += glow * exp(-r * 4.0) * (0.12 + 0.5 * charge) + mix(glow, vec3(1.0), 0.5) * exp(-r * 2.2) * 0.75 * uNovaRing.w;
    col += mix(glow, vec3(1.0), 0.5) * ring * 0.3;
    col *= uNovaLook.z;

    // The crystal over it all, as it is.
    vec4 c = texture(uCrystal, vUV);
    vec3 gem = max(c.rgb - texture(uPicture, vUV).rgb * uPhotoDim * (1.0 - c.a), 0.0) * smoothstep(0.0, 0.25, c.a);
    fragColor = vec4(gem + min(col, vec3(1.0)) * (1.0 - c.a), 1.0);
}`;

// scene_video.glsl (Dec 30, 2026): the Video cuts scene (shaders/scene_video.glsl, word for word).
const VIDEO = HEAD + `
uniform float uTime;
uniform vec3 uColor0;       // the palette, darkest to brightest
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform sampler2D uSrc;     // the video's frame; with no video linked, the photo
uniform sampler2D uRing;    // the last moments, side by side (video_keep.glsl)
uniform sampler2D uLast;    // this scene's picture a frame ago, crystal and all (for the feedback take)
uniform vec4 uCrop;         // the take's framing: centre x and y on the source (0 to 1), zoom, unused
uniform vec2 uFit;          // the share of the source's width and height that fills the picture (cover fit)
uniform vec4 uRingGrid;     // the kept moments: columns, rows, how many there are, which is the newest
uniform vec3 uRingHave;     // how many are kept so far, and half a pixel of one of them (x, y) as a share of it
uniform vec4 uLook;         // which take (see above), how strong it is (0 to 1, eased), its own chance number (0 to 1), how far back the stutter is (in kept moments)
uniform vec4 uSlit;         // 0 lines, 1 columns, 2 rings round the crystal; how much of the kept time it spans (0 to 1); unused
uniform vec4 uLines;        // how many lines, how far they rise (in picture heights), their width (share of the gap), how far they take the palette's colours (0 to 1)
uniform float uLinesUnder;  // how much of the footage shows under the lines (0: lines on black, which is far darker than the footage)
uniform vec4 uEcho;         // how many echoes, how much of each is left in the next, how much each is larger, how far they take the palette's colours
uniform vec4 uPanes;        // columns, rows, the gap between panes (in picture heights), the share of panes that show the whole picture small
uniform vec4 uFeed;         // how much of the last picture stays, how much it grows a frame, how far it turns a frame (radians), how far its colours turn
uniform vec2 uGemAt;        // where the crystal is on the picture (0 to 1)

// A loop that starts at ZERO is not written out in full by the Windows shader compiler, which builds the shader sooner.
#define ZERO int(min(uTime, 0.0))
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// The remainder of one whole number by another. (mod() can come out one whole step wrong on some graphics chips when the
// first is an exact multiple of the second, which pointed outside the kept moments.)
float wrap(float x, float y) { return x - y * floor((x + 0.5) / y); }

// The footage now, in the take's framing.
vec3 src(vec2 uv) { return texture(uSrc, (uv - 0.5) / uCrop.z * uFit + uCrop.xy).rgb; }

// One kept moment by its place in the ring.
vec3 kept(vec2 uv, float i) {
    float at = floor(i + 0.5);
    vec2 cell = vec2(wrap(at, uRingGrid.x), floor((at + 0.5) / uRingGrid.x));
    return textureLod(uRing, (cell + clamp(uv, uRingHave.yz, 1.0 - uRingHave.yz)) / uRingGrid.xy, 0.0).rgb;
}

// The picture n kept moments ago (0: the newest), eased between two of them.
vec3 back(vec2 uv, float n) {
    float most = max(uRingHave.x - 1.0, 0.0), count = uRingGrid.z;
    n = clamp(n, 0.0, most);
    float a = floor(n);
    vec3 newer = kept(uv, wrap(uRingGrid.w - a + count, count));
    vec3 older = kept(uv, wrap(uRingGrid.w - min(a + 1.0, most) + count, count));
    return mix(newer, older, n - a);
}

void main() {
    vec2 uv = vUV;
    float aspect = uRes.x / uRes.y, amount = uLook.y, chance = uLook.z, span = uRingGrid.z - 1.0;
    int look = int(uLook.x + 0.5);
    vec3 c;
    if (look == 1) {
        // Stutter: the whole picture some moments back; the page moves that forward and back in time with the beat.
        c = back(uv, uLook.w);
    } else if (look == 2) {
        // Slit: the further along the screen (or out from the crystal), the earlier the moment.
        float far = uSlit.x < 0.5 ? uv.y : uSlit.x < 1.5 ? uv.x
                  : min(length((uv - uGemAt) * vec2(aspect, 1.0)) / length(vec2(0.5 * aspect, 0.5)), 1.0);
        if (chance > 0.5 && uSlit.x < 1.5) far = 1.0 - far;
        c = back(uv, far * uSlit.y * amount * span);
    } else if (look == 3) {
        // Lines: each line across the screen is lifted by the brightness of the footage under it.
        float gap = 1.0 / max(uLines.x, 2.0), lift = uLines.y * (0.4 + 0.6 * amount), row = floor(uv.y / gap);
        float wide = uLines.z * gap * 0.5, soft = 1.0 / uRes.y;
        int reach = int(ceil(lift / gap)) + 1;
        c = max(uColor0 * 0.05, src(uv) * uLinesUnder);
        for (int k = ZERO - 1; k < 12; k++) {
            if (k > reach) break;
            float base = (row - float(k) + 0.5) * gap;      // a line that lies below this place may rise up to it
            if (base < 0.0) break;
            vec3 seen = back(vec2(uv.x, base), 0.0);
            float light = dot(seen, LUMA);
            float line = 1.0 - smoothstep(wide - soft, wide + soft, abs(uv.y - (base + light * lift)));
            vec3 ink = mix(seen, mix(uColor1, uColor3, smoothstep(0.0, 0.8, light)) * (0.3 + light), uLines.w);
            c = max(c, ink * line * (0.35 + 0.65 * smoothstep(0.0, 0.5, light)));
        }
    } else if (look == 4) {
        // Echo: the footage now, and earlier moments over it, each a little larger and fainter.
        c = src(uv);
        float count = max(uEcho.x, 1.0), apart = amount * span / count;
        for (int k = ZERO + 1; k <= 6; k++) {
            if (float(k) > count) break;
            float f = float(k) / count;
            vec3 e = back((uv - uGemAt) / (1.0 + uEcho.z * f) + uGemAt, float(k) * apart);
            e = mix(e, dot(e, LUMA) * mix(uColor2, uColor3, f) * 1.5, uEcho.w);
            c = max(c, e * pow(uEcho.y, float(k)));
        }
    } else if (look == 5) {
        // Panes: each pane at its own moment; some show the whole picture small, the others their own part of it.
        vec2 grid = max(floor(uPanes.xy + 0.5), 1.0), cell = floor(uv * grid), inner = fract(uv * grid);
        float when = hash(cell + chance * 17.0), kind = hash(cell + chance * 31.0 + 5.0);
        bool whole = kind < uPanes.w;
        float n = when * amount * span;
        c = n < 0.5 && !whole ? src(uv) : back(whole ? inner : uv, n);
        vec2 edge = min(inner, 1.0 - inner) / grid * vec2(aspect, 1.0);
        c *= smoothstep(uPanes.z * 0.5, uPanes.z, min(edge.x, edge.y));
    } else if (look == 6) {
        // Feedback: the last picture, turned and grown a little out of the crystal, under the footage.
        c = src(uv);
        float turn = uFeed.z * (chance > 0.5 ? 1.0 : -1.0) * amount, cs = cos(turn), sn = sin(turn);
        vec2 d = mat2(cs, -sn, sn, cs) * ((uv - uGemAt) * vec2(aspect, 1.0)) / (1.0 + uFeed.y * amount);
        vec3 last = texture(uLast, d / vec2(aspect, 1.0) + uGemAt).rgb;
        last = mix(last, last.gbr, uFeed.w);
        c = max(c, last * uFeed.x);
    } else {
        c = src(uv);
    }
    fragColor = vec4(c, 1.0);
}
`;

// video_keep.glsl: one moment of the video, kept (shaders/video_keep.glsl, word for word).
const VIDEO_KEEP = HEAD + `
uniform sampler2D uSrc;     // the video's frame; with no video linked, the photo
uniform vec4 uTile;         // this frame's place in the texture, in pixels: x, y, width, height
uniform vec4 uCrop;         // the take's framing: centre x and y on the source (0 to 1), zoom, unused
uniform vec2 uFit;          // the share of the source's width and height that fills the picture (cover fit)
void main() {
    vec2 uv = (gl_FragCoord.xy - uTile.xy) / uTile.zw;
    fragColor = vec4(texture(uSrc, (uv - 0.5) / uCrop.z * uFit + uCrop.xy).rgb, 1.0);
}
`;

// video_out.glsl: the crystal in front of the video's takes (shaders/video_out.glsl, word for word).
const VIDEO_OUT = HEAD + `
uniform sampler2D uBare;    // the takes, without the crystal
uniform vec3 uBehind;       // how much darker the takes are at the crystal's place (0 to 1), how far that reaches (in picture heights), unused
uniform vec2 uGemAt;        // where the crystal is on the picture (0 to 1)
uniform float uPhotoDim;    // how much of the photo is behind the crystal in its picture
void main() {
    vec3 bare = texture(uBare, vUV).rgb;
    // The crystal by itself: the shared picture of it has the photo, dimmed, behind it, which comes off here (as in Ink and Contour lines).
    vec4 crystal = texture(uCrystal, vUV);
    crystal.rgb = max(crystal.rgb - texture(uPicture, vUV).rgb * uPhotoDim * (1.0 - crystal.a), 0.0) * smoothstep(0.0, 0.25, crystal.a);
    float away = length((vUV - uGemAt) * vec2(uRes.x / uRes.y, 1.0));
    bare *= 1.0 - uBehind.x * (1.0 - smoothstep(0.0, max(uBehind.y, 1e-3), away));
    fragColor = vec4(crystal.rgb + bare * (1.0 - crystal.a), 1.0);
}
`;

// oil_paint.glsl (Dec 30, 2026): the Oil painting scene's canvas, a frame of painting (shaders/oil_paint.glsl, word for word).
const OIL_PAINT = HEAD + `
uniform float uTime;
uniform sampler2D uCanvas;     // the canvas so far: the paint's colour; in alpha, how thick it lies
uniform vec3 uLayer[9];        // per brush: its cell's size in picture heights (0: brush not used), its clock now, its clock a frame ago
uniform vec3 uStroke[9];       // per brush: a stroke's length and width as shares of the cell, how thick it lays the paint
uniform vec3 uWhere[9];        // per brush: -1 paints only off the crystal, 0 anywhere, 1 only on the crystal (with a surer hand: straighter, wetter, truer to the colour), 2 only the crystal's highlights
uniform vec4 uSubject;         // the subject's slow drift under the painter: pan x, pan y, zoom
uniform vec4 uBrush;           // the share of a turn a stroke takes; how dry it runs; how much old paint it drags along; bristle clumps across it
uniform vec4 uFlowSet;         // the brushwork's flow: its scale, its turns, its drift a second, how strongly strokes follow the picture's contours
uniform vec4 uGem;             // the crystal's place on the canvas (x, y); how strongly strokes swirl round it; how far out
uniform vec4 uTint;            // how rich the colour; how much each stroke's colour varies; how much areas are worked in turn; how bright a highlight is
uniform vec3 uGround;          // the toned canvas under the paint
uniform float uReset;          // 1: a fresh canvas
uniform float uUnder;          // the first wash on a fresh canvas: how much of the picture's colour is in it

float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash1(i), hash1(i + vec2(1.0, 0.0)), f.x), mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0, 1.0)), f.x), f.y);
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// From a place on the canvas to the place in the picture that is painted there.
vec2 subject(vec2 uv) { return (uv - 0.5) / uSubject.z + 0.5 + uSubject.xy; }

void main() {
    float aspect = uRes.x / uRes.y;
    if (uReset > 0.5) {
        // A fresh canvas: the toned ground with a thin, loose wash of the picture's colours rubbed in (no paint to speak of yet).
        vec2 s = subject(vUV);
        float turn = hash1(vUV * uRes) * 6.2831853;
        vec3 wash = vec3(0.0);
        for (int j = 0; j < 12; j++) {
            float fj = float(j), r = 0.09 * sqrt((fj + 0.5) / 12.0), an = turn + fj * 2.3999632;
            wash += textureLod(uLens, s + vec2(cos(an) / aspect, sin(an)) * r, 0.0).rgb;
        }
        fragColor = vec4(mix(uGround, wash / 12.0, uUnder), 0.0);
        return;
    }
    vec4 was = texture(uCanvas, vUV);
    vec2 p = vec2(vUV.x * aspect, vUV.y);
    vec3 paint = was.rgb;
    float thick = was.a;
    float here = textureLod(uCrystal, subject(vUV), 0.0).a;                         // is the crystal painted at this pixel?
    for (int i = 0; i < 9; i++) {
        float cell = uLayer[i].x;
        if (cell <= 0.0) continue;
        float fi = float(i);
        // This brush's cells.
        float ga = fi * 0.83 + 0.4, cg = cos(ga), sg = sin(ga);
        vec2 shift = vec2(fi * 7.31, fi * 3.77);
        vec2 g = vec2(cg * p.x + sg * p.y, -sg * p.x + cg * p.y) / cell + shift;
        vec2 id = floor(g), key = id + fi * 57.0, mid = id + 0.5;
        // When in the turn this cell's stroke is laid: partly by chance, partly by where it is, so an area is worked and then left.
        float phase = fract(hash1(key) * (1.0 - uTint.z) + noise(mid * cell * 1.7 + fi * 13.0) * 2.0 * uTint.z);
        float turnNow = uLayer[i].y + phase, turnWas = uLayer[i].z + phase, turn = floor(turnNow);
        float pace = 1.0 / max(uBrush.x, 0.001);
        float reached = fract(turnNow) * pace;                                      // how far along the stroke the brush is
        float before = floor(turnWas) == turn ? fract(turnWas) * pace : 0.0;        // and where it was a frame ago
        if (before >= 1.0) continue;                                                // this turn's stroke is down already
        vec2 seed = key + vec2(turn * 7.13, turn * 3.91);
        float len = uStroke[i].x, wid = uStroke[i].y;
        float hl = len * cell * 0.5, hw = wid * cell * 0.5;
        // Where the stroke lies: about its cell's middle, back on the canvas.
        vec2 c = mid + (hash2(seed) - 0.5) * 3.0 * max(0.48 - len * 0.5, 0.0);
        vec2 cq = (c - shift) * cell;
        vec2 cw = vec2(cg * cq.x - sg * cq.y, sg * cq.x + cg * cq.y);
        vec2 d = p - cw;
        if (dot(d, d) > (hl + hw) * (hl + hw)) continue;
        vec2 suv = subject(vec2(cw.x / aspect, cw.y));
        float gem = textureLod(uCrystal, suv, 0.0).a;
        float kind = uWhere[i].x;
        bool onGem = gem > 0.3;
        if (kind < -0.5 && onGem) continue;                                         // the broad brushes keep off the crystal
        if (kind > 0.5 && !onGem) continue;                                         // its own brushes keep to it
        // No stroke crosses the crystal's outline: the painter cuts in round it, so it keeps its shape.
        float side = onGem ? smoothstep(0.2, 0.4, here) : 1.0 - smoothstep(0.2, 0.4, here);
        if (side <= 0.0) continue;
        // The picture under the stroke: its colour, and which way its contours run.
        float e = cell * 0.2 / uSubject.z;
        vec2 ex = vec2(e / aspect, 0.0), ey = vec2(0.0, e);
        vec3 c0 = textureLod(uLens, suv, 0.0).rgb;
        vec3 cxa = textureLod(uLens, suv + ex, 0.0).rgb, cxb = textureLod(uLens, suv - ex, 0.0).rgb;
        vec3 cya = textureLod(uLens, suv + ey, 0.0).rgb, cyb = textureLod(uLens, suv - ey, 0.0).rgb;
        if (kind > 1.5 && luma(c0) < uTint.w) continue;                             // the highlight brush: only where the crystal is bright
        vec2 grad = vec2(luma(cxa) - luma(cxb), luma(cya) - luma(cyb));
        // Its direction: the brushwork's slow flow (on the crystal: out from its middle, as a cut stone's faces run), turned along
        // a contour where there is one; round the crystal the strokes circle it.
        float own = step(0.5, kind);                                                // 1: one of the crystal's own brushes
        vec2 away = cw - vec2(uGem.x * aspect, uGem.y);
        float a = noise(cw * uFlowSet.x + vec2(uTime * uFlowSet.z, fi * 1.7)) * 6.2831853 * uFlowSet.y;
        vec2 dir = normalize(mix(vec2(cos(a), sin(a)), normalize(away + 1e-5), own * 0.85) + 1e-5);
        vec2 contour = normalize(vec2(-grad.y, grad.x) + 1e-5);
        dir = normalize(mix(dir, contour * (dot(contour, dir) < 0.0 ? -1.0 : 1.0), smoothstep(0.03, 0.2, length(grad)) * uFlowSet.w) + 1e-5);
        vec2 round = normalize(vec2(-away.y, away.x) + 1e-5);
        dir = normalize(mix(dir, round * (dot(round, dir) < 0.0 ? -1.0 : 1.0), (1.0 - own) * uGem.z * smoothstep(uGem.w, 0.0, length(away))) + 1e-5);
        float ja = (hash1(seed + 9.1) - 0.5) * mix(0.6, 0.25, own), cj = cos(ja), sj = sin(ja);
        dir = vec2(dir.x * cj - dir.y * sj, dir.x * sj + dir.y * cj);
        // The pixel in the stroke: x along it, y across it; a stroke bends a little.
        float x = dot(d, dir), y = dot(d, vec2(-dir.y, dir.x));
        y -= (hash1(seed + 3.7) - 0.5) * 1.2 * hw * (x * x / (hl * hl) - 0.35);
        float t = x / (2.0 * hl) + 0.5;
        if (t <= before || t > reached || t < 0.0 || t > 1.0) continue;             // the brush is not passing here this frame
        float yn = y / hw, lay = hash1(seed + 1.9);
        float clumps = clamp(hw * 2.0 * uRes.y / 3.0, 2.0, uBrush.w);               // bristle clumps across: never finer than the canvas can show
        float bristle = noise(vec2(yn * clumps * 0.5 + lay * 40.0, x / hl * 1.3 + lay * 9.0));
        float dry = pow(t, 1.6) * uBrush.y * mix(1.0, 0.4, own);                    // the brush runs out of paint
        float widthNow = (1.0 - 0.3 * t * t * t) * (0.86 + 0.28 * noise(vec2(x / hw * 0.7, lay * 31.0)));
        float ends = max(abs(x) - (hl - hw), 0.0) / hw;
        float cover = smoothstep(1.0, 0.88, length(vec2(ends, yn)) / widthNow) * smoothstep(dry - 0.12, dry + 0.06, bristle) * side;
        if (cover <= 0.0) continue;
        vec3 col = c0 * 0.5 + (cxa + cxb + cya + cyb) * 0.125;
        if (kind > 1.5) col = mix(c0, vec3(1.0), 0.3);                              // a highlight: the bright spot itself, lifted toward white
        col = max(mix(vec3(luma(col)), col, uTint.x * (1.0 + 0.2 * own)), 0.0);     // the crystal a little richer than what is round it
        col *= 1.0 + (hash1(seed + 6.3) - 0.5) * uTint.y * mix(1.0, 0.4, own);
        col = mix(col, paint, uBrush.z * mix(1.0, 0.5, own) * (1.0 - bristle));                          // old paint dragged along between the bristles
        // How thick: ridges where the bristles went, a lip pushed out to each side, a dab where the brush landed, thinner as it dries.
        float lip = smoothstep(0.5, 0.95, abs(yn) / widthNow);
        float h = uStroke[i].z * ((0.3 + 0.7 * bristle) * (1.0 - 0.55 * dry) * (0.8 + 0.5 * lip) + 0.3 * smoothstep(0.2, 0.0, t));
        paint = mix(paint, col, cover);
        thick = mix(thick, clamp(h, 0.0, 1.0), cover);
    }
    fragColor = vec4(paint, thick);
}
`;

// scene_oil.glsl (Dec 30, 2026): the Oil painting scene, the paint under a low light (shaders/scene_oil.glsl, word for word).
const OIL = HEAD + `
uniform float uTime;
uniform sampler2D uCanvas;     // the painted canvas
uniform vec2 uCanvasPx;        // the step between the heights the slope is read from, in canvas widths and heights
uniform vec4 uView;            // the camera over the canvas: pan x, pan y, zoom
uniform vec3 uLight;           // where the light comes from: x, y across the canvas, z toward the viewer
uniform vec4 uRelief;          // how high the paint stands (picture heights); how strongly the light models it; how dark the valleys
uniform vec4 uGloss;           // the wet shine: strength, tightness, how much more thick paint shines, the light's warmth
uniform vec4 uWeave;           // the canvas: threads per picture height, their depth, shown under paint thinner than this
uniform float uVignette;       // how much the corners darken

float heightAt(vec2 uv) {
    float a = texture(uCanvas, uv).a;
    vec2 q = vec2(uv.x * uRes.x / uRes.y, uv.y) * uWeave.x * 6.2831853;
    return a * uRelief.x + (0.5 + 0.5 * sin(q.x) * sin(q.y)) * uWeave.y * (1.0 - smoothstep(0.0, uWeave.z, a));
}

void main() {
    vec2 uv = (vUV - 0.5) / uView.z + 0.5 + uView.xy;
    vec4 canvas = texture(uCanvas, uv);
    vec2 e = uCanvasPx;
    float h0 = heightAt(uv);
    float hl = heightAt(uv - vec2(e.x, 0.0)), hr = heightAt(uv + vec2(e.x, 0.0));
    float hd = heightAt(uv - vec2(0.0, e.y)), hu = heightAt(uv + vec2(0.0, e.y));
    vec3 n = normalize(vec3((hl - hr) / (2.0 * e.x * uRes.x / uRes.y), (hd - hu) / (2.0 * e.y), 1.0));
    vec3 l = normalize(uLight);
    float shade = clamp(mix(1.0, dot(n, l) / max(l.z, 0.05), uRelief.y), 0.3, 1.8);
    shade *= 1.0 - clamp(((hl + hr + hd + hu) * 0.25 - h0) / max(uRelief.x, 1e-5) * uRelief.z, -0.15, 0.45);
    float shine = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), uGloss.y) * uGloss.x * mix(1.0, 2.0 * smoothstep(0.05, 0.7, canvas.a), uGloss.z);
    vec3 col = canvas.rgb * shade + shine * mix(vec3(1.0), vec3(1.0, 0.93, 0.82), uGloss.w);
    col *= 1.0 - uVignette * smoothstep(0.35, 0.95, length(vUV - 0.5) * 1.25);
    fragColor = vec4(col, 1.0);
}
`;

window.QRTZ_SCENES = { OIL, OIL_PAINT, VIDEO, VIDEO_KEEP, VIDEO_OUT, SUPERNOVA, FUNHOUSE, FIBRE, FIBRE_SPRAY_VERTEX, FIBRE_SPRAY, FIBRE_BACK, CIRCUIT_VERTEX, GARDEN_BACK, GARDEN_VERTEX, GARDEN_POINT, SHARDS_SOLID, SHADOWS, DOODLE_SHAPE, DOODLE_SHAPE_VERTEX, DOODLE_RIBBON_DEPTH, DOODLE_RIBBON, DOODLE_RIBBON_VERTEX, DOODLE, DOOR_RIDE, DOOR_LAND, DOOR_FRONT, DOOR_SKY, DOOR_CARDS, DOOR_PAINT, INK_SIM, INK, PIPES, CRYSTAL_ALONE, DOOR, CITY, VORTEX, TERRAIN, LIQUID, PICTURE_MOVE, DRIP, DRIP_SIM, TOPOGRAPHY, CRYSTAL_ROOM, CRYSTAL_FOOT, TOPO_LAND, TOPO, CYMATICS, NAME, PRISM_SCENE, BALL_BODY, BALL_VERTEX, BALL_FRAGMENT, PARTICLE_SIM, PARTICLE_VERTEX, PARTICLE_FRAGMENT, PARTICLE_OVER, TOUCH, SKIN, LENS, MIX, FLOW, MANDALA, GRID_LEVEL, LEVEL_HOLD, OIL_SLICK, PRISM_RAYS, KALEIDOSCOPE, FLUTED, CUT_GLASS, INFINITY, RIPPLES, ORGANIC, SHARDS, SHARDS_GLASS, SHARDS_FLOAT, CELL_LINES, HANGING, BLUR, FINISH_GLOW, FINISH };
