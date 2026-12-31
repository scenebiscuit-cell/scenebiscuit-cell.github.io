// The QRTZ crystal for the browser: the TouchDesigner shaders (shaders/crystal_gem.glsl,
// crystal_refract.glsl and crystal_shatter.glsl) with only what WebGL 2 needs changed: the
// picture comes in as uPicture, the output size as uRes, the pixel position as vUV, and there
// is one output. Kept as JavaScript strings so the page opens from a plain file too.
//
// Three passes: the picture (a bundled procedural one, or the visitor's image), the gem on a
// clear background, and the gem over the picture, broken into shards when it explodes.

const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUV;
void main() {
    vUV = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// A picture to refract when the visitor hasn't opened one: soft shapes of light in a dark
// room, in the palette's colors, drifting slowly. Dim on purpose, like no_photo.glsl.
const PICTURE = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform vec2 uRes;
uniform float uTime;
uniform float uRich;        // 0 the plain backdrop, 1 the rich one
uniform float uRichLight;   // the rich one's brightness
uniform float uRichDetail;  // how strong its bright threads are
uniform float uRichSpeed;   // how fast it drifts (1: a fold crosses the picture in about a minute)
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

float blob(vec2 p, vec2 c, float r) {
    return smoothstep(r, 0.0, length(p - c));
}
float hash1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash1(i), hash1(i + vec2(1.0, 0.0)), f.x), mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
    return s;
}

vec3 plain(vec2 p, float t) {
    vec3 color = mix(uColor0, uColor1, vUV.y) * 0.35;
    color += uColor2 * 0.9 * blob(p, vec2(sin(t * 1.3) * 0.5, cos(t * 0.9) * 0.3), 0.55);
    color += uColor3 * 0.9 * blob(p, vec2(cos(t * 0.7) * 0.6, sin(t * 1.1) * 0.35), 0.5);
    color += uColor1 * 0.7 * blob(p, vec2(sin(t * 0.5 + 2.0) * 0.7, cos(t * 1.7) * 0.4), 0.4);
    // Fine lines, so the crystal has something to bend.
    float lines = 0.5 + 0.5 * sin(p.x * 40.0 + sin(p.y * 6.0 + t * 3.0) * 2.0);
    color += vec3(0.12) * smoothstep(0.75, 1.0, lines) * (0.5 + 0.5 * sin(p.y * 3.0 + t));
    return color;
}

vec3 rich(vec2 p, float t) {
    // The folds: the picture's own place pushed twice by slow noise, so they curl like silk in water.
    vec2 q = vec2(fbm(p * 1.05 + vec2(0.0, t * 0.60)), fbm(p * 1.05 + vec2(5.2, -t * 0.50)));
    vec2 r = vec2(fbm(p * 1.25 + 3.2 * q + vec2(1.7, 9.2) + t * 0.30), fbm(p * 1.25 + 3.2 * q + vec2(8.3, 2.8) - t * 0.25));
    float f = fbm(p * 1.15 + 3.6 * r);
    // Colour: the first colour deep in the dark, the second in the folds (the cool side), the third where the
    // folds gather (the warm side) and the fourth on their brightest crests.
    vec3 color = mix(uColor0 * 0.60, uColor1 * 0.90, smoothstep(0.28, 0.72, f));
    float warm = smoothstep(0.46, 0.74, r.x);
    color = mix(color, uColor2 * 0.95, warm * 0.9);
    color = mix(color, uColor3, smoothstep(0.60, 0.88, r.x) * smoothstep(0.42, 0.70, f) * 0.65);
    // Light and shade across a fold, so it has a body.
    float body = fbm(p * 1.15 + 3.6 * r + vec2(0.035, 0.035)) - f;
    color *= 0.78 + 9.0 * body;
    // A deep dark between the folds.
    color *= 0.30 + 0.70 * smoothstep(0.20, 0.60, f + 0.25 * r.x);
    // Bright threads along the folds' ridges: cool in the cool folds, warm in the warm ones.
    float ridge = 1.0 - abs(2.0 * fbm(p * 2.3 + 4.5 * r + vec2(3.1, 7.7)) - 1.0);
    float thread = pow(ridge, 9.0) * smoothstep(0.30, 0.70, f);
    color += mix(uColor1 * 1.4 + 0.15, uColor3, warm) * thread * 0.8 * uRichDetail;
    return max(color, 0.0) * uRichLight;
}

void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUV - 0.5) * vec2(aspect, 1.0);
    float t = uTime * 0.05;
    vec3 color = uRich < 0.999 ? plain(p, t) : vec3(0.0);
    if (uRich > 0.001) color = mix(color, rich(p, t * uRichSpeed), uRich);
    float vignette = 1.0 - 0.5 * smoothstep(0.3, 0.9, length(p));
    fragColor = vec4(color * vignette, 1.0);
}`;

// crystal_gem.glsl and crystal_refract.glsl, joined.
const GEM = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform sampler2D uPicture;
uniform vec2 uRes;

uniform float uAngle;
uniform float uTilt;
uniform float uRoll;
uniform float uFacetBase;
uniform float uFacetContrast;
uniform float uGemEdge;
uniform float uGlintGain;
// Real glass (Dec 15, 2026): 0 the first, evenly lit look; 1 glass as it is: no light of its own,
// only what it bends and mirrors.
uniform float uReal;
uniform float uRealDark;     // how bright the room behind the camera is, which the gem also shows (its dark facets), 0 to 1
uniform float uRealLamps;    // brightness of the room's lamps, seen through the gem and mirrored on it (its flashes)
uniform float uRealLampSize; // how small each lamp is (bigger number: smaller, sharper flashes)
uniform float uRealMirror;   // how strongly a facing surface mirrors, 0.04 glass to 0.17 diamond
uniform float uRealReach;    // how far across the picture a mirrored ray reaches
uniform float uRealGlow;     // light the gem returns from the lit room above and behind the camera (a cut stone's brightness)
uniform float uRealStone;    // how strongly the gem's inside mirrors (its own bending strength there): 1.55 glass leaks light out of the back, 2.4 diamond throws it back up
uniform float uSize;
uniform float uIor;
uniform float uRefraction;
uniform float uDispersion;
uniform float uBreathe;
uniform float uSparkle;
uniform float uShapeA;
uniform float uShapeB;
uniform float uMorph;
uniform float uScale;
uniform float uOffsetX;
uniform float uOffsetY;
uniform float uCameraDistance;
uniform float uLens;
uniform float uSamples;
uniform float uToSphere;
uniform float uSphereSize;
uniform float uDiscoRows;
uniform float uDiscoSize;
uniform float uDiscoGrout;
uniform float uDiscoScatter;
uniform float uDiscoTwinkle;
uniform float uDiscoBubble;
uniform float uSlices;
uniform float uSliceGap;

const float PI = 3.14159265;
const float FAR = 1e5;
const vec2 SAMPLE_OFFSETS[4] = vec2[](vec2(-0.375, -0.125), vec2(0.125, -0.375),
                                      vec2(0.375, 0.125), vec2(-0.125, 0.375));

vec2 sampleUV(int which, int samples) {
    return vUV + (samples > 1 ? SAMPLE_OFFSETS[which] : vec2(0.0)) / uRes;
}
const int RING = 8;
// Rings of facets round the gem: crown, girdle and pavilion, and for the Brilliant three more of
// smaller facets between those (stars, upper and lower girdle facets), as a real brilliant is cut.
const int RINGS = 6;
const int NUM_PLANES = 1 + RINGS * RING;
const int MAX_BOUNCES = 4;
const float UNUSED_PLANE = 6.0;

const int SHAPE_BRILLIANT = 0;
const int SHAPE_QUARTZ = 1;
const int SHAPE_OCTAHEDRON = 2;
const int SHAPE_EMERALD = 3;
const int SHAPE_DISCO = 4;

vec3 planeNormals[NUM_PLANES];
float planeDists[NUM_PLANES];

float planeScale = 1.0;
float sphereRadius = 0.0;
float breathe = 0.0;

// Layers: the gem built from sliceCount flat plates that the bass pushes apart, uSliceGap
// gem sizes between neighbours. Only the main gem sets sliceCount.
const int MAX_SLICES = 12;
// Left out of the browser's gem: the Layers shape is crystal_topo.glsl here (scenes.js TOPO), and
// with the plates in, the graphics driver took four times as long to build this shader (12 s
// against 3 s on the test desktop), which froze the page while it opened. true brings them back.
const bool SLICES = false;
const float LAYER_RIM = 0.35;   // how much a layer's rim catches the light
float sliceCount = 0.0;
float sliceLo = -FAR;
float sliceHi = FAR;
vec3 sliceShift = vec3(0.0);

// In the Layers shape each layer is a flat plate: the gem's outline at the layer's middle
// height with straight sides, so the stack steps like a contour model. A flat facet (the
// table) either leaves a layer whole or, above it, leaves nothing.
void planeAt(int i, out vec3 n, out float d) {
    n = planeNormals[i];
    d = planeDists[i] * planeScale;
    if (SLICES && sliceHi < FAR) {
        d -= n.y * 0.5 * (sliceLo + sliceHi);
        float across = length(n.xz);
        if (across < 1e-4) {
            n = vec3(0.0, 1.0, 0.0);
            d = d >= 0.0 ? FAR : -FAR;
        } else {
            n = vec3(n.x, 0.0, n.z) / across;
            d /= across;
        }
    }
}

mat3 rotateX(float a) {
    float c = cos(a), s = sin(a);
    return mat3(1.0, 0.0, 0.0,  0.0, c, s,  0.0, -s, c);
}

mat3 rotateY(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, 0.0, -s,  0.0, 1.0, 0.0,  s, 0.0, c);
}

mat3 rotateZ(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, s, 0.0,  -s, c, 0.0,  0.0, 0.0, 1.0);
}

vec3 ringNormal(float angle, float out_, float up) {
    return normalize(vec3(cos(angle) * out_, up, sin(angle) * out_));
}

void shapePlane(int shape, int ring, int i, out vec3 normal, out float dist) {
    float step45 = 2.0 * PI / float(RING);
    float a = float(i) * step45;
    normal = ringNormal(a, ring == 1 ? 1.0 : 0.7, ring == 0 || ring > 2 ? 0.7 : (ring == 2 ? -0.7 : 0.0));
    dist = UNUSED_PLANE;
    if (ring > 2) {
        // The Brilliant's small facets, each on the ridge between two of the big ones.
        if (shape == SHAPE_BRILLIANT) {
            if (ring == 3) { normal = ringNormal(a, 0.42, 0.91); dist = 0.668; }    // stars, round the table
            if (ring == 4) { normal = ringNormal(a, 0.9, 0.44); dist = 0.85; }      // upper girdle facets
            if (ring == 5) { normal = ringNormal(a, 0.78, -0.626); dist = 0.741; }  // lower girdle facets, long down the pavilion
        }
        return;
    }

    if (shape == SHAPE_BRILLIANT || shape >= SHAPE_DISCO) {
        float offset = (float(i) + 0.5) * step45;
        if (ring == 0) { normal = ringNormal(offset, 0.62, 0.78); dist = 0.74; }
        if (ring == 1) { normal = ringNormal(a, 1.0, 0.04); dist = 0.82; }
        if (ring == 2) { normal = ringNormal(offset, 0.76, -0.65); dist = 0.70; }
    } else if (shape == SHAPE_QUARTZ) {
        if (i < 6) {
            float side = float(i) * PI / 3.0;
            if (ring == 0) { normal = ringNormal(side, 0.625, 0.781); dist = 0.742; }
            if (ring == 1) { normal = ringNormal(side, 1.0, 0.0); dist = 0.5; }
            if (ring == 2) { normal = ringNormal(side, 0.574, -0.819); dist = 0.656; }
        }
    } else if (shape == SHAPE_OCTAHEDRON) {
        if (i < 4 && ring != 1) {
            float side = (float(i) + 0.5) * PI / 2.0;
            normal = ringNormal(side, 0.765, ring == 0 ? 0.644 : -0.644);
            dist = 0.612;
        }
    } else {
        float reach = 0.806;
        if (i % 4 == 0) reach = 0.85;
        if (i % 4 == 2) reach = 0.55;
        if (ring == 0) { normal = ringNormal(a, 0.6, 0.8); dist = 0.6 * reach + 0.12; }
        if (ring == 1) { normal = ringNormal(a, 1.0, 0.0); dist = reach; }
        if (ring == 2) { normal = ringNormal(a, 0.65, -0.76); dist = 0.65 * reach + 0.038; }
    }
}

float tableHeight(int shape) {
    if (shape == SHAPE_BRILLIANT || shape >= SHAPE_DISCO) return 0.42;
    if (shape == SHAPE_EMERALD) return 0.38;
    return UNUSED_PLANE;
}

const float SWELL_GROW = 0.3;

void buildGem(float swell) {
    breathe = swell;
    int shapeA = int(uShapeA + 0.5);
    int shapeB = int(uShapeB + 0.5);
    bool morphing = uMorph > 0.0;

    planeNormals[0] = vec3(0.0, 1.0, 0.0);
    float size = uSize * uScale * (1.0 + SWELL_GROW * max(swell, 0.0));
    planeDists[0] = mix(tableHeight(shapeA), tableHeight(shapeB), uMorph) * size;

    for (int ring = 0; ring < RINGS; ring++) {
        for (int i = 0; i < RING; i++) {
            vec3 normal, normalB;
            float dist, distB;
            shapePlane(shapeA, ring, i, normal, dist);
            if (morphing) {
                shapePlane(shapeB, ring, i, normalB, distB);
                normal = normalize(mix(normal, normalB, uMorph) + vec3(0.0, 1e-4, 0.0));
                dist = mix(dist, distB, uMorph);
            }
            int index = 1 + ring * RING + i;
            planeNormals[index] = normal;
            planeDists[index] = dist * size;
        }
    }
}

bool hitGem(vec3 ro, vec3 rd, out float tEnter, out float tExit, out vec3 normal, out float edgeDist) {
    tEnter = -FAR;
    tExit = FAR;
    float tSecond = -FAR;
    normal = vec3(0.0);
    for (int i = 0; i < NUM_PLANES; i++) {
        vec3 pn;
        float pd;
        planeAt(i, pn, pd);
        float facing = dot(rd, pn);
        float gap = pd - dot(ro, pn);
        if (abs(facing) < 1e-5) {
            if (gap < 0.0) return false;
            continue;
        }
        float t = gap / facing;
        if (facing < 0.0) {
            if (t > tEnter) {
                tSecond = tEnter;
                tEnter = t;
                normal = pn;
            } else if (t > tSecond) {
                tSecond = t;
            }
        } else {
            tExit = min(tExit, t);
        }
    }
    // A slice is also cut by two flat planes across the gem's axis.
    if (SLICES && sliceHi < FAR) {
        for (int j = 0; j < 2; j++) {
            float ny = j == 0 ? 1.0 : -1.0;
            float facing = ny * rd.y;
            float gap = (j == 0 ? sliceHi : -sliceLo) - ny * ro.y;
            if (abs(facing) < 1e-5) {
                if (gap < 0.0) return false;
                continue;
            }
            float t = gap / facing;
            if (facing < 0.0) {
                if (t > tEnter) {
                    tSecond = tEnter;
                    tEnter = t;
                    normal = vec3(0.0, ny, 0.0);
                } else if (t > tSecond) {
                    tSecond = t;
                }
            } else {
                tExit = min(tExit, t);
            }
        }
    }
    if (sphereRadius > 0.0) {
        float along = dot(ro, rd);
        float under = along * along - dot(ro, ro) + sphereRadius * sphereRadius;
        if (under < 0.0) return false;
        float root = sqrt(under);
        if (-along - root > tEnter) {
            tSecond = tEnter;
            tEnter = -along - root;
            normal = (ro + rd * tEnter) / sphereRadius;
        }
        tExit = min(tExit, -along + root);
    }
    edgeDist = tEnter - tSecond;
    return tEnter < tExit && tExit > 0.0;
}

vec3 traceInside(vec3 pos, vec3 dir, float ior) {
    for (int bounce = 0; bounce < MAX_BOUNCES; bounce++) {
        float nearest = FAR;
        vec3 exitNormal = vec3(0.0, 1.0, 0.0);
        for (int i = 0; i < NUM_PLANES; i++) {
            vec3 pn;
            float pd;
            planeAt(i, pn, pd);
            float facing = dot(dir, pn);
            if (facing > 1e-5) {
                float t = (pd - dot(pos, pn)) / facing;
                if (t < nearest) {
                    nearest = t;
                    exitNormal = pn;
                }
            }
        }
        if (SLICES && sliceHi < FAR) {
            for (int j = 0; j < 2; j++) {
                float ny = j == 0 ? 1.0 : -1.0;
                float facing = ny * dir.y;
                if (facing > 1e-5) {
                    float t = ((j == 0 ? sliceHi : -sliceLo) - ny * pos.y) / facing;
                    if (t < nearest) {
                        nearest = t;
                        exitNormal = vec3(0.0, ny, 0.0);
                    }
                }
            }
        }
        if (sphereRadius > 0.0) {
            float along = dot(pos, dir);
            float t = -along + sqrt(max(along * along - dot(pos, pos) + sphereRadius * sphereRadius, 0.0));
            if (t < nearest) {
                nearest = t;
                exitNormal = normalize(pos + dir * t);
            }
        }
        pos += dir * nearest;
        vec3 outside = refract(dir, -exitNormal, ior);
        if (dot(outside, outside) > 0.0) {
            return outside;
        }
        dir = reflect(dir, exitNormal);
    }
    return dir;
}

// The room's lamps, as seen along a direction (the camera's space): small lights above and behind
// the camera, and two above the picture. A ray that ends on one is a flash.
float lamps(vec3 d) {
    float nearest = max(max(max(dot(d, normalize(vec3(-0.45, 0.6, -0.66))), dot(d, normalize(vec3(0.62, 0.35, -0.7)))),
                            max(dot(d, normalize(vec3(0.1, 0.92, -0.38))), dot(d, normalize(vec3(-0.25, 0.75, 0.6))))),
                        max(dot(d, normalize(vec3(0.75, 0.5, 0.42))), dot(d, normalize(vec3(-0.8, 0.1, -0.59)))));
    return pow(max(nearest, 0.0), max(uRealLampSize, 1.0));
}
// What a ray sees once it has left the gem (the camera's space): ahead of the camera, the picture;
// behind it, the dark room; and the lamps wherever they are.
float roomChannel(vec2 uv, vec3 dir, float reach, float aspect, int channel) {
    vec4 c = texture(uPicture, uv + dir.xy * reach * vec2(1.0 / aspect, 1.0));
    float v = channel == 0 ? c.r : (channel == 1 ? c.g : c.b);
    // Behind the camera the room is lit from above, and dark straight back, where the viewer
    // stands: a cut stone throws that light back, so it is bright with dark facets among the
    // bright ones, and never a dark bowl. The light takes some of the picture's colour.
    float back = smoothstep(0.25, -0.35, dir.z);
    float studio = back * (0.3 + 0.7 * smoothstep(-0.5, 0.7, dir.y)) * smoothstep(0.99, 0.84, -dir.z);
    return v * mix(1.0, uRealDark, back) + studio * uRealGlow * (0.55 + 0.9 * v) + lamps(dir) * uRealLamps;
}
// One colour of the light that came through the gem along outDir.
float throughChannel(vec2 uv, vec3 outDir, float strength, float aspect, int channel) {
    vec4 c = texture(uPicture, uv + outDir.xy * strength * vec2(1.0 / aspect, 1.0));
    float plain = channel == 0 ? c.r : (channel == 1 ? c.g : c.b);
    return mix(plain, roomChannel(uv, outDir, strength, aspect, channel), uReal);
}
// The light through the gem. One ray is followed through the facets; red is then turned a little
// less than it and blue a little more, by how far the gem turned the ray at all. So a facet's
// edges stay clean (no red and blue stripes along them) and the colour shows the way it does in a
// cut stone: a whole facet flashing warm or cool as it catches the edge of a lamp.
vec3 throughGem(vec2 uv, vec3 pos, vec3 rd, vec3 normal, mat3 toView, float spread, float aspect) {
    float stone = mix(uIor, max(uRealStone, uIor), uReal);
    vec3 outDir = toView * traceInside(pos, refract(rd, normal, 1.0 / stone), stone);
    vec3 turned = (outDir - toView * rd) * spread / max(uIor - 1.0, 0.1);
    float strength = uRefraction * (1.0 + 4.0 * breathe);
    return vec3(throughChannel(uv, normalize(outDir - turned), strength, aspect, 0),
                throughChannel(uv, outDir, strength, aspect, 1),
                throughChannel(uv, normalize(outDir + turned), strength, aspect, 2));
}

// Finds the nearest layer a ray meets and leaves sliceLo, sliceHi and sliceShift set to it.
// The slices share the gem's height evenly, from its point to its table, and each is moved
// along the axis away from the middle one.
bool pickSlice(vec3 ro, vec3 rd) {
    float n = clamp(floor(sliceCount + 0.5), 2.0, float(MAX_SLICES));
    float size = uSize * uScale * (1.0 + SWELL_GROW * max(breathe, 0.0));
    float top = min(planeDists[0], size);
    float bottom = -1.1 * size;
    float height = (top - bottom) / n;
    float best = FAR;
    float bestK = -1.0;
    float tEnter, tExit, edgeDist;
    vec3 normal;
    for (int k = 0; k < MAX_SLICES; k++) {
        float fk = float(k);
        if (fk >= n) break;
        sliceLo = bottom + fk * height;
        sliceHi = sliceLo + height;
        vec3 shift = vec3(0.0, (fk - 0.5 * (n - 1.0)) * uSliceGap * size, 0.0);
        if (hitGem(ro - shift, rd, tEnter, tExit, normal, edgeDist) && tEnter < best) {
            best = tEnter;
            bestK = fk;
        }
    }
    if (bestK < 0.0) return false;
    sliceLo = bottom + bestK * height;
    sliceHi = sliceLo + height;
    sliceShift = vec3(0.0, (bestK - 0.5 * (n - 1.0)) * uSliceGap * size, 0.0);
    return true;
}

vec4 shadeGem(vec2 uv, vec3 ro, vec3 rd, mat3 toView, float aspect, out float hitDist) {
    float tEnter, tExit, edgeDist;
    vec3 normal;
    hitDist = FAR;
    if (SLICES && sliceCount >= 2.0) {
        if (!pickSlice(ro, rd)) return vec4(0.0);
        ro -= sliceShift;
    }
    if (!hitGem(ro, rd, tEnter, tExit, normal, edgeDist)) {
        return vec4(0.0);
    }
    hitDist = tEnter;
    vec3 pos = ro + rd * tEnter;

    float spread = uDispersion * (1.0 + 2.0 * uSparkle);
    vec3 color = throughGem(uv, pos, rd, normal, toView, spread, aspect);

    vec3 viewNormal = toView * normal;
    vec3 lightDir = normalize(vec3(0.35, 0.6, -0.7));
    // The first look: every facet lit by a lamp of its own, plus a grey sheen at glancing angles.
    float fresnel = pow(1.0 - max(dot(-rd, normal), 0.0), 3.0);
    vec3 lit = color * (uFacetBase + uFacetContrast * max(dot(viewNormal, lightDir), 0.0)) + vec3(0.35) * fresnel;
    {
        // Real glass (no branch on uReal: the graphics driver builds this faster without one): what came through it, and over that the room mirrored in its surface, more the
        // more glancing the view (Fresnel's law), each colour bent a little differently there too.
        float facing = max(dot(-rd, normal), 0.0);
        float mirror = uRealMirror + (1.0 - uRealMirror) * pow(1.0 - facing, 5.0);
        vec3 bounce = reflect(toView * rd, viewNormal);
        vec3 mirrored = vec3(roomChannel(uv, bounce, uRealReach, aspect, 0), roomChannel(uv, bounce, uRealReach, aspect, 1), roomChannel(uv, bounce, uRealReach, aspect, 2));
        color = mix(lit, mix(color, mirrored, mirror), uReal);
    }

    float edgeGlint = 1.0 - smoothstep(0.0, 0.016, edgeDist);
    float facetGlint = pow(max(dot(viewNormal, normalize(lightDir + vec3(0.0, 0.0, -1.0))), 0.0), 30.0);
    color += vec3(0.9, 0.95, 1.0) * (edgeGlint * uGemEdge * (1.0 + uGlintGain * uSparkle) + facetGlint * (0.2 + uGlintGain * uSparkle));

    if (SLICES && sliceCount >= 2.0) color += vec3(0.9, 0.95, 1.0) * LAYER_RIM * (1.0 - smoothstep(0.0, 0.012, edgeDist));

    float margin = tExit - tEnter;
    float cover = smoothstep(0.0, max(fwidth(margin), 1e-4) * 1.5, margin);
    return vec4(color * cover, cover);
}

// ---- The disco ball (crystal_refract.glsl) ----

float tileHash(vec2 id) {
    return fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 imageAt(vec2 uv) {
    return texture(uPicture, 1.0 - abs(1.0 - mod(uv, 2.0))).rgb;
}

float lumps(vec3 n) {
    return sin(n.x * 6.0) * sin(n.y * 6.0 + 1.0) * sin(n.z * 6.0 + 2.0);
}

vec3 lumpLean(vec3 n) {
    const vec2 e = vec2(0.05, 0.0);
    return vec3(lumps(n + e.xyy) - lumps(n - e.xyy), lumps(n + e.yxy) - lumps(n - e.yxy),
                lumps(n + e.yyx) - lumps(n - e.yyx)) / (2.0 * e.x);
}

vec4 shadeDisco(vec2 uv, vec3 ro, vec3 rd, mat3 toView, float aspect, out float hitDist) {
    float radius = uSize * uScale * mix(uDiscoSize, uSphereSize, uToSphere) * (1.0 + breathe);
    hitDist = FAR;

    float along = dot(ro, rd);
    float nearest = sqrt(max(dot(ro, ro) - along * along, 0.0));
    float bubble = sin(PI * uToSphere) * uDiscoBubble;
    float cover;
    float t;
    if (bubble > 0.0) {
        float reach = radius * (1.0 + bubble);
        if (nearest >= reach) return vec4(0.0);
        float root = sqrt(reach * reach - nearest * nearest);
        t = -along - root;
        float tEnd = -along + root;
        float closest = 1e9;
        float closestT = t;
        cover = 0.0;
        for (int i = 0; i < 20; i++) {
            if (t >= tEnd) break;
            vec3 at = ro + rd * t;
            float fromMiddle = length(at);
            float d = fromMiddle - radius * (1.0 + bubble * lumps(at / fromMiddle));
            if (d < 0.001) {
                cover = 1.0;
                closestT = t;
                break;
            }
            if (d < closest) {
                closest = d;
                closestT = t;
            }
            t += d * 0.6;
        }
        t = closestT;
        if (cover == 0.0) cover = 1.0 - closest * uLens * uRes.y / t;
        if (cover <= 0.0) return vec4(0.0);
    } else {
        cover = clamp((radius - nearest) / max(fwidth(nearest), 1e-4) + 0.5, 0.0, 1.0);
        if (cover <= 0.0) return vec4(0.0);
        t = -along - sqrt(max(radius * radius - nearest * nearest, 0.0));
    }
    hitDist = t;
    vec3 round_ = normalize(ro + rd * t);
    vec3 lean = bubble > 0.0 ? lumpLean(round_) * bubble : vec3(0.0);

    float up = (asin(clamp(round_.y, -1.0, 1.0)) + PI * 0.5) / PI * uDiscoRows;
    float row = floor(up);
    float latitude = (row + 0.5) / uDiscoRows * PI - PI * 0.5;
    float inRow = max(floor(2.0 * uDiscoRows * cos(latitude)), 1.0);
    float around = (atan(round_.z, round_.x) + PI) / (2.0 * PI) * inRow;
    float column = floor(around);
    vec2 id = vec2(row, column);

    float longitude = (column + 0.5) / inRow * 2.0 * PI - PI;
    vec3 facing = vec3(cos(latitude) * cos(longitude), sin(latitude), cos(latitude) * sin(longitude));
    vec3 uneven = vec3(tileHash(id), tileHash(id + 3.7), tileHash(id + 7.1)) - 0.5;
    vec3 normal = normalize(facing + uneven * uDiscoScatter - lean);

    vec3 bounced = toView * reflect(rd, normal);
    vec2 offset = bounced.xy * uRefraction * vec2(1.0 / aspect, 1.0);
    float spread = uDispersion * (1.0 + 2.0 * uSparkle);
    vec3 color = vec3(imageAt(uv + offset * (1.0 - spread)).r,
                      imageAt(uv + offset).g,
                      imageAt(uv + offset * (1.0 + spread)).b);

    vec3 lightDir = normalize(vec3(0.35, 0.6, -0.7));
    vec3 viewNormal = toView * normal;
    color = (color + vec3(0.12)) * (uFacetBase + uFacetContrast * max(dot(toView * round_, lightDir), 0.0));
    color *= 0.8 + 0.5 * tileHash(id + 11.3);

    float flash = pow(max(dot(viewNormal, normalize(lightDir + vec3(0.0, 0.0, -1.0))), 0.0), 60.0);
    float twinkle = step(0.93, tileHash(id + floor(uAngle * 10.0)));
    color += vec3(0.95, 0.97, 1.0) * (flash * uGlintGain + twinkle * uSparkle * uDiscoTwinkle);

    vec2 inTile = vec2(fract(up), fract(around));
    float toEdge = min(min(inTile.x, 1.0 - inTile.x), min(inTile.y, 1.0 - inTile.y));
    color *= mix(0.12, 1.0, smoothstep(0.0, uDiscoGrout, toEdge));

    float wait = tileHash(id + 5.5) * 0.6;
    float melted = smoothstep(wait, wait + 0.4, uToSphere);
    if (melted > 0.0) {
        vec3 smooth_ = normalize(round_ - lean);
        vec3 bent = toView * refract(rd, smooth_, 1.0 / uIor);
        vec3 clear = imageAt(uv + bent.xy * uRefraction * vec2(1.0 / aspect, 1.0))
            * (uFacetBase + uFacetContrast * max(dot(toView * smooth_, lightDir), 0.0));
        color = mix(color, clear, melted);
    }

    float fresnel = pow(1.0 - max(dot(-rd, round_), 0.0), 3.0);
    color += vec3(0.2) * fresnel;
    return vec4(color * cover, cover);
}

vec4 drawGem(vec2 uv, float aspect, vec3 from, mat3 toGem, mat3 toView, out float gemDist) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0) - vec2(uOffsetX, uOffsetY);
    vec3 rd = toGem * normalize(vec3(p, uLens));
    vec4 result;
    if (int(uShapeA + 0.5) == SHAPE_DISCO) {
        result = shadeDisco(uv, from, rd, toView, aspect, gemDist);
        if (uToSphere > 0.0) {
            sphereRadius = uSize * uScale * uSphereSize;
            float sphereDist;
            result = mix(result, shadeGem(uv, from, rd, toView, aspect, sphereDist), smoothstep(0.85, 1.0, uToSphere));
            gemDist = min(gemDist, sphereDist);
        }
    } else {
        if (uToSphere > 0.0) {
            sphereRadius = uSize * uScale * mix(1.2, uSphereSize, uToSphere);
        }
        result = shadeGem(uv, from, rd, toView, aspect, gemDist);
    }
    return result;
}

void main() {
    float aspect = uRes.x / uRes.y;
    // Most of the picture is nowhere near the crystal: a ray that passes outside a ball round it
    // stops here, before any facet is worked out. (No whole crystal reaches past 1.3 of its size;
    // the gem cut into spread plates can, so it is left out.)
    if (uSlices < 1.5) {
        vec3 toward = normalize(vec3((vUV - 0.5) * vec2(aspect, 1.0) - vec2(uOffsetX, uOffsetY), uLens));
        float reach = 1.3 * uSize * uScale * (1.0 + SWELL_GROW * max(uBreathe, 0.0)) + 0.01;
        if (uCameraDistance * uCameraDistance * (1.0 - toward.z * toward.z) > reach * reach) { fragColor = vec4(0.0); return; }
    }
    buildGem(uBreathe);
    sliceCount = uSlices;
    mat3 toGem = rotateY(-uAngle) * rotateX(uTilt) * rotateZ(uRoll);
    vec3 from = toGem * vec3(0.0, 0.0, -uCameraDistance);
    mat3 toView = transpose(toGem);

    int samples = clamp(int(uSamples + 0.5), 1, 4);
    vec4 result = vec4(0.0);
    for (int s = 0; s < 4; s++) {
        if (s >= samples) break;
        float sampleDist;
        result += drawGem(sampleUV(s, samples), aspect, from, toGem, toView, sampleDist);
    }
    fragColor = result / float(samples);
}`;

// crystal_shatter.glsl.
const SHATTER = `#version 300 es
precision highp float;
// PIECE_VERTEX and PIECE (Dec 28, 2026): each piece drawn as a rectangle of its own, over the picture BASE draws; see the
// end of this shader. The vertex shader works a piece out once and hands it to the pixels of its rectangle.
#ifdef PIECE_VERTEX
flat out vec4 vShardA;       // the piece: its seed (x, y) and its two chances
flat out vec4 vShardB;       // how far it has gone (x, y), its depth, its nearness
flat out vec4 vShardC;       // its size, how far out it is (0 to 1), whether it keeps its neighbours
flat out vec2 vShardCell;    // which piece it is
#else
#ifdef PIECE
flat in vec4 vShardA;
flat in vec4 vShardB;
flat in vec4 vShardC;
flat in vec2 vShardCell;
#else
in vec2 vUV;
#endif
out vec4 fragColor;
#endif
uniform sampler2D uGem;
uniform sampler2D uPicture;
uniform vec2 uRes;

uniform float uExplode;
#ifdef SHARD_TABLE
uniform highp sampler2D uShardTable;   // the table of the pieces: each one's place and size this frame (17 by 17)
#endif
uniform float uGemShrink;
uniform float uShardSpread;
uniform float uShardSize;
uniform float uShardGrow;
uniform float uShardSpin;
uniform float uShardTurn;
uniform float uShardSpinMax;
uniform float uShardPulse;
uniform float uShardPulseSize;
// The pieces as chips of glass (Dec 15, 2026): each its own size and distance, leaning and tumbling.
uniform float uShardDepth;   // how much the pieces differ in size, 0 (all alike) to 1: the near ones big, the far ones small
uniform float uShardLean;    // how far a piece's face leans from the screen as it tumbles
uniform float uShardFlash;   // brightness of the flash when a piece's face catches a lamp
uniform float uShardClear;   // how much of the picture behind shows through a piece, bent by its lean
uniform float uShardBend;    // how far a leaning piece bends the picture behind it, in picture heights
uniform float uShardSplit;   // how far a piece parts the colours of what shows through it, as cut glass does (0: not, as before)
uniform float uShardBevel;   // width of a piece's cut edge, which is bright toward the light and dark away from it
// No two drops alike (D45): each drop cuts the crystal afresh and sends the pieces its own way.
uniform vec2 uShardSeed;     // this drop's own cut: moves every piece's place and chance
uniform float uShardWay;     // where the pieces go: 0 burst, 1 spiral arms, 2 slices that slide apart, 3 a ring, 4 a slow fall
uniform float uCloudTurn;    // how far the whole cloud of pieces has turned, radians
uniform float uShardClock;   // bars since the drop
uniform float uShardWind;    // spiral: how far the arms are wound, radians
uniform float uShardSlide;   // slices: how far neighbouring slices slide apart, in picture heights
uniform float uShardRing;    // ring: its radius, in picture heights
uniform float uShardFall;    // fall: how far the pieces sink in a bar, in picture heights
// Dec 28, 2026 (the owner: "the break/drop and pieces spinning needs to be refined for every scene", "for the crystal"):
uniform vec4 uShardLife;     // x how far apart in time the pieces leave and come home (0: all at once); y how far each floats on a slow path of its own while they hang, in picture heights; z how much further out they drift in a bar; w how far a kick pushes them out
uniform vec3 uShardTumble;   // x how much a piece turns over in depth as it hangs (0: it only spins flat, like a card, as before); y the most times over for one turn of the cloud; z how bright the cuts light up at the moment of breaking and of coming together
uniform float uBackgroundDim;
uniform float uShadow;
uniform float uWhiteKnee;
uniform float uWhiteMax;

const float GEM_REACH = 0.62;
const float GEM_RADIUS = 0.42;
const int HALO_TAPS = 24;
const float HALO_RADIUS = 0.035;

float aspect;

// Two chances, 0 to 1, for a place. Whole-number arithmetic on the place's own bits (Dec 28, 2026): it comes out the same on every
// graphics chip, and the same for a piece's corners as for its pixels. The usual sine of a large number does not, quite, and
// since the pieces are drawn as rectangles a piece's corners and its pixels must agree about where it is and how it turns.
vec2 hash2(vec2 p) {
    uvec2 v = floatBitsToUint(p);
    v = v * 1664525u + 1013904223u;
    v.x += v.y * 1664525u; v.y += v.x * 1664525u;
    v ^= v >> 16u;
    v.x += v.y * 1664525u; v.y += v.x * 1664525u;
    v ^= v >> 16u;
    return vec2(v >> 8u) / 16777216.0;
}

vec2 toUV(vec2 p) {
    return p / vec2(aspect, 1.0) + 0.5;
}

vec2 seedOf(vec2 cell) {
    return (cell + 0.2 + 0.6 * hash2(cell + uShardSeed)) * uShardSize;
}

vec2 nearestCell(vec2 q, out float edgeGap) {
    vec2 base = floor(q / uShardSize);
    vec2 best = base;
    float first = 1e9, second = 1e9;
    for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
            vec2 cell = base + vec2(float(x), float(y));
            float d = length(q - seedOf(cell));
            if (d < first) {
                second = first;
                first = d;
                best = cell;
            } else if (d < second) {
                second = d;
            }
        }
    }
    edgeGap = second - first;
    return best;
}

// How far from the middle the crystal is cut into pieces, in the pieces' own measure: the cut
// was made for a gem in the middle of the picture, and the loop below looks at 8 cells each way.
float cutReach() {
    return min(GEM_REACH / uGemShrink, 8.2 * uShardSize);
}

// One piece just now: where it has gone and how big it is. (A function of its own since Dec 28, 2026, so that the table of
// the pieces and the picture's own loop work it out the same way.)
struct Shard { vec2 seed; vec2 random; vec2 away; float depth; float near; float scale; float e; float solid; bool there; };
Shard shardOf(vec2 cell, float cutR, int way, vec2 sliceAlong, vec2 sliceAcross, float pulse) {
    Shard sh; sh.there = false; sh.seed = vec2(0.0); sh.random = vec2(0.0); sh.away = vec2(0.0); sh.depth = 0.0; sh.near = 1.0; sh.scale = 1.0; sh.e = 0.0; sh.solid = 0.0;
    vec2 seed = seedOf(cell);
    if (dot(seed, seed) > cutR * cutR) return sh;
    vec2 random = hash2(cell + 17.0 + uShardSeed);

    // Each piece has its own distance: the near ones are bigger and fly further out.
    float depth = fract(random.x * 91.7 + random.y * 13.3);
    float near = mix(1.0 - 0.55 * uShardDepth, 1.0 + 0.9 * uShardDepth, depth * depth);
    float fill = length(vec2(aspect * 0.5, 0.5)) / GEM_RADIUS * uShardSpread;
    vec2 target = seed * fill * (0.75 + 0.5 * random.x) * mix(1.0, near, 0.5);     // burst: all over the picture
    float fromMiddle = clamp(length(seed) * uGemShrink / GEM_RADIUS, 0.0, 1.3);
    float around = length(seed) > 1e-4 ? atan(seed.y, seed.x) : random.x * 6.28318;
    // Each piece has its own moment: the outside of the crystal goes first and its heart last, and they come home the
    // other way round. solid: 1 where neighbours stay together (the slices), so they move as one.
    float lag = uShardLife.x * (0.55 * random.x + 0.45 * (1.0 - fromMiddle / 1.3)), solid = 0.0;
    if (way == 1) {
        // Spiral: the pieces gather into three arms, wound round the middle.
        float arm = floor(around / 2.0944 + 0.5) * 2.0944;
        float at = mix(around, arm, 0.55) + uShardWind * fromMiddle;
        target = vec2(cos(at), sin(at)) * (0.07 + 0.55 * pow(fromMiddle, 0.9)) * (0.85 + 0.3 * random.x);
    } else if (way == 2) {
        // Slices: the crystal is cut into slabs that slide apart, every other one the other way.
        float band = 2.4 * uShardSize, row = floor(dot(seed, sliceAcross) / band + 0.5);
        float side = mod(row, 2.0) * 2.0 - 1.0, rowChance = hash2(vec2(row, 5.0) + uShardSeed).x;
        solid = 1.0; lag = uShardLife.x * rowChance;
        // Each slab stays whole, at the crystal's own size (a piece keeps its neighbours).
        target = seed * uGemShrink + sliceAcross * row * band * 0.3
               + sliceAlong * side * uShardSlide * (0.6 + 0.8 * rowChance)
                 * (1.0 + 8.0 * uShardLife.y * sin(6.28318 * uShardClock * (0.2 + 0.2 * rowChance)));      // the slabs keep sliding, to and fro
    } else if (way == 3) {
        // Ring: the pieces fly out to a ring and leave the middle clear.
        target = vec2(cos(around), sin(around)) * (uShardRing * (0.85 + 0.3 * random.x) + 0.1 * fromMiddle);
    } else if (way == 4) {
        // Fall: the pieces spread across the picture and sink slowly, coming round again from the top.
        float sink = fract(0.5 + 0.45 * seed.y * uGemShrink / GEM_RADIUS - uShardClock * uShardFall * (0.6 + 0.8 * random.y));
        target = vec2(mix(seed.x * uGemShrink / GEM_RADIUS, random.x * 2.0 - 1.0, 0.6) * 0.5 * aspect, (sink - 0.5) * 1.5);
    }
    float e = clamp((uExplode - lag) / max(1.0 - lag, 1e-3), 0.0, 1.0);
    // While they hang they keep drifting out a little, a kick pushes them out, and each floats on a slow path of its own.
    float loose = 1.0 - solid;
    vec2 away = (target - seed) * e * (1.0 + loose * (uShardLife.z * min(uShardClock, 8.0) + uShardLife.w * pulse * (0.6 + 0.8 * random.y)));
    away += loose * e * uShardLife.y * near * vec2(sin(6.28318 * (uShardClock * (0.30 + 0.35 * random.y) + random.x)), cos(6.28318 * (uShardClock * (0.25 + 0.30 * random.x) + random.y)));
    float scale = (1.0 + (uShardGrow * near - 1.0) * e)
        * (1.0 + uShardPulseSize * pulse * (0.6 + 0.8 * random.y));
    sh.there = true; sh.seed = seed; sh.random = random; sh.away = away; sh.depth = depth; sh.near = near; sh.scale = scale; sh.e = e; sh.solid = solid;
    return sh;
}

#ifndef PIECE_VERTEX
// What one piece shows at this place: its glass, with its light and its cut edge. (-1 in every part: the piece is not here.)
// screen: the place in the picture, in picture heights from its middle; p: the same in the turned cut's measure.
// (A function of its own since Dec 28, 2026, so the loop below and the piece drawn as a rectangle show the same thing.)
vec4 pieceAt(Shard sh, vec2 cell, vec2 screen, vec2 p) {
    vec2 seed = sh.seed, random = sh.random, away = sh.away; float depth = sh.depth, near = sh.near, scale = sh.scale, e = sh.e;
    vec2 local = (p - seed - away) / scale;
    // No piece reaches further from its seed than 1.132 of its size (a seed lies 0.2 to 0.8 of the way across its square, and
    // its farthest corner is the middle of four squares): beyond 1.15 there is nothing of it. (It was 1.73, three times the area.)
    if (dot(local, local) > uShardSize * uShardSize * 1.3225) {
        return vec4(-1.0);
    }
    float turns = (1.0 + floor(fract(random.x * 37.0) * uShardSpinMax))
        * (fract(random.y * 53.0) > 0.5 ? 1.0 : -1.0);
    float spin = (random.y - 0.5) * 6.28318 * uShardSpin * e + turns * uShardTurn;
    float c = cos(-spin), s = sin(-spin);
    // A piece of glass turns over as it hangs, not only round like a card: about a line of its own across its
    // face, so it narrows to its edge and opens again (whole turns by the time it is home).
    float flips = (1.0 + floor(fract(random.y * 71.0) * max(uShardTumble.y, 1.0))) * (fract(random.x * 29.0) > 0.5 ? 1.0 : -1.0);
    float over = flips * uShardTurn + (random.x - 0.5) * 6.28318 * e;
    float narrow = mix(1.0, max(abs(cos(over)), 0.14), uShardTumble.x * e * (1.0 - sh.solid));
    float hinge = random.y * 3.14159; vec2 along = vec2(cos(hinge), sin(hinge)), across = vec2(-along.y, along.x);
    vec2 own = vec2(c * local.x - s * local.y, s * local.x + c * local.y);
    own = along * dot(own, along) + across * (dot(own, across) / narrow);
    vec2 q = own + seed;

    float edgeGap;
    if (nearestCell(q, edgeGap) != cell) {
        return vec4(-1.0);
    }
    vec4 color = texture(uGem, toUV(seed * uGemShrink + (q - seed) * mix(uGemShrink, uShardGrow, e)));
    if (color.a < 0.02) {
        return vec4(-1.0);
    }
    // A chip of glass, not a cut-out: its face leans, a different way for each piece, and
    // turns as it tumbles. It lets the picture behind through, bent by the lean; it flashes
    // when the face catches one of the room's lamps; and its cut edge is bright on the
    // side toward the light and dark on the other, so it has thickness.
    float tumble = random.x * 6.28318 + spin * 0.7 + turns * uShardTurn * 0.5;
    // Its face leans the way it has turned over (the line it turns about, brought round to the screen), so the light it catches goes with the turn.
    float turnedBy = spin + uCloudTurn; vec2 lift = vec2(cos(turnedBy) * across.x - sin(turnedBy) * across.y, sin(turnedBy) * across.x + cos(turnedBy) * across.y);
    vec2 leanTo = mix(vec2(cos(tumble), sin(tumble)), lift * sin(over) * 1.6, uShardTumble.x * (1.0 - sh.solid));
    vec3 face = normalize(vec3(leanTo * uShardLean * e, -1.0));
    // (Dec 29, 2026) What shows through a piece is bent a little further for the red than for the blue, so its colours part as through cut glass.
    vec2 bendBy = face.xy * uShardBend / vec2(aspect, 1.0);
    vec3 behind = uShardSplit > 0.0
        ? vec3(texture(uPicture, toUV(screen) + bendBy * (1.0 + uShardSplit)).r, texture(uPicture, toUV(screen) + bendBy).g, texture(uPicture, toUV(screen) + bendBy * (1.0 - uShardSplit)).b)
        : texture(uPicture, toUV(screen) + bendBy).rgb;
    color.rgb = mix(color.rgb, behind * color.a, uShardClear * e);
    vec3 mirrored = reflect(vec3(0.0, 0.0, 1.0), face);
    float lamp = max(dot(mirrored, normalize(vec3(-0.45, 0.6, -0.66))), dot(mirrored, normalize(vec3(0.62, 0.35, -0.7))));
    color.rgb += vec3(0.95, 0.97, 1.0) * pow(max(lamp, 0.0), 24.0) * uShardFlash * e * color.a;
    color.rgb *= mix(1.0, mix(0.6, 1.0, depth), uShardDepth * e);
    float gapX, gapY;
    nearestCell(q + vec2(0.004, 0.0), gapX);
    nearestCell(q + vec2(0.0, 0.004), gapY);
    vec2 inward = normalize(vec2(gapX, gapY) - edgeGap + 1e-6);
    float turnBack = spin + uCloudTurn, tc = cos(turnBack), ts = sin(turnBack);
    vec2 outward = -vec2(tc * inward.x - ts * inward.y, ts * inward.x + tc * inward.y);
    float bevel = (1.0 - smoothstep(0.0, max(uShardBevel, 1e-4), edgeGap)) * e;
    float toLight = 0.5 + 0.5 * dot(outward, normalize(vec2(-0.5, 0.6)));
    color.rgb = mix(color.rgb, mix(color.rgb * 0.2, vec3(0.9, 0.95, 1.0) * color.a, toLight * toLight), bevel);
    // The cuts light up at the moment of breaking, all over the crystal at once, and again as it comes together.
    color.rgb += vec3(0.9, 0.96, 1.0) * color.a * uShardTumble.z * (1.0 - smoothstep(0.0, max(uShardBevel, 1e-4) * 1.6, edgeGap))
               * smoothstep(0.0, 0.06, uExplode) * (1.0 - smoothstep(0.25, 0.7, uExplode));
    float pixel = 1.0 / (uRes.y * mix(uGemShrink, 1.0, uExplode) * scale * mix(1.0, narrow, 0.7));
    return color * mix(1.0, smoothstep(0.0, pixel * 3.0, edgeGap), smoothstep(0.0, 0.1, uExplode));
}

// The crystal's brightness above uWhiteKnee rolls off instead of clipping.
vec4 kneed(vec4 gem) {
    if (gem.a > 0.001 && uWhiteMax > uWhiteKnee) {
        vec3 c = gem.rgb / gem.a;
        float peak = max(max(c.r, c.g), c.b);
        if (peak > uWhiteKnee) {
            float room = uWhiteMax - uWhiteKnee;
            float rolled = uWhiteKnee + room * (1.0 - exp(-(peak - uWhiteKnee) / room));
            gem.rgb = c * (rolled / peak) * gem.a;
        }
    }
    return gem;
}

#ifndef PIECE
#ifndef BASE
vec4 shatteredGem(vec2 screen) {
    vec2 cut = screen / mix(uGemShrink, 1.0, uExplode);
    float cutR = cutReach();
    float cloudC = cos(uCloudTurn), cloudS = sin(uCloudTurn);
    int way = int(uShardWay + 0.5);
    float sliceTurn = 6.28318 * hash2(uShardSeed + 3.0).x;
    vec2 sliceAlong = vec2(cos(sliceTurn), sin(sliceTurn)), sliceAcross = vec2(-sliceAlong.y, sliceAlong.x);
    vec2 p = vec2(cloudC * cut.x + cloudS * cut.y, cloudC * cut.y - cloudS * cut.x);
    float pulse = uShardPulse * uExplode;

    int reach = int(ceil(GEM_REACH / uGemShrink / uShardSize));
    for (int j = -8; j <= 8; j++) {
        if (j < -reach || j > reach) continue;
        for (int i = -8; i <= 8; i++) {
            if (i < -reach || i > reach) continue;
            vec2 cell = vec2(float(i), float(j));
#ifdef SHARD_TABLE
            // The table of the pieces (17 by 17, drawn once a frame: each one's place and size) says at once that this piece is
            // nowhere near this pixel. Without it every pixel worked out every piece: most of a frame on a laptop chip during a drop.
            vec4 quick = texelFetch(uShardTable, ivec2(i + 8, j + 8), 0);
            vec2 rough = (p - quick.xy) / max(quick.z, 1e-4);
            if (quick.w < 0.5 || dot(rough, rough) > uShardSize * uShardSize * 1.45) continue;
#endif
            Shard sh = shardOf(cell, cutR, way, sliceAlong, sliceAcross, pulse);
            if (!sh.there) continue;
            vec4 found = pieceAt(sh, cell, screen, p);
            if (found.a >= 0.0) return found;
        }
    }
    return vec4(0.0);
}
#endif

vec4 gemAt(vec2 p, out float halo) {
    vec2 uv = toUV(p);
    // WHOLE: the pass for a crystal that is not breaking (Dec 28, 2026). The shards' arithmetic used to run for every
    // pixel of every frame, breaking or not (on a laptop chip most of a frame's time); built with WHOLE, it is left out.
#ifdef WHOLE
    vec4 gem = texture(uGem, uv);
#else
#ifdef BASE
    vec4 gem = vec4(0.0);          // the pieces come over this, each drawn as a rectangle of its own
#else
    vec4 gem = uExplode > 0.001 ? shatteredGem(p) : texture(uGem, uv);
#endif
    // A crystal wider than the cut reaches (the topography land fills the picture): the middle
    // breaks into pieces and the rest stays where it is, with the pieces flying over it. It used
    // to vanish in the first frame of a break and come back in one frame at the end, which
    // dimmed the whole picture by a third or more at once.
    if (uExplode > 0.001 && gem.a < 0.999) {
        float gap, cutR = cutReach();
        vec2 home = seedOf(nearestCell(p / uGemShrink, gap));
        if (dot(home, home) > cutR * cutR) gem += texture(uGem, uv) * (1.0 - gem.a);
    }
#endif
    halo = 0.0;
    // Three rings of looks round this place, each turned against the last, so the shadow fades
    // out smoothly (one ring left a row of faint copies of the crystal's outline).
    for (int i = 0; i < HALO_TAPS; i++) {
        float ring = float(i - 3 * (i / 3)), a = 6.28318 * (float(i) + ring * 0.37) / float(HALO_TAPS);
        halo += texture(uGem, uv + vec2(cos(a) / aspect, sin(a)) * HALO_RADIUS * (1.0 - 0.3 * ring)).a;
    }
    halo *= (1.0 - uExplode) / float(HALO_TAPS);
    return gem;
}

#ifdef TABLE
// The table of the pieces: one pixel for each of the 17 by 17, its place (in the turned cut's measure), its size, and whether it is there at all.
void main() {
    aspect = uRes.x / uRes.y;
    float sliceTurn = 6.28318 * hash2(uShardSeed + 3.0).x;
    vec2 sliceAlong = vec2(cos(sliceTurn), sin(sliceTurn)), sliceAcross = vec2(-sliceAlong.y, sliceAlong.x);
    vec2 cell = floor(gl_FragCoord.xy) - 8.0; float reach = ceil(GEM_REACH / uGemShrink / uShardSize);
    Shard sh = shardOf(cell, cutReach(), int(uShardWay + 0.5), sliceAlong, sliceAcross, uShardPulse * uExplode);
    fragColor = vec4(sh.seed + sh.away, sh.scale, sh.there && abs(cell.x) <= reach && abs(cell.y) <= reach ? 1.0 : 0.0);
}
#else
void main() {
    aspect = uRes.x / uRes.y;
    vec2 uv = vUV;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float halo;
    vec4 gem = kneed(gemAt(p, halo));

    vec3 background = texture(uPicture, uv).rgb * uBackgroundDim * (1.0 - uShadow * halo);
    // The alpha marks the crystal, which the scenes use to keep it whole (crystal_out).
    fragColor = vec4(gem.rgb + background * (1.0 - gem.a), gem.a);
}
#endif
#else
// PIECE: one piece, drawn as a rectangle of its own over the picture BASE drew. Every pixel used to look through all the
// pieces (17 by 17) for the one that covers it, which on a laptop chip was most of a frame for as long as the crystal was
// in pieces; now a pixel works only on the pieces whose rectangles cover it.
void main() {
    aspect = uRes.x / uRes.y;
    vec2 screen = (gl_FragCoord.xy / uRes - 0.5) * vec2(aspect, 1.0);
    vec2 cut = screen / mix(uGemShrink, 1.0, uExplode);
    float cloudC = cos(uCloudTurn), cloudS = sin(uCloudTurn);
    Shard sh; sh.there = true; sh.seed = vShardA.xy; sh.random = vShardA.zw; sh.away = vShardB.xy; sh.depth = vShardB.z; sh.near = vShardB.w;
    sh.scale = vShardC.x; sh.e = vShardC.y; sh.solid = vShardC.z;
    vec4 gem = pieceAt(sh, vShardCell, screen, vec2(cloudC * cut.x + cloudS * cut.y, cloudC * cut.y - cloudS * cut.x));
    if (gem.a < 0.0) discard;
    fragColor = kneed(gem);
}
#endif
#else
// PIECE_VERTEX: the four corners of one piece's rectangle (a strip of two triangles; one rectangle for each of the 17 by 17
// places). The pieces are drawn last to first, so the first lies on top, which is the one the loop used to find.
void main() {
    aspect = uRes.x / uRes.y;
    int index = 288 - gl_InstanceID;
    vec2 cell = vec2(float(index - 17 * (index / 17)) - 8.0, float(index / 17) - 8.0);
    float reach = ceil(GEM_REACH / uGemShrink / uShardSize);
    float sliceTurn = 6.28318 * hash2(uShardSeed + 3.0).x;
    vec2 sliceAlong = vec2(cos(sliceTurn), sin(sliceTurn)), sliceAcross = vec2(-sliceAlong.y, sliceAlong.x);
    Shard sh = shardOf(cell, cutReach(), int(uShardWay + 0.5), sliceAlong, sliceAcross, uShardPulse * uExplode);
    vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
    // A piece reaches at most this far from its seed (pieceAt gives up beyond it), in the turned cut's measure.
    vec2 p = sh.seed + sh.away + corner * 1.15 * uShardSize * sh.scale;
    float cloudC = cos(uCloudTurn), cloudS = sin(uCloudTurn);
    vec2 screen = vec2(cloudC * p.x - cloudS * p.y, cloudS * p.x + cloudC * p.y) * mix(uGemShrink, 1.0, uExplode);
    vShardA = vec4(sh.seed, sh.random); vShardB = vec4(sh.away, sh.depth, sh.near); vShardC = vec4(sh.scale, sh.e, sh.solid, 0.0); vShardCell = cell;
    bool on = sh.there && abs(cell.x) <= reach && abs(cell.y) <= reach;
    gl_Position = on ? vec4(screen / vec2(aspect, 1.0) * 2.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
#endif`;

// A plain copy, for showing the visitor's own picture.
const COPY = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform sampler2D uPicture;
uniform vec2 uRes;
uniform vec2 uImageSize;
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform float uRecolor;   // 0 is the picture's colors, 1 is the palette's (photo_fx.glsl)
vec3 palette(float x) {
    x = clamp(x, 0.0, 1.0) * 3.0;
    if (x < 1.0) return mix(uColor0, uColor1, x);
    if (x < 2.0) return mix(uColor1, uColor2, x - 1.0);
    return mix(uColor2, uColor3, x - 2.0);
}
void main() {
    // Cover the canvas, keeping the picture's shape.
    float canvas = uRes.x / uRes.y;
    float image = uImageSize.x / uImageSize.y;
    vec2 uv = vUV - 0.5;
    if (image > canvas) uv.x *= canvas / image; else uv.y *= image / canvas;
    vec3 color = texture(uPicture, uv + 0.5).rgb;
    color = mix(color, palette(dot(color, vec3(0.3, 0.6, 0.1))), uRecolor);
    fragColor = vec4(color, 1.0);
}`;

// photo_fx.glsl: what the music does to the picture before the crystal sees it. Only the
// plumbing changed: the picture is a sampler covering the canvas (cropped to keep its shape, as
// COPY does), and mirrored past its edges in the canvas's space.
const PHOTO = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform sampler2D uPicture;
uniform vec2 uRes;
uniform vec2 uImageSize;
uniform float uBass, uTreble, uPulse, uBurst, uFlow, uRecolor;
uniform float uRingAge, uRingPower, uRing, uRingSpeed, uRingWidth, uRingFade;
uniform float uWarp, uWaveBlend, uWaveSize, uWaveSpeed, uCopyZoom;
uniform float uRipple, uRippleScale, uDispersion, uZoom, uGlitch, uSlices;
uniform float uStyleA, uStyleB, uStyleMix;
uniform vec3 uColor0, uColor1, uColor2, uColor3;

float hash(float x) { return fract(sin(x * 127.1) * 43758.5453); }
vec3 palette(float x) {
    x = clamp(x, 0.0, 1.0) * 3.0;
    if (x < 1.0) return mix(uColor0, uColor1, x);
    if (x < 2.0) return mix(uColor1, uColor2, x - 1.0);
    return mix(uColor2, uColor3, x - 2.0);
}
vec2 mirrored(vec2 uv) { return 1.0 - abs(1.0 - mod(uv, 2.0)); }
// A point on the canvas (0 to 1) to the picture, which covers the canvas keeping its shape.
vec3 picture(vec2 uv) {
    float canvas = uRes.x / uRes.y, image = uImageSize.x / uImageSize.y;
    vec2 p = mirrored(uv) - 0.5;
    if (image > canvas) p.x *= canvas / image; else p.y *= image / canvas;
    return texture(uPicture, p + 0.5).rgb;
}
vec2 liquid(vec2 p, float time) {
    float turn = time * 0.11;
    float c = cos(turn), s = sin(turn);
    p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) * (1.0 + 0.35 * sin(time * 0.23));
    vec2 q = p * uRippleScale * 6.28318;
    return vec2(sin(q.y + time * 6.28318) + 0.5 * sin(q.y * 1.7 + q.x * 0.6 - time * 9.0),
                sin(q.x * 0.9 - time * 6.28318) + 0.5 * sin(q.x * 1.6 - q.y * 0.7 + time * 7.0));
}
float noise(vec2 x) {
    vec2 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i.x + i.y * 57.0), b = hash(i.x + 1.0 + i.y * 57.0);
    float c = hash(i.x + (i.y + 1.0) * 57.0), d = hash(i.x + 1.0 + (i.y + 1.0) * 57.0);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float waves(int style, vec2 p, float time) {
    float size = uWaveSize * 6.28318;
    if (style == 1) {
        vec2 centre = 0.35 * vec2(sin(time * 0.31), cos(time * 0.23));
        return sin(length(p - centre) * size * 1.4 - time * 6.28318);
    }
    if (style == 2) return sin(atan(p.y, p.x) * 3.0 + length(p) * size * 1.2 - time * 6.28318);
    if (style == 3) {
        vec2 q = p * uWaveSize * 2.5;
        float n = noise(q + vec2(time * 0.4, 0.0)) * 0.65 + noise(q * 2.1 - vec2(0.0, time * 0.5)) * 0.35;
        return sin(n * 12.566 + time * 1.5);
    }
    float heading = time * 0.15;
    vec2 along = vec2(cos(heading), sin(heading));
    vec2 across = vec2(-along.y, along.x);
    return sin(dot(p, along) * size + time * 6.28318 + 1.6 * sin(dot(p, across) * uWaveSize * 3.0 + time * 2.7));
}
void main() {
    float aspect = uRes.x / uRes.y;
    vec2 toUV = vec2(1.0 / aspect, 1.0);
    vec2 uv = 0.5 + (vUV - 0.5) * (1.0 - uZoom * uPulse);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float time = uFlow * uWaveSpeed;
    uv += liquid(p, uFlow) * (uWarp + uRipple * uBass) * toUV;
    float fromMiddle = max(length(p), 0.001);
    float atRing = (fromMiddle - uRingAge * uRingSpeed) / uRingWidth;
    uv += p / fromMiddle * exp(-atRing * atRing) * uRing * uRingPower * exp(-uRingAge * uRingFade) * toUV;
    float slice = floor(vUV.y * uSlices);
    uv.x += (hash(slice) - 0.5) * step(0.55, hash(slice + 9.0)) * uGlitch * uBurst;
    vec2 split = (uv - 0.5) * (uDispersion * uTreble * 4.0 + uGlitch * uBurst * 0.4);
    vec3 color = vec3(picture(uv + split).r, picture(uv).g, picture(uv - split).b);
    float turn = time * 0.25;
    float c = cos(turn), s = sin(turn);
    vec2 q = vec2(-(c * p.x - s * p.y), s * p.x + c * p.y) / uCopyZoom;
    q += liquid(p + 0.37, -uFlow * 1.3) * uWarp;
    vec3 copy = picture(q * toUV + 0.5);
    float a = waves(int(uStyleA + 0.5), p, time);
    float b = uStyleMix > 0.001 ? waves(int(uStyleB + 0.5), p, time) : a;
    color = mix(color, copy, smoothstep(-0.4, 0.4, mix(a, b, uStyleMix)) * uWaveBlend);
    color = mix(color, palette(dot(color, vec3(0.3, 0.6, 0.1))), uRecolor);
    fragColor = vec4(color, 1.0);
}`;

// crystal_structure.glsl, for the eyeball and a cast model: a surface described by distance,
// marched into like the figures. The model's distance grid comes as two textures, uModelDist
// (half floats, the signed distance in model units) and uModelNormal (which way the surface
// faces, folded into two channels), made from the project's atlas by web/demo/tools.
const STRUCTURE = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUV;
out vec4 fragColor;
uniform sampler2D uPicture;
uniform sampler2D uModelDist;
uniform sampler2D uModelNormal;
uniform vec2 uRes;

uniform float uAngle;
uniform float uFacetBase;
uniform float uFacetContrast;
uniform float uEdgeGlow;
uniform float uGlintGain;
uniform float uSize;
uniform float uIor;
uniform float uRefraction;
uniform float uDispersion;
uniform float uBreathe;
uniform float uSparkle;
uniform float uShapeA;
uniform float uScale;
uniform float uOffsetX;
uniform float uOffsetY;
uniform float uCameraDistance;
uniform float uLens;
uniform float uSamples;
uniform float uToSphere;
uniform float uSphereSize;
uniform float uEyeIris;
uniform float uEyePupil;
uniform float uEyeX;
uniform float uEyeY;
uniform float uEyeBlink;
uniform float uEyeSclera;
uniform float uEyeVeins;
uniform vec3 uEyeIrisColor;
uniform float uEyeIrisTint;
uniform float uEyeCatchlight;
uniform float uStructureSize;
uniform float uStructureLean;
uniform float uStructureEdge;
uniform float uModelGrid;
uniform float uModelSpan;
uniform float uModelTilt;
// Real glass (D33): the room the gem stands in, as in the gem's own shader.
uniform float uReal;
uniform float uRealDark;
uniform float uRealLamps;
uniform float uRealLampSize;
uniform float uRealMirror;
uniform float uRealReach;
uniform float uRealGlow;
uniform float uStatueFire;    // how far the statue splits colours, as a share of the gem's
uniform float uStatueBody;    // how much its thick parts hold back the light (0: clear all through)
uniform vec3 uStatueTint;     // the colour of the glass, seen where it is thick
uniform float uStatueSheen;   // brightness of the broad soft light mirrored along its form
uniform float uStatueFrost;   // how milky its thick parts are, lit softly from above (0: clear glass)
uniform float uStatueCalm;    // how far the light's way out follows the way in (1) and not every bump of the back (0)
uniform float uEyeWet;        // how much of the room the eye's wet surface mirrors

const float PI = 3.14159265;
const float FAR = 1e5;
const vec2 SAMPLE_OFFSETS[4] = vec2[](vec2(-0.375, -0.125), vec2(0.125, -0.375),
                                      vec2(0.375, 0.125), vec2(-0.125, 0.375));
const int SHAPE_EYE = 10;
const int SHAPE_MODEL = 11;
const float EYE_RADIUS = 0.85;
const float REACH = 1.05;
const int MARCH_STEPS = 48;
const int INSIDE_STEPS = 10;

vec2 sampleUV(int which, int samples) {
    return vUV + (samples > 1 ? SAMPLE_OFFSETS[which] : vec2(0.0)) / uRes;
}

mat3 rotateX(float a) {
    float c = cos(a), s = sin(a);
    return mat3(1.0, 0.0, 0.0,  0.0, c, s,  0.0, -s, c);
}

mat3 rotateY(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, 0.0, -s,  0.0, 1.0, 0.0,  s, 0.0, c);
}

mat3 rotateZ(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, s, 0.0,  -s, c, 0.0,  0.0, 0.0, 1.0);
}

// The grid read at a point: the two slices around it blended, each read with the texture's
// own blending between cells. Returns the distance and the folded normal.
vec3 modelCell(vec3 p) {
    float n = uModelGrid;
    float tiles = ceil(sqrt(n));
    vec3 g = clamp((p / uModelSpan * 0.5 + 0.5) * (n - 1.0), 0.0, n - 1.0);
    float z0 = floor(g.z);
    float z1 = min(z0 + 1.0, n - 1.0);
    vec2 atlas = vec2(textureSize(uModelDist, 0));
    vec2 uv0 = vec2(mod(z0, tiles) * n + g.x + 0.5, atlas.y - floor(z0 / tiles) * n - g.y - 0.5) / atlas;
    vec2 uv1 = vec2(mod(z1, tiles) * n + g.x + 0.5, atlas.y - floor(z1 / tiles) * n - g.y - 0.5) / atlas;
    float t = g.z - z0;
    float d = mix(texture(uModelDist, uv0).r, texture(uModelDist, uv1).r, t);
    vec2 folded = mix(texture(uModelNormal, uv0).rg, texture(uModelNormal, uv1).rg, t);
    return vec3(d, folded);
}

float modelDistance(vec3 p) {
    return modelCell(p).x + length(max(abs(p) - uModelSpan, 0.0));
}

// Which way the model's surface faces at a point. The grid holds it folded into two channels
// (a sphere of directions flattened onto a square), and that square has seams: two directions
// side by side on the sphere can sit at opposite edges of it. Blending the folded values across
// a seam gives a direction that is neither, which drew stepped lines down the bust's face. So
// the eight cells around the point are each unfolded first, and the real directions blended.
vec3 unfoldFacing(vec2 stored) {
    vec2 folded = stored * 2.0 - 1.0;
    vec3 facing = vec3(folded, 1.0 - abs(folded.x) - abs(folded.y));
    float unfold = max(-facing.z, 0.0);
    facing.x += facing.x >= 0.0 ? -unfold : unfold;
    facing.y += facing.y >= 0.0 ? -unfold : unfold;
    return normalize(facing);
}

vec3 modelFacingCell(ivec3 c, float tiles, int n, int top) {
    int z = c.z;
    int tx = z - int(floor(float(z) / tiles)) * int(tiles), ty = int(floor(float(z) / tiles));
    return unfoldFacing(texelFetch(uModelNormal, ivec2(tx * n + c.x, top - ty * n - c.y - 1), 0).rg);
}

vec3 modelFacing(vec3 p) {
    float n = uModelGrid, tiles = ceil(sqrt(n));
    vec3 g = clamp((p / uModelSpan * 0.5 + 0.5) * (n - 1.0), 0.0, n - 1.0);
    ivec3 lo = ivec3(floor(g)), hi = min(lo + 1, ivec3(int(n) - 1));
    vec3 f = g - vec3(lo);
    int top = textureSize(uModelNormal, 0).y, m = int(n);
    vec3 x00 = mix(modelFacingCell(ivec3(lo.x, lo.y, lo.z), tiles, m, top), modelFacingCell(ivec3(hi.x, lo.y, lo.z), tiles, m, top), f.x);
    vec3 x10 = mix(modelFacingCell(ivec3(lo.x, hi.y, lo.z), tiles, m, top), modelFacingCell(ivec3(hi.x, hi.y, lo.z), tiles, m, top), f.x);
    vec3 x01 = mix(modelFacingCell(ivec3(lo.x, lo.y, hi.z), tiles, m, top), modelFacingCell(ivec3(hi.x, lo.y, hi.z), tiles, m, top), f.x);
    vec3 x11 = mix(modelFacingCell(ivec3(lo.x, hi.y, hi.z), tiles, m, top), modelFacingCell(ivec3(hi.x, hi.y, hi.z), tiles, m, top), f.x);
    vec3 facing = mix(mix(x00, x10, f.y), mix(x01, x11, f.y), f.z);
    return dot(facing, facing) > 1e-6 ? normalize(facing) : vec3(0.0, 0.0, 1.0);
}

float shapeDistance(vec3 p) {
    int shape = int(uShapeA + 0.5);
    if (shape == SHAPE_EYE) return length(p) - EYE_RADIUS;
    return modelDistance(p);
}

float structure(vec3 p) {
    if (uToSphere <= 0.0) return shapeDistance(p);
    return mix(shapeDistance(p), length(p) - uSphereSize / uStructureSize, uToSphere);
}

// Value noise, for the iris's fibres and pits and the veins. The first coordinate wraps every
// period cells, so a pattern laid around the eye has no seam.
float eyeHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float eyeNoise(vec2 p, float period) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float x0 = mod(i.x, period), x1 = mod(i.x + 1.0, period);
    return mix(mix(eyeHash(vec2(x0, i.y)), eyeHash(vec2(x1, i.y)), f.x),
               mix(eyeHash(vec2(x0, i.y + 1.0)), eyeHash(vec2(x1, i.y + 1.0)), f.x), f.y);
}

// The eye's own colours over the picture seen through it: a milky white with faint veins,
// an iris tinted uEyeIrisColor with fibres, pits, a lighter ring and a dark rim, and a black
// pupil. The picture still shows through all of it, so it stays light through a crystal.
vec3 eyeSurface(vec3 picture, vec3 pos) {
    vec3 n = normalize(pos);
    float fromFront = acos(clamp(-n.z, -1.0, 1.0));
    float a = atan(n.y, n.x) / (2.0 * PI) + 0.5;
    float lum = dot(picture, vec3(0.299, 0.587, 0.114));
    // The white: milky glass lit by the picture behind it, veins growing toward the back.
    vec3 sclera = mix(picture, vec3(0.93, 0.9, 0.86) * (0.55 + 0.6 * lum), uEyeSclera);
    float wander = eyeNoise(vec2(a * 20.0, fromFront * 5.0), 20.0) + 0.5 * eyeNoise(vec2(a * 48.0, fromFront * 11.0 + 4.0), 48.0);
    float vein = 1.0 - smoothstep(0.0, 0.06, abs(wander - 0.75));
    vein *= smoothstep(uEyeIris + 0.1, 1.35, fromFront);
    sclera = mix(sclera, sclera * vec3(1.0, 0.35, 0.3), vein * uEyeVeins);
    // The iris, from the pupil's edge (0) to the rim (1).
    float r = fromFront / uEyeIris;
    float p = uEyePupil / uEyeIris;
    float t = clamp((r - p) / (1.0 - p), 0.0, 1.0);
    float fibres = 0.6 * eyeNoise(vec2(a * 160.0, t * 3.0), 160.0) + 0.4 * eyeNoise(vec2(a * 55.0, t * 1.5 + 3.0), 55.0);
    float pits = smoothstep(0.6, 0.85, eyeNoise(vec2(a * 26.0, t * 5.0 + 7.0), 26.0))
               * smoothstep(0.12, 0.35, t) * (1.0 - smoothstep(0.7, 0.9, t));
    vec3 iris = mix(picture, uEyeIrisColor * (0.6 + 0.8 * lum), uEyeIrisTint);
    iris *= (0.5 + 0.8 * fibres) * (1.0 - 0.55 * pits);
    float collar = 0.3 + 0.04 * sin(a * 2.0 * PI * 13.0);
    iris *= 1.0 + 0.4 * exp(-pow((t - collar) / 0.05, 2.0));
    iris = mix(iris, iris * vec3(1.3, 1.0, 0.65), 0.45 * (1.0 - smoothstep(0.0, 0.3, t)));
    iris *= mix(1.0, 0.2, smoothstep(0.8, 1.0, t));
    vec3 front = mix(vec3(0.012), iris, smoothstep(p - 0.03, p + 0.02, r));
    return mix(sclera, front, 1.0 - smoothstep(0.97, 1.04, r));
}

float eyeCuts(vec3 pos, mat3 toView, inout vec3 normal, out float shine, out float lid) {
    vec3 n = normalize(pos);
    vec3 cut = normal;
    float bright = 1.0;
    lid = 0.0;
    shine = 0.0;
    float blink = uEyeBlink * (1.0 - uToSphere);
    if (blink > 0.001) {
        const float CLOSED_AT = -0.12;
        const float OPEN_AT = 1.7;
        vec3 seen = toView * n;
        float across = asin(clamp(seen.x, -1.0, 1.0));
        float up = atan(seen.y, -seen.z);
        float pastLid = max(up - mix(OPEN_AT, CLOSED_AT, blink), mix(-OPEN_AT, CLOSED_AT, blink) - up);
        if (pastLid > 0.0) {
            bright = 0.8;
            shine = 0.0;
            lid = 1.0;
        }
        bright *= mix(0.2, 1.0, smoothstep(0.0, 0.07, abs(pastLid)));
    }
    normal = normalize(mix(cut, normal, uToSphere));
    return mix(bright, 1.0, uToSphere);
}

vec3 structureNormal(vec3 p) {
    if (int(uShapeA + 0.5) == SHAPE_MODEL) {
        return normalize(mix(modelFacing(p), normalize(p), uToSphere));
    }
    const vec2 e = vec2(0.002, -0.002);
    return normalize(e.xyy * structure(p + e.xyy) + e.yyx * structure(p + e.yyx)
                   + e.yxy * structure(p + e.yxy) + e.xxx * structure(p + e.xxx));
}

// The room's lamps and what a ray sees once it has left the glass: the same room as the gem's.
float lamps(vec3 d) {
    float nearest = max(max(max(dot(d, normalize(vec3(-0.45, 0.6, -0.66))), dot(d, normalize(vec3(0.62, 0.35, -0.7)))),
                            max(dot(d, normalize(vec3(0.1, 0.92, -0.38))), dot(d, normalize(vec3(-0.25, 0.75, 0.6))))),
                        max(dot(d, normalize(vec3(0.75, 0.5, 0.42))), dot(d, normalize(vec3(-0.8, 0.1, -0.59)))));
    return pow(max(nearest, 0.0), max(uRealLampSize, 1.0));
}
vec3 room(vec2 uv, vec3 dir, float reach, float aspect) {
    vec3 c = texture(uPicture, uv + dir.xy * reach * vec2(1.0 / aspect, 1.0)).rgb;
    float back = smoothstep(0.25, -0.35, dir.z);
    float studio = back * (0.3 + 0.7 * smoothstep(-0.5, 0.7, dir.y)) * smoothstep(0.99, 0.84, -dir.z);
    return c * mix(1.0, uRealDark, back) + studio * uRealGlow * (0.55 + 0.9 * c) + lamps(dir) * uRealLamps;
}

float insideDepth = 0.0;    // how much glass the last ray went through
vec3 structureExit(vec3 pos, vec3 dir) {
    float t = 0.02;
    for (int i = 0; i < INSIDE_STEPS; i++) {
        float d = -structure(pos + dir * t);
        if (d < 0.003) break;
        t += d;
    }
    insideDepth = t;
    vec3 exitNormal = structureNormal(pos + dir * t);
    vec3 outside = refract(dir, -exitNormal, uIor);
    return dot(outside, outside) > 0.0 ? outside : reflect(dir, exitNormal);
}

vec4 shadeStructure(vec2 uv, vec3 ro, vec3 rd, mat3 toView, float aspect, float pixelSize) {
    float unit = uSize * uScale * uStructureSize * (1.0 + uBreathe);
    vec3 start = ro / unit;
    float along = dot(start, rd);
    float under = along * along - dot(start, start) + REACH * REACH;
    if (under < 0.0) return vec4(0.0);
    float root = sqrt(under);
    float t = max(-along - root, 0.0);
    float tEnd = -along + root;
    float cover = 0.0;
    float nearestRatio = 1.0;
    float nearestT = t;
    for (int i = 0; i < MARCH_STEPS; i++) {
        if (t >= tEnd) break;
        float d = structure(start + rd * t);
        if (d < 0.002) {
            cover = 1.0;
            nearestT = t;
            break;
        }
        float ratio = d / (pixelSize * t);
        if (ratio < nearestRatio) {
            nearestRatio = ratio;
            nearestT = t;
        }
        t += d * 0.9;
    }
    if (cover == 0.0) cover = 1.0 - nearestRatio;
    if (cover <= 0.0) return vec4(0.0);
    t = nearestT;
    vec3 pos = start + rd * t;
    vec3 normal = structureNormal(pos);
    float shine = 0.0;
    float lid = 0.0;
    bool isEye = int(uShapeA + 0.5) == SHAPE_EYE;
    float bright = isEye ? eyeCuts(pos, toView, normal, shine, lid) : 1.0;
    vec3 inDir = refract(rd, normal, 1.0 / uIor);
    vec3 exitDir = structureExit(pos, inDir);
    vec3 outDir = toView * exitDir;
    vec2 shifted = outDir.xy * uRefraction * (1.0 + 4.0 * uBreathe) * vec2(1.0 / aspect, 1.0);
    float spread = uDispersion * (1.0 + 2.0 * uSparkle) * 6.0;
    vec3 color = vec3(texture(uPicture, uv + shifted * (1.0 - spread)).r,
                      texture(uPicture, uv + shifted).g,
                      texture(uPicture, uv + shifted * (1.0 + spread)).b);
    float eyeOpen = isEye ? (1.0 - lid) * (1.0 - uToSphere) : 0.0;
    if (isEye) color = mix(color, eyeSurface(color, pos), eyeOpen);
    vec3 viewNormal = toView * normal;
    vec3 lightDir = normalize(vec3(0.35, 0.6, -0.7));
    color *= uFacetBase + uFacetContrast * max(dot(viewNormal, lightDir), 0.0);
    color *= bright;
    color += vec3(0.35) * min(bright, 1.0) * pow(1.0 - max(dot(-rd, normal), 0.0), 3.0);
    float edge = smoothstep(0.3, 0.9, length(fwidth(normal)));
    float glint = pow(max(dot(viewNormal, normalize(lightDir + vec3(0.0, 0.0, -1.0))), 0.0), 30.0);
    float edgeGlow = uStructureEdge * (1.0 + uGlintGain * uSparkle);
    {
        // Real glass (D33 b). The statue is clear crystal: one ray through it, red and blue turned
        // a little less and more (thin fringes, no oil-slick bands); its thick parts hold back
        // the light and show the glass's own colour; and its surface mirrors the room, a little
        // head-on and nearly all at a glancing angle, with one broad soft light along the form.
        // The eye keeps its own colours and only gets the room on its wet surface.
        vec3 viewRay = toView * rd;
        vec3 calm = normalize(mix(outDir, normalize(toView * inDir), uStatueCalm));
        vec3 turned = (calm - viewRay) * uDispersion * (1.0 + 2.0 * uSparkle) * uStatueFire / max(uIor - 1.0, 0.1);
        float strength = uRefraction * (1.0 + 4.0 * uBreathe);
        vec3 through = vec3(room(uv, normalize(calm - turned), strength, aspect).r, room(uv, calm, strength, aspect).g,
                            room(uv, normalize(calm + turned), strength, aspect).b);
        through *= exp(-insideDepth * uStatueBody * (vec3(1.0) - uStatueTint));
        // Thick parts are milky, like frosted crystal or alabaster, and take a soft light from
        // above, so the form reads even over a dark picture; thin parts stay clear.
        float wrap = 0.2 + 0.8 * smoothstep(-0.7, 0.9, dot(viewNormal, normalize(vec3(-0.35, 0.7, -0.6))));
        vec3 milk = mix(vec3(0.94, 0.96, 1.0), uStatueTint, 0.4) * wrap * (0.55 + 0.9 * dot(through, vec3(0.299, 0.587, 0.114)));
        through = mix(through, milk, uStatueFrost * (1.0 - exp(-insideDepth * 2.5)));
        float facing = max(dot(-rd, normal), 0.0);
        float mirror = uRealMirror + (1.0 - uRealMirror) * pow(1.0 - facing, 5.0);
        vec3 bounce = reflect(viewRay, viewNormal);
        vec3 mirrored = room(uv, bounce, uRealReach, aspect)
                      + vec3(1.0, 0.98, 0.95) * uStatueSheen * pow(max(dot(bounce, normalize(vec3(-0.5, 0.55, -0.67))), 0.0), 10.0);
        float glass = uReal * (1.0 - eyeOpen);
        color = mix(color, mix(through, mirrored, mirror), glass);
        color += mirrored * mirror * uEyeWet * uReal * eyeOpen * min(bright, 1.0);
        glint *= 1.0 - 0.8 * glass;
    }
    color += vec3(0.9) * shine;
    color += vec3(0.9, 0.95, 1.0) * min(bright, 1.0) * (edge * edgeGlow + glint * (0.2 + uGlintGain * uSparkle));
    if (eyeOpen > 0.0) {
        // The catchlight: a window's reflection on the wet front, fixed on screen while the eye
        // looks around under it (a sharp core and a soft halo). It never follows the music.
        vec3 bounce = reflect(toView * rd, viewNormal);
        vec3 windowDir = normalize(vec3(-0.45, 0.55, -1.0));
        float facing = max(dot(bounce, windowDir), 0.0);
        float catchlight = smoothstep(0.991, 0.995, facing) + 0.15 * pow(facing, 40.0);
        color += vec3(1.0, 0.98, 0.95) * catchlight * uEyeCatchlight * eyeOpen;
    }
    return vec4(color * cover, cover);
}

void main() {
    float aspect = uRes.x / uRes.y;
    vec3 cameraPos = vec3(0.0, 0.0, -uCameraDistance);
    const mat3 DIAGONAL_FORWARD = mat3(0.70711, 0.0, -0.70711,
                                       -0.40825, 0.8165, -0.40825,
                                       0.57735, 0.57735, 0.57735);
    mat3 turned = rotateZ(-uAngle) * rotateX(uStructureLean * sin(uAngle)) * rotateY(uStructureLean * cos(uAngle));
    int shape = int(uShapeA + 0.5);
    mat3 toStructure = DIAGONAL_FORWARD * turned;
    if (shape == SHAPE_EYE) toStructure = rotateX(-uEyeY) * rotateY(uEyeX);
    if (shape == SHAPE_MODEL) toStructure = rotateY(uAngle) * rotateX(uModelTilt);
    int samples = clamp(int(uSamples + 0.5), 1, 4);
    vec4 result = vec4(0.0);
    for (int s = 0; s < 4; s++) {
        if (s >= samples) break;
        vec2 uv = sampleUV(s, samples);
        vec2 p = (uv - 0.5) * vec2(aspect, 1.0) - vec2(uOffsetX, uOffsetY);
        vec3 cameraRay = normalize(vec3(p, uLens));
        result += shadeStructure(uv, toStructure * cameraPos, toStructure * cameraRay, transpose(toStructure),
                                 aspect, 1.0 / (uLens * uRes.y));
    }
    fragColor = result / float(samples);
}`;

window.QRTZ_SHADERS = { VERTEX, PICTURE, GEM, SHATTER, COPY, PHOTO, STRUCTURE };
