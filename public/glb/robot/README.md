# RobotExpressive — Open Bot Avatar adaptation

Model by Tomás Laulhé (Quaternius), modified by Don McCurdy, CC0 1.0.
[Original credits and license](https://github.com/mrdoob/three.js/blob/ab9d9c0d294a0c6dcd615af0fa552e56b60fc717/examples/models/gltf/RobotExpressive/README.md).
This adapted asset is also CC0 1.0. The Open Bot Avatar code is MIT.

Reproduce from the repository root:

```sh
curl -fL https://raw.githubusercontent.com/mrdoob/three.js/ab9d9c0d294a0c6dcd615af0fa552e56b60fc717/examples/models/gltf/RobotExpressive/RobotExpressive.glb -o /tmp/RobotExpressive.glb
python3 tools/make-robot-expressive.py /tmp/RobotExpressive.glb public/glb/robot
pnpm avatar:check glb public/glb/robot/avatar.glb public/glb/robot/manifest.json
```

The compiler adapts the source gestures, expressive face morphs, animation timing,
and loop seams. It fills missing channels with neutral poses and keeps joint
and mesh names distinct. The nine activity clips share channel coverage.
The face has three expression morphs, not independent eyelid or jaw controls.

| Activity | Performance |
|---|---|
| Inactive | Sitting, relaxed |
| Idle | Gentle idle motion |
| Listening | Acknowledging nod |
| Thinking | Slow head shake, contemplative expression |
| Working | Energetic rhythmic dance |
| Awaiting approval | Standing expectantly, surprised face |
| Responding | Expressive hand wave |
| Success | Thumbs-up |
| Error | Disappointed shake and sad face |

The interactive browser example is not native runtime certification.
