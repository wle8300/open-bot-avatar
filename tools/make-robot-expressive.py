#!/usr/bin/env python3
"""Repackage the CC0 RobotExpressive rig into nine interruptible activity clips.
Uses only the standard library. Source provenance and invocation in the asset README.
"""
import hashlib
import json
import math
import struct
import sys
from pathlib import Path

SOURCE_SHA = "047f5e5fb3bb6d378bd1df16ca6137f2a596c99b3a1b5690b4020c05aaf6f319"
# Baked motion + timing + expressive face (Angry, Surprised, Sad).
STATES = {
    "inactive": ("Sitting", 2.0, True, (0, 0, .15)),
    "idle": ("Idle", 1.0, True, (0, 0, 0)),
    "listening": ("Yes", 1.35, True, (0, .25, 0)),
    "thinking": ("No", 1.65, True, (0, .12, .08)),
    "working": ("Dance", 1.15, True, (0, .18, 0)),
    "awaitingApproval": ("Standing", 3.0, True, (0, .7, 0)),
    "responding": ("Wave", 1.0, True, (0, .18, 0)),
    "success": ("ThumbsUp", 1.0, False, (0, .35, 0)),
    "error": ("No", 1.0, False, (0, 0, .9)),
}


def generate(source: Path, dest: Path):
    data = source.read_bytes()
    if hashlib.sha256(data).hexdigest() != SOURCE_SHA:
        raise ValueError("Unexpected source; use the pinned CC0 asset")
    length = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20 + length])
    binary = bytearray(data[28 + length:])
    by_name = {a["name"]: a for a in doc["animations"]}
    # Original names collide between bones and meshes; retain the bone names,
    # assign distinct mesh names for deterministic runtime track binding.
    seen = set()
    for node in doc["nodes"]:
        name = node["name"]
        if "mesh" in node and "skin" not in node:
            name += "_mesh"
        if name in seen:
            raise ValueError(f"Duplicate node {name}")
        seen.add(name)
        node["name"] = name

    def read_accessor(index):
        a = doc["accessors"][index]
        view = doc["bufferViews"][a["bufferView"]]
        dims = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
        assert a["componentType"] == 5126 and "byteStride" not in view
        offset = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        return list(struct.unpack_from("<" + "f" * (a["count"] * dims), binary, offset))

    def write_accessor(values, dims):
        offset = len(binary)
        binary.extend(struct.pack("<" + "f" * len(values), *values))
        view = len(doc["bufferViews"])
        doc["bufferViews"].append({"buffer": 0, "byteOffset": offset, "byteLength": len(values) * 4})
        index = len(doc["accessors"])
        item = {"bufferView": view, "componentType": 5126, "count": len(values) // dims,
                "type": {1: "SCALAR", 3: "VEC3", 4: "VEC4"}[dims]}
        if dims == 1:
            item.update(min=[min(values)], max=[max(values)])
        doc["accessors"].append(item)
        return index

    def tracks(name):
        result = {}
        for channel in by_name[name]["channels"]:
            t, s = channel["target"], by_name[name]["samplers"][channel["sampler"]]
            result[t["node"], t["path"]] = (read_accessor(s["input"]), read_accessor(s["output"]))
        return result

    source_tracks = {name: tracks(name) for name, *_ in STATES.values()}
    coverage = sorted(set().union(*(t.keys() for t in source_tracks.values())))
    idle = source_tracks["Idle"]

    def neutral(key):
        node, prop = key
        dims = 4 if prop == "rotation" else 3
        if key in idle:
            return idle[key][1][:dims]
        return doc["nodes"][node].get(prop, [0, 0, 0, 1] if dims == 4 else [1, 1, 1] if prop == "scale" else [0, 0, 0])

    animations = []
    for state, (clip, speed, loop, face) in STATES.items():
        source = source_tracks[clip]
        duration = max(ts[-1] for ts, _ in source.values()) * speed
        # Finish loops with a short authored return to the initial pose.
        # Use the same seam across all channels, including the face.
        end = duration + (.28 if loop else 0)
        animation = {"name": state, "channels": [], "samplers": []}
        for key in coverage:
            node, prop = key
            dims = 4 if prop == "rotation" else 3
            if prop == "weights":
                ts = [0, duration * .3, duration * .7, duration]
                vals = [v for factor in [.65, 1, .9, .65 if loop else 1] for v in (x * factor for x in face)]
            elif key in source:
                times, vals = source[key]
                ts = [t * speed for t in times]
                vals = list(vals)
                if ts[0] > 0:
                    ts.insert(0, 0)
                    vals = vals[:dims] + vals
                if ts[-1] < duration:
                    ts.append(duration)
                    vals += vals[-dims:]
            else:
                ts, vals = [0, duration], neutral(key) * 2
            if loop:
                ts.append(end)
                vals += vals[:dims]
            if prop == "rotation":
                # Normalize and keep the quaternion hemisphere consistent.
                last = None
                for i in range(0, len(vals), 4):
                    q = vals[i:i+4]
                    norm = math.sqrt(sum(x*x for x in q))
                    q = [x/norm for x in q]
                    if last and sum(x*y for x,y in zip(last,q)) < 0:
                        q = [-x for x in q]
                    vals[i:i+4] = q
                    last = q
            inp, out = write_accessor(ts, 1), write_accessor(vals, 1 if prop == "weights" else dims)
            idx = len(animation["samplers"])
            animation["samplers"].append({"input": inp, "output": out, "interpolation": "LINEAR"})
            animation["channels"].append({"sampler": idx, "target": {"node": node, "path": prop}})
        animations.append(animation)
    doc["animations"] = animations
    doc["buffers"][0]["byteLength"] = len(binary)
    encoded = json.dumps(doc, separators=(",", ":")).encode()
    encoded += b" " * (-len(encoded) % 4)
    dest.mkdir(parents=True, exist_ok=True)
    dest.joinpath("avatar.glb").write_bytes(
        struct.pack("<III", 0x46546c67, 2, 28 + len(encoded) + len(binary))
        + struct.pack("<II", len(encoded), 0x4e4f534a) + encoded
        + struct.pack("<II", len(binary), 0x004e4942) + binary
    )
    manifest = {"version": 1, "profile": "glb", "model": "avatar.glb", "transitionMs": 240,
                "states": {n: {"clip": n, "loop": loop} for n, (_, _, loop, _) in STATES.items()}}
    dest.joinpath("manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    generate(Path(sys.argv[1]), Path(sys.argv[2]))
