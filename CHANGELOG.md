# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

### Added

- Local control of Brel blinds through the Brel Home Hub (UDP bridge protocol): discovery, open / close / stop, position, signal quality and battery level, live reports and polling.
- Scene triggers `blind_moved` and `battery_low`, scene actions `set_position` and `all_blinds`, and the `blinds_overview` dashboard widget.
- `test_bridge` configuration action, and manifest texts, documentation and cover in English, French, German and Spanish.

### Removed

- The demonstration devices, weather provider, scene entries and widget of the template.

[Unreleased]: https://github.com/gboulvin/gladys-brel-home-hub/commits/main
