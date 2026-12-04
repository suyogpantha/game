import * as THREE from "three";

/* ------------------------------------------------------------------ *
 *  Procedural texture library — no external image assets required.
 *  Everything is drawn to canvas and uploaded as a PBR texture.
 * ------------------------------------------------------------------ */

const MAX_ANISOTROPY = 8;

export function canvasTexture(width, height, paint, options = {}) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    paint(ctx, width, height);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = options.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = options.repeat
        ? THREE.RepeatWrapping
        : THREE.ClampToEdgeWrapping;
    if (options.repeat) texture.repeat.set(options.repeat[0], options.repeat[1]);
    texture.anisotropy = MAX_ANISOTROPY;
    texture.needsUpdate = true;
    return texture;
}

function roundedPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function starPath(ctx, cx, cy, points, outer, inner) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
        const radius = i % 2 === 0 ? outer : inner;
        const angle = (Math.PI / points) * i - Math.PI / 2;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.closePath();
}

/* ---------- City windows ---------- */
export function windowTexture(variant = 0, facade = 0) {
    const palettes = [
        ["#fde68a", "#fef9c3", "#bfdbfe", "#bbf7d0"],
        ["#93c5fd", "#dbeafe", "#fdba74", "#99f6e4"],
        ["#fbcfe8", "#fde68a", "#c4b5fd", "#a5f3fc"],
        ["#fde68a", "#fef3c7", "#bfdbfe", "#fecdd3"],
    ];
    // Bright-but-soft facade colours so the district reads as a cheerful
    // neighbourhood instead of a grey office block.
    const facades = [
        ["#dbeafe", "#bfdbfe", "#93c5fd"],
        ["#ffe6d2", "#ffcfae", "#ffb488"],
        ["#d9f7e3", "#b7edcb", "#8fdfb0"],
        ["#e9e1ff", "#d0c2ff", "#b7a3ff"],
        ["#fff1bd", "#ffe38a", "#ffd45e"],
        ["#ffdceb", "#ffbcd4", "#ff9fbd"],
        ["#d8f3ff", "#b3e5ff", "#8bd4f5"],
        ["#ffe0e0", "#ffc0c0", "#ff9d9d"],
    ];
    const lit = palettes[variant % palettes.length];
    const wall = facades[facade % facades.length];

    return canvasTexture(256, 512, (ctx, w, h) => {
        const base = ctx.createLinearGradient(0, 0, w, h);
        base.addColorStop(0, wall[0]);
        base.addColorStop(0.55, wall[1]);
        base.addColorStop(1, wall[2]);
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);

        // Facade panel seams.
        ctx.strokeStyle = "rgba(71, 85, 105, 0.25)";
        ctx.lineWidth = 2;
        for (let x = 0; x <= w; x += 64) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }

        const cols = 8;
        const rows = 22;
        const padX = 12;
        const padY = 10;
        const cw = (w - padX * 2) / cols;
        const ch = (h - padY * 2) / rows;

        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const isLit = Math.random() < 0.36;
                const x = padX + col * cw + cw * 0.16;
                const y = padY + row * ch + ch * 0.18;
                const ww = cw * 0.68;
                const wh = ch * 0.55;

                if (isLit) {
                    const color = lit[Math.floor(Math.random() * lit.length)];
                    ctx.save();
                    ctx.shadowColor = color;
                    ctx.shadowBlur = 7;
                    ctx.globalAlpha = 0.72 + Math.random() * 0.28;
                    ctx.fillStyle = color;
                    roundedPath(ctx, x, y, ww, wh, 1.5);
                    ctx.fill();
                    if (Math.random() < 0.3) {
                        ctx.globalAlpha = 0.55;
                        ctx.fillStyle = "rgba(8, 12, 22, 0.8)";
                        ctx.fillRect(x, y, ww, wh * (0.2 + Math.random() * 0.45));
                    }
                    ctx.restore();
                } else {
                    ctx.fillStyle = Math.random() < 0.5
                        ? "rgba(255, 255, 255, 0.55)"
                        : "rgba(30, 41, 59, 0.18)";
                    roundedPath(ctx, x, y, ww, wh, 1.5);
                    ctx.fill();
                    ctx.strokeStyle = "rgba(120, 150, 200, 0.09)";
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
            }
        }

        // Occasional dark mechanical floor.
        ctx.fillStyle = "rgba(4, 7, 14, 0.6)";
        ctx.fillRect(0, h * 0.51, w, 8);
    }, { repeat: true });
}

/* ---------- Asphalt / ballast ---------- */
export function asphaltTexture() {
    return canvasTexture(512, 512, (ctx, w, h) => {
        ctx.fillStyle = "#9ca3af";
        ctx.fillRect(0, 0, w, h);

        const image = ctx.getImageData(0, 0, w, h);
        const data = image.data;
        for (let i = 0; i < data.length; i += 4) {
            const grain = (Math.random() - 0.5) * 26;
            data[i] = Math.max(0, Math.min(255, data[i] + grain));
            data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grain));
            data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grain));
            data[i + 3] = 255;
        }
        ctx.putImageData(image, 0, 0);

        // Rubble / aggregate.
        for (let i = 0; i < 1400; i++) {
            const x = Math.random() * w;
            const y = Math.random() * h;
            const s = 1 + Math.random() * 3;
            const shade = Math.random() < 0.5 ? "rgba(71,85,105,.16)" : "rgba(255,255,255,.22)";
            ctx.fillStyle = shade;
            ctx.beginPath();
            ctx.arc(x, y, s, 0, Math.PI * 2);
            ctx.fill();
        }

        // Hairline cracks.
        ctx.strokeStyle = "rgba(71,85,105,0.22)";
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 12; i++) {
            let x = Math.random() * w;
            let y = Math.random() * h;
            ctx.beginPath();
            ctx.moveTo(x, y);
            for (let seg = 0; seg < 8; seg++) {
                x += (Math.random() - 0.5) * 42;
                y += Math.random() * 26;
                ctx.lineTo(x, y);
            }
            ctx.stroke();
        }

        // Damp patches.
        for (let i = 0; i < 8; i++) {
            const x = Math.random() * w;
            const y = Math.random() * h;
            const r = 30 + Math.random() * 70;
            const g = ctx.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, "rgba(59,130,246,0.08)");
            g.addColorStop(1, "rgba(59,130,246,0)");
            ctx.fillStyle = g;
            ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
    }, { repeat: true });
}

export function roughnessTexture() {
    return canvasTexture(256, 256, (ctx, w, h) => {
        const image = ctx.createImageData(w, h);
        const data = image.data;
        for (let i = 0; i < data.length; i += 4) {
            const v = 150 + Math.random() * 90;
            data[i] = v;
            data[i + 1] = v;
            data[i + 2] = v;
            data[i + 3] = 255;
        }
        ctx.putImageData(image, 0, 0);
    }, { linear: true, repeat: true });
}

/* ---------- Platform concrete ---------- */
export function concreteTexture() {
    return canvasTexture(512, 512, (ctx, w, h) => {
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(0, 0, w, h);

        const image = ctx.getImageData(0, 0, w, h);
        const data = image.data;
        for (let i = 0; i < data.length; i += 4) {
            const grain = (Math.random() - 0.5) * 22;
            data[i] += grain;
            data[i + 1] += grain;
            data[i + 2] += grain;
        }
        ctx.putImageData(image, 0, 0);

        // Large pavement slabs.
        ctx.strokeStyle = "rgba(71, 85, 105, 0.35)";
        ctx.lineWidth = 3;
        for (let y = 0; y <= h; y += 128) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }
        for (let x = 0; x <= w; x += 128) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }

        // Stains and scuffs.
        for (let i = 0; i < 26; i++) {
            const x = Math.random() * w;
            const y = Math.random() * h;
            const r = 12 + Math.random() * 60;
            const g = ctx.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, `rgba(71, 85, 105, ${0.04 + Math.random() * 0.08})`);
            g.addColorStop(1, "rgba(20, 24, 30, 0)");
            ctx.fillStyle = g;
            ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
    }, { repeat: true });
}

/* ---------- Hazard stripes ---------- */
export function hazardTexture(repeat = [2, 1], base = "#f59e0b", stripe = "#374151") {
    return canvasTexture(512, 128, (ctx, w, h) => {
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.strokeStyle = stripe;
        ctx.lineWidth = 30;
        for (let x = -h; x < w + h; x += 86) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x + h, h);
            ctx.stroke();
        }
        ctx.restore();

        // Edge wear and grime.
        ctx.fillStyle = "rgba(55, 65, 81, 0.14)";
        ctx.fillRect(0, 0, w, 6);
        ctx.fillRect(0, h - 7, w, 7);
        for (let i = 0; i < 50; i++) {
            ctx.fillStyle = `rgba(55, 65, 81, ${Math.random() * 0.1})`;
            ctx.fillRect(Math.random() * w, Math.random() * h, Math.random() * 40, 1 + Math.random() * 4);
        }
    }, { repeat: true });
}

/* ---------- Sleeper / wood ---------- */
export function sleeperTexture() {
    return canvasTexture(256, 64, (ctx, w, h) => {
        ctx.fillStyle = "#92400e";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) {
            ctx.strokeStyle = `rgba(${20 + Math.random() * 40}, ${15 + Math.random() * 26}, ${10 + Math.random() * 18}, ${0.15 + Math.random() * 0.3})`;
            ctx.lineWidth = 1 + Math.random() * 2;
            const y = Math.random() * h;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.bezierCurveTo(w * 0.3, y + Math.random() * 4, w * 0.7, y - Math.random() * 4, w, y + Math.random() * 3);
            ctx.stroke();
        }
        ctx.fillStyle = "rgba(0,0,0,.5)";
        ctx.fillRect(18, 0, 5, h);
        ctx.fillRect(w - 23, 0, 5, h);
    }, { repeat: true });
}

/* ---------- Signage ---------- */
export function signTexture(title, subtitle, accent = "#f59e0b") {
    return canvasTexture(512, 192, (ctx, w, h) => {
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(0, 0, w, h);

        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, "rgba(255,255,255,0.07)");
        g.addColorStop(0.5, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = accent;
        ctx.lineWidth = 7;
        roundedPath(ctx, 8, 8, w - 16, h - 16, 12);
        ctx.stroke();

        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 18;
        ctx.fillStyle = accent;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "700 62px 'Arial Black', Arial, sans-serif";
        ctx.fillText(title, w / 2, h * 0.45);
        ctx.restore();

        ctx.fillStyle = "rgba(55, 65, 81, 0.72)";
        ctx.textAlign = "center";
        ctx.font = "600 26px Arial, sans-serif";
        ctx.fillText(subtitle, w / 2, h * 0.76);

        // Hazard base band.
        for (let x = 0; x < w; x += 34) {
            ctx.fillStyle = x % 68 === 0 ? "#f59e0b" : "#141820";
            ctx.fillRect(x, h - 14, 34, 6);
        }
    });
}

export function destinationTexture(text = "NIGHT LINE") {
    return canvasTexture(512, 128, (ctx, w, h) => {
        ctx.fillStyle = "#e5e7eb";
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.shadowColor = "#f59e0b";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "#f59e0b";
        ctx.font = "700 58px 'Courier New', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, w / 2, h / 2 + 2);
        ctx.restore();

        // Dot-matrix mask.
        ctx.fillStyle = "rgba(255,255,255,0.25)";
        for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.6);
        for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1.6, h);
    });
}

/* ---------- Advertising billboards ---------- */
export function billboardTexture(title, subtitle, accent = "#0ea5e9") {
    return canvasTexture(512, 256, (ctx, w, h) => {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, "#dbeafe");
        bg.addColorStop(0.6, "#bfdbfe");
        bg.addColorStop(1, "#93c5fd");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = accent;
        ctx.lineWidth = 6;
        ctx.strokeRect(10, 10, w - 20, h - 20);

        ctx.save();
        ctx.globalAlpha = 0.18;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        for (let x = -h; x < w + h; x += 42) {
            ctx.beginPath();
            ctx.moveTo(x, h);
            ctx.lineTo(x + h, 0);
            ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 24;
        ctx.fillStyle = "#1f2937";
        ctx.font = "700 72px 'Arial Black', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(title, w / 2, h * 0.43);
        ctx.restore();

        ctx.fillStyle = accent;
        ctx.font = "600 30px Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(subtitle, w / 2, h * 0.72);
    });
}

/* ---------- Coin face ---------- */
export function coinFaceTexture() {
    return canvasTexture(256, 256, (ctx, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        const r = w / 2;

        const g = ctx.createRadialGradient(w * 0.35, h * 0.3, 4, cx, cy, r);
        g.addColorStop(0, "#fff176");
        g.addColorStop(0.28, "#ffee00");
        g.addColorStop(0.62, "#ffd500");
        g.addColorStop(1, "#e0a800");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        // Subtle specular sheen for metallic shine (no glow).
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        const sheen = ctx.createLinearGradient(cx - r * 0.8, cy - r * 0.8, cx + r * 0.45, cy + r * 0.45);
        sheen.addColorStop(0, "rgba(255, 255, 220, 0.38)");
        sheen.addColorStop(0.35, "rgba(255, 250, 190, 0.12)");
        sheen.addColorStop(1, "rgba(255, 250, 190, 0)");
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();

        ctx.strokeStyle = "rgba(140, 100, 0, 0.65)";
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 250, 200, 0.55)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.66, 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.translate(0, 2);
        starPath(ctx, cx, cy, 5, r * 0.42, r * 0.19);
        const sg = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
        sg.addColorStop(0, "#fff176");
        sg.addColorStop(1, "#ffca00");
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.strokeStyle = "rgba(140, 100, 0, 0.75)";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();

        // Engraved ring text suggestion.
        ctx.fillStyle = "rgba(140, 100, 0, 0.3)";
        for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            ctx.fillRect(cx + Math.cos(a) * r * 0.74 - 1.5, cy + Math.sin(a) * r * 0.74 - 1.5, 3, 3);
        }
    });
}

/* ---------- Glow sprite ---------- */
export function glowTexture() {
    return canvasTexture(128, 128, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.22, "rgba(255,255,255,0.62)");
        g.addColorStop(0.55, "rgba(255,255,255,0.18)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
    });
}
