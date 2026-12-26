import { test } from "node:test";
import assert from "node:assert/strict";
import { recordMatch, visits } from "../../app/games/history";
import { createGuest, emptyDraft, saveGuest } from "../../app/profile/guest";

test("recent games count starts once per match and stay with the correct guest", t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const store = new Map<string,string>();
  Object.defineProperty(globalThis,"localStorage",{ configurable:true, value:{
    getItem:(key:string)=>store.get(key) ?? null,
    setItem:(key:string,value:string)=>store.set(key,value),
  }});
  t.after(()=>{
    if (original) Object.defineProperty(globalThis,"localStorage",original);
    else Reflect.deleteProperty(globalThis,"localStorage");
  });
  recordMatch("Racing","abc");
  recordMatch("Racing","abc");
  recordMatch("Boxing","def");
  recordMatch("Bowling","preview");
  recordMatch(null,"unset");
  assert.deepEqual(visits().map(v=>v.slug),["boxing","racing"]);
  recordMatch("Racing","ghi");
  assert.deepEqual(visits()[0],{ slug:"racing",match:"ghi",count:2 });
  saveGuest(createGuest({...emptyDraft(),avatar:"wave",username:"Ace"}));
  assert.deepEqual(visits(),[]);
  recordMatch("Penalties","kick");
  assert.equal(visits()[0].slug,"football");
  store.set(Array.from(store.keys()).at(-1)!,"broken JSON");
  assert.deepEqual(visits(),[]);
});
