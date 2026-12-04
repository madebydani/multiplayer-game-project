/**
 * BootScene: prepara los recursos gráficos.
 *  1. Carga assets/manifest.json (imágenes reales opcionales).
 *  2. Genera por código todas las texturas que no se hayan cargado.
 *  3. Crea las animaciones y arranca la escena del juego en modo "menú".
 */
import { generateTextures, createAnimations } from '../art/textures.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    this.load.json('manifest', 'assets/manifest.json');
  }

  create() {
    const manifest = this.cache.json.get('manifest') || {};
    const images = manifest.images || {};
    const keys = Object.keys(images);
    if (keys.length) {
      keys.forEach((k) => this.load.image(k, images[k]));
      this.load.once('complete', () => this.finish());
      this.load.start();
    } else this.finish();
  }

  finish() {
    generateTextures(this);
    createAnimations(this);
    this.game.events.emit('hunted:ready');
    this.scene.start('Game', { mode: 'attract' });
  }
}
