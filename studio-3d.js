import * as THREE from './vendor/three.module.min.js';
import { createSpecimen } from './studio-plant.js?v=odrudy1';

const materials = new Map();
const textures = new Map();
const labels = new Map();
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

function surfaceTexture(kind) {
    if (textures.has(kind)) return textures.get(kind);
    const tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    const paint = tile.getContext('2d');
    const pixels = paint.createImageData(tile.width, tile.height);
    const rand = randomFrom(141);
    const grain = Math.PI * 2 / tile.width;
    for (let y = 0; y < tile.height; y++) {
        for (let x = 0; x < tile.width; x++) {
            const waves = Math.sin(x * grain * 2) * Math.cos(y * grain * 3);
            const fleck = rand() - .5;
            let detail = waves * 9 + fleck * 38;
            if (kind === 'wood') {
                detail = Math.sin(y * grain * 19 + waves * 2 + Math.sin(x * grain * 3)) * 22
                    + Math.sin(y * grain * 7 + waves) * 12 + fleck * 14;
            }
            if (kind === 'cloth') {
                detail = ((x & 3) < 2 ? 9 : -9) + ((y & 3) < 2 ? 9 : -9) + fleck * 25;
            }
            if (kind === 'foil') {
                detail = Math.sin((x + y) * grain * 18) * 10 + Math.sin((x - y) * grain * 14) * 9
                    + waves * 16 + fleck * 11;
            }
            const offset = (y * tile.width + x) * 4;
            pixels.data.fill(204 + detail, offset, offset + 3);
            pixels.data[offset + 3] = 255;
        }
    }
    paint.putImageData(pixels, 0, 0);
    const texture = new THREE.CanvasTexture(tile);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    textures.set(kind, texture);
    return texture;
}

function textured(color, kind, metalness = 0, roughness = .82) {
    const id = [kind, color, metalness, roughness].join('/');
    if (!materials.has(id)) {
        const pattern = surfaceTexture(kind);
        materials.set(id, new THREE.MeshStandardMaterial({
            color, metalness, roughness, map: pattern, bumpMap: pattern, bumpScale: kind === 'wood' ? .025 : .009
        }));
    }
    return materials.get(id);
}

function textiles(color) {
    return textured(color, 'cloth', 0, .96);
}

function softenBox() {
    const geometry = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6);
    const p = geometry.attributes.position;
    const v = new THREE.Vector3();
    const core = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        core.copy(v).clampScalar(-.365, .365);
        v.sub(core).normalize().multiplyScalar(.135).add(core);
        p.setXYZ(i, v.x, v.y, v.z);
    }
    geometry.computeVertexNormals();
    return geometry;
}

function softBox(parent, surface, x, y, z, w, h, d) {
    geometries.soft ??= softenBox();
    const object = mesh(parent, geometries.soft, surface, x, y, z);
    object.scale.set(w, h, d);
    return object;
}

function packaging(parent, x, y, z, width, height, name, tint) {
    const key = [name, tint].join('/');
    if (!labels.has(key)) {
        const canvas = document.createElement('canvas');
        canvas.width = 192;
        canvas.height = 192;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#efe6d2';
        ctx.fillRect(0, 0, 192, 192);
        ctx.fillStyle = tint;
        ctx.fillRect(0, 0, 192, 108);
        ctx.strokeStyle = '#fff1cb';
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.ellipse(96 + i * 7 - 7, 61, 13, 30, (i - 1) * .45, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = '#191d17';
        ctx.font = 'bold 27px sans-serif';
        ctx.fillText(name, 96, 144, 173);
        ctx.font = '12px monospace';
        ctx.fillText('HOMEGROW', 96, 166);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        labels.set(key, new THREE.MeshStandardMaterial({ map: texture, roughness: .83 }));
    }
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(width, height), labels.get(key));
    decal.position.set(x, y, z);
    parent.add(decal);
    return decal;
}

function sign(parent, x, y, z, width, height, title, subtitle, ink) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#151a14';
    ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(13, 13, 742, 166);
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    ctx.font = 'bold 57px Georgia, serif';
    ctx.fillText(title, 384, 92, 660);
    ctx.fillStyle = '#c8ddd5';
    ctx.font = '23px monospace';
    ctx.fillText(subtitle, 384, 137, 660);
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
const wood = textured(0xa16a43, 'wood', .06, .76);
const oak = textured(0xb98859, 'wood', .03, .64);
const darkMat = textiles(0x242f29);
const mint = glow(0x87ffe1);
const cyan = glow(0xb7f9ff);
const amber = glow(0xffca84);
const violet = glow(0xe0adff);

function stage(wallColor, accent, target, distance, style = 'lab') {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101a1b);
    const root = group(scene, 0, 0, 0);
    const woodFloor = style === 'shop' || style === 'club';
    box(root, woodFloor ? textured(0x6c5137, 'wood') : textured(0x485048, 'stone', .12), 0, -.14, 0, 11, .26, 8);
    const joints = [];
    const rows = woodFloor ? 17 : 8;
    const width = woodFloor ? 2.3 : 1.1;
    for (let i = 0; i < rows; i++) {
        const z = -4 + i * 8 / rows;
        joints.push([0, z, 11, .012]);
        for (let x = -4.9 + (i % 2) * width * .5; x <= 5.1; x += width) {
            joints.push([x, z + 4 / rows, .012, 8 / rows]);
        }
    }
    const seams = new THREE.InstancedMesh(geometries.box, material(0x232a24), joints.length);
    const joint = new THREE.Object3D();
    for (const [i, [x, z, w, d]] of joints.entries()) {
        joint.position.set(x, -.004, z);
        joint.scale.set(w, .012, d);
        joint.updateMatrix();
        seams.setMatrixAt(i, joint.matrix);
    }
    seams.receiveShadow = true;
    root.add(seams);
    box(root, textured(wallColor, 'stone', .08), 0, 2.4, -2.15, 11, 4.8, .18);
    if (style === 'shop') {
        for (let i = 0; i < 17; i++) {
            box(root, i % 2 ? charcoal : wood, -5.02 + i * .62, 2.14, -2.00, .06, 4.26, .11);
        }
        box(root, material(0x5e4233), 0, 2.89, -1.98, 10.8, .072, .095);
    } else if (style === 'club') {
        box(root, textiles(0x404337), 0, .61, -2.03, 10.5, 1.02, .07);
        box(root, wood, 0, 1.15, -1.98, 10.5, .074, .105);
        for (let i = 0; i < 8; i++) {
            const x = -4.65 + i * 1.33;
            box(root, charcoal, x, 2.72, -2.035, .04, 3.05, .045);
        }
    } else {
        for (let x = -5; x <= 5; x++) box(root, charcoal, x, 2.4, -2.045, .025, 4.8, .025);
    }
    box(root, charcoal, 0, .1, -2.02, 11, .18, .065);
    box(root, material(accent, .24), 0, .22, -2.003, 10.8, .013, .012);

    const ambient = new THREE.HemisphereLight(0xe9f2dc, 0x725747, 1.51);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(0xffedcf, 2.34);
    key.position.set(-3.5, 6, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    key.shadow.normalBias = .018;
    key.shadow.bias = -.00025;
    scene.add(key);
    const rim = new THREE.PointLight(accent, 24, 10);
    rim.position.set(3, 2.7, .6);
    scene.add(rim);
    return { scene, root, target: new THREE.Vector3(...target), distance, ambient, key, rim };
}

function decorPlant(parent, color, y, size, seed) {
    const rng = randomFrom(seed);
    const plant = group(parent, 0, y, 0);
    plant.scale.setScalar(size);
    const leaf = new THREE.Shape();
    leaf.moveTo(0, 0);
    leaf.bezierCurveTo(-.19, .18, -.19, .46, 0, .65);
    leaf.bezierCurveTo(.19, .46, .19, .18, 0, 0);
    const blade = new THREE.ShapeGeometry(leaf, 12);
    const positions = blade.attributes.position;
    for (let i = 0; i < positions.count; i++) {
        const y = positions.getY(i);
        positions.setZ(i, Math.sin(y / .65 * Math.PI) * .09 - Math.abs(positions.getX(i)) * .38);
    }
    blade.computeVertexNormals();
    const leafMaterials = [color, 0x4a7141, 0x7f8745].map(tone =>
        new THREE.MeshPhysicalMaterial({ color: tone, roughness: .58, side: THREE.DoubleSide, sheen: .45 })
    );
    for (let i = 0; i < 13; i++) {
        const angle = i * 2.39996;
        const radius = .27 + rng() * .22;
        const tip = [Math.sin(angle) * radius, .29 + rng() * .60, Math.cos(angle) * radius];
        tube(plant, material(0x49643e), [0, 0, 0], tip, .012);
        const surface = mesh(plant, blade, leafMaterials[i % 3], ...tip);
        surface.rotation.order = 'YXZ';
        surface.rotation.set(.63 + rng() * .42, angle, (rng() - .5) * .4);
        surface.scale.setScalar(.53 + rng() * .50);
    }
}

function planter(parent, x, z, radius = .47, fabric = false) {
    const base = group(parent, x, 0, z);
    const saucer = material(fabric ? 0x323b34 : 0x503e2c, .15, .71);
    const rim = material(fabric ? 0x3c453c : 0x826443, .1, .78);
    const pot = fabric ? textiles(0x3e4940) : textured(0x9e694b, 'stone');
    cylinder(base, saucer, 0, .057, 0, radius * 1.09, radius * 1.06, .105, 40);
    cylinder(base, pot, 0, .33, 0, radius, radius * .76, .49, 40);
    cylinder(base, rim, 0, .57, 0, radius * 1.035, radius * 1.009, .065, 40);
    cylinder(base, textured(0x39281d, 'stone'), 0, .597, 0, radius * .91, radius * .91, .025, 40);
    const rng = randomFrom(73);
    const gravel = new THREE.InstancedMesh(geometries.sphere, material(0xffffff, 0, .95), 110);
    const pebble = new THREE.Object3D();
    const colors = [0x37271c, 0x453221, 0x5d422c, 0x705c45, 0x958572];
    for (let i = 0; i < gravel.count; i++) {
        const angle = rng() * Math.PI * 2;
        const offset = Math.sqrt(rng()) * radius * .89;
        const scale = .006 + rng() * .019;
        pebble.position.set(Math.cos(angle) * offset, .609 + rng() * .006, Math.sin(angle) * offset);
        pebble.scale.set(scale, scale * .45, scale * 1.26);
        pebble.rotation.y = angle;
        pebble.updateMatrix();
        gravel.setMatrixAt(i, pebble.matrix);
        gravel.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    }
    gravel.receiveShadow = true;
    base.add(gravel);
    if (fabric) {
        for (const side of [-1, 1]) {
            tube(base, charcoal, [side * radius * .9, .51, -.11], [side * radius * 1.13, .53, -.09], .024);
            tube(base, charcoal, [side * radius * 1.13, .53, -.09], [side * radius * 1.13, .53, .09], .024);
            tube(base, charcoal, [side * radius * 1.13, .53, .09], [side * radius * .9, .51, .11], .024);
        }
        box(base, material(0x8b886a), 0, .37, radius * .915, .21, .092, .012);
    }
    return base;
}

// Slightly buckled reflective cloth between the poles, with tension towards the seams.
function lining(width, height, seed) {
    const geo = new THREE.PlaneGeometry(width, height, 38, 38);
    const vertices = geo.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
        const x = vertices.getX(i) / width, y = vertices.getY(i) / height;
        const envelope = Math.cos(x * Math.PI) * Math.cos(y * Math.PI);
        const folds = Math.sin(24*x + 8*y + 3*Math.sin(5*y+seed))
            + .48*Math.sin(49*x - 17*y + 4*Math.sin(3*x+seed));
        vertices.setZ(i, envelope * folds * .048);
    }
    geo.computeVertexNormals();
    return geo;
}

function growRoom() {
    const view = stage(0x20372e, 0x558c6c, [0, 1.24, .10], 4.60);
    const { root, scene } = view;
    const fabric = textured(0x52665b, 'foil', .23, .57);
    // Open front with a recessed interior and folded door flaps.
    box(root, fabric, 0, 1.62, -1.38, 2.98, 3.09, .09);
    box(root, fabric, 0, .06, -.17, 2.98, .12, 2.46);
    box(root, charcoal, 0, 3.17, -.17, 3.1, .15, 2.51);
    for (const side of [-1, 1]) {
        box(root, fabric, side * 1.5, 1.62, -.18, .085, 3.13, 2.48);
        box(root, charcoal, side * 1.5, 1.62, 1.08, .11, 3.15, .15);
        box(root, material(0x8b9e74, .22), side * 1.5, 1.62, 1.158, .019, 2.92, .014);
        const flap = box(root, charcoal, side * 1.67, 1.55, .91, .45, 2.95, .09);
        flap.rotation.y = side * -.8;
        const inner = mesh(root, lining(2.45, 3.03, side), textured(0x928e89,'foil',.36,.52), side*1.44,1.62,-.17);
        inner.rotation.y = -side * Math.PI / 2;
        tube(root, steel,[side*1.39,.13,-1.22],[side*1.39,3.06,-1.22],.025);
        tube(root, steel,[side*1.39,3.06,-1.22],[side*1.39,3.06,.98],.025);
    }
    mesh(root, lining(2.86, 3.03, 4), textured(0x999790,'foil',.38,.50),0,1.62,-1.29);
    // Raised waterproof tray catches the light at the foot of the pots.
    const tray = textured(0x292e2a,'stone',.16,.4);
    box(root,tray,0,.114,-.09,2.82,.05,2.16);
    for (const x of [-1.39,1.39]) box(root,charcoal,x,.162,-.09,.035,.10,2.18);
    for (const z of [-1.16,.98]) box(root,charcoal,0,.162,z,2.81,.10,.035);
    const panels = [];
    for (const z of [-.71,.38]) {
        box(root,steel,0,2.76,z,2.18,.07,.06);
        for (const side of [-1,1]) tube(root,black,[side*.8,2.8,z],[side*.62,3.13,z],.012);
    }
    for (let i = 0; i < 6; i++) {
        const x = -.96+i*.384;
        box(root,charcoal,x,2.71,-.17,.13,.08,1.38);
        panels.push(box(root,glow(0xffeed2),x,2.663,-.17,.091,.014,1.32));
    }
    const lamp = new THREE.PointLight(0xf0ffe2, 8, 5);
    lamp.position.set(0, 2.5, -.15);
    scene.add(lamp);
    const specimenFill = new THREE.PointLight(0xfff4dc, 7, 4.8);
    specimenFill.position.set(-.77, 1.76, 1.7);
    scene.add(specimenFill);
    const duct = cylinder(root, charcoal, 1.02, 2.93, -.61, .19, .19, .85);
    duct.rotation.x = Math.PI / 2;
    for (let i = 0; i < 10; i++) {
        const rib = mesh(root, geometries.ring, steel, 1.02, 2.93, -.97 + i * .08);
        rib.scale.setScalar(.192);
    }

    const fan = group(root, .96, 1.73, -1.24);
    fan.rotation.y = -.24;
    const frame = cylinder(fan, charcoal, 0, 0, 0, .30, .31, .12, 40);
    frame.rotation.x = Math.PI / 2;
    const inset = cylinder(fan, black, 0, 0, .066, .258, .258, .012, 40);
    inset.rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i++) {
        const rotor = group(fan, 0, 0, .083);
        rotor.rotation.z = i * Math.PI * 2 / 5;
        oval(rotor, material(0x829083, .32, .53), .060, .139, 0, .059, .103, .011).rotation.z = -.35;
    }
    for (const radius of [.075, .135, .195, .251, .282]) {
        const grill = mesh(fan, geometries.ring, steel, 0, 0, .101);
        grill.scale.setScalar(radius);
    }
    tube(root, black, [.96, 1.44, -1.23], [.96, .88, -1.25], .011);
    tube(root, black, [.96, .88, -1.25], [1.36, .71, -1.26], .011);

    box(root, charcoal, -2.24, .84, -.84, .93, 1.65, .66);
    box(root, steel, -2.24, 1.68, -.84, .97, .045, .72);
    sign(root, -2.24, 1.29, -.5, .72, .24, 'HOME GROW', 'BOTANICAL LAB', '#85ffdf');
    for (let i = 0; i < 5; i++) box(root, steel, -2.24, .37 + i * .09, -.5, .61, .021, .015);
    const sidePlant = planter(root, 2.18, -.54, .34);
    decorPlant(sidePlant, 0x346048, .62, .58, 31);

    const planters = [];
    view.potTargets = [];
    const status = box(root, mint, 0, .055, 1.10, .73, .026, .027);
    view.update = ({ group: slots, focus, progress, bloom, ready, lit = true }) => {
        while (planters.length < slots.length) {
            const i = planters.length;
            const pot = planter(root, 0, .37, .475, true);
            pot.position.y = .137;
            pot.userData.slot = i;
            view.potTargets.push(pot);
            planters.push({ pot });
        }
        planters.forEach((planterSlot, i) => {
            const {pot} = planterSlot;
            const slot = slots[i];
            pot.visible = !!slot;
            if (!slot) return;
            const columns = Math.min(2, slots.length);
            pot.position.x = (i % columns - (columns - 1) / 2) * .87;
            pot.position.z = slots.length < 3 ? .32 : i < 2 ? -.38 : .57;
            pot.scale.setScalar(slots.length === 1 ? 1 : .76);
            if (planterSlot.strainId !== slot.strainId || (!slot.planted && planterSlot.specimen)) {
                planterSlot.specimen?.dispose();
                planterSlot.specimen = undefined;
                planterSlot.strainId = slot.strainId;
            }
            if (!slot.planted) return;
            if (!planterSlot.specimen) {
                planterSlot.specimen = createSpecimen(294 + i, slot.strainId);
                planterSlot.specimen.model.position.y = .61;
                pot.add(planterSlot.specimen.model);
            }
            planterSlot.specimen.update(slot.progress, slot.flowering, slot.training);
        });
        lamp.intensity = lit ? 8 : 0;
        specimenFill.intensity = lit ? 7 : .6;
        view.ambient.intensity = lit ? 1.51 : .72;
        view.key.intensity = lit ? 2.34 : .25;
        view.rim.intensity = lit ? 24 : 9;
        view.growTent = true;
        const growth = progress / 100;
        const selected = focus == null ? null : planters[focus]?.pot;
        view.target.set(selected?.position.x || 0, selected ? .89 + .68 * growth : 1.18, selected?.position.z || 0);
        view.distance = selected ? 1.67 + 1.96 * growth : 4.48;
        lamp.color.setHex(bloom ? 0xffc5a0 : 0xf0ffe2);
        for (const panel of panels) panel.material.color.setHex(!lit ? 0x222832 : bloom ? 0xffd3ae : 0xeaffdf);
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

function vaultRoom({ strains = [] } = {}) {
    const view = stage(0x274249, 0x66e8ff, [0, 1.58, -.14], 5.55);
    const { root, scene } = view;
    const cold = new THREE.PointLight(0xb1e3fb, 10, 4.5);
    cold.position.set(0, 2.42, .2);
    scene.add(cold);
    const glass = new THREE.MeshPhysicalMaterial({
        color: 0x83dfff, transparent: true, opacity: .09, roughness: .12, metalness: .25, depthWrite: false
    });
    softBox(root, steel, 0, .19, -.42, 3.67, .40, 1.34);
    softBox(root, steel, 0, 2.88, -.42, 3.66, .36, 1.33);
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
    const fronts = new Map();
    const coverSize = new THREE.PlaneGeometry(.261, .359);
    view.seedBags = [];
    for (let row = 0; row < 3; row++) {
        const y = .48 + row * .72;
        box(root, material(0x60818d, .6, .29), 0, y, -.43, 3.43, .059, 1.13);
        box(root, cyan, 0, y, .145, 3.44, .021, .026);
        for (let i = 0; i < 9; i++) {
            const x = -1.43 + i * .355;
            const packet = group(root, x, y + .254, -.36 + (i % 2) * .11);
            packet.rotation.y = -.11 + (i % 4) * .06;
            const strain = strains[(row * 9 + i) % strains.length];
            const face = softBox(packet, material(0x263831, .19, .58), 0, 0, 0, .265, .365, .045);
            if (!strain) continue;
            face.userData.seed = strain.id;
            view.seedBags.push(face);
            if (typeof seedPackets === 'undefined') continue;
            if (!fronts.has(strain.id)) {
                const art = new THREE.CanvasTexture(seedPackets.front(strain));
                art.colorSpace = THREE.SRGBColorSpace;
                art.anisotropy = 4;
                fronts.set(strain.id, new THREE.MeshStandardMaterial({
                    map: art, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: .34, roughness: .74
                }));
            }
            const cover = new THREE.Mesh(coverSize, fronts.get(strain.id));
            cover.position.z = .026;
            packet.add(cover);
        }
    }
    for (const side of [-1, 1]) {
        box(root, charcoal, side * 2.33, .76, -.63, .83, 1.51, .84);
        for (let y = .38; y < 1.5; y += .22) box(root, steel, side * 2.33, y, -.2, .7, .03, .023);
    }
    return view;
}

function bottle(parent, x, y, z, color, height = .36) {
    cylinder(parent, material(color, .12, .35), x, y + height * .46, z, .092, .096, height * .92);
    cylinder(parent, material(0xe2d6b9), x, y + height * .45, z, .098, .098, height * .34);
    cylinder(parent, darkMat, x, y + height * .96, z, .055, .06, height * .13);
}

function shopRoom() {
    const view = stage(0x40332b, 0xffbc79, [0, 1.55, -.2], 6.22, 'shop');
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
                    softBox(rack, material(color), x, y + .04 + height / 2, .045, .34, height, .29);
                    const supplies = ['LED', 'COCO', 'FILT', 'MIX'];
                    packaging(rack, x, y + .04 + height / 2, .191, .282, height * .7, supplies[i % 4], '#725540');
                }
            }
            box(rack, amber, 0, y - .055, .434, 2.76, .018, .018);
        }
    }
    box(root, wood, .37, .48, .84, 2.95, .96, .97);
    for (let i = 0; i < 13; i++) box(root, i % 2 ? oak : wood, -.96 + i * .221, .51, 1.333, .202, .87, .043);
    softBox(root, oak, .37, .99, .84, 3.09, .13, 1.08);
    box(root, material(0x27221a), .37, .11, 1.34, 2.9, .13, .07);
    sign(root, .37, .54, 1.36, 1.2, .32, 'U BOBA', 'PĚSTITELSKÉ POTŘEBY', '#ffd193');
    box(root, charcoal, .83, 1.099, .86, .42, .095, .34);
    box(root, steel, .83, 1.255, .86, .079, .24, .082);
    const terminal = box(root, charcoal, .83, 1.4, .86, .42, .245, .058);
    terminal.rotation.x = -.24;
    const demo = planter(root, -1.98, .76, .3);
    decorPlant(demo, 0x315c40, .62, .72, 140);
    for (const x of [-1.45, 1.46]) {
        tube(root, charcoal, [x, 4.2, .31], [x, 2.95, .31], .021);
        cylinder(root, charcoal, x, 2.94, .31, .1, .28, .22);
        cylinder(root, amber, x, 2.82, .31, .21, .21, .031);
    }
    return view;
}

function dryingRoom() {
    const view = stage(0x2b3544, 0x94a7ff, [0, 1.55, -.12], 5.92);
    const { root, scene } = view;
    const benchLight = new THREE.PointLight(0xffe1af, 12, 4.1);
    benchLight.position.set(1.69, 2.4, .29);
    scene.add(benchLight);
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
    softBox(root, oak, 1.63, 1.18, -.48, 1.38, .095, .86);
    for (let i = 0; i < 3; i++) {
        const y = .30 + i * .25;
        box(root, steel, 1.63, y, -.066, .99, .216, .035);
        softBox(root, charcoal, 1.63, y, -.035, .27, .042, .075);
    }
    sign(root, 1.62, 1.98, -1.98, 1.27, .36, 'ZRÁNÍ', 'SKLAD', '#e1c29b');
    const jars = [];
    const glass = new THREE.MeshPhysicalMaterial({
        color: 0x92a4b2, transparent: true, opacity: .35, roughness: .25, metalness: .16, depthWrite: false
    });
    for (let i = 0; i < 5; i++) {
        const jar = group(root, 1.15 + (i % 3) * .38, 1.221, -.7 + Math.floor(i / 3) * .36);
        const contents = cylinder(jar, material(0x839153), 0, .121, 0, .103, .105, .205);
        const jarGlass = cylinder(jar, glass, 0, .19, 0, .12, .126, .36);
        jarGlass.castShadow = false;
        cylinder(jar, material(0x958153, .32, .42), 0, .376, 0, .124, .124, .047, 30);
        const label = packaging(jar, 0, .18, .12, .12, .083, 'LAB', '#4b5263');
        label.castShadow = false;
        jars.push(contents);
    }
    view.update = ({ drying, filled, trim = [] }) => {
        batches.forEach((batch, i) => { batch.visible = i < drying; });
        jars.forEach((jar, i) => {
            jar.visible = i < filled;
            jar.material = material(trim[i] === 'quick' ? 0x6f6736 : 0x839153);
        });
    };
    return view;
}

function clubRoom() {
    const view = stage(0x352a44, 0xcd9aff, [0, 1.44, -.2], 6.07, 'club');
    const { root, scene } = view;
    const lamp = new THREE.PointLight(0xffc079, 19, 6);
    lamp.position.set(-2.1, 2.6, .57);
    scene.add(lamp);
    const velvet = textiles(0x38604d);
    const cushion = textiles(0x517663);
    box(root, textiles(0x7a4d49), -.45, .015, .65, 3.39, .04, 1.89);
    for (const edge of [-1, 1]) {
        box(root, textiles(0x9e7855), -.45, .038, .65 + edge * .84, 3.21, .005, .022);
        box(root, textiles(0x9e7855), -.45 + edge * 1.58, .038, .65, .022, .005, 1.69);
    }
    box(root, charcoal, -1.06, .18, -.71, 3.17, .26, 1.08);
    softBox(root, velvet, -1.06, .82, -1.095, 3.27, .87, .38);
    for (let i = 0; i < 3; i++) {
        const x = -2.06 + i;
        softBox(root, cushion, x, .43, -.53, .96, .2, .71);
        softBox(root, velvet, x, .86, -.875, .95, .66, .2);
    }
    for (const x of [-2.62, .5]) softBox(root, velvet, x, .54, -.6, .33, .6, 1.02);
    softBox(root, textiles(0xb38951), -1.95, .70, -.63, .42, .39, .145).rotation.z = -.22;
    softBox(root, textiles(0x784c4e), -.20, .70, -.64, .42, .39, .16).rotation.z = .21;
    cylinder(root, steel, -.69, .32, .68, .09, .23, .63);
    cylinder(root, oak, -.69, .65, .68, .63, .64, .075, 48);
    cylinder(root, material(0xe1bfb0), -.84, .761, .72, .084, .071, .14);
    box(root, material(0x994f6a), -.49, .707, .61, .25, .041, .17).rotation.y = .24;
    sign(root, -1.06, 2.14, -2.015, 2.74, .73, 'BOTANICAL CLUB', 'HOME GROW', '#e2b8ff');
    box(root, violet, -1.06, 1.67, -1.985, 2.73, .023, .046);
    const rack = shelf(root, 1.76, -1.12, 1.64, 2.14, .64, [.25, .77, 1.32, 1.87], wood);
    const display = group(rack, 0, 0, 0);
    const packets = new Map();
    const jars = [];
    for (let i = 0; i < 5; i++) {
        const jar = group(display, -.58 + i * .285, .79, .05);
        bottle(jar, 0, 0, 0, 0x937349, .36);
        jars.push(jar);
    }
    const trophy = group(display, 0, 1.36, .1);
    cylinder(trophy, amber, 0, .16, 0, .15, .07, .3);
    cylinder(trophy, steel, 0, .035, 0, .17, .17, .07);
    const cabinet = group(rack, 0, 0, 0);
    const glass = new THREE.MeshPhysicalMaterial({color:0xbfffea, transparent:true, opacity:.10, depthWrite:false});
    for (const x of [-.80, .80]) {
        box(cabinet, steel, x, 1.14, .34, .032, 2, .032);
        box(cabinet, glass, x, 1.14, .02, .022, 1.96, .60);
    }
    box(cabinet, glass, 0, 1.14, .33, 1.60, 1.96, .016);
    const labels = new Map();
    box(cabinet, mint, 0, 2.14, .32, 1.64, .035, .04);
    const plant = planter(root, 2.16, .55, .34);
    decorPlant(plant, 0x40754f, .62, .94, 95);
    cylinder(root, steel, -2.94, .98, -.53, .03, .034, 1.95);
    cylinder(root, textured(0xc18c56, 'cloth'), -2.94, 2.02, -.53, .19, .31, .33, 36);
    cylinder(root, amber, -2.94, 1.85, -.53, .26, .26, .022, 36);
    view.update = ({ mood, cabinet: upgraded, wraps, jars: stock, record }) => {
        cabinet.visible = upgraded;
        trophy.visible = upgraded && record > 0;
        jars.forEach((jar, i) => { jar.visible = upgraded && i < stock.length; });
        for (const label of labels.values()) label.visible = false;
        const captions = upgraded ? [...stock.slice(0,5), ...(record ? [record + ' g'] : [])] : [];
        captions.forEach((name, i) => {
            const trophyLabel = i === Math.min(stock.length,5);
            const key = i + '/' + name;
            if (!labels.has(key)) labels.set(key, sign(display, trophyLabel ? 0 : -.58 + i*.285,
                trophyLabel ? 1.43 : .93, .29, trophyLabel ? .52 : .27, .10, name, '', '#cbe69e'));
            labels.get(key).visible = true;
        });
        for (const packet of packets.values()) packet.visible = false;
        wraps.slice(-5).forEach((id, i) => {
            let packet = packets.get(id);
            if (!packet) {
                const map = new THREE.CanvasTexture(seedPackets.front(getStrain(id)));
                map.colorSpace = THREE.SRGBColorSpace;
                packet = new THREE.Mesh(new THREE.PlaneGeometry(.25,.36), new THREE.MeshStandardMaterial({ map }));
                display.add(packet);
                packets.set(id, packet);
            }
            packet.position.set(-.57 + .285*i, .46, .24);
            packet.visible = true;
        });
        lamp.intensity = mood === 'bright' ? 34 : mood === 'warm' ? 22 : 12;
        view.rim.color.setHex(mood === 'bright' ? 0x9efa69 : 0xcd9aff);
    };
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
    const distance = view.distance * Math.max(1, (view.growTent ? 1.04 : 1.47) / camera.aspect);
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
        views.set(name, Object.assign(build[name](data), { yaw: .19, pitch: .17, data: '' }));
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
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0 };
    visible.viewport.dataset.viewing = '';
});
canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    drag.distance += Math.hypot(drag.x - event.clientX, drag.y - event.clientY);
    orbit((drag.x - event.clientX) * .0045, (event.clientY - drag.y) * .0045);
    drag.x = event.clientX;
    drag.y = event.clientY;
});
const packetRay = new THREE.Raycaster();
canvas.addEventListener('pointerup', event => {
    const pots = visible?.view.potTargets;
    const bags = pots || visible?.view.seedBags;
    if (!bags?.length || drag?.id !== event.pointerId || drag.distance > 6) return;
    const bounds = canvas.getBoundingClientRect();
    const point = new THREE.Vector2(
        (event.clientX - bounds.left) / bounds.width * 2 - 1,
        1 - (event.clientY - bounds.top) / bounds.height * 2
    );
    packetRay.setFromCamera(point, camera);
    if (pots) {
        const hit = packetRay.intersectObjects(pots.filter(p => p.visible), true)[0];
        let target = hit?.object;
        while (target && target.userData.slot == null) target = target.parent;
        if (target) selectPot(target.userData.slot);
        return;
    }
    const packet = packetRay.intersectObjects(bags, false)[0];
    if (packet) window.dispatchEvent(new CustomEvent('homegrow:seed-detail', { detail: packet.object.userData.seed }));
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
    if (visible.view.growTent) wholeTent();
    visible.view.yaw = .19;
    visible.view.pitch = .17;
    scheduleFrame();
});
canvas.addEventListener('webglcontextlost', () => {
    clearViewport();
    window.removeEventListener('homegrow:scene', show);
});
window.addEventListener('resize', scheduleFrame);
window.addEventListener('homegrow:scene', show);
if (window.homeGrowScene) show({ detail: window.homeGrowScene });
