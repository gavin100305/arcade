import { test } from "node:test";
import assert from "node:assert/strict";
import { remoteKey } from "../../app/tv/remote";
import { tvPixels } from "../../app/tv/graphics";
import { renderScale } from "../../app/render-scale";

test("TV remote handles standard keys and code-only Tizen and webOS events",()=>{
  for (const code of [10009,461]) assert.equal(remoteKey("Unidentified",code),"back");
  for (const code of [37,38]) assert.equal(remoteKey("",code),"prev");
  for (const code of [39,40]) assert.equal(remoteKey("",code),"next");
  assert.equal(remoteKey("",13),"ok");
  assert.equal(remoteKey("Select",0),"ok");
  assert.equal(remoteKey("VolumeUp",447),undefined);
});

test("adaptive TV budget caps physical 4K displays and reacts to sustained slow frames",()=>{
  const scale=renderScale();
  const ratio=()=>scale.ratio(3840,2160,2,tvPixels);
  assert.equal(3840*ratio(),1280);
  for (let i=0;i<80;i++) scale.sample(1/24);
  assert.ok(3840*ratio()<1280);
  for (let i=0;i<1400;i++) scale.sample(1/60);
  assert.equal(3840*ratio(),1280);
});
