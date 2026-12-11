# Executable avatar specification (draft)

The contracts in this repository are executable, not an instruction prompt for an agent. The schemas, TypeScript validators, deterministic compiler, conformance runner and renderer state machine are independently reusable. The Rive and sprite profiles remain as documented; the new authoring/compiler path targets GLB.

## Validate a package without rendering or AI

```sh
pnpm --silent avatar:check glb public/glb/avatar.glb public/glb/manifest.json
pnpm --silent avatar:check choreography reference/choreography/cube.json public/glb/avatar.glb
```

The CLI exits nonzero on failure and reports a JSON error. The GLB analyzer checks bounded embedded bytes, clip names, exact nine-state mapping, consistent shared-clip loop modes, animation channel references, finite sorted key times, output lengths and common channel coverage. It rejects external URIs and unsupported required extensions. Bounds are defined in `src/glb-profile.ts`; this is a structural gate, **not** a security certification for a renderer or a full glTF specification validator.

Machine-readable structural schemas: [GLB manifest](../schemas/glb-manifest.schema.json), [choreography](../schemas/choreography.schema.json). TypeScript validators enforce additional cross-field checks that JSON Schema alone cannot represent (e.g. rig-name uniqueness, key ordering, vector dimensions, unit quaternions, loop seams and resource budgets). The draft limits a clip to 30 seconds. Shared mappings must use one loop mode per clip.

## Declare motion, compile deterministically

A choreography file has nine states with a duration, loop flag and named control tracks. A control binds one unique rig node name to a position (XYZ), quaternion (XYZW), scale (XYZ) or full morph-weight vector, with an explicit neutral value. Each track declares ordered keys from 0 through the clip duration, and each arriving key optionally specifies linear, smoothstep or hold interpolation. Looping tracks must meet at the seam. Omitted tracks become neutral constant channels, ensuring all clips animate the same properties.

See [original cube choreography](../reference/choreography/cube.json). The compiler in `src/choreography.ts` takes the document and loaded Three.js rig, validates actual bone/node and morph bindings, and produces AnimationClips plus a nine-state GLB manifest. Samples are deterministic on the declared 1–60 Hz timeline; quaternion motion uses shortest-arc spherical interpolation. Hold cues are baked on the sample grid (at most one frame of interpolation at a discontinuity). Export the provided rig and generated clips together. In the GLB playground, select a local rig and choreography, click **Compile local rig + choreography**, preview states, run conformance and export the resulting GLB and manifest.

Do not claim an unrigged static model has a facial control that is missing. It can still use whole-body transform tracks. The authoring source must be yours or appropriately licensed. The public examples use only original geometry; purchased models remain private or are shown as rendered demonstrations, not redistributed.

## Conformance is executable

`src/glb-conformance.ts` isolates a copy of the rig and runs all 72 ordered distinct state pairs at three points in the source clip (216 transitions), plus 81 rapid interruptions, same-state assignments, looping seams and non-looping final-pose holds. Transition requests must preserve current weights and pose at zero time; weights must remain finite and normalized and converge on the latest target. Select **Run deterministic conformance** in the GLB playground to run this against the loaded asset's actual clips.

This does not establish visual fidelity, frame presentation speed, or safe untrusted rendering. For real characters, inspect idle/active motion at intended avatar sizes, interrupted gestures, hands/accessories and expression realism. Capture actual native frames for scroll, push/pop, interactive swipe completion and cancellation, and background/resume. Measure frame presentation separately from animation callback cadence. Keep the approved baseline until the new asset and host pass these gates.

## Host renderer lifecycle

`src/renderer-lifecycle.ts` defines a pure reducer with an immutable layout owner and generation-tagged load events. A stale completion cannot reveal a newer surface. A cold/loading surface presents a matching poster (same rig, camera, palette and lighting); only an observed nonblank frame permits the live surface. Warm hidden/reduced-motion surfaces pause; failure switches to a fallback, while disposal frees the surface. During shared transitions move only a matching poster, not a GPU view. Keep actual rendering within its native layout so scrolling, clipping, and gestures stay coordinated.

The reducer describes what a renderer should do, not how a native graphics API reports frame presentation. Hosts must supply real readiness evidence, manage retained context budgets, and measure performance. The reducer is tested, but native conformance and adoption by individual hosts remain separate work.
