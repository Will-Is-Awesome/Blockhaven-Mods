export default function (api) {
  api.events.on('ready', () => { window.game.player.mode = 'creative'; });
}
