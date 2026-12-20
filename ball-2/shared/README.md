# Shared Ball 2 tools

This folder is independent of any game. Install dependencies and run tests from `ball-2/`, not from this folder.

- `sensor-receiver.js`: starts the phone's Sensor Lab WebSocket listener and hands JSON events to a game.
- `lan-address.js`: discovers network addresses and labels the printed phone URLs. On Windows, it only advertises active physical adapters.
- `stream-session.js`: creates a random session key. The optional testing key expires after eight hours and is stored outside the repo.

## Contract for new games

```js
const { createSensorReceiver, printSensorStartup } = require('../shared/sensor-receiver');

const receiver = createSensorReceiver({
  port: 8080,
  keepTestKey: process.env.BALL2_KEEP_TEST_KEY === '1',
  onConnect: () => resetSensorTracking(),
  onEvent: event => handleSensorEvent(event),
});

async function startSensorLab() {
  const info = await receiver.listen();
  printSensorStartup(info);
}
```

Call this only in live mode. The callbacks are synchronous: `onConnect` runs for each phone connection, and `onEvent` receives the original JSON object. Each game validates the event fields and decides what counts as a throw, spin, or score. The transport does not know which game is running and does not store raw events. Call `await receiver.close()` when stopping or in test cleanup.

Listen on a trusted private LAN only, and do not port-forward the sensor listener. Do not expose the session URL outside that LAN.
