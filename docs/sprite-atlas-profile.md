# Sprite atlas profile — draft 0.1

This experimental second rendering profile shares the nine activity values in the [Open Bot Avatar specification](spec.md). It is intended for rendered 2D or 3D art where loading a full model/renderer per avatar is undesirable. It is **not** the Rive profile; it does not claim full 3D runtime support or Rive compatibility.

## Package

A package consists of two local files: `manifest.json` (UTF-8 JSON) and `atlas.png` (RGBA PNG, transparent where appropriate). The names are fixed; no external references, arbitrary URLs, scripts, shaders, or network-loaded dependencies are part of this profile. File upload packaging is intentionally unspecified in this draft.

The manifest declares:
- `version: 1`, `profile: "sprite-atlas"`.
- `columns` and `rows`: positive integers, at most 256 cells total.
- `frameSize`: integer 16–512 pixels. Atlas width and height MUST equal columns × frameSize and rows × frameSize. Limit decoded image memory before allocating; the host may enforce lower resource limits.
- `fps`: integer 8–60, nominal playback rate.
- `anchor`: integer neutral frame (0-based row-major).
- `states`: all nine exact activity keys. Each value has a nonempty `loop` array of frame indices (maximum 30 seconds), optionally `entry`, `exit`, and `exitWhenFrames`.
- An `entry` starts at anchor, lasts at most two seconds, then enters the loop. A one-frame loop holds; repetition expresses timing.
- `exit: "reverse"` requires a held entry endpoint. On interruption, reverse immediately from the current entry cursor, not from the endpoint. If the target returns while reversing, resume from the current frame.
- An explicit exit frame array lasts at most two seconds and ends at anchor. It begins immediately on interruption (no waiting for a loop boundary). `exitWhenFrames` optionally restricts the exit to specific active loop frames; otherwise the target enters immediately.
- The latest requested activity wins during any exit; never queue stale states. Hosts must advance using elapsed time, not assume every frame will be displayed. Frame indices must be within the grid.

For example, an avatar that raises its glasses while listening can reverse its entry track from any point. A bubble-gum animation can specify an immediate pop exit only when the bubble is visible. A sprite has a fixed rendered viewpoint; arbitrary 3D orbit, lighting and shader controls are not part of this profile.

The host must honor reduced motion (render a stable representative frame), pause invisible animations, and offer a static fallback. Visual continuity and timing must be tested empirically; schema validity is not a visual quality certificate. A compatible host MUST NOT wait for the current loop to finish before acknowledging a new requested activity. The existing [Rive profile](spec.md) remains unchanged.

## Reference
The tiny original [fixture](../reference/sprite/manifest.json) and [atlas](../reference/sprite/atlas.png) are MIT-licensed independent of any commercial 3D model. [TypeScript validation and playback](../src/sprite-profile.ts) demonstrate the declarative transition semantics. This is a draft profile; public playground upload support and native conformance remain future work.
