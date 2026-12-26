import assert from "node:assert/strict";
import { lighter, tierFromName } from "../src/lib/device.ts";

const cases: Array<[string, ReturnType<typeof tierFromName>]> = [
  ["Adreno (TM) 750", "high"], ["Adreno (TM) 650", "high"], ["Adreno (TM) 642L", "high"],
  ["ANGLE (Qualcomm, Adreno (TM) 619, OpenGL ES 3.2)", "medium"], ["Adreno (TM) 720", "medium"],
  ["Adreno (TM) 610", "low"], ["Adreno (TM) 506", "low"],
  ["Mali-G715-Immortalis MC11", "high"], ["Mali-G710", "high"], ["Mali-G78", "high"], ["Mali-G610 MC4", "high"],
  ["Mali-G57 MC2", "medium"], ["Mali-G76", "medium"], ["Mali-G52 MC2", "low"], ["Mali-T830", "low"], ["Mali-G31", "low"],
  ["Samsung Xclipse 920", "high"], ["PowerVR Rogue GE8320", "low"],
  ["Apple GPU", null], ["ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)", "full"],
  ["ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)", "full"], ["ANGLE (Intel, Intel(R) UHD Graphics 620)", "medium"],
  ["ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)", "high"], ["Google SwiftShader", "low"], ["", null],
];
for (const [name, tier] of cases) assert.equal(tierFromName(name), tier, name);
assert.equal(lighter("full"), "high");
assert.equal(lighter("low"), "low");
console.log("device OK,", cases.length, "graphics chips");
