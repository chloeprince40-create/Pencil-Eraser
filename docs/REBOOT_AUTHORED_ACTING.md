# Reboot milestone 3 — authored acting integration

## Delivered

- Connected the deterministic clip primitives to the existing animation director.
- Tilly's authored jump beat is selected while her state machine is in `JUMP`; Mo's authored erase rhythm is selected during `ERASE_LOOP`.
- Clip channels are blended into existing presentation pose channels after the state-machine pose is calculated. Physics, collision, player positions, tool state, and networking remain authoritative and unchanged.
- Clip players are stopped and cleared when their state is no longer active and on animator reset.
- Added regression coverage for clip-player ownership and reset behavior.

## Deliberate limits

This is the first safe integration pass, not a full replacement of the state machine. The existing silhouette geometry and character anchors remain stable. Full silhouette redesign and the Cutting Mat environment pass still require visual review at TV and phone scales; no unreviewed geometry changes are included here.

## Validation

The regression test is committed but has not been executed in this environment. Run `npm test` and the project's build/smoke commands before merging.
