// Works only through the api: no import, no window.game, no globalThis. here.
export default function (api) {
  api.events.on('ready', () => api.log('clean // loaded'));
}
