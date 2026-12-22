import * as THREE from 'three';
import { GOAL, TUNING, type Pose } from '../core/world';

/** Affichage seul : lit des poses, ne décide de rien. */
export class SceneView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  private readonly player: THREE.Mesh;
  private readonly crates: THREE.Mesh[];
  private readonly focus = new THREE.Vector3();
  private readonly resizeObserver: ResizeObserver;

  constructor(
    private readonly parent: HTMLElement,
    crateCount: number,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    parent.append(this.renderer.domElement);
    this.scene.background = new THREE.Color(0xb9d3dc);
    this.scene.fog = new THREE.Fog(0xb9d3dc, 26, 55);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x6b7f6a, 1.6));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
    sun.position.set(8, 14, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const s = TUNING.floorSize / 2 + 1;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, far: 40 });
    this.scene.add(sun);

    const floor = this.box(TUNING.floorSize, 0.5, TUNING.floorSize, 0x7c9a78);
    floor.position.y = -0.25;
    const goal = this.box(GOAL.halfSize * 2, 0.02, GOAL.halfSize * 2, 0xffd166);
    goal.position.set(GOAL.x, 0.01, GOAL.z);
    goal.castShadow = false;

    this.player = this.mesh(new THREE.CapsuleGeometry(0.4, 0.9, 6, 14), 0xd1495b);
    const visor = this.box(0.44, 0.16, 0.2, 0x16324f);
    visor.position.set(0, 0.42, -0.34);
    this.player.add(visor);
    this.crates = Array.from({ length: crateCount }, () =>
      this.box(TUNING.crateSize, TUNING.crateSize, TUNING.crateSize, 0xb07d4f),
    );

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(parent);
    this.resize();
  }

  /** Interpole entre les deux derniers pas physiques : fluide à toute fréquence d'écran. */
  render(previous: readonly Pose[], current: readonly Pose[], alpha: number, frameDt: number, facing: number): void {
    [this.player, ...this.crates].forEach((mesh, i) => {
      const a = previous[i];
      const b = current[i];
      if (!a || !b) return;
      mesh.position.set(
        THREE.MathUtils.lerp(a.position.x, b.position.x, alpha),
        THREE.MathUtils.lerp(a.position.y, b.position.y, alpha),
        THREE.MathUtils.lerp(a.position.z, b.position.z, alpha),
      );
      if (mesh !== this.player) {
        mesh.quaternion.copy(a.rotation).slerp(new THREE.Quaternion().copy(b.rotation), alpha);
      }
    });
    const turn = Math.atan2(Math.sin(facing - this.player.rotation.y), Math.cos(facing - this.player.rotation.y));
    this.player.rotation.y += turn * (1 - Math.exp(-14 * frameDt));
    // Suivi amorti, indépendant du nombre d'images par seconde.
    this.focus.lerp(this.player.position, 1 - Math.exp(-6 * frameDt));
    this.camera.position.set(this.focus.x * 0.8, this.focus.y + 8.5, this.focus.z + 10);
    this.camera.lookAt(this.focus.x, this.focus.y, this.focus.z - 2);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        (o.geometry as THREE.BufferGeometry).dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.parent;
    if (w === 0 || h === 0) return;
    // Au-delà de 2, le coût augmente sans gain visible.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // Écran vertical : champ élargi pour garder l'aire de jeu visible.
    this.camera.fov = w < h ? 68 : 50;
    this.camera.updateProjectionMatrix();
  }

  private box(x: number, y: number, z: number, color: number): THREE.Mesh {
    return this.mesh(new THREE.BoxGeometry(x, y, z), color);
  }

  private mesh(geometry: THREE.BufferGeometry, color: number): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }
}
