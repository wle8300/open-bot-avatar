# OpenRive authoring profile

The open authoring path uses the MIT-licensed OpenRive project, pinned for reproducibility at [55775067f358f85e30d2ffca7550e71a9bc17543](https://github.com/UpstandPlatform/OpenRive/tree/55775067f358f85e30d2ffca7550e71a9bc17543). The reference robot is independently authored in RML; each Gourd is newly compiled from the original Gourd Bot silhouette and idle-eye geometry (not from an official Rive export). The runtime remains the MIT-licensed Rive canvas-lite player.

## Reproduce the files

1. Clone OpenRive and check out the pinned commit. Install its core dependencies using the Bun version required by that checkout (or use a minimal isolated install of its `nanoid` dependency for the core import/export modules).
2. In this repo, run `bun tools/author-openrive.ts /path/to/OpenRive`.
3. The generator writes 33 Gourd authoring files under `reference/openrive/gourds/`, their downloadable .riv files and gallery manifest under `public/gourds/`, and the new robot to `public/openrive-robot.riv`.

The generator uses OpenRive's module API, not its GUI, and does not require an account. The pinned RML reader/writer drops an explicitly authored enum comparison to index zero as a default property, preventing the first enum activity from being reached in the runtime. The generator explicitly sets that value in the new document model before writing. The browser test verifies that the robot actually reaches its inactive eye pose, not just the selected button label. Visual editor support for editing enum properties is not yet independently verified.

## Gourd authoring

The 33 silhouettes include the main logo character plus all current species. Body curves are the original geometry sampled from Gourd's SVG recipes, with genuine transparent eye holes. The new rig has nine looping activities and all ordered pair transitions, early exit enabled. Each avatar has a theme-bound `accent` color. The default colors are illustrative; Gourd's existing per-Bot and theme palette remains the authority when migration is eventually approved.

These are candidate replacement files only. **Do not delete or replace Gourd Bot's SVG implementation until separate native and web visual, interaction, performance and accessibility checks pass and the owner intentionally approves migration.**

The original official Rive free-plan test asset remains separately available and unchanged, including its splash screen. No existing export has been modified to remove a watermark.

## Browser evidence — 2026-12-10

- 33/33 candidates opened in the same public playground using the standard named enum. The full stress test sent every ordered activity pair (72 × 33 = 2,376 pairs), approximately 30 ms between requests, at 192 px avatar size. Each candidate rendered roughly 304 sampled frames; no blank artwork or >12 px adjacent-frame centroid jump. Largest observed centroid jump was about 1.2 px. This is an avatar-size browser measurement, not proof of perfect visual continuity on all platforms.
- All 33 idle renders were compared against the original SVG-derived silhouette and transparent eye cutouts: worst binary alpha-mask intersection-over-union was 0.9970 (99.70%). Every eye center was transparent.
- The independently authored robot reached its first enum state visibly; the optional Gourd accent binding changed actual rendered pixels without reloading the avatar. All seven Chromium tests passed in 3.2 minutes.
- The official free-plan sample retains its splash; fresh OpenRive-authored assets showed no splash. Native runtime, actual Gourd host activity, and independent visual-editor authoring still need separate verification. Do not migrate the SVG renderer yet.

### Experimental 2.5D Gourd motion

Select **Gourd Bot · motion prototype** in the playground. It is a separate
asset, not a replacement for the existing gallery characters. Generate it
with `bun tools/author-openrive.ts /path/to/OpenRive --motion-prototype`.

The prototype uses rounded-rectangle transparent eye paths, a sampled blink
profile (~250 ms closing/reopening, minimum ~19% of open eye area in the
reference), and a listening pulse (up to ~6.5% larger in diameter). The
working loop projects the eyes around an imaginary surface, narrowing them
at the sides and hiding them on the far side. Thinking uses yaw/pitch poses.
These are original 2D keyframes rather than a true 3D rig; the body remains
the Gourd silhouette. The activity interface and early-exit transitions
remain unchanged. The reference recording is not distributed.

Visual acceptance and native playback are still pending; the prototype
does not migrate any existing Gourd Bot SVG asset.

The prototype also includes the experimental `InspectOrbit` timeline (5° pose
grid: yaw ±180°, pitch ±75°). The playground lets you drag the actual Rive
preview, use accessible yaw/pitch sliders, and scroll or use the zoom slider.
Manual inspection stops normal activity playback until Resume animation or
an activity button is pressed. Zoom is a preview-only transform; it works
with every avatar. This optional inspector convention is not a requirement
of the avatar specification and uses the pinned browser runtime's scrub API.

### Experimental surface-aware alternative

**Gourd Bot · surface prototype** is a separate candidate. Generate it with
`bun tools/author-openrive.ts /path/to/OpenRive --surface-prototype`.
It reconstructs a face-bearing volume from the original front contour's
horizontal cross-sections, with inferred elliptical depth and a tapered
shoulder cap below the stem. Its eye anchors follow the cross-sections;
projected local tangent directions determine eye tilt, width and height.
The front silhouette remains fixed, and the unknown depth is an authoring
assumption, not a recovered 3D model. Eyes fade at the limb and are bounded
inside the original contour. The earlier spherical prototype is retained
for direct comparison. Both export ordinary self-contained Rive animations.
No STL/GLB/OBJ import is supported by the pinned OpenRive source used here;
a genuine 3D source model would require an offline projection/bake pipeline.

### Experimental whole-body alternative

**Gourd Bot · whole-body prototype** bakes a rotating inferred 3D volume into
a single Rive contour. The body and the asymmetric stem are reconstructed
from front-outline cross sections, then projected together with eye surface
anchors. A radial outline approximation keeps the two parts connected and
the eyes are constrained to the resulting contour. This is a prototype,
not a recovered production 3D model: depth, stem thickness, and projected
contours are inferred; the front path is resampled to 64 vertices.
The inspector grid is 5° and the activity contour tracks are sampled at
10 fps with interpolation. The file is near the playground's 5 MiB limit.
The large generated RML is reproducible rather than checked in:
`bun tools/author-openrive.ts /path/to/OpenRive --solid-prototype`.
Other gallery avatars are unchanged.

### Whole-body character collection

The **Whole-body gourds** gallery group includes each of the 33 original
characters. Select one to load an inspection file, or click **Load lean
runtime** to exercise the same activity tracks without the optional
inspection grid. Both can be downloaded separately. Existing first-pass
OpenRive characters and the accepted full-resolution prototype remain in
the gallery; production SVG avatars are not changed.

The main Gourd keeps its previously approved body/stem geometry. Other
species use short overlapping convex bands of the original contour’s
horizontal cross-sections, preserving concave shoulders and long necks;
unknown depth is estimated rather than claimed as a true recovered model.
The inspection grid for these characters samples yaw at 10° and pitch
at 5°, interpolating yaw between authored poses. Each runtime export
omits only the optional inspection timeline and simplifies linear
activity tracks to a subpixel error tolerance (0.22 artboard units for
position and 0.002 for animated transforms). The same simplified tracks
are included in the inspection export.

Reproduce the collection sequentially, using the same pinned OpenRive core:

```sh
bun tools/author-openrive.ts /path/to/OpenRive --solid-gallery
```

The manifest `public/solid/index.json` records the two paths and byte sizes
for each character. Generation creates only new assets; it does not
overwrite existing .riv candidates or the original SVG artwork. These
browser prototypes are not a native migration approval.

Browser verification: all 33 inspection files passed 25 sampled orbit
poses each (825 poses total), with no detached opaque pixels or canvas-edge
clipping. Front silhouette overlap with the original SVG-derived geometry
was at least 96.63%, excluding the deliberate eye-shape redesign. All 33
lean files survived every ordered distinct activity pair at ~30 ms
intervals (2,376 ordered pairs); the largest sampled adjacent-frame
opaque centroid displacement at 192 px was 0.40 px. These are sampled
browser measurements, not a certificate of native performance.

The lean collection totals 5,316,135 bytes (156,360–173,442 bytes each);
the inspection collection totals 69,934,957 bytes. Native playback,
device performance and intentional application migration remain separate.

### Celebratory Success motion (December 11)

Success now performs two elastic hops, squashes on landing, tilts slightly,
and narrows the rounded-rectangle eyes into a happy squint. Neutral endpoints
keep the loop seamless. The authored pose is fitted against each species'
actual projected silhouette, preserving the bounce but limiting stretch
when it would otherwise clip a tall shape. This is still the standard
nine-state Rive contract and the same interruptible 180 ms transitions.
The updated lean collection is 5,595,051 bytes
(164,468–182,181 bytes per character).
The browser and physical playback evidence are recorded separately.

Verification of this revised collection: all 33 lean runtime variants
completed a full Success cycle at 192 px with zero sampled blank/clipped
frames. Vertical opaque centroid excursion was 8.21–10.74 px;
opaque area ratio was 1.13–1.18.
All 2,376 ordered activity interruptions at ~30 ms again passed, with
maximum adjacent sampled centroid movement 0.67 px and no edge samples.
17 unit tests and typecheck passed. Physical acceptance of the revised
celebration remains separate.
