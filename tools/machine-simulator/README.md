# Machine simulator

A local Node.js development tool that sends raw telemetry from five simulated ThingsBoard devices. It publishes `statusCode` and synthetic CNC measurements; it does not publish Factory-derived `machineState` or `machineActive`. Use the Factory visual state mapper and ThingsBoard Calculated Fields to create those outputs.

## Run

From the Factory project root:

```sh
npm run simulator
```

Open [http://127.0.0.1:4400](http://127.0.0.1:4400). The server binds to loopback only. The default device HTTP base URL is `http://192.168.1.121:8080`, using ThingsBoard's standard HTTP port. The endpoint should be the ThingsBoard base URL, without `/api/v1`.

The app needs no package installation. Node.js 22 or later is supported.

## Create the five test devices

In ThingsBoard CE, create five devices with these exact names:

```text
SIM-MACHINE-01
SIM-MACHINE-02
SIM-MACHINE-03
SIM-MACHINE-04
SIM-MACHINE-05
```

For each device, copy its **Access Token** from the device details and paste it into the matching field in Device setup. Save the setup, then send one sample or start the simulation. Tokens stay on this computer in `tools/machine-simulator/.data/simulator-config.json`, which is ignored by git and written with owner-only file permissions. The browser never receives stored token values back from Node.

These are source `DEVICE` entities for testing. They do not replace Factory `MACHINE` assets; create or select MACHINE assets in the Factory app and point their state mapping at the corresponding simulator DEVICE.

## Telemetry

The simulator publishes one timestamped HTTP telemetry batch per device. Each `statusCode` is a raw integer suitable for the visual mapper:

| `statusCode` | Simulated phase |
| ---: | --- |
| `1` | `RUNNING` |
| `2` | `IDLE` |
| `3` | `STOPPED` |
| `4` | `SETUP` |
| `5` | `FAULT` |

Additional test keys are `spindleSpeed`, `temperature`, `powerKw`, `cycleActive`, `partCount`, and `vibration`. Each simulated machine runs on a staggered 100-second cycle so their source readings are not identical. The cycle and measurements are synthetic test data, not production equipment behavior.

The Node app sends device telemetry directly to ThingsBoard at `192.168.1.121:8080` using `/api/v1/{deviceAccessToken}/telemetry` and the device access token, as documented in ThingsBoard's [HTTP telemetry API](https://thingsboard.io/docs/reference/http-api/telemetry/). This bypasses TwynIX for device ingestion only; the Factory application continues to use TwynIX for its API access.

Publish interval is configurable from 1 to 60 seconds. Use **Send one sample** to validate the target and tokens before starting continuous publication. Stopping the simulator ends future sends; it does not delete ThingsBoard telemetry or device entities.
