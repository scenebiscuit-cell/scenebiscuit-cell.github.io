// The clip recorder (D10): Save clip (X) saves the last `seconds` of Program, with its sound,
// as an MP4 that plays on a phone and in VLC, without having pressed anything beforehand.
//
// How: Program is encoded all the time into a rolling memory of the last few seconds, and
// nothing older is kept, so memory stays flat however long the night runs. The browser's own
// encoders do it (WebCodecs: H.264 for the picture, AAC for the sound, on the graphics chip where
// it can), with a fresh keyframe (a whole picture, which a video can start from) every
// `keyframe_sec`. Saving takes everything from the last keyframe at least `seconds` back and
// wraps it into an MP4 (vendor/mp4-muxer.js, MIT, which only writes the file; nothing is
// re-encoded). The picture is Program's canvas as the output window gets it; the sound is
// whatever Program hears (the track, the microphone or the computer's sound), taken from the
// engine's input before the speakers.
//
// The clip's shape (step b): landscape (16:9, `landscape`, 1920 x 1080) or vertical (9:16,
// `vertical`, 1080 x 1920, for Instagram and TikTok), whatever shape Program has in the panel.
// Each frame, the widest box of the clip's shape is cut from Program's picture (a vertical strip
// slides sideways to keep the crystal in it, `follow_crystal`) and drawn into a canvas of the
// clip's size, a quick copy on the graphics chip, which is what gets encoded. So resizing the
// window keeps the memory; picking the other shape starts it again (a clip is one size).
//
// Only Program is recorded, never the operator panel. Per the camera rule in CLAUDE.md, nothing
// from a live show camera may be saved: once a camera crystal exists (D4), it sets `blocked`
// while it's live, and Save clip refuses.
(function () {
'use strict';

const US = 1e6;  // WebCodecs counts time in microseconds
const SHAPES = ['landscape', 'vertical'];

// H.264's level from the picture's size (in 16-pixel blocks), High profile: 4.0 up to 1080p,
// 5.0 to about 1440p, 5.1 to 4K.
function avcCodec(width, height) {
    const blocks = Math.ceil(width / 16) * Math.ceil(height / 16);
    return 'avc1.6400' + (blocks <= 8192 ? '28' : blocks <= 22080 ? '32' : '33');
}

class ClipRecorder {
    // cfg: settings.json "clips". log(message): the panel's log. shape: 'landscape' or 'vertical'.
    constructor(cfg, log, shape) {
        this.cfg = cfg; this.log = log;
        this.shape = SHAPES.includes(shape) ? shape : 'landscape';
        this.origin = performance.now();
        this.video = []; this.audio = [];      // encoded pieces: { ts, dur, key, data }
        this.videoMeta = null; this.audioMeta = null;
        this.size = null; this.audioFormat = null;
        this.crop = null;                      // the part of Program the latest frame showed: { x, width, height }
        this.frames = 0; this.skipped = 0;     // frames encoded, and frames left out because the encoder was behind
        this.blocked = null;                   // a reason while saving isn't allowed (a live camera)
        this.running = false;
        // (Dec 31, 2026) A lighter memory for a computer that can't keep up (light_size, light_fps, light_mbps; the panel sets it). Encoding
        // 1920 x 1080 at 30 a second took a small Intel chip a third of its frame rate, for clips nobody had asked for yet.
        this.light = false; this.lastTs = -Infinity;
    }

    // A shape's clip size in pixels, [width, height], even (H.264 wants that).
    static sizeOf(cfg, shape) { return cfg[shape].map((n) => Math.max(Math.round(n) & ~1, 16)); }
    get clipSize() {
        const size = ClipRecorder.sizeOf(this.cfg, this.shape), share = this.light ? this.cfg.light_size || 1 : 1;
        return share < 1 ? size.map((n) => Math.max(Math.round(n * share) & ~1, 16)) : size;
    }

    // Landscape or vertical from the next frame on. The memory starts again (a clip is one size),
    // so a clip saved straight after holds only the seconds since. False if it's already that shape.
    setShape(shape) {
        if (!SHAPES.includes(shape) || shape === this.shape) return false;
        this.shape = shape;
        return true;
    }

    // What this browser is missing for clips, or null when it has everything.
    static missing() {
        if (!window.Mp4Muxer) return 'the MP4 writer did not load';
        if (!('VideoEncoder' in window) || !('AudioEncoder' in window)) return 'this browser has no video encoder (use Chrome or Edge)';
        if (!('MediaStreamTrackProcessor' in window)) return 'this browser cannot read its own picture (use Chrome or Edge)';
        return null;
    }

    now() { return (performance.now() - this.origin) * 1000; }

    // Starts the rolling memory on Program's canvas; sound joins once the engine has any
    // (soundInput() returns its input node, or null before the first sound). crystalAt(): where
    // the crystal is across Program's picture, 0 (left edge) to 1 (right edge), for the framing.
    start(canvas, soundInput, crystalAt) {
        if (this.running) return;
        this.running = true;
        this.crystalAt = crystalAt || null;
        const track = this.videoTrack = canvas.captureStream(this.cfg.fps).getVideoTracks()[0];
        this.readVideo(new MediaStreamTrackProcessor({ track }).readable.getReader());
        const tryAudio = () => {
            if (!this.running) return;
            const input = soundInput();
            if (!input || !this.startAudio(input)) this.audioWait = setTimeout(tryAudio, 1000);
        };
        tryAudio();
    }

    // Stops recording and lets go of the memory (a live camera crystal, or clips turned off).
    stop() {
        if (!this.running) return;
        this.running = false;
        clearTimeout(this.audioWait);
        if (this.videoTrack) this.videoTrack.stop();
        if (this.audioTap) { this.audioInput.disconnect(this.audioTap); this.audioTap.stream.getTracks().forEach((t) => t.stop()); }
        for (const encoder of [this.videoEncoder, this.audioEncoder]) if (encoder && encoder.state !== 'closed') encoder.close();
        this.videoEncoder = this.audioEncoder = null;
        this.size = this.audioFormat = this.crop = null;
        this.video = []; this.audio = []; this.audioTap = null;
        this.drawn = this.drawContext = null;
    }

    // ---- The picture ----
    async readVideo(reader) {
        for (;;) {
            const { value: frame, done } = await reader.read();
            if (done) return;
            try { this.encodeFrame(frame); } catch (e) { this.log('clips: ' + e.message); }
            frame.close();
        }
    }

    encodeFrame(frame) {
        const from = [frame.displayWidth, frame.displayHeight];
        if (from[0] < 16 || from[1] < 16) return;
        const [width, height] = this.clipSize, ts = this.now();
        if (this.light && this.cfg.light_fps > 0 && ts - this.lastTs < 0.75 * US / this.cfg.light_fps) return;   // a lighter memory keeps fewer frames
        if (!this.size || this.size.width !== width || this.size.height !== height) this.setupVideo(width, height);
        const encoder = this.videoEncoder;
        if (!encoder || encoder.state !== 'configured') return;
        // Behind: leave a frame out. The graphics chip's encoder works in bursts (measured on the
        // RX 9070: mostly 20 ms a frame, but up to 20 frames waiting now and then, and seconds
        // when it first starts), so it may hold up to queue_sec of frames before that counts.
        if (encoder.encodeQueueSize > Math.max(3, this.cfg.queue_sec * this.cfg.fps)) { this.skipped++; return; }
        this.lastTs = ts;
        const key = this.lastKey === undefined || ts - this.lastKey >= this.cfg.keyframe_sec * US;
        if (key) this.lastKey = ts;
        // Program's picture, cut to the clip's shape and drawn at the clip's size.
        if (!this.drawn || this.drawn.width !== width || this.drawn.height !== height) {
            this.drawn = new OffscreenCanvas(width, height);
            this.drawContext = this.drawn.getContext('2d', { alpha: false });
            this.drawContext.imageSmoothingQuality = 'high';
        }
        const crop = this.cropFor(from[0], from[1], width / height);
        this.crop = { x: Math.round(crop.x), width: Math.round(crop.width), height: Math.round(crop.height) };
        this.drawContext.drawImage(frame, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
        const stamped = new VideoFrame(this.drawn, { timestamp: ts });
        encoder.encode(stamped, { keyFrame: key });
        stamped.close();
        this.frames++;
    }

    // The part of Program's picture (fromWidth x fromHeight) the clip shows: the widest box of
    // the clip's shape (aspect, width over height) that fits, centred, then slid sideways
    // toward the crystal by follow_crystal (1: the crystal in the middle wherever the hanging
    // light swings it, 0: always the centre), never past the picture's edges.
    cropFor(fromWidth, fromHeight, aspect) {
        let width = fromWidth, height = fromHeight;
        if (fromWidth / fromHeight > aspect) width = fromHeight * aspect; else height = fromWidth / aspect;
        const at = this.crystalAt ? this.crystalAt() : 0.5;
        const middle = fromWidth * (0.5 + (this.cfg.follow_crystal || 0) * ((Number.isFinite(at) ? at : 0.5) - 0.5));
        const x = Math.min(Math.max(middle - width / 2, 0), fromWidth - width);
        return { x, y: (fromHeight - height) / 2, width, height };
    }

    // A new clip shape starts the memory again: a clip is one size.
    // H.264 plays everywhere; VP9 only where H.264 can't be made.
    async setupVideo(width, height) {
        if (this.videoEncoder && this.videoEncoder.state !== 'closed') this.videoEncoder.close();
        this.videoEncoder = null;
        const size = this.size = { width, height };
        this.video = []; this.videoMeta = null; this.lastKey = undefined;
        for (const [codec, muxCodec] of [[avcCodec(width, height), 'avc'], ['vp09.00.40.08', 'vp9']]) {
            const config = { codec, width, height, bitrate: (this.light && this.cfg.light_mbps || this.cfg.video_mbps) * 1e6, framerate: this.light && this.cfg.light_fps || this.cfg.fps, latencyMode: 'realtime' };
            if (muxCodec === 'avc') config.avc = { format: 'avc' };
            const check = await VideoEncoder.isConfigSupported(config).catch(() => null);
            if (this.size !== size) return;  // the shape changed again while asking
            if (!check || !check.supported) continue;
            this.videoCodec = muxCodec;
            this.videoEncoder = new VideoEncoder({
                output: (chunk, meta) => {
                    if (meta && meta.decoderConfig) this.videoMeta = meta;
                    const data = new Uint8Array(chunk.byteLength);
                    chunk.copyTo(data);
                    this.video.push({ ts: chunk.timestamp, dur: chunk.duration || 0, key: chunk.type === 'key', data });
                    this.forget();
                },
                error: (e) => this.log('clips: the video encoder stopped (' + e.message + ')'),
            });
            this.videoEncoder.configure(config);
            return;
        }
        this.log('clips: this computer cannot encode video, so Save clip is off');
    }

    // ---- The sound ----
    // False if this sound can't be tapped (the video recorder's offline sound, which isn't
    // heard live): the caller tries again a second later.
    startAudio(input) {
        const context = input.context;
        if (typeof context.createMediaStreamDestination !== 'function') return false;
        const tap = this.audioTap = context.createMediaStreamDestination();
        this.audioInput = input;
        input.connect(tap);
        const reader = new MediaStreamTrackProcessor({ track: tap.stream.getAudioTracks()[0] }).readable.getReader();
        this.readAudio(reader);
        return true;
    }

    async readAudio(reader) {
        for (;;) {
            const { value: data, done } = await reader.read();
            if (done) return;
            try { this.encodeAudio(data); } catch (e) { this.log('clips: ' + e.message); }
            data.close();
        }
    }

    // The sound gets the same clock as the picture: each piece follows on from the last, sample
    // by sample, and is pulled back into line only if it drifts more than a fifth of a second.
    encodeAudio(data) {
        const rate = data.sampleRate, channels = data.numberOfChannels, frames = data.numberOfFrames;
        if (!this.audioFormat || this.audioFormat.rate !== rate || this.audioFormat.channels !== channels) this.setupAudio(rate, channels);
        const encoder = this.audioEncoder;
        if (!encoder || encoder.state !== 'configured') return;
        const dur = frames / rate * US;
        const arrived = this.now() - dur;
        if (this.audioNext === undefined || Math.abs(arrived - this.audioNext) > 0.2 * US) this.audioNext = arrived;
        const planes = new Float32Array(frames * channels);
        for (let c = 0; c < channels; c++) {
            data.copyTo(planes.subarray(c * frames, (c + 1) * frames), { planeIndex: c, format: 'f32-planar' });
        }
        const stamped = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: frames,
                                        numberOfChannels: channels, timestamp: this.audioNext, data: planes });
        this.audioNext += dur;
        encoder.encode(stamped);
        stamped.close();
    }

    // AAC plays everywhere; Opus only where AAC can't be made.
    async setupAudio(rate, channels) {
        if (this.audioEncoder && this.audioEncoder.state !== 'closed') this.audioEncoder.close();
        this.audioEncoder = null;
        const format = this.audioFormat = { rate, channels };
        this.audio = []; this.audioMeta = null; this.audioNext = undefined;
        for (const [codec, muxCodec] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) {
            const config = { codec, sampleRate: rate, numberOfChannels: channels, bitrate: this.cfg.audio_kbps * 1000 };
            const check = await AudioEncoder.isConfigSupported(config).catch(() => null);
            if (this.audioFormat !== format) return;
            if (!check || !check.supported) continue;
            this.audioCodec = muxCodec;
            this.audioEncoder = new AudioEncoder({
                output: (chunk, meta) => {
                    if (meta && meta.decoderConfig) this.audioMeta = meta;
                    const data = new Uint8Array(chunk.byteLength);
                    chunk.copyTo(data);
                    this.audio.push({ ts: chunk.timestamp, dur: chunk.duration || 0, key: true, data });
                },
                error: (e) => this.log('clips: the sound encoder stopped (' + e.message + ')'),
            });
            this.audioEncoder.configure(config);
            return;
        }
        this.log('clips: this computer cannot encode sound, so clips are silent');
    }

    // Lets go of everything older than the clip needs: the picture back to the last keyframe at
    // least `seconds` ago, and the sound from there.
    forget() {
        const cutoff = this.now() - this.cfg.seconds * US;
        let start = 0;
        for (let i = 0; i < this.video.length; i++) {
            if (this.video[i].ts > cutoff) break;
            if (this.video[i].key) start = i;
        }
        if (start > 0) this.video.splice(0, start);
        if (this.video.length) {
            const from = this.video[0].ts - 0.1 * US;
            let drop = 0;
            while (drop < this.audio.length && this.audio[drop].ts < from) drop++;
            if (drop) this.audio.splice(0, drop);
        }
    }

    // How many seconds a clip saved now would hold.
    get heldSec() {
        return this.video.length ? Math.min((this.now() - this.video[0].ts) / US, this.cfg.seconds) : 0;
    }

    // The clip as an MP4: { blob, seconds, sound, shape, width, height, from }, where from is the
    // size of the part of Program it was cut from (smaller than width x height when it was scaled
    // up). Throws with a reason it can't.
    save() {
        if (this.blocked) throw new Error(this.blocked);
        if (!this.video.length || !this.videoMeta) throw new Error('nothing recorded yet');
        const cutoff = this.now() - this.cfg.seconds * US;
        let start = 0;
        for (let i = 0; i < this.video.length; i++) {
            if (this.video[i].ts > cutoff) break;
            if (this.video[i].key) start = i;
        }
        const video = this.video.slice(start);
        const base = video[0].ts;
        const audio = this.audioMeta ? this.audio.filter((a) => a.ts >= base - 0.01 * US) : [];
        const target = new Mp4Muxer.ArrayBufferTarget();
        const muxer = new Mp4Muxer.Muxer({
            target, fastStart: 'in-memory', firstTimestampBehavior: 'cross-track-offset',
            video: { codec: this.videoCodec, width: this.size.width, height: this.size.height, frameRate: this.cfg.fps },
            audio: audio.length ? { codec: this.audioCodec, numberOfChannels: this.audioFormat.channels, sampleRate: this.audioFormat.rate } : undefined,
        });
        video.forEach((v, i) => {
            const dur = v.dur || (i + 1 < video.length ? video[i + 1].ts - v.ts : US / this.cfg.fps);
            muxer.addVideoChunkRaw(v.data, v.key ? 'key' : 'delta', v.ts, dur, i === 0 ? this.videoMeta : undefined);
        });
        audio.forEach((a, i) => muxer.addAudioChunkRaw(a.data, 'key', a.ts, a.dur, i === 0 ? this.audioMeta : undefined));
        muxer.finalize();
        const last = video[video.length - 1];
        return { blob: new Blob([target.buffer], { type: 'video/mp4' }), seconds: (last.ts - base) / US, sound: audio.length > 0,
                 shape: this.shape, width: this.size.width, height: this.size.height, from: this.crop };
    }
}

window.QRTZClips = { ClipRecorder };
})();
