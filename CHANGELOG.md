# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-14

### Added

- Local control of Brel blinds through the Brel Home Hub (UDP bridge protocol): discovery, open / close / stop, position, signal quality and battery level, live reports and polling.
- Scene triggers `blind_moved` and `battery_low`, scene actions `set_position` and `all_blinds`, and the `blinds_overview` dashboard widget.
- `test_bridge` configuration action, and manifest texts, documentation and cover in English, French, German and Spanish.

### Removed

- The demonstration devices, weather provider, scene entries and widget of the template.

[Unreleased]: https://github.com/gboulvin/gladys-brel-home-hub/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-brel-home-hub/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-brel-home-hub/releases/tag/v1.1.0
