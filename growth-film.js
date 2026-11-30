import * as THREE from './vendor/three.module.min.js';
import {createSpecimen} from './studio-plant.js?v=odrudy1';

export function growthFilm(canvas, slot, strainId) {
    const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
    renderer.setSize(540, 360, false);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(37, 1.5, .1, 25);
    camera.position.set(.7, 1.65, 4.9);
    camera.lookAt(0, 1.45, 0);
    scene.add(new THREE.HemisphereLight(0xfff3da,0x406644,2.2));
    const light = new THREE.DirectionalLight(0xffeac1,2.6);
    light.position.set(-2,4,3);
    scene.add(light);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(.46,.34,.55,32), new THREE.MeshStandardMaterial({color:0x53473e}));
    pot.position.y = .28;
    scene.add(pot);
    const plant = createSpecimen(294 + Math.max(0,(slot || 1)-1), strainId);
    plant.model.position.y = .56;
    scene.add(plant.model);
    return {
        draw(frame) {
            plant.update(frame.progress, frame.flowering || frame.progress >= 100, frame.training);
            renderer.render(scene,camera);
        },
        close() { renderer.dispose(); renderer.forceContextLoss(); }
    };
}
