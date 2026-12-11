# Open Bot Avatar

An open, MIT-licensed contract for animated AI assistant avatars. Author a character once in a supported profile (Rive, sprite atlas, or experimental GLB), and an implementing app can automatically tell the character what its bot is doing.

**Status: v0.1 draft.** The browser playground, original reference and independently OpenRive-authored candidate avatars are working. Native conformance is not yet certified.

- [Specification](docs/spec.md)
- [Experimental sprite atlas profile](docs/sprite-atlas-profile.md)
- [Experimental GLB profile](docs/glb-profile.md)
- [Executable specification, choreography compiler and conformance runner](docs/executable-spec.md)
- [Reference Rive source](reference/scene.rml)
- [Download reference avatar](public/gourd-reference-avatar.riv) (free-plan Rive splash screen retained)
- [OpenRive authoring workflow and 33 Gourd candidates](reference/openrive/README.md)
- [Download the independently authored robot](public/openrive-robot.riv)

## Try the playground

With Node.js 22.13+ and pnpm:

```sh
pnpm install
pnpm dev
```

Open http://127.0.0.1:4176. Select **Gourd Bot** for the interactive Rive example, **RobotExpressive** for an interactive nine-state GLB example, or **Blu** for a video demonstration of the experimental 3D avatar workflow. The 3D video is not a conformance claim or an interactive GLB implementation. You can also choose your own .riv file. Switch all nine activity states, including rapid interruptions with the adjustable stress test. The full historical Rive gallery is available at `/?gallery=all` for development and regression testing. Files are read locally in the browser, not uploaded to a server. No account or Gourd dependency is required.

Open `/glb.html` for the separate experimental interactive GLB playground, with the CC0 RobotExpressive example, an original synthetic reference, local GLB + manifest imports, choreography compilation/export and deterministic conformance. Blu remains a video showcase only in this public repository.

## Create an avatar

Use the open-source [OpenRive workflow](reference/openrive/README.md), or the official Rive editor or CLI, to author the artboard, activity state machine and named enum described in the specification. The reference source has nine poses on a shared rig, with early-exit transitions. Rive's free plan permits export with a splash screen; the official runtimes are MIT-licensed. The project does not remove the splash.

To reproduce the reference using Rive CLI 1.14.1:

```sh
rive reference --verify
rive reference --publish
```

Publishing a local .riv through the official CLI requires your own Rive authorization; no Gourd account is involved. Do not use a paid plan unless you choose one.

## Develop and test

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The static build is in `dist/`. Host on a dedicated unauthenticated origin with restrictive CSP; the playground is not a security certificate for untrusted Rive files. Production importers must validate active content and resource limits before decoding or rendering in an authenticated application.

Gourd Bot is the originating project; this specification is not exclusive to it.

## License

MIT for the code, specification, and original reference artwork and authoring source. Rive tooling and runtimes have their own terms; the exported reference retains the required splash.

RobotExpressive is derived from the CC0 1.0 model by Tomás Laulhé (Quaternius), modified by Don McCurdy; see [credits and reproducible authoring](public/glb/robot/README.md).

The Blu video (`public/blu-demo.mp4`) is a rendered demonstration using [Anime Girl Character - Blu](https://www.fab.com/listings/6ccdbbe7-edf3-4219-8431-d9cf4cd1680f), acquired under the [Fab Standard License](https://www.fab.com/eula). The third-party model, rig, textures, and source files are not included or sublicensed under MIT. The video is a showcase only.
