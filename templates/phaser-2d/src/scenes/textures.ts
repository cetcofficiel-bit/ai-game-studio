import type * as Phaser from 'phaser';
import { TILE } from '../core/level';

/** Textures dessinées par le code : ressources originales, sans fichier à charger. */
export function createTextures(scene: Phaser.Scene): void {
  const draw = (key: string, w: number, h: number, paint: (g: Phaser.GameObjects.Graphics) => void): void => {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({}, false);
    paint(g);
    g.generateTexture(key, w, h);
    g.destroy();
  };
  draw('ground', TILE, TILE, (g) => {
    g.fillStyle(0x2c4a63).fillRect(0, 0, TILE, TILE);
    g.fillStyle(0x5fb0a5).fillRect(0, 0, TILE, 8);
    g.fillStyle(0x24405a).fillRect(8, 20, 10, 6).fillRect(28, 32, 12, 6);
  });
  draw('hero', 30, 40, (g) => {
    g.fillStyle(0xffd166).fillRoundedRect(0, 0, 30, 40, 8);
    g.fillStyle(0x16324f).fillRect(16, 11, 4, 8).fillRect(24, 11, 4, 8);
  });
  draw('orb', 22, 22, (g) => {
    g.fillStyle(0xef6f6c).fillCircle(11, 11, 10);
    g.fillStyle(0xffffff, 0.7).fillCircle(8, 8, 3);
  });
  draw('exit', 40, 72, (g) => {
    g.fillStyle(0xe8eef4).fillRoundedRect(0, 0, 40, 72, { tl: 20, tr: 20, bl: 0, br: 0 });
    g.fillStyle(0x3d6b8f).fillRoundedRect(6, 8, 28, 64, { tl: 14, tr: 14, bl: 0, br: 0 });
  });
}
