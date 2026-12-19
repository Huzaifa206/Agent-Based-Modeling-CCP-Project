# Sprite Credits — GEOSIM

## Sprites Authorship

All sprites in `sprites/src/` are **original hand-authored SVGs** created specifically for GEOSIM. No third-party sprite sheets, icon libraries, or copyrighted assets are used.

### Design Principles Applied
- Silhouette-first: each class identifiable by silhouette at 16 px
- Two-tone shading: light + shadow from palette only
- 1px #1b2026 stroke outline at base resolution
- No gradients, no glow, flat fills only
- Faction identity via colored hull band/stripe, never full recolor
- Palette tokens: ink, slate, bone, parchment, sea teal, signal amber, oxblood, verdigris, graphite

### Sprite Inventory

#### Ships (top-down, 16 rotation frames × 3 LOD sizes)
| ID | Description |
|---|---|
| ship_crude_tanker | Crude tanker — stepped cargo deck, stern bridge |
| ship_vlcc | VLCC — larger silhouette, twin tank rows |
| ship_lng_carrier | LNG carrier — Moss sphere domes |
| ship_bulk_carrier | Bulk carrier — 5 hatch covers |
| ship_container_ship | Container ship — stacked container blocks |
| ship_feeder_container | Feeder container ship — smaller stacks |
| ship_roro | Ro-Ro car carrier — tall superstructure, stern ramp |
| ship_destroyer | Naval destroyer — slim hull, forward turret, helipad |
| ship_carrier | Aircraft carrier — angled flat deck |
| ship_patrol_boat | Patrol boat — fast silhouette |
| ship_fishing | Fishing vessel — boom outline |
| ship_supply | Replenishment ship — deck gantries |

#### Aircraft (top-down, 16 rotation frames × 3 LOD sizes)
| ID | Description |
|---|---|
| air_airliner | Airliner — swept wing, twin engines |
| air_widebody | Wide-body airliner — 4 engines |
| air_cargo | Cargo aircraft — high wing, rear door |
| air_mil_transport | Military transport — high wing, boxy |
| air_fighter | Fighter jet — delta wing, twin tail |
| air_bomber | Bomber — large swept wing |
| air_drone | Drone — X-shaped abstract form |

#### Icons (16 px and 32 px)
| ID | Description |
|---|---|
| icon_crude | Crude barrel |
| icon_lng | LNG sphere |
| icon_grain | Wheat sheaf |
| icon_container | Container box |
| icon_closure | Chokepoint closure octagon + slash |
| icon_notam | NOTAM alert diamond |
| icon_sanction | Sanction seal square |
| icon_alliance | Alliance bar |
| icon_rivalry | Rivalry crossed lines |

#### Port & Base Facilities (3/4 oblique, 3 LOD sizes)
| ID | Description |
|---|---|
| facility_container_crane | Container port gantry crane and stacks |
| facility_oil_terminal | Crude jetty, loading arms, storage tanks |
| facility_lng_terminal | Cryogenic LNG domes and flare stack |
| facility_refinery | Distillation towers and pipe rack |
| facility_grain_elevator | Cylindrical grain silo bank and spout |
| facility_naval_base | Concrete naval pier and radar mast |
| facility_air_base | Oblique runway slab, shelter, control tower |

## Atlas Build Pipeline

Built by `sprites/build-atlas.mjs` using `@resvg/resvg-js` for SVG rasterization and `sharp` for PNG atlas composition. Output: `public/atlas.png` + `public/atlas.json`.
