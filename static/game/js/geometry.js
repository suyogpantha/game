import * as THREE from "three";

/* ------------------------------------------------------------------ *
 *  Geometry helpers
 * ------------------------------------------------------------------ */

/**
 * A box with a rounded cross-section and softly bevelled ends.
 * The rounded profile lives in XY, then extrudes along Z.
 */
export function roundedBoxGeometry(width, height, depth, radius = 0.12, bevel = 0.03) {
    const halfW = width / 2;
    const halfH = height / 2;
    const r = Math.min(radius, halfW, halfH);
    const x = -halfW;
    const y = -halfH;

    const shape = new THREE.Shape();
    shape.moveTo(x + r, y);
    shape.lineTo(x + width - r, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + r);
    shape.lineTo(x + width, y + height - r);
    shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    shape.lineTo(x + r, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.001, depth - bevel * 2),
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 3,
        curveSegments: 8,
        steps: 1,
    });
    geometry.center();
    return geometry;
}

/**
 * A capsule that hangs down from its pivot, making limb rigging simple.
 */
export function limbGeometry(radius, length) {
    const geometry = new THREE.CapsuleGeometry(radius, length, 5, 12);
    geometry.translate(0, -(length / 2 + radius), 0);
    return geometry;
}

export function createMesh(geometry, material, options = {}) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = options.castShadow ?? true;
    mesh.receiveShadow = options.receiveShadow ?? true;
    if (options.position) mesh.position.set(...options.position);
    if (options.rotation) mesh.rotation.set(...options.rotation);
    if (options.scale) mesh.scale.set(...options.scale);
    return mesh;
}

/**
 * Soft contact-shadow plane used to ground objects regardless of
 * the directional shadow map.
 */
export function createBlobShadow(texture, width, depth, opacity = 0.55) {
    const material = new THREE.MeshBasicMaterial({
        map: texture,
        color: 0x000000,
        transparent: true,
        opacity,
        depthWrite: false,
        toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.018;
    mesh.renderOrder = 2;
    return mesh;
}
