import * as THREE from './vendor/three.module.min.js';

const materials = new Map();
const geometries = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.IcosahedronGeometry(1, 2),
    ring: new THREE.TorusGeometry(1, .035, 8, 36)
};
const up = new THREE.Vector3(0, 1, 0);

function material(color, metalness = 0, roughness = .65) {
    const key = [color, metalness, roughness].join('/');
    if (!materials.has(key)) {
        materials.set(key, new THREE.MeshStandardMaterial({ color, metalness, roughness }));
    }
    return materials.get(key);
}

function glow(color) {
    return new THREE.MeshBasicMaterial({ color });
}

function mesh(parent, geometry, surface, x, y, z) {
    const object = new THREE.Mesh(geometry, surface);
    object.position.set(x, y, z);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
}

function box(parent, surface, x, y, z, w, h, d) {
    const object = mesh(parent, geometries.box, surface, x, y, z);
    object.scale.set(w, h, d);
    return object;
}

function cylinder(parent, surface, x, y, z, top, bottom, height, sides = 24) {
    return mesh(parent, new THREE.CylinderGeometry(top, bottom, height, sides), surface, x, y, z);
}

function oval(parent, surface, x, y, z, w, h, d) {
    const object = mesh(parent, geometries.sphere, surface, x, y, z);
    object.scale.set(w, h, d);
    return object;
}

function tube(parent, surface, from, to, radius) {
    const direction = new THREE.Vector3().fromArray(to).sub(new THREE.Vector3().fromArray(from));
    const center = new THREE.Vector3().fromArray(from).addScaledVector(direction, .5);
    const object = cylinder(parent, surface, ...center.toArray(), radius, radius, direction.length(), 8);
    object.quaternion.setFromUnitVectors(up, direction.normalize());
    return object;
}

function group(parent, x, y, z) {
    const object = new THREE.Group();
    object.position.set(x, y, z);
    parent.add(object);
    return object;
}

function randomFrom(seed) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
}

function sign(parent, x, y, z, width, height, title, subtitle, ink, align = 'center') {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#111a19';
    ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, 744, 168);
    ctx.textAlign = align;
    const textX = align === 'left' ? 54 : 384;
    ctx.fillStyle = ink;
    ctx.font = 'bold 56px monospace';
    ctx.fillText(title, textX, 92, 660);
    ctx.fillStyle = '#c8ddd5';
    ctx.font = '26px monospace';
    ctx.fillText(subtitle, textX, 137, 660);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ map: texture })
    );
    face.position.set(x, y, z);
    parent.add(face);
    return face;
}

const steel = material(0x405453, .65, .36);
const charcoal = material(0x1a2323, .23);
const black = material(0x101715, .1);
const wood = material(0x805036, .06, .76);
const oak = material(0xa46a46, .03, .65);
const mint = glow(0x87ffe1);
const cyan = glow(0xb7f9ff);
const amber = glow(0xffca84);
const violet = glow(0xe0adff);

function stage(wallColor, accent, target, distance) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101a1b);
    const root = group(scene, 0, 0, 0);
    box(root, material(0x323d3c, .15), 0, -.14, 0, 11, .26, 8);
    const seam = material(0x24302f);
    for (let x = -5; x <= 5; x++) box(root, seam, x, -.005, 0, .014, .012, 8);
    for (let z = -3; z <= 4; z++) box(root, seam, 0, -.004, z, 11, .012, .014);
    box(root, material(wallColor, .1), 0, 2.4, -2.15, 11, 4.8, .18);
    for (let x = -5; x <= 5; x++) box(root, charcoal, x, 2.4, -2.045, .034, 4.8, .025);
    box(root, charcoal, 0, .1, -2.02, 11, .18, .065);
    box(root, glow(accent), 0, .22, -2.003, 10.8, .018, .012);

    scene.add(new THREE.HemisphereLight(0xd0e8ff, 0x54645a, 1.35));
    const key = new THREE.DirectionalLight(0xffedd7, 2.2);
    key.position.set(-3.5, 6, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    key.shadow.normalBias = .025;
    scene.add(key);
    const rim = new THREE.PointLight(accent, 27, 10);
    rim.position.set(3, 2.7, .6);
    scene.add(rim);
    return { scene, root, target: new THREE.Vector3(...target), distance };
}

function foliage(parent, shade, x, y, z, size, seed, flower = false) {
    const plant = group(parent, x, y, z);
    plant.scale.setScalar(size);
    const rng = randomFrom(seed);
    const stem = material(0x466339);
    const greens = [shade, material(0x42974c), material(0x76a851), material(0x246143)];
    const flowerMaterial = material(0xadad65, 0, .85);
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(-.075, .11, -.072, .17);
    leafShape.quadraticCurveTo(-.065, .26, 0, .36);
    leafShape.quadraticCurveTo(.065, .26, .072, .17);
    leafShape.quadraticCurveTo(.075, .11, 0, 0);
    const leafGeometry = new THREE.ShapeGeometry(leafShape, 5);
    for (const surface of greens) surface.side = THREE.DoubleSide;
    tube(plant, stem, [0, 0, 0], [0, 1.24, 0], .018);
    for (let i = 0; i < 12; i++) {
        const angle = i * 2.39996;
        const level = .18 + i * .081;
        const span = .49 - i * .023;
        const tip = [Math.cos(angle) * span, level + .13, Math.sin(angle) * span];
        tube(plant, stem, [0, level, 0], tip, .009);
        for (let j = -1; j <= 1; j++) {
            const leaf = mesh(plant, leafGeometry, greens[(i + j + 1) % greens.length], ...tip);
            leaf.rotation.order = 'YXZ';
            leaf.rotation.set(.8 + rng() * .4, -angle + Math.PI / 2 + j * .55, j * .25);
            leaf.scale.setScalar(.75 + rng() * .48);
        }
        if (flower && i >= 3) {
            const branch = [tip[0] * .67, tip[1] + .045, tip[2] * .67];
            for (let j = -1; j <= 1; j++) {
                const leaf = mesh(plant, leafGeometry, greens[(i + j + 1) % greens.length], ...branch);
                leaf.rotation.order = 'YXZ';
                leaf.rotation.set(.92, -angle + Math.PI / 2 + j * .76, j * .22);
                leaf.scale.setScalar(.64 + rng() * .38);
            }
            oval(plant, flowerMaterial, branch[0], branch[1] + .025, branch[2], .067, .105, .063);
        }
    }
    if (flower) oval(plant, flowerMaterial, 0, 1.24, 0, .085, .16, .075);
    return plant;
}

function planter(parent, x, z, radius = .47) {
    const base = group(parent, x, 0, z);
    cylinder(base, steel, 0, .065, 0, radius * 1.11, radius * 1.11, .13);
    cylinder(base, charcoal, 0, .32, 0, radius, radius * .78, .48);
    cylinder(base, steel, 0, .565, 0, radius * 1.035, radius, .06);
    cylinder(base, material(0x35261e), 0, .602, 0, radius * .92, radius * .92, .025);
    const rng = randomFrom(73);
    for (let i = 0; i < 22; i++) {
        const angle = rng() * 6.283;
        const offset = Math.sqrt(rng()) * radius * .87;
        oval(base, material(i % 4 ? 0x50372b : 0xac9673), Math.cos(angle) * offset, .618,
            Math.sin(angle) * offset, .016, .012, .018);
    }
    return base;
}

function growRoom() {
    const view = stage(0x28413e, 0x5fd8d2, [0, 1.52, -.12], 5.85);
    const { root, scene } = view;
    const fabric = material(0x5d6968, .35, .52);
    // Open front with a recessed interior and folded door flaps.
    box(root, fabric, 0, 1.62, -1.38, 2.98, 3.09, .09);
    box(root, fabric, 0, .06, -.17, 2.98, .12, 2.46);
    box(root, charcoal, 0, 3.17, -.17, 3.1, .15, 2.51);
    for (const side of [-1, 1]) {
        box(root, fabric, side * 1.5, 1.62, -.18, .085, 3.13, 2.48);
        box(root, charcoal, side * 1.5, 1.62, 1.08, .11, 3.15, .15);
        box(root, mint, side * 1.5, 1.62, 1.158, .018, 2.92, .014);
        const flap = box(root, charcoal, side * 1.67, 1.55, .91, .45, 2.95, .09);
        flap.rotation.y = side * -.8;
        for (let i = 0; i < 10; i++) {
            box(root, material(i % 2 ? 0x657572 : 0x526361, .3), side * 1.443,
                1.64, -1.27 + i * .233, .008, 2.94, .211);
        }
    }
    for (let i = 0; i < 12; i++) {
        box(root, material(i % 2 ? 0x63716d : 0x596563, .3), -1.35 + i * .245, 1.61,
            -1.325, .226, 2.97, .009);
    }
    box(root, charcoal, 0, 2.68, -.18, 2.3, .11, 1.27);
    const panels = [];
    for (let i = 0; i < 5; i++) {
        const x = -.86 + i * .43;
        tube(root, steel, [x, 3.11, -.68], [x, 2.72, -.68], .014);
        panels.push(box(root, glow(0xb9eeff), x, 2.614, -.18, .23, .033, 1.08));
    }
    const lamp = new THREE.PointLight(0xb5fbff, 20, 5);
    lamp.position.set(0, 2.5, -.15);
    scene.add(lamp);
    const duct = cylinder(root, charcoal, 1.02, 2.93, -.61, .19, .19, .85);
    duct.rotation.x = Math.PI / 2;
    for (let i = 0; i < 10; i++) {
        const rib = mesh(root, geometries.ring, steel, 1.02, 2.93, -.97 + i * .08);
        rib.scale.setScalar(.192);
    }

    box(root, charcoal, -2.24, .84, -.84, .93, 1.65, .66);
    box(root, steel, -2.24, 1.68, -.84, .97, .045, .72);
    sign(root, -2.24, 1.29, -.5, .72, .24, 'HOME GROW', 'BOTANICAL LAB', '#85ffdf');
    for (let i = 0; i < 5; i++) box(root, steel, -2.24, .37 + i * .09, -.5, .61, .021, .015);
    const sidePlant = planter(root, 2.18, -.54, .34);
    foliage(sidePlant, material(0x41826a), 0, .62, 0, .51, 31);

    const mainPot = planter(root, 0, .36);
    const stages = [false, true].map(flower => foliage(
        mainPot, material(0x368554), 0, .63, 0, 1, 294, flower
    ));
    const status = box(root, mint, 0, .046, 1.095, 1.53, .036, .036);
    view.update = ({ planted, progress, bloom, ready }) => {
        for (const [i, plant] of stages.entries()) {
            plant.visible = planted && i === Number(progress >= 62);
            plant.scale.setScalar(.22 + .99 * Math.min(1, Math.max(0, progress / 100)));
        }
        lamp.color.setHex(bloom ? 0xffb68e : 0xb5fbff);
        for (const panel of panels) panel.material.color.setHex(bloom ? 0xffc4a8 : 0xb9eeff);
        status.material = ready ? amber : mint;
    };
    return view;
}

function shelf(parent, x, z, width, height, depth, levels, board = charcoal) {
    const rack = group(parent, x, 0, z);
    for (const side of [-1, 1]) {
        for (const edge of [-1, 1]) {
            box(rack, steel, side * width / 2, height / 2, edge * depth / 2, .067, height, .067);
        }
    }
    for (const level of levels) box(rack, board, 0, level, 0, width + .06, .08, depth + .06);
    return rack;
}

function vaultRoom() {
    const view = stage(0x274249, 0x66e8ff, [0, 1.58, -.14], 5.55);
    const { root } = view;
    const glass = new THREE.MeshPhysicalMaterial({
        color: 0x83dfff, transparent: true, opacity: .09, roughness: .12, metalness: .25, depthWrite: false
    });
    box(root, steel, 0, .19, -.42, 3.6, .38, 1.27);
    box(root, steel, 0, 2.88, -.42, 3.6, .34, 1.27);
    box(root, material(0x304e59, .36), 0, 1.52, -1.04, 3.52, 2.55, .09);
    for (const side of [-1, 1]) {
        box(root, steel, side * 1.78, 1.53, -.41, .11, 2.61, 1.24);
        box(root, cyan, side * 1.68, 1.53, .19, .037, 2.43, .045);
        const pane = box(root, glass, side * .86, 1.52, .227, 1.67, 2.47, .025);
        pane.castShadow = false;
        pane.renderOrder = 1;
        box(root, steel, side * .13, 1.49, .29, .065, .52, .07);
    }
    sign(root, 0, 2.879, .23, 1.63, .26, 'SEMENA', '2.0 °C   /   40 % RH', '#a9f8ff');
    const bagColors = [0x96c5ba, 0x62aba9, 0xc291ce, 0xb7c587, 0x7497c0, 0xd6b379];
    for (let row = 0; row < 3; row++) {
        const y = .48 + row * .72;
        box(root, material(0x60818d, .6, .29), 0, y, -.43, 3.43, .059, 1.13);
        box(root, cyan, 0, y, .145, 3.44, .021, .026);
        for (let i = 0; i < 9; i++) {
            const x = -1.43 + i * .355;
            const packet = group(root, x, y + .254, -.36 + (i % 2) * .11);
            packet.rotation.y = -.11 + (i % 4) * .06;
            box(packet, material(bagColors[(row + i) % bagColors.length]), 0, 0, 0, .225, .427, .051);
            box(packet, charcoal, 0, .026, .029, .17, .143, .009);
            box(packet, cyan, 0, .027, .035, .075, .012, .004);
            box(packet, steel, 0, .182, .031, .212, .025, .007);
        }
    }
    for (const side of [-1, 1]) {
        box(root, charcoal, side * 2.33, .76, -.63, .83, 1.51, .84);
        for (let y = .38; y < 1.5; y += .22) box(root, steel, side * 2.33, y, -.2, .7, .03, .023);
    }
    return view;
}

function bottle(parent, x, y, z, color, height = .36) {
    cylinder(parent, material(color, .14, .42), x, y + height * .46, z, .092, .096, height * .92);
    cylinder(parent, material(0xe2d6b9), x, y + height * .45, z, .098, .098, height * .34);
    cylinder(parent, charcoal, x, y + height * .96, z, .055, .06, height * .13);
}

function shopRoom() {
    const view = stage(0x40332b, 0xffbc79, [0, 1.56, -.2], 6.28);
    const { root, scene } = view;
    const bulbs = new THREE.PointLight(0xffc075, 24, 8);
    bulbs.position.set(-1.35, 2.9, .9);
    scene.add(bulbs);
    const levels = [.23, .91, 1.61, 2.3];
    for (const side of [-1, 1]) {
        const rack = shelf(root, side * 1.52, -1.37, 2.88, 2.78, .8, levels, wood);
        for (const [row, y] of levels.entries()) {
            for (let i = 0; i < 6; i++) {
                const x = -1.14 + i * .45;
                if ((i + row) % 3 === 0) {
                    bottle(rack, x, y + .04, .065, [0x346150, 0x8a5735, 0x395372][row % 3], .32 + i % 2 * .15);
                    bottle(rack, x + .18, y + .04, .1, 0x48693d, .28);
                } else {
                    const color = [0x9d8053, 0x596653, 0x4c6e72, 0x846447][(i + row) % 4];
                    const height = .32 + ((i + row) % 3) * .085;
                    box(rack, material(color), x, y + .04 + height / 2, .045, .34, height, .29);
                    box(rack, material(0xcdb28a), x, y + height * .65, .195, .22, .053, .009);
                }
            }
            box(rack, amber, 0, y - .055, .434, 2.76, .018, .018);
        }
    }
    box(root, wood, .37, .48, .84, 2.95, .96, .97);
    for (let i = 0; i < 13; i++) box(root, i % 2 ? oak : wood, -.96 + i * .221, .51, 1.333, .202, .87, .043);
    box(root, oak, .37, .99, .84, 3.09, .13, 1.08);
    sign(root, .37, .54, 1.36, 1.2, .32, 'U BOBA', 'PĚSTITELSKÉ POTŘEBY', '#ffd193');
    box(root, charcoal, .83, 1.099, .86, .42, .095, .34);
    box(root, steel, .83, 1.255, .86, .079, .24, .082);
    const terminal = box(root, charcoal, .83, 1.4, .86, .42, .245, .058);
    terminal.rotation.x = -.24;
    const demo = planter(root, -1.98, .76, .3);
    foliage(demo, material(0x2d8065), 0, .62, 0, .64, 140);
    for (const x of [-1.45, 1.46]) {
        tube(root, charcoal, [x, 4.2, .31], [x, 2.95, .31], .021);
        cylinder(root, charcoal, x, 2.94, .31, .1, .28, .22);
        cylinder(root, amber, x, 2.82, .31, .21, .21, .031);
    }
    return view;
}

function dryingRoom() {
    const view = stage(0x2b3544, 0x94a7ff, [0, 1.55, -.12], 5.92);
    const { root } = view;
    const levels = [.43, 1.01, 1.59, 2.17];
    const rack = shelf(root, -.53, -.27, 2.72, 2.84, 1.48, []);
    const batches = [];
    for (const [row, y] of levels.entries()) {
        for (const edge of [-1, 1]) {
            box(rack, steel, 0, y, edge * .72, 2.75, .055, .064);
            box(rack, steel, edge * 1.33, y, 0, .05, .055, 1.43);
        }
        for (let i = 0; i < 22; i++) box(rack, steel, -1.28 + i * .122, y, 0, .009, .013, 1.42);
        for (let i = 0; i < 12; i++) box(rack, steel, 0, y, -.68 + i * .123, 2.62, .013, .009);
        const batch = group(rack, 0, y, 0);
        const rng = randomFrom(205 + row);
        for (let i = 0; i < 14; i++) {
            const cluster = oval(batch, material(i % 3 ? 0x839153 : 0x526738),
                -1.1 + (i % 7) * .36 + rng() * .1, .08 + rng() * .05, -.35 + .63 * Math.floor(i / 7),
                .11, .065 + rng() * .047, .138);
            cluster.rotation.y = rng() * 6.28;
        }
        batches.push(batch);
    }

    box(root, charcoal, -.53, 2.87, -.27, 2.8, .14, 1.52);
    box(root, violet, -.53, 2.793, .38, 2.56, .02, .038);
    sign(root, -.53, 2.87, .498, 1.44, .22, 'SUŠÁRNA', 'SUŠENÍ A ZRÁNÍ', '#c9baff');
    box(root, charcoal, 1.63, .58, -.48, 1.29, 1.15, .79);
    box(root, steel, 1.63, 1.18, -.48, 1.38, .076, .86);
    const jars = [];
    const glass = new THREE.MeshPhysicalMaterial({
        color: 0x92a4b2, transparent: true, opacity: .35, roughness: .25, metalness: .16, depthWrite: false
    });
    for (let i = 0; i < 5; i++) {
        const jar = group(root, 1.15 + (i % 3) * .38, 1.221, -.7 + Math.floor(i / 3) * .36);
        const contents = cylinder(jar, material(0x839153), 0, .121, 0, .103, .105, .205);
        const jarGlass = cylinder(jar, glass, 0, .19, 0, .12, .126, .36);
        jarGlass.castShadow = false;
        cylinder(jar, steel, 0, .376, 0, .124, .124, .047);
        jars.push(contents);
    }
    view.update = ({ drying, filled }) => {
        batches.forEach((batch, i) => { batch.visible = i < drying; });
        jars.forEach((jar, i) => { jar.visible = i < filled; });
    };
    return view;
}

function clubRoom() {
    const view = stage(0x352a44, 0xcd9aff, [0, 1.46, -.2], 6.15);
    const { root, scene } = view;
    const lamp = new THREE.PointLight(0xffc079, 19, 6);
    lamp.position.set(-2.1, 2.6, .57);
    scene.add(lamp);
    const velvet = material(0x254b4c, .03, .93);
    const cushion = material(0x356564, .02, .87);
    box(root, material(0x4e374b), -.45, .015, .65, 3.39, .04, 1.89);
    box(root, charcoal, -1.06, .18, -.71, 3.17, .26, 1.08);
    box(root, velvet, -1.06, .82, -1.095, 3.27, .87, .38);
    for (let i = 0; i < 3; i++) {
        const x = -2.06 + i;
        box(root, cushion, x, .43, -.53, .96, .2, .71);
        box(root, velvet, x, .86, -.875, .95, .66, .2);
    }
    for (const x of [-2.62, .5]) box(root, velvet, x, .54, -.6, .33, .6, 1.02);
    cylinder(root, steel, -.69, .32, .68, .09, .23, .63);
    cylinder(root, oak, -.69, .65, .68, .63, .64, .075, 48);
    cylinder(root, material(0xe1bfb0), -.84, .761, .72, .084, .071, .14);
    box(root, material(0x994f6a), -.49, .707, .61, .25, .041, .17).rotation.y = .24;
    sign(root, -1.06, 2.14, -2.015, 2.74, .73, 'BOTANICAL CLUB', 'HOME GROW', '#e2b8ff');
    box(root, violet, -1.06, 1.67, -1.985, 2.73, .023, .046);
    const rack = shelf(root, 1.76, -1.12, 1.64, 2.14, .64, [.25, .77, 1.32, 1.87], wood);
    for (let row = 0; row < 3; row++) {
        const y = .3 + row * .535;
        box(rack, violet, 0, y - .094, .343, 1.54, .02, .02);
        for (let i = 0; i < 5; i++) {
            bottle(rack, -.58 + i * .284, y, .015, [0x664b83, 0x3e7869, 0x795936][(i + row) % 3], .29 + .055 * (i % 2));
        }
    }
    const plant = planter(root, 2.16, .55, .34);
    foliage(plant, material(0x4c946c), 0, .62, 0, .86, 95);
    cylinder(root, steel, -2.94, .98, -.53, .03, .034, 1.95);
    cylinder(root, amber, -2.94, 2.02, -.53, .19, .31, .33);
    return view;
}

const build = { grow: growRoom, seeds: vaultRoom, gear: shopRoom, dry: dryingRoom, biz: clubRoom };
const views = new Map();
const canvas = document.createElement('canvas');
canvas.className = 'studio-canvas';
canvas.tabIndex = 0;
const roomNames = {
    grow: 'Pěstírna', seeds: 'Vitrína se semínky', gear: 'Obchod U Boba',
    dry: 'Sušárna', biz: 'Klubovna'
};
const camera = new THREE.PerspectiveCamera(35, 1, .1, 40);
const resize = new ResizeObserver(scheduleFrame);
let renderer;
let visible;
let frame = 0;
let drag;

function scheduleFrame() {
    if (visible && !frame) frame = requestAnimationFrame(draw);
}

function draw() {
    frame = 0;
    if (!visible) return;
    const { view, viewport } = visible;
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    if (!(width && height)) return;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    if (canvas.width !== Math.floor(width * pixelRatio) || canvas.height !== Math.floor(height * pixelRatio)) {
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);
    }
    camera.aspect = width / height;
    const distance = view.distance * Math.max(1, 1.47 / camera.aspect);
    const radius = distance * Math.cos(view.pitch);
    camera.position.set(
        view.target.x + radius * Math.sin(view.yaw),
        view.target.y + distance * Math.sin(view.pitch),
        view.target.z + radius * Math.cos(view.yaw)
    );
    camera.lookAt(view.target);
    camera.updateProjectionMatrix();
    renderer.render(view.scene, camera);
    viewport.classList.add('has-3d');
}

function clearViewport() {
    if (!visible) return;
    resize.unobserve(visible.viewport);
    visible.viewport.classList.remove('has-3d');
    delete visible.viewport.dataset.viewing;
    visible = undefined;
    drag = undefined;
}

function show({ detail: { name, data } }) {
    const viewport = document.querySelector('[data-studio="' + name + '"]');
    if (!viewport || !Object.hasOwn(build, name)) return;
    if (!renderer) {
        try {
            renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            renderer.shadowMap.autoUpdate = false;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.23;
        } catch {
            window.removeEventListener('homegrow:scene', show);
            return;
        }
    }
    if (!views.has(name)) {
        views.set(name, { ...build[name](), yaw: .16, pitch: .11, data: '' });
    }
    const view = views.get(name);
    if (visible?.view !== view) {
        clearViewport();
        canvas.setAttribute('aria-label', roomNames[name] + ' ve 3D. Pohled ovládáš tažením nebo šipkami.');
        viewport.prepend(canvas);
        visible = { view, viewport };
        resize.observe(viewport);
        renderer.shadowMap.needsUpdate = true;
        scheduleFrame();
    }
    const newData = JSON.stringify(data);
    if (view.data !== newData) {
        view.data = newData;
        view.update?.(data);
        renderer.shadowMap.needsUpdate = true;
        scheduleFrame();
    }
}

function orbit(x, y) {
    if (!visible) return;
    const { view } = visible;
    view.yaw = THREE.MathUtils.clamp(view.yaw + x, -.57, .57);
    view.pitch = THREE.MathUtils.clamp(view.pitch + y, -.07, .47);
    scheduleFrame();
}

canvas.addEventListener('pointerdown', event => {
    if (!visible || !event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    visible.viewport.dataset.viewing = '';
});
canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    orbit((drag.x - event.clientX) * .0045, (event.clientY - drag.y) * .0045);
    drag.x = event.clientX;
    drag.y = event.clientY;
});
canvas.addEventListener('lostpointercapture', event => {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    if (visible) delete visible.viewport.dataset.viewing;
});
canvas.addEventListener('keydown', event => {
    const moves = { ArrowLeft: [-.07, 0], ArrowRight: [.07, 0], ArrowUp: [0, .06], ArrowDown: [0, -.06] };
    if (!Object.hasOwn(moves, event.key)) return;
    event.preventDefault();
    orbit(...moves[event.key]);
});
document.addEventListener('click', event => {
    if (!event.target.closest('.studio-camera-reset') || !visible) return;
    visible.view.yaw = .16;
    visible.view.pitch = .11;
    scheduleFrame();
});
canvas.addEventListener('webglcontextlost', () => {
    clearViewport();
    window.removeEventListener('homegrow:scene', show);
});
window.addEventListener('resize', scheduleFrame);
window.addEventListener('homegrow:scene', show);
if (window.homeGrowScene) show({ detail: window.homeGrowScene });
