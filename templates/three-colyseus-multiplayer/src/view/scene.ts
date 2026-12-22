import * as THREE from 'three';
import { RULES, type Position } from '../../shared/protocol';

const COLORS = [0xd1495b, 0x2a6f97, 0xedae49, 0x3f8f5f, 0x8a5fbf, 0xe07a5f, 0x2f4858, 0xc2608f];

export interface PlayerView extends Position {
  id: string;
  color: number;
  connected: boolean;
}

/** Affichage seul : reçoit des positions, ne parle jamais au réseau. */
export class SceneView {
  private readonly renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  private readonly players = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>>();
  private readonly playerGeometry = new THREE.CapsuleGeometry(0.45, 0.7, 6, 14);
  private readonly orbs: THREE.InstancedMesh;
  private readonly focus = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();

  constructor(private readonly parent: HTMLElement) {
    this.renderer.shadowMap.enabled = true;
    parent.append(this.renderer.domElement);
    this.scene.background = new THREE.Color(0xb9d3dc);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x6b7f6a, 1.6));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
    sun.position.set(8, 16, 6);
    sun.castShadow = true;
    const s = RULES.arenaHalf + 2;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, far: 45 });
    this.scene.add(sun);

    const size = RULES.arenaHalf * 2 + 1;
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(size, 0.5, size),
      new THREE.MeshStandardMaterial({ color: 0x7c9a78, roughness: 0.9 }),
    );
    floor.position.y = -0.25;
    floor.receiveShadow = true;
    const grid = new THREE.GridHelper(size, 10, 0x5f7a5d, 0x6d8a6a);
    grid.position.y = 0.01;
    this.scene.add(floor, grid);

    this.orbs = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.32, 1),
      new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0x7a5200 }),
      RULES.orbCount,
    );
    this.orbs.castShadow = true;
    this.orbs.frustumCulled = false;
    this.scene.add(this.orbs);

    new ResizeObserver(() => this.resize()).observe(parent);
    this.resize();
  }

  render(
    players: readonly PlayerView[],
    orbs: readonly Position[],
    localId: string,
    time: number,
    frameDt: number,
  ): void {
    const seen = new Set<string>();
    for (const p of players) {
      seen.add(p.id);
      const mesh = this.players.get(p.id) ?? this.addPlayer(p);
      mesh.position.set(p.x, 0.8, p.z);
      mesh.material.opacity = p.connected ? 1 : 0.35;
      if (p.id === localId) this.focus.lerp(mesh.position, 1 - Math.exp(-8 * frameDt));
    }
    for (const [id, mesh] of this.players) {
      if (seen.has(id)) continue;
      this.scene.remove(mesh);
      mesh.material.dispose();
      this.players.delete(id);
    }
    orbs.forEach((o, i) => {
      this.matrix.makeRotationY(time * 1.5 + i).setPosition(o.x, 0.6 + Math.sin(time * 3 + i) * 0.12, o.z);
      this.orbs.setMatrixAt(i, this.matrix);
    });
    this.orbs.count = Math.min(orbs.length, RULES.orbCount);
    this.orbs.instanceMatrix.needsUpdate = true;
    this.camera.position.set(this.focus.x * 0.7, 13, this.focus.z * 0.8 + 12);
    this.camera.lookAt(this.focus.x * 0.8, 0, this.focus.z * 0.9);
    this.renderer.render(this.scene, this.camera);
  }

  private addPlayer(p: PlayerView): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
    const mesh = new THREE.Mesh(
      this.playerGeometry,
      new THREE.MeshStandardMaterial({ color: COLORS[p.color % COLORS.length], roughness: 0.7, transparent: true }),
    );
    mesh.castShadow = true;
    this.players.set(p.id, mesh);
    this.scene.add(mesh);
    return mesh;
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.parent;
    if (w === 0 || h === 0) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 68 : 50;
    this.camera.updateProjectionMatrix();
  }
}
