import * as Phaser from 'phaser';
import { TILE, type Point } from '../core/level';
import { newPlatformerState, stepPlatformer } from '../core/platformer';
import { demoLevel as level } from '../levels/demo';
import { progressStore } from '../progress';
import { Sfx } from '../studio/audio';
import { ActionInput } from '../studio/input';
import { CostMeter } from '../studio/perf';
import { exposeBridge } from '../studio/test-bridge';
import { mountTouchControls } from '../studio/touch';
import { createTextures } from './textures';

type Action = 'left' | 'right' | 'jump' | 'restart';
type Hero = Phaser.Types.Physics.Arcade.ImageWithDynamicBody;

const center = (p: Point): Point => ({ x: (p.x + 0.5) * TILE, y: (p.y + 0.5) * TILE });

export class PlayScene extends Phaser.Scene {
  private readonly actions = new ActionInput<Action>(
    {
      left: ['ArrowLeft', 'KeyA'],
      right: ['ArrowRight', 'KeyD'],
      jump: ['Space', 'ArrowUp', 'KeyW'],
      restart: ['KeyR'],
    },
    { left: [14], right: [15], jump: [0], restart: [9] },
  );
  private readonly sfx = new Sfx();
  private readonly cost = new CostMeter();
  private readonly progress = progressStore.load().data;
  private motion = newPlatformerState();
  private hero!: Hero;
  private orbs!: Phaser.Physics.Arcade.StaticGroup;
  private hud!: Phaser.GameObjects.Text;
  private time_ = 0;
  private collected = 0;
  private won = false;
  private jumps = 0;
  private frameStart = 0;

  constructor() {
    super('play');
  }

  create(): void {
    createTextures(this);
    this.sfx.muted = this.progress.muted;
    this.sfx.unlockOn();
    const width = level.width * TILE;
    const height = level.height * TILE;
    this.cameras.main.setBackgroundColor('#101d2c');

    const ground = this.physics.add.staticGroup();
    for (const s of level.solids) {
      const x = (s.x + s.length / 2) * TILE;
      const y = (s.y + 0.5) * TILE;
      this.add.tileSprite(x, y, s.length * TILE, TILE, 'ground');
      const body = this.add.zone(x, y, s.length * TILE, TILE);
      ground.add(body);
    }

    const exitAt = center(level.exit);
    const exit = this.physics.add.staticImage(exitAt.x, exitAt.y - 12, 'exit');
    this.orbs = this.physics.add.staticGroup();

    const start = center(level.start);
    this.hero = this.physics.add.image(start.x, start.y, 'hero');
    this.hero.body.setAllowGravity(false);

    this.physics.world.setBounds(0, -TILE * 4, width, height + TILE * 8);
    this.hero.setCollideWorldBounds(true);
    this.physics.add.collider(this.hero, ground);
    this.physics.add.overlap(this.hero, this.orbs, (_hero, orb) => this.collect(orb as Phaser.GameObjects.Image));
    this.physics.add.overlap(this.hero, exit, () => this.reachExit());

    this.cameras.main.setBounds(0, 0, width, height).startFollow(this.hero, true, 0.12, 0.12);
    this.hud = this.add
      .text(16, 12, '', { fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#ffffff' })
      .setScrollFactor(0)
      .setDepth(10);
    this.fitCamera();
    this.scale.on('resize', this.fitCamera, this);

    // Les commandes sont lues à chaque pas physique (60 Hz), pas à chaque image.
    this.physics.world.on('worldstep', this.step, this);

    const detach = this.actions.attach();
    const unmountTouch = mountTouchControls(document.getElementById('app')!, this.actions, [
      { action: 'left', label: '◀', name: 'Gauche', side: 'left' },
      { action: 'right', label: '▶', name: 'Droite', side: 'left' },
      { action: 'jump', label: '▲', name: 'Sauter', side: 'right' },
      { action: 'restart', label: '↻', name: 'Recommencer', side: 'right' },
    ]);
    this.events.once('shutdown', () => {
      detach();
      unmountTouch();
      this.scale.off('resize', this.fitCamera, this);
    });

    this.game.events.on('prestep', () => (this.frameStart = performance.now()));
    this.game.events.on('postrender', () => this.cost.add(performance.now() - this.frameStart));

    this.restart();
    exposeBridge({
      snapshot: () => ({
        x: this.hero.x,
        y: this.hero.y,
        vx: this.hero.body.velocity.x,
        onGround: this.onGround(),
        collected: this.collected,
        total: level.orbs.length,
        jumps: this.jumps,
        won: this.won,
        best: this.progress.best[level.name] ?? null,
      }),
      perf: () => this.cost.report(),
    });
  }

  override update(): void {
    this.actions.pollGamepad();
    if (this.actions.consumePressed('restart')) this.restart();
    const best = this.progress.best[level.name];
    const goal = this.won ? 'Terminé ! R pour recommencer' : `Orbes ${this.collected}/${level.orbs.length}`;
    this.hud.setText(`${goal}   ${this.time_.toFixed(1)} s${best ? `   record ${best.toFixed(1)} s` : ''}`);
  }

  private step(dt: number): void {
    if (this.won) {
      this.hero.setVelocity(0, 0);
      return;
    }
    this.time_ += dt;
    const { body } = this.hero;
    // Le moteur a pu annuler une vitesse sur un mur ou un plafond : on repart de la sienne.
    const next = stepPlatformer(
      { ...this.motion, vx: body.velocity.x, vy: body.velocity.y },
      {
        axis: this.actions.axis('left', 'right'),
        jumpPressed: this.actions.consumePressed('jump'),
        jumpHeld: this.actions.isDown('jump'),
      },
      this.onGround(),
      dt,
    );
    this.motion = next;
    this.hero.setVelocity(next.vx, next.vy);
    if (next.vx !== 0) this.hero.setFlipX(next.vx < 0);
    if (next.jumped) {
      this.jumps += 1;
      this.sfx.play({ from: 260, to: 520, duration: 0.12 });
      this.tweens.add({
        targets: this.hero,
        scaleX: { from: 0.8, to: 1 },
        scaleY: { from: 1.2, to: 1 },
        duration: 160,
      });
    }
    if (this.hero.y > level.height * TILE + TILE) this.restart();
  }

  private onGround(): boolean {
    return this.hero.body.blocked.down || this.hero.body.touching.down;
  }

  private collect(orb: Phaser.GameObjects.Image): void {
    this.orbs.killAndHide(orb);
    (orb.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    this.collected += 1;
    this.sfx.play({ from: 660, to: 990, duration: 0.14, type: 'sine' });
  }

  private reachExit(): void {
    if (this.won || this.collected < level.orbs.length) return;
    this.won = true;
    this.sfx.play({ from: 440, to: 880, duration: 0.4 });
    const best = this.progress.best[level.name];
    if (best === undefined || this.time_ < best) {
      this.progress.best[level.name] = this.time_;
      progressStore.save(this.progress);
    }
  }

  private restart(): void {
    const start = center(level.start);
    this.hero.body.reset(start.x, start.y);
    this.hero.setScale(1);
    this.motion = newPlatformerState();
    this.actions.clear();
    this.time_ = 0;
    this.collected = 0;
    this.won = false;
    this.orbs.clear(true, true);
    for (const orb of level.orbs) {
      const at = center(orb);
      this.orbs.create(at.x, at.y, 'orb');
    }
  }

  /** Montre toujours une hauteur de jeu comparable, du mobile au grand écran. */
  private fitCamera(): void {
    const { width, height } = this.scale;
    const zoom = Math.max(height / (level.height * TILE), Math.min(1, width / (12 * TILE)));
    this.cameras.main.setZoom(zoom);
    // Le HUD suit le zoom de la caméra : on compense pour garder sa taille à l'écran.
    const cam = this.cameras.main;
    this.hud
      .setScale(1 / zoom)
      .setPosition(cam.centerX - (width / 2 - 16) / zoom, cam.centerY - (height / 2 - 12) / zoom);
  }
}
