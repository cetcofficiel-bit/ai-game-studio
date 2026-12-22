import RAPIER from '@dimforge/rapier3d-compat';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}
export interface Quat extends Vec3 {
  w: number;
}
export interface Pose {
  position: Vec3;
  rotation: Quat;
}

export interface Controls {
  /** Direction voulue, chaque axe dans [-1, 1]. */
  x: number;
  z: number;
  jumpPressed: boolean;
}

/** Réglages en mètres et secondes. */
export const TUNING = {
  speed: 6,
  acceleration: 40,
  gravity: -22,
  jumpSpeed: 8,
  jumpBuffer: 0.12,
  coyoteTime: 0.1,
  crateSize: 1,
  floorSize: 24,
} as const;

/** Zone cible, au sol, où amener les caisses. */
export const GOAL = { x: 0, z: -7, halfSize: 2.2 } as const;
const PLAYER_START: Vec3 = { x: 0, y: 1.2, z: 6 };
const CRATE_STARTS: readonly Vec3[] = [
  { x: 0, y: 0.55, z: 1 },
  { x: 3, y: 0.55, z: -1 },
];
const HALF_HEIGHT = 0.45;
const RADIUS = 0.4;

export async function initPhysics(): Promise<void> {
  await RAPIER.init();
}

/** Monde physique et règles, sans rendu : tourne aussi dans Node pour les tests. */
export class PhysicsWorld {
  time = 0;
  jumps = 0;
  grounded = false;
  private readonly world: RAPIER.World;
  private readonly player: RAPIER.RigidBody;
  private readonly playerCollider: RAPIER.Collider;
  private readonly controller: RAPIER.KinematicCharacterController;
  private readonly crates: RAPIER.RigidBody[];
  private readonly velocity: Vec3 = { x: 0, y: 0, z: 0 };
  private jumpBuffer = 0;
  private coyote = 0;
  private finished = false;

  constructor(readonly dt = 1 / 60) {
    this.world = new RAPIER.World({ x: 0, y: TUNING.gravity, z: 0 });
    this.world.timestep = dt;
    const half = TUNING.floorSize / 2;
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(half, 0.5, half).setTranslation(0, -0.5, 0).setFriction(0.8));
    // Murs bas, invisibles au-dessus : ni le joueur ni les caisses ne quittent l'aire.
    for (const [x, z, hx, hz] of [
      [half, 0, 0.5, half],
      [-half, 0, 0.5, half],
      [0, half, half, 0.5],
      [0, -half, half, 0.5],
    ] as const) {
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, 4, hz).setTranslation(x, 4, z));
    }

    this.player = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(PLAYER_START.x, PLAYER_START.y, PLAYER_START.z),
    );
    this.playerCollider = this.world.createCollider(RAPIER.ColliderDesc.capsule(HALF_HEIGHT, RADIUS), this.player);
    this.controller = this.world.createCharacterController(0.02);
    this.controller.enableAutostep(0.3, 0.2, false);
    this.controller.enableSnapToGround(0.25);
    this.controller.setApplyImpulsesToDynamicBodies(true);
    this.controller.setCharacterMass(60);

    this.crates = CRATE_STARTS.map((at) => {
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setLinearDamping(0.6).setAngularDamping(0.8),
      );
      const h = TUNING.crateSize / 2;
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(h, h, h).setDensity(12).setFriction(0.5), body);
      return body;
    });
    this.world.step();
  }

  step(input: Controls): void {
    const { dt } = this;
    if (!this.finished) this.time += dt;
    const length = Math.hypot(input.x, input.z);
    // La diagonale ne va pas plus vite que les directions simples.
    const scale = length > 1 ? 1 / length : 1;
    // Accélération appliquée au vecteur entier, pas axe par axe : même raison.
    const dx = input.x * scale * TUNING.speed - this.velocity.x;
    const dz = input.z * scale * TUNING.speed - this.velocity.z;
    const gap = Math.hypot(dx, dz);
    const share = gap === 0 ? 0 : Math.min(1, (TUNING.acceleration * dt) / gap);
    this.velocity.x += dx * share;
    this.velocity.z += dz * share;

    this.coyote = this.grounded ? TUNING.coyoteTime : Math.max(0, this.coyote - dt);
    this.jumpBuffer = input.jumpPressed ? TUNING.jumpBuffer : Math.max(0, this.jumpBuffer - dt);
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.velocity.y = TUNING.jumpSpeed;
      this.jumpBuffer = 0;
      this.coyote = 0;
      this.jumps += 1;
    } else if (this.grounded && this.velocity.y <= 0) {
      this.velocity.y = -1;
    } else {
      this.velocity.y += TUNING.gravity * dt;
    }

    const wanted = { x: this.velocity.x * dt, y: this.velocity.y * dt, z: this.velocity.z * dt };
    this.controller.computeColliderMovement(this.playerCollider, wanted);
    this.grounded = this.controller.computedGrounded();
    const moved = this.controller.computedMovement();
    if (this.velocity.y > 0 && moved.y < wanted.y * 0.5) this.velocity.y = 0;
    const at = this.player.translation();
    this.player.setNextKinematicTranslation({ x: at.x + moved.x, y: at.y + moved.y, z: at.z + moved.z });
    this.world.step();
    if (this.delivered === this.crates.length) this.finished = true;
  }

  get playerPose(): Pose {
    return pose(this.player);
  }
  get cratePoses(): Pose[] {
    return this.crates.map(pose);
  }
  get delivered(): number {
    return this.crates.filter((c) => {
      const { x, z } = c.translation();
      return Math.abs(x - GOAL.x) < GOAL.halfSize && Math.abs(z - GOAL.z) < GOAL.halfSize;
    }).length;
  }
  get total(): number {
    return this.crates.length;
  }
  get won(): boolean {
    return this.finished;
  }

  /** Rapier alloue hors du ramasse-miettes : à libérer explicitement. */
  dispose(): void {
    this.world.removeCharacterController(this.controller);
    this.world.free();
  }
}

const pose = (body: RAPIER.RigidBody): Pose => ({ position: { ...xyz(body.translation()) }, rotation: quat(body) });
const xyz = ({ x, y, z }: Vec3): Vec3 => ({ x, y, z });
function quat(body: RAPIER.RigidBody): Quat {
  const { x, y, z, w } = body.rotation();
  return { x, y, z, w };
}
