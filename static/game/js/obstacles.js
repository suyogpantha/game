import * as THREE from "three";
import {
    hazardTexture,
    signTexture,
    destinationTexture,
    coinFaceTexture,
    canvasTexture,
    glowTexture,
} from "./textures.js";
import { roundedBoxGeometry, createMesh, createBlobShadow } from "./geometry.js";

/* ------------------------------------------------------------------ *
 *  Obstacles with real-world detailing: metro rolling stock, road
 *  barricades and an overhead clearance gantry.
 * ------------------------------------------------------------------ */

const glowMap = glowTexture();
const hazardMap = hazardTexture([2, 1]);

const metalDark = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.85,
    roughness: 0.4,
    envMapIntensity: 1.1,
});
const metalLight = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.95,
    roughness: 0.25,
    envMapIntensity: 1.5,
});
const cream = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.2,
    roughness: 0.45,
});
const glass = new THREE.MeshPhysicalMaterial({
    color: 0x334155,
    metalness: 0.65,
    roughness: 0.07,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.9,
    emissive: 0x1e293b,
    emissiveIntensity: 0.45,
});
const hazardMats = [
    ["#ef4444", "#f8fafc"], // red / white
    ["#2563eb", "#f8fafc"], // blue / white
    ["#16a34a", "#f8fafc"], // green / white
].map(([base, stripe]) => new THREE.MeshStandardMaterial({
    map: hazardTexture([2, 1], base, stripe),
    metalness: 0.15,
    roughness: 0.64,
}));

const trainMaterials = [
    new THREE.MeshPhysicalMaterial({
        color: 0xe63946,
        metalness: 0.52,
        roughness: 0.3,
        clearcoat: 0.7,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.25,
    }),
    new THREE.MeshPhysicalMaterial({
        color: 0x2f6fed,
        metalness: 0.52,
        roughness: 0.3,
        clearcoat: 0.7,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.25,
    }),
    new THREE.MeshPhysicalMaterial({
        color: 0x2a9d8f,
        metalness: 0.52,
        roughness: 0.3,
        clearcoat: 0.7,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.25,
    }),
    new THREE.MeshPhysicalMaterial({
        color: 0x8e44ad,
        metalness: 0.52,
        roughness: 0.3,
        clearcoat: 0.7,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.25,
    }),
    new THREE.MeshPhysicalMaterial({
        color: 0xf28c28,
        metalness: 0.52,
        roughness: 0.3,
        clearcoat: 0.7,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.25,
    }),
    new THREE.MeshPhysicalMaterial({
        color: 0x2e9e5b,
        metalness: 0.52,
        roughness: 0.3,
        clearcoat: 0.7,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.25,
    }),
];

export const TRAIN_VARIANTS = trainMaterials.length;

const trainBodyGeometry = roundedBoxGeometry(2.35, 2.55, 7.2, 0.32, 0.05);
const windowGeometry = new THREE.BoxGeometry(0.035, 0.78, 1.06);
const windowFrameGeometry = new THREE.BoxGeometry(0.025, 0.88, 1.16);
// These are reused by every spawned instance; the game's cleanup skips them.
for (const geometry of [trainBodyGeometry, windowGeometry, windowFrameGeometry]) {
    geometry.userData.shared = true;
}
const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde68a,
    emissiveIntensity: 2,
    roughness: 0.3,
});
const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xf87171,
    emissive: 0xef4444,
    emissiveIntensity: 2,
    roughness: 0.3,
});
const amberLight = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.28,
});

function addGlowSprite(parent, color, position, scale, opacity = 0.7) {
    const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: glowMap,
            color,
            transparent: true,
            opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        })
    );
    sprite.position.set(...position);
    sprite.scale.set(scale, scale, 1);
    parent.add(sprite);
    return sprite;
}

function addWheels(group, z, wheelMeshes) {
    const wheelGeometry = new THREE.CylinderGeometry(0.36, 0.36, 0.17, 20);
    const wheelMaterial = new THREE.MeshStandardMaterial({
        color: 0x475569,
        metalness: 0.9,
        roughness: 0.45,
    });
    const rimMaterial = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 1,
        roughness: 0.3,
    });
    for (const side of [-1, 1]) {
        const wheel = createMesh(wheelGeometry, wheelMaterial, {
            position: [side * 1.0, 0.36, z],
            rotation: [0, 0, Math.PI / 2],
        });
        const rim = createMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.19, 16), rimMaterial, {
            position: [side * 1.0, 0.36, z],
            rotation: [0, 0, Math.PI / 2],
        });
        group.add(wheel, rim);
        wheelMeshes.push(wheel, rim);
    }
}

export function createTrain(variant = 0, options = {}) {
    const moving = !!options.moving;
    const group = new THREE.Group();
    const bodyMaterial = trainMaterials[variant % trainMaterials.length];
    const wheels = [];

    const body = createMesh(trainBodyGeometry, bodyMaterial, { position: [0, 1.72, 0] });
    group.add(body);

    // Skirt and roof.
    group.add(createMesh(new THREE.BoxGeometry(2.34, 0.38, 6.9), metalDark, { position: [0, 0.57, 0] }));
    group.add(createMesh(new THREE.BoxGeometry(2.16, 0.12, 6.65), new THREE.MeshStandardMaterial({
        color: 0x64748b,
        metalness: 0.7,
        roughness: 0.5,
    }), { position: [0, 3.06, 0] }));

    // Roof HVAC units.
    for (const z of [-1.7, 1.7]) {
        group.add(createMesh(roundedBoxGeometry(0.92, 0.28, 1.35, 0.08, 0.02), metalDark, {
            position: [0, 3.18, z],
        }));
        group.add(createMesh(new THREE.BoxGeometry(0.72, 0.04, 1.1), metalLight, {
            position: [0, 3.33, z],
        }));
    }

    // Pantograph.
    const panto = new THREE.Group();
    panto.position.set(0, 3.12, -2.45);
    group.add(panto);
    panto.add(createMesh(new THREE.BoxGeometry(1.2, 0.06, 0.22), metalDark, { position: [0, 0, 0] }));
    for (const side of [-1, 1]) {
        const lower = createMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 6), metalLight, {
            position: [side * 0.38, 0.38, 0],
            rotation: [0, 0, side * 0.55],
        });
        const upper = createMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.8, 6), metalLight, {
            position: [side * 0.18, 0.95, 0],
            rotation: [0, 0, -side * 0.35],
        });
        panto.add(lower, upper);
    }
    panto.add(createMesh(new THREE.BoxGeometry(1.5, 0.035, 0.09), metalLight, { position: [0, 1.36, 0] }));

    // Long side windows, frames and doors.
    for (const side of [-1, 1]) {
        for (const z of [-2.55, -1.22, 0.11, 1.44]) {
            group.add(createMesh(windowFrameGeometry, metalDark, {
                position: [side * 1.232, 2.08, z],
            }));
            group.add(createMesh(windowGeometry, glass, {
                position: [side * 1.246, 2.08, z],
            }));
        }

        // Double door.
        group.add(createMesh(new THREE.BoxGeometry(0.022, 1.62, 0.92), metalDark, {
            position: [side * 1.238, 1.36, 2.65],
        }));
        group.add(createMesh(new THREE.BoxGeometry(0.026, 0.66, 0.34), glass, {
            position: [side * 1.252, 1.95, 2.53],
        }));
        group.add(createMesh(new THREE.BoxGeometry(0.026, 0.66, 0.34), glass, {
            position: [side * 1.252, 1.95, 2.77],
        }));
        group.add(createMesh(new THREE.BoxGeometry(0.03, 0.05, 0.9), metalLight, {
            position: [side * 1.252, 1.37, 2.65],
        }));

        // Livery stripe.
        group.add(createMesh(new THREE.BoxGeometry(0.024, 0.18, 6.95), cream, {
            position: [side * 1.242, 1.12, 0],
        }));
        group.add(createMesh(new THREE.BoxGeometry(0.02, 0.05, 6.95), metalDark, {
            position: [side * 1.244, 1.26, 0],
        }));
    }

    // Front cab.
    group.add(createMesh(roundedBoxGeometry(1.98, 0.82, 0.07, 0.1, 0.01), glass, {
        position: [0, 2.24, 3.605],
    }));
    group.add(createMesh(new THREE.PlaneGeometry(1.12, 0.21), new THREE.MeshBasicMaterial({
        map: destinationTexture(moving ? "EXPRESS 07" : "STANDBY 02"),
        toneMapped: false,
    }), { position: [0, 2.72, 3.645], castShadow: false }));
    group.add(createMesh(new THREE.BoxGeometry(2.24, 0.18, 0.18), metalDark, {
        position: [0, 0.62, 3.62],
    }));

    for (const side of [-1, 1]) {
        group.add(createMesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 18), headlightMaterial, {
            position: [side * 0.78, 1.02, 3.64],
            rotation: [Math.PI / 2, 0, 0],
            castShadow: false,
        }));
        addGlowSprite(
            group,
            0xfef08a,
            [side * 0.78, 1.02, 3.72],
            moving ? 1.4 : 0.9,
            moving ? 0.45 : 0.25
        );
    }

    // Clear visual tell: express trains carry a bright (non-neon) motion strip.
    const motionStripMaterial = new THREE.MeshStandardMaterial({
        color: moving ? 0xff6b6b : 0xffc46b,
        roughness: 0.32,
    });
    for (const side of [-1, 1]) {
        group.add(createMesh(new THREE.BoxGeometry(0.02, 0.055, 6.9), motionStripMaterial, {
            position: [side * 1.247, 0.8, 0],
            castShadow: false,
        }));
    }

    // Rear marker lights.
    for (const side of [-1, 1]) {
        group.add(createMesh(new THREE.SphereGeometry(0.07, 10, 8), tailLightMaterial, {
            position: [side * 0.78, 1.0, -3.64],
            castShadow: false,
        }));
    }

    group.add(createMesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 12), metalDark, {
        position: [0, 0.48, 3.9],
        rotation: [Math.PI / 2, 0, 0],
    }));

    // Bogies and wheels.
    for (const z of [-2.2, 2.2]) {
        group.add(createMesh(new THREE.BoxGeometry(2.06, 0.36, 2.0), metalDark, {
            position: [0, 0.34, z],
        }));
        addWheels(group, z - 0.58, wheels);
        addWheels(group, z + 0.58, wheels);
    }

    group.add(createBlobShadow(glowMap, 3.6, 9.2, 0.52));

    return {
        group,
        halfDepth: 3.75,
        roofHeight: 3.2,
        type: "train",
        moving,
        wheels,
    };
}

export function createBarrier() {
    const group = new THREE.Group();

    // Hazard board — each barrier gets one of the bright colour schemes.
    const boardMaterial = hazardMats[Math.floor(Math.random() * hazardMats.length)];
    const board = createMesh(roundedBoxGeometry(2.2, 0.55, 0.1, 0.055, 0.014), boardMaterial, {
        position: [0, 0.76, 0],
    });
    group.add(board);
    group.add(createMesh(new THREE.BoxGeometry(2.25, 0.035, 0.12), metalLight, {
        position: [0, 1.05, 0],
    }));
    group.add(createMesh(new THREE.BoxGeometry(2.25, 0.035, 0.12), metalLight, {
        position: [0, 0.475, 0],
    }));

    // A-frame supports.
    for (const side of [-1, 1]) {
        group.add(createMesh(new THREE.BoxGeometry(0.46, 0.075, 0.68), metalDark, {
            position: [side * 0.92, 0.04, 0.04],
        }));
        group.add(createMesh(new THREE.CylinderGeometry(0.035, 0.04, 1.0, 10), metalLight, {
            position: [side * 0.92, 0.5, 0],
        }));
        group.add(createMesh(new THREE.CylinderGeometry(0.027, 0.032, 0.95, 10), metalDark, {
            position: [side * 0.92, 0.48, 0.22],
            rotation: [-0.42, 0, 0],
        }));
        group.add(createMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 8), metalLight, {
            position: [side * 0.92, 0.32, 0.12],
            rotation: [-0.52, 0, 0],
        }));

        // Reflective strip on each post.
        group.add(createMesh(new THREE.BoxGeometry(0.075, 0.28, 0.012), new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            roughness: 0.35,
            metalness: 0.2,
            emissive: 0x94a3b8,
            emissiveIntensity: 0.4,
        }), {
            position: [side * 0.92, 0.6, -0.043],
        }));

        // Warning beacon.
        group.add(createMesh(new THREE.CylinderGeometry(0.07, 0.085, 0.1, 12), metalDark, {
            position: [side * 0.92, 1.1, 0],
        }));
        group.add(createMesh(new THREE.SphereGeometry(0.06, 12, 10), amberLight, {
            position: [side * 0.92, 1.18, 0],
            castShadow: false,
        }));
        addGlowSprite(group, 0xf59e0b, [side * 0.92, 1.19, 0], 0.55, 0.32);
    }

    group.add(createBlobShadow(glowMap, 3.0, 1.8, 0.46));
    return { group, halfDepth: 0.5, type: "barrier" };
}

const signBoardTexture = signTexture("LOW CLEARANCE", "SLIDE UNDER", "#ffcf5c");
const warningGlow = new THREE.SpriteMaterial({
    map: glowMap,
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
});
const stripePostMaterial = new THREE.MeshStandardMaterial({
    map: hazardMap.clone(),
    metalness: 0.3,
    roughness: 0.6,
});
stripePostMaterial.map.repeat.set(1, 3);

export function createSign() {
    const group = new THREE.Group();

    for (const side of [-1, 1]) {
        group.add(createMesh(new THREE.CylinderGeometry(0.055, 0.06, 1.82, 12), stripePostMaterial, {
            position: [side * 1.16, 0.91, 0],
        }));
        group.add(createMesh(new THREE.BoxGeometry(0.34, 0.08, 0.46), metalDark, {
            position: [side * 1.16, 0.04, 0],
        }));
        group.add(createMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), metalLight, {
            position: [side * 1.16, 1.84, 0],
        }));
    }

    group.add(createMesh(roundedBoxGeometry(2.62, 0.3, 0.24, 0.05, 0.012), metalDark, {
        position: [0, 1.87, 0],
    }));

    // Illuminated warning board.
    group.add(createMesh(roundedBoxGeometry(2.4, 0.58, 0.1, 0.05, 0.012), metalDark, {
        position: [0, 1.84, 0.115],
    }));
    group.add(createMesh(new THREE.PlaneGeometry(2.3, 0.53), new THREE.MeshBasicMaterial({
        map: signBoardTexture,
        toneMapped: false,
    }), { position: [0, 1.84, 0.172], castShadow: false }));

    // Underside warning bar.
    group.add(createMesh(new THREE.BoxGeometry(2.35, 0.045, 0.07), new THREE.MeshStandardMaterial({
        color: 0xffb703,
        roughness: 0.3,
    }), { position: [0, 1.58, 0.1], castShadow: false }));

    const underGlow = new THREE.Sprite(warningGlow);
    underGlow.position.set(0, 1.54, 0.22);
    underGlow.scale.set(3.2, 1.4, 1);
    group.add(underGlow);

    for (const side of [-1, 1]) {
        group.add(createMesh(new THREE.SphereGeometry(0.045, 10, 8), amberLight, {
            position: [side * 1.08, 2.06, 0.02],
            castShadow: false,
        }));
        addGlowSprite(group, 0xf59e0b, [side * 1.08, 2.07, 0.03], 0.5, 0.3);
    }

    group.add(createBlobShadow(glowMap, 3.2, 1.6, 0.4));
    return { group, halfDepth: 0.45, type: "sign" };
}

/* ---------- Coins ---------- */
const coinFace = coinFaceTexture();
const coinSideMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffdd00,
    metalness: 1.0,
    roughness: 0.22,
    clearcoat: 0.35,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.8,
});
const coinRimMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffea00,
    metalness: 1.0,
    roughness: 0.16,
    clearcoat: 0.45,
    clearcoatRoughness: 0.12,
    envMapIntensity: 2.0,
});
const coinFaceMaterial = new THREE.MeshPhysicalMaterial({
    map: coinFace,
    color: 0xffffff,
    metalness: 0.95,
    roughness: 0.24,
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.6,
});
const coinBodyGeometry = new THREE.CylinderGeometry(0.29, 0.29, 0.065, 32);
const coinRimGeometry = new THREE.TorusGeometry(0.29, 0.028, 8, 28);
for (const geometry of [coinBodyGeometry, coinRimGeometry]) {
    geometry.userData.shared = true;
}

export function createCoin() {
    const group = new THREE.Group();

    const body = createMesh(coinBodyGeometry, [
        coinSideMaterial,
        coinFaceMaterial,
        coinFaceMaterial,
    ], {
        rotation: [Math.PI / 2, 0, 0],
        castShadow: false,
        receiveShadow: false,
    });
    group.add(body);

    const rim = createMesh(coinRimGeometry, coinRimMaterial, {
        castShadow: false,
        receiveShadow: false,
    });
    group.add(rim);

    return { group, phase: Math.random() * Math.PI * 2 };
}

/* ---------- ×2 score power-up ---------- */
const multiplierFace = canvasTexture(256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const g = ctx.createRadialGradient(w * 0.36, h * 0.3, 5, cx, cy, w / 2);
    g.addColorStop(0, "#e9fffb");
    g.addColorStop(0.28, "#71f8e6");
    g.addColorStop(0.66, "#1aa8b8");
    g.addColorStop(1, "#083650");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, w / 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.shadowColor = "#b9fff7";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#f6fffe";
    ctx.font = "700 118px 'Arial Black', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("×2", cx, cy + 6);
    ctx.restore();

    ctx.fillStyle = "rgba(5, 35, 48, 0.72)";
    ctx.font = "700 22px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("DOUBLE SCORE", cx, h * 0.78);
});

const powerupSideMaterial = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    metalness: 0.55,
    roughness: 0.2,
    emissive: 0x0284c7,
    emissiveIntensity: 1.4,
});
const powerupFaceMaterial = new THREE.MeshStandardMaterial({
    map: multiplierFace,
    metalness: 0.45,
    roughness: 0.24,
    emissive: 0xffffff,
    emissiveMap: multiplierFace,
    emissiveIntensity: 0.55,
});
const powerupBodyGeometry = new THREE.CylinderGeometry(0.38, 0.38, 0.085, 32);
const powerupRimGeometry = new THREE.TorusGeometry(0.39, 0.035, 8, 32);
for (const geometry of [powerupBodyGeometry, powerupRimGeometry]) {
    geometry.userData.shared = true;
}

export function createMultiplierToken() {
    const group = new THREE.Group();

    group.add(createMesh(powerupBodyGeometry, [
        powerupSideMaterial,
        powerupFaceMaterial,
        powerupFaceMaterial,
    ], {
        rotation: [Math.PI / 2, 0, 0],
        castShadow: false,
        receiveShadow: false,
    }));

    group.add(createMesh(powerupRimGeometry, powerupSideMaterial, {
        castShadow: false,
        receiveShadow: false,
    }));

    addGlowSprite(group, 0x38bdf8, [0, 0, 0], 2.5, 0.5);
    return { group, phase: Math.random() * Math.PI * 2 };
}
