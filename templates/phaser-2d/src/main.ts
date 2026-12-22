import * as Phaser from 'phaser';
import './studio/studio.css';
import './style.css';
import { PlayScene } from './scenes/PlayScene';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  backgroundColor: '#101d2c',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  physics: { default: 'arcade', arcade: { fps: 60, fixedStep: true } },
  // Le clavier et l'audio passent par src/studio.
  input: { keyboard: false },
  audio: { noAudio: true },
  scene: [PlayScene],
});
