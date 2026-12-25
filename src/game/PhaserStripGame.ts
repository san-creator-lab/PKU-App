import Phaser from 'phaser'
import type { StripGameHandle, StripGameInitConfig } from './bridge'
import { PanelRunScene } from './scenes/PanelRunScene'

/**
 * Mounts the lazy-loaded Phaser 3 Stripgame inside a React container element
 * and returns a typed `StripGameHandle`.
 */
export function mountStripGame(
  parent: HTMLElement,
  config: StripGameInitConfig,
): StripGameHandle {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 390,
    height: 480,
    backgroundColor: '#FFFFFF',
    // One texture per batch, as Phaser already does on phones and iPads. With
    // more it compares an interpolated texture number exactly, and on a computer
    // parts of every tilted figure stay away.
    render: { maxTextures: 1 },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 1180 },
        debug: false,
      },
    },
    scene: [PanelRunScene],
  })

  game.scene.start('PanelRunScene', config)

  const getScene = () =>
    game.scene.getScene('PanelRunScene') as PanelRunScene | null

  return {
    pause() {
      getScene()?.setPaused(true)
    },
    resume() {
      getScene()?.setPaused(false)
    },
    triggerSuperPower() {
      getScene()?.triggerSuperPower()
    },
    restartLevel() {
      getScene()?.restartLevel()
    },
    destroy() {
      game.destroy(true)
    },
  }
}
