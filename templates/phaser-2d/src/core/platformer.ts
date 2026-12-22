/** Réglages du déplacement. Distances en pixels, durées en secondes. */
export const PLATFORMER = {
  runSpeed: 240,
  groundAccel: 2400,
  airAccel: 1500,
  friction: 2800,
  gravity: 1500,
  fallGravity: 2100,
  maxFall: 720,
  jumpSpeed: 600,
  /** Vitesse conservée si le bouton est relâché pendant la montée : saut court. */
  jumpCut: 0.45,
  /** On peut encore sauter juste après avoir quitté une plateforme. */
  coyoteTime: 0.09,
  /** Un saut demandé juste avant l'atterrissage est exécuté à l'atterrissage. */
  jumpBuffer: 0.11,
} as const;

export interface PlatformerInput {
  axis: number;
  jumpPressed: boolean;
  jumpHeld: boolean;
}

export interface PlatformerState {
  vx: number;
  vy: number;
  coyote: number;
  buffer: number;
  jumping: boolean;
}

export const newPlatformerState = (): PlatformerState => ({ vx: 0, vy: 0, coyote: 0, buffer: 0, jumping: false });

/**
 * Calcule la vitesse du prochain pas. Fonction pure, sans Phaser : testable.
 * `onGround` et les vitesses d'entrée viennent du moteur, après collisions.
 */
export function stepPlatformer(
  s: PlatformerState,
  input: PlatformerInput,
  onGround: boolean,
  dt: number,
): PlatformerState & { jumped: boolean } {
  const c = PLATFORMER;
  let { vx, vy, jumping } = s;
  let coyote = onGround ? c.coyoteTime : Math.max(0, s.coyote - dt);
  let buffer = input.jumpPressed ? c.jumpBuffer : Math.max(0, s.buffer - dt);
  if (onGround && vy >= 0) jumping = false;

  const target = input.axis * c.runSpeed;
  const rate = input.axis === 0 ? c.friction : onGround ? c.groundAccel : c.airAccel;
  vx = approach(vx, target, rate * dt);

  let jumped = false;
  if (buffer > 0 && coyote > 0) {
    vy = -c.jumpSpeed;
    buffer = 0;
    coyote = 0;
    jumping = true;
    jumped = true;
  } else {
    if (jumping && vy < 0 && !input.jumpHeld) {
      vy *= c.jumpCut;
      jumping = false;
    }
    vy = Math.min(c.maxFall, vy + (vy < 0 ? c.gravity : c.fallGravity) * dt);
  }
  return { vx, vy, coyote, buffer, jumping, jumped };
}

function approach(value: number, target: number, delta: number): number {
  return value < target ? Math.min(target, value + delta) : Math.max(target, value - delta);
}
