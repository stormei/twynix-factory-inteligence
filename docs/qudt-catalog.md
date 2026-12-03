# QUDT measurement metadata

The unit picker reuses the `@qudtlib/allunits` catalogue used by the local Twynix Studio project. Version 6.8.1 is pinned in package-lock.json. The catalogue is loaded as a separate browser chunk and does not require a new backend endpoint or a runtime external network request.

Source: [QUDT vocabulary](https://github.com/qudt/qudt-public-repo) and [qudtlib-js](https://github.com/qudtlib/qudtlib-js). Catalogue license: CC BY 4.0. The modal includes attribution.

The 20 quick picks are a curated industrial selection, not a measured popularity ranking. The full modal searches unit names, symbols, IDs and related quantity kinds. Kinds are restricted to those associated with the selected unit in the bundled catalogue. Typing resolves exact IDs, labels or unambiguous symbols; `rpm` and `kWh` aliases resolve to QUDT unit IDs. Ambiguous or unknown input requires an explicit selection.

Only `quantity.unit` and `quantity.kind` are persisted in the Factory Telemetry Definition. Dashboard labels resolve the symbol from the catalogue. The app does not call conversion APIs or transform readings. Selecting °F for a source whose raw values are °C does not convert those values.
