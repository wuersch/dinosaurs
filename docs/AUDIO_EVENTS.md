# Events for audio
Emitted on one bus (`src/core/events.ts`), consumed by a no-op audio service.

| Event | Payload | When |
|---|---|---|
| `footstep` | surface `earth`/`water`, weight 0-1, x, z | a foot lands |
| `foliage.rustle` | strength 0-1, x, z | he pushes through plants (max 4/s) |
| `hero.gait` | gait | idle/sneak/walk/run changes |
| `hero.blink`, `hero.sigh` | | |
| `critter.flee` | kind, x, z | a bird takes off |
| `region.color` | fraction 0-1 | twice a second, share of the clearing painted |
| `hero.bump` | speed, x, z | he walks into something large |
