import * as THREE from './vendor/three.module.min.js';
import { createSpecimen } from './studio-plant.js?v=odrudy1';

const granular = new THREE.IcosahedronGeometry(1, 2);
const points = granular.attributes.position;
for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    const y = points.getY(i);
    const z = points.getZ(i);
    const scale = 1 + .22 * Math.sin(24 * x + 12 * z) * Math.cos(29 * y - 8 * x);
    points.setXYZ(i, x * scale, y * scale, z * scale);
}
granular.computeVertexNormals();

function sceneParts(accent, level) {
    const root = new THREE.Group();
    const finish = (color, metalness = .12, roughness = .58) =>
        new THREE.MeshStandardMaterial({ color, metalness, roughness });
    const body = finish([0x34443d, 0x3c5045, 0x54605b, 0x212c2d][level] ?? 0x34443d);
    const edge = finish(0x83958b, .55, .35);
    const dark = finish(0x172321);
    const color = finish(accent, .22, .43);
    const lamp = new THREE.MeshStandardMaterial({ color: 0xeaffe2, emissive: accent, emissiveIntensity: .74 });
    const add = (geometry, mat, x, y, z) => {
        const mesh = new THREE.Mesh(geometry, mat);
        mesh.position.set(x, y, z);
        root.add(mesh);
        return mesh;
    };
    const box = (mat, x, y, z, w, h, d) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    const roll = (mat, x, y, z, top, bottom, height, segments = 36) =>
        add(new THREE.CylinderGeometry(top, bottom, height, segments), mat, x, y, z);
    const sphere = (mat, x, y, z, w, h, d) => {
        const mesh = add(granular, mat, x, y, z);
        mesh.scale.set(w, h, d);
        return mesh;
    };
    const ring = (mat, x, y, z, radius, thickness) =>
        add(new THREE.TorusGeometry(radius, thickness, 9, 48), mat, x, y, z);
    const label = (x, y, z, w, h, name, sub) => {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 160;
        const pen = canvas.getContext('2d');
        pen.fillStyle = '#172421';
        pen.fillRect(0, 0, 512, 160);
        pen.strokeStyle = accent;
        pen.lineWidth = 3;
        pen.strokeRect(9, 9, 494, 142);
        pen.textAlign = 'center';
        pen.fillStyle = '#f4f7e9';
        pen.font = '700 44px sans-serif';
        pen.fillText(name, 256, 78, 445);
        pen.fillStyle = accent;
        pen.font = '24px monospace';
        pen.fillText(sub, 256, 118, 440);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }), x, y, z);
    };
    return { root, body, edge, dark, color, lamp, finish, box, roll, sphere, ring, label };
}

function tentPreview(p, { level, potCount }) {
    const { box, roll, body, edge, color, dark, label } = p;
    const width = 1.52 + level * .22;
    box(body, 0, 1.16, -.58, width, 2.32, .08);
    box(dark, 0, .05, 0, width, .10, 1.23);
    box(body, 0, 2.27, 0, width, .10, 1.23);
    for (const side of [-1, 1]) {
        box(body, side * width / 2, 1.15, 0, .06, 2.25, 1.18);
        box(edge, side * width / 2, 1.15, .61, .10, 2.30, .08);
        box(color, side * width / 2, 1.13, .66, .014, 2.13, .018);
        box(dark, side * (width / 2 + .12), 1.12, .49, .27, 2.19, .07).rotation.y = -.83 * side;
    }
    for (let index = 0; index < potCount; index++) {
        const x = (index - (potCount - 1) / 2) * .43;
        roll(dark, x, .28, .14, .18, .14, .35);
        roll(p.finish(0x635043), x, .45, .14, .16, .16, .025);
    }
    label(0, 2.27, .621, width * .46, .13, 'HOMEGROW', 'PROSTOR');
}

function lightPreview(p, { level, watts }) {
    const { box, roll, ring, body, edge, color, dark, lamp, label } = p;
    if (!level) {
        roll(edge, 0, .43, 0, .29, .33, .31);
        for (let index = 0; index < 4; index++) {
            const x = -.37 + index * .245;
            roll(lamp, x, -.14, 0, .081, .081, .89);
            ring(lamp, x + .055, -.54, 0, .117, .065);
        }
        return;
    }
    const bars = 3 + level;
    box(body, 0, .14, 0, 2.42, .18, 1.25);
    for (let i = 0; i < bars; i++) {
        const z = -.49 + i * .98 / (bars - 1);
        box(edge, 0, .013, z, 2.37, .08, .115);
        box(lamp, 0, -.033, z, 2.17, .026, .069);
    }
    box(dark, 0, .29, -.17, .91, .20, .48);
    for (const x of [-1.03, 1.03]) ring(color, x, .30, .33, .072, .018);
    label(0, .14, .631, .58, .13, 'LED', watts + ' W');
}

function airPreview(p, { level, watts }) {
    const { box, roll, ring, sphere, body, edge, color, dark, label } = p;
    if (level) {
        const duct = roll(body, 0, .63, -.20, .53, .53, .91);
        duct.rotation.x = Math.PI / 2;
        if (level >= 2) {
            const canister = roll(edge, .73, .65, -.45, .33, .33, .91);
            canister.rotation.x = Math.PI / 2;
            for (let i = 0; i < 8; i++) ring(dark, .73, .65, -.84 + i * .09, .326, .010);
        }
    } else {
        box(dark, 0, .03, -.09, .87, .11, .65);
        roll(body, 0, .29, 0, .09, .13, .52);
    }
    roll(dark, 0, .64, .25, .43, .43, .12).rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * .4;
        const blade = sphere(color, Math.sin(angle) * .21, .64 + Math.cos(angle) * .21, .34, .105, .18, .034);
        blade.rotation.z = -angle + .42;
    }
    for (const size of [.16, .26, .37, .45]) ring(edge, 0, .64, .41, size, .014);
    label(0, .64, .435, .15, .10, 'AIR', watts + ' W');
}

function potPreview(p, { level }) {
    const { body, roll, box, ring, color, dark, edge, finish, sphere, label } = p;
    const radius = .61 + .055 * level;
    roll(dark, 0, .045, 0, radius * 1.09, radius, .09);
    roll(body, 0, .47, 0, radius, radius * .78, .79);
    roll(edge, 0, .87, 0, radius * 1.04, radius, .07);
    roll(finish(0x3e3127), 0, .904, 0, radius * .93, radius * .93, .018);
    const soil = [finish(0x584131), finish(0x30251d), finish(0x8b7860)];
    for (let i = 0; i < 63; i++) {
        const angle = i * 2.39996;
        const spread = Math.sqrt(i / 63) * radius * .88;
        sphere(soil[i % 3], Math.cos(angle) * spread, .918, Math.sin(angle) * spread, .018, .009, .021);
    }
    if (level >= 1) {
        for (const side of [-1, 1]) box(color, radius * side, .66, 0, .13, .11, .39);
    }
    if (level >= 2) {
        for (let i = 0; i < 3; i++) ring(dark, 0, .32 + i * .17, 0, radius * (.86 + i * .04), .016).rotation.x = Math.PI / 2;
    }
    if (level === 3) box(dark, .71, .22, -.27, .70, .38, .59);
    label(0, .53, radius * .945, .46, .15, 'HOMEGROW', 'KVĚTINÁČ');
}

function nutrientsPreview(p, { level }) {
    const { roll, box, body, color, edge, dark, label } = p;
    const bottles = level === 0 ? 1 : level === 1 ? 2 : 3;
    for (let i = 0; i < bottles; i++) {
        const x = (i - (bottles - 1) / 2) * .59;
        const y = .75 + (i % 2) * .15;
        roll(i % 2 ? body : color, x, y / 2, 0, .24, .25, y);
        roll(edge, x, y + .035, 0, .10, .24, .071);
        roll(dark, x, y + .13, 0, .115, .118, .13, 18);
        box(body, x, .37, .196, .33, .36, .08);
        label(x, .37, .239, .30, .285, ['NPK', 'BIO', 'BOOST'][i], 'VÝŽIVA');
    }
}

function climatePreview(p, { level }) {
    const { box, roll, ring, body, color, dark, edge, label } = p;
    if (!level) {
        roll(edge, 0, .5, 0, .41, .41, .15).rotation.x = Math.PI / 2;
        label(0, .50, .079, .59, .18, 'KLIMA', 'ORIENTAČNĚ');
        return;
    }
    box(body, -.25, .54, 0, 1.07, .96, .36);
    box(dark, -.25, .62, .181, .89, .67, .04);
    label(-.25, .67, .206, .76, .32, 'KLIMA', '°C  /  % RH');
    for (const x of [-.49, -.25, -.01]) box(color, x, .316, .204, .111, .046, .018);
    if (level > 1) {
        roll(edge, .62, .61, -.15, .26, .27, 1.16);
        roll(dark, .62, 1.22, -.15, .101, .20, .12);
        ring(color, .62, 1.31, -.15, .115, .021).rotation.x = Math.PI / 2;
    }
}

function harvestPreview(p, { level, racks }) {
    const { box, roll, body, edge, dark, color, label } = p;
    if (level >= 2) {
        jarPreview(p, { amount: .58, label: 'ZRÁNÍ' });
        if (level >= 3) {
            box(dark, -.95, .09, 0, .69, .16, .74);
            box(edge, -1.2, .56, 0, .09, .93, .10);
            box(edge, -.7, .56, 0, .09, .93, .10);
            box(body, -.95, .98, 0, .64, .17, .52);
            roll(color, -.95, .61, 0, .13, .13, .30);
        }
        return;
    }
    for (let i = 0; i < Math.min(4, racks); i++) {
        const y = .23 + i * .43;
        roll(dark, 0, y, 0, .61, .61, .072);
        for (let line = 0; line < 9; line++) box(edge, -.5 + line * .125, y + .05, 0, .009, .013, .72);
    }
    for (const x of [-.52, .52]) roll(edge, x, .64, -.16, .025, .025, 1.28);
    label(0, .16, .61, .45, .12, 'SUŠENÍ', racks + ' PATRA');
}

function jarPreview(p, { amount = .52, label: caption = 'SKLAD' }) {
    const { roll, ring, sphere, finish, dark, color, edge, label } = p;
    const glass = new THREE.MeshPhysicalMaterial({
        color: 0xd1f0e2, transparent: true, opacity: .14, roughness: .09,
        metalness: .14, side: THREE.DoubleSide, depthWrite: false
    });
    roll(glass, 0, .62, 0, .50, .52, 1.19).renderOrder = 2;
    roll(edge, 0, .065, 0, .52, .52, .12);
    roll(dark, 0, 1.22, 0, .52, .52, .13, 48);
    for (let i = 0; i < 20; i++) {
        const angle = i * Math.PI / 10;
        const grip = p.box(edge, .519 * Math.sin(angle), 1.22, .519 * Math.cos(angle), .024, .081, .014);
        grip.rotation.y = angle;
    }
    ring(color, 0, 1.16, 0, .507, .019).rotation.x = Math.PI / 2;
    const colors = [finish(0x576e38), finish(0x6d7d46), finish(0x948958), finish(0x4a5937)];
    for (let i = 0; i < 37; i++) {
        const angle = i * 2.39996;
        const radius = .28 + Math.sin(i * 2) * .065;
        const size = .063 + (i % 4) * .015;
        const chunk = sphere(colors[i % 4], Math.sin(angle) * radius, .17 + amount * (i % 8) * .098,
            Math.cos(angle) * radius, size * 1.2, size * 1.07, size);
        chunk.rotation.set(i * .37, angle, -.85 + i * .22);
    }
    label(0, .48, .527, .53, .21, caption, 'HOMEGROW');
}

function batchPreview(p, { kind }) {
    const { box, roll, color, dark, edge, sphere, finish, label } = p;
    const raised = kind === 'net';
    if (raised) {
        for (const x of [-.61, .61]) box(edge, x, .29, 0, .08, .10, 1.14);
        for (const z of [-.55, .55]) box(edge, 0, .29, z, 1.21, .10, .08);
        for (let i = 0; i < 16; i++) box(edge, -.55 + i * .073, .34, 0, .009, .016, 1.08);
        for (let i = 0; i < 12; i++) box(edge, 0, .34, -.51 + i * .093, 1.16, .014, .009);
    } else {
        roll(dark, 0, .10, 0, .68, .61, .20);
        roll(color, 0, .206, 0, .61, .61, .025);
    }
    const surfaces = [finish(0x627d30), finish(0x91a457), finish(0x697842)];
    for (let i = 0; i < 24; i++) {
        const angle = i * 2.39996;
        const r = Math.sqrt(i / 24) * .53;
        const y = (raised ? .42 : .29) + (i % 3) * .04;
        sphere(surfaces[i % 3], Math.sin(angle) * r, y, Math.cos(angle) * r, .094, .088, .122)
            .rotation.y = angle;
    }
    label(0, raised ? .29 : .11, .69, .49, .15, raised ? 'SUŠENÍ' : 'SKLIZEŇ', 'ŠARŽE');
}

const gearModels = {
    tent: tentPreview, light: lightPreview, air: airPreview, pot: potPreview,
    nutrients: nutrientsPreview, climate: climatePreview, harvest: harvestPreview
};

function parcelPreview(p, config) {
    const { root, box, body, color, edge, label, roll, finish } = p;
    if (config.kind === 'rosin') {
        roll(finish(0xc8a26b, .25, .29), 0, .28, 0, .54, .50, .55);
        roll(finish(0x664b32, .32, .44), 0, .612, 0, .54, .54, .16);
        roll(finish(0xe6a247, .12, .37), 0, .36, 0, .45, .45, .19);
        label(0, .27, .541, .58, .21, 'ROSIN', 'HOMEGROW');
        return;
    }
    box(body, 0, .46, 0, 1.53, .89, 1.04);
    box(edge, 0, .94, 0, 1.59, .105, 1.07);
    for (const x of [-.44, .44]) {
        box(color, x, .52, .524, .11, 1.04, .018);
        box(color, x, 1.003, 0, .11, .018, 1.08);
    }
    label(0, .54, .54, .57, .27, 'POPTÁVKA', config.label);
    root.rotation.y = .05;
}

function cabinetPreview(p, config) {
    const { root, box, roll, label, edge, dark, lamp, finish } = p;
    const wood = finish(0x533c2d, .08, .68);
    const glass = new THREE.MeshPhysicalMaterial({ color:0xc7efd9, transparent:true, opacity:.12, depthWrite:false, roughness:.12 });
    box(dark, 0, 1.1, -.39, 2.35, 2.2, .08);
    for (const x of [-1.17, 1.17]) {
        box(glass, x, 1.1, 0, .035, 2.2, .82);
        for (const z of [-.40,.40]) box(edge, x, 1.1, z, .045, 2.2, .045);
    }
    for (const y of [.08,.79,1.49,2.20]) {
        box(wood, 0, y, 0, 2.45, .095, .88);
        box(lamp, 0, y-.034, .445, 2.32, .018, .012);
    }
    for (const [i, strainId] of config.wraps.entries()) {
        const texture = new THREE.CanvasTexture(seedPackets.front(getStrain(strainId)));
        texture.colorSpace = THREE.SRGBColorSpace;
        const face = new THREE.MeshStandardMaterial({ map:texture, roughness:.4 });
        box(face, -.89+i*.44, .405, -.08, .38, .52, .03).rotation.x = -.15;
    }
    config.jars.forEach((jar,i) => {
        const parts = sceneParts(['#96be78','#e3ab54','#bf87c9'][jar.style], 0);
        jarPreview(parts, {label:jar.name, amount: Math.min(.95, jar.grams/35)});
        parts.root.scale.setScalar(.43);
        parts.root.position.set(-.86+i*.57,.84,.03);
        root.add(parts.root);
    });
    if (config.record) {
        const gold = finish(0xeab454,.66,.26);
        roll(dark, 0,1.59,0,.23,.26,.11);
        roll(gold, 0,1.73,0,.07,.11,.22);
        roll(gold, 0,1.91,0,.23,.074,.24);
        label(0,1.60,.27,.65,.16,config.record.weight+' g',config.record.name);
    }
    box(glass, 0,1.12,.415,2.28,2.08,.012).renderOrder = 4;
}

export function buildObjectModel(config) {
    const parts = sceneParts(config.accent, config.level);
    if (Object.hasOwn(gearModels, config.kind)) gearModels[config.kind](parts, config);
    else if (config.kind === 'cabinet') cabinetPreview(parts, config);
    else if (config.kind === 'jar') jarPreview(parts, config);
    else if (config.kind === 'plant') {
        potPreview(parts, { level: config.level });
        const specimen = createSpecimen(294 + (config.slot || 0), config.strainId);
        specimen.update(config.progress, config.flowering, config.training);
        specimen.model.position.y = .91;
        parts.root.add(specimen.model);
    } else if (config.kind === 'order' || config.kind === 'rosin') parcelPreview(parts, config);
    else batchPreview(parts, config);
    return parts.root;
}
