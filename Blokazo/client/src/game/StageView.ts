// Placeholder stage renderer used until F6 builds the sculpted stages: bevelled slabs and a sky.
import * as THREE from 'three';
import { platAt, type StageGeo } from '@shared/sim/stage.ts';

export class StageView {
  readonly group = new THREE.Group();
  plats: THREE.Object3D[] = [];
  constructor(readonly geo: StageGeo) {
    const top = new THREE.MeshStandardMaterial({ color: 0x3a3440, roughness: 0.55, metalness: 0.2 });
    const side = new THREE.MeshStandardMaterial({ color: 0x1c1820, roughness: 0.8 });
    for (const s of geo.solids) {
      const w = s.x1 - s.x0, h = s.top - s.bottom;
      const shape = new THREE.Shape();
      shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(w / 2 - h * 0.35, -h); shape.lineTo(-w / 2 + h * 0.35, -h); shape.closePath();
      const g = new THREE.ExtrudeGeometry(shape, { depth: 4, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 3 });
      g.translate(0, 0, -2);
      const mesh = new THREE.Mesh(g, [top, side]);
      mesh.position.set((s.x0 + s.x1) / 2, s.top - 0.12, 0);
      mesh.receiveShadow = true; mesh.castShadow = true;
      this.group.add(mesh);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.025, 0.025), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa060).multiplyScalar(1.6) }));
      edge.position.set((s.x0 + s.x1) / 2, s.top + 0.01, 2.12);
      this.group.add(edge);
    }
    for (const p of geo.plats) {
      const w = p.x1 - p.x0;
      const g = new THREE.BoxGeometry(w, 0.22, 2.4);
      const mesh = new THREE.Mesh(g, top);
      mesh.receiveShadow = true; mesh.castShadow = true;
      this.group.add(mesh);
      this.plats.push(mesh);
    }
    this.update(0);
  }
  update(frame: number) {
    this.geo.plats.forEach((p, i) => { const a = platAt(p, frame); this.plats[i].position.set((a.x0 + a.x1) / 2, a.y - 0.11, 0); });
  }
}
