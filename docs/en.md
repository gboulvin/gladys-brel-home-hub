# Brel Home Hub

Control your Brel motorised blinds from Gladys, through the **Brel Home Hub** on your home network. Everything stays local: nothing goes through the cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Brel Home Hub** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **Hub IP address**: the local address of your Brel Home Hub (give it a fixed address in your router).
- **Hub key**: the 16-character key shown in the Brel Home app (Settings, About).
- **Refresh interval**: how often the blinds are read (one minute minimum). Moves made with a remote or the app are also reported live.
- **Low battery threshold**: level at which the _Battery low_ trigger fires.

Save, then use **Test the hub connection**: it tells you how many blinds the hub found. Gladys and the hub must be on the same network, and the hub must be reachable by UDP (ports 32100 and 32101).

## Usage

Open the **Discovery** tab and add the blinds. Each one offers:

- a **state** (open, close, stop) and a **position** in percent, 100 being fully open;
- a **signal quality**, and a **battery** level for battery-powered motors (an estimate computed from the voltage).

## Scenes and dashboards

- Triggers: **Blind moved** (variables `position` and `state`) and **Battery low** (variable `battery`), each filterable by blind.
- Actions: **Set a blind position** and **Command all blinds** (open, close, stop). Their results can be used by the next actions.
- Widget **Blinds**: the position of each blind, with _Open all_, _Close all_ and _Stop all_ buttons.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-brel-home-hub/issues).
