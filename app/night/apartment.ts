import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { buildRobot, type Sport } from "../characters/robot";
import { defaults, grip, pose } from "../characters/pose";
import { shadow } from "./stage";

type Position = [number, number, number];

// Coordinates are local to the floor. Mirror only the architecture so the
// players, the console screen and the jersey numbers still face the viewer.
export function apartment(remote: boolean) {
  const home = new T.Group();
  const sign = remote ? -1 : 1;
  const dark = 0x282135, wood = 0xa75b32, gold = 0xffb51d, white = 0xffefd6;
  const sofa = remote ? 0x127973 : 0xcd3134, cushion = remote ? 0x25aaa1 : 0xff5146;
  function add(geometry: T.BufferGeometry, color: number, pos: Position) {
    const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness: .7 }));
    mesh.position.set(...pos);
    home.add(mesh);
    return mesh;
  }
  function box(color: number, pos: Position, dims: Position, radius = .04) {
    return add(new RoundedBoxGeometry(...dims, 2, radius), color, pos);
  }
  function round(color: number, pos: Position, r: number, h: number, bottom = r) {
    return add(new T.CylinderGeometry(r, bottom, h, 32), color, pos);
  }
  function orb(color: number, pos: Position, r: number) {
    return add(new T.SphereGeometry(r, 16, 10), color, pos);
  }
  shadow(home, 0, -.51, .1, 10, 8, .32);
  box(wood, [0, -.24, 0], [6.94, .39, 5.4], .16);
  for (let i = 0; i < 12; i++) box([0xe8ab6d,0xf0b97d,0xf4c086][i % 3], [0, -.06, i * .443 - 2.43], [6.9, .12, .442], .018);
  const wall = remote ? 0xffc76d : 0xffdd9d;
  box(wall, [0, 1.96, -2.56], [6.93, 4.1, .26], .1);
  box(wall, [-3.34 * sign, 1.96, -.46], [.26, 4.1, 4.35], .1);
  box(white, [0, .16, -2.39], [6.85, .3, .13]);
  box(white, [-3.17 * sign, .16, -.43], [.13, .3, 4.2]);
  const aerial = new T.Group();
  const mast = remote ? -2.78 : -1.88;
  aerial.position.set(mast, 4, -2.54);
  home.add(aerial);
  const beacon = orb(0xff4030,[0,.43,0],.135);
  aerial.add(box(dark,[0,.04,0],[.52,.14,.32]),round(white,[0,.23,0],.055,.34),beacon);
  // Window trim, console power lights and a pair of small stereo speakers.
  for (const side of [-1,1]) {
    box(white, [(-1.65 + side*1.03)*sign,2.6,-2.18], [.07,2.16,.1]);
    box(dark, [-2.48*sign,1.07,1.41*side-.12], [.36,.54,.3]);
    for (const dy of [-.1,.1]) {
      round(dy < 0 ? 0x6b6263 : 0xb8aca3,[-2.29*sign,1.07+dy,1.41*side-.12],dy<0?.095:.06,.025).rotation.z=Math.PI/2;
    }
  }
  box(white, [-1.65*sign,3.68,-2.18], [2.26,.12,.18]);
  box(0x41ffa3, [-2.11*sign,.43,.54], [.03,.05,.11]);
  for (let n=0;n<7;n++) box([0xdd3028,gold,0xf6e7d0,0x335890][n%4],[-2.18*sign,.43,-1.31+.118*n],[.06,.32,.09]);
  // A sunset in one window and a moonlit skyline in the other.
  box(white, [-1.65 * sign, 2.61, -2.38], [2.24, 2.22, .13]);
  box(remote ? 0x343979 : 0xff8654, [-1.65 * sign, 2.61, -2.3], [2.04, 2.01, .05]);
  orb(remote ? white : gold, [-2.1 * sign, 3.12, -2.26], .32).scale.z = .1;
  for (let i = 0; i < 7; i++) {
    const h = .38 + (i * 7 % 4) * .21;
    const x = (-2.51 + i * .286) * sign;
    box(remote ? 0x252044 : 0xcc4843, [x, 1.61 + h / 2, -2.23], [.28, h, .04]);
    box(gold, [x, 1.46 + h, -2.2], [.1, .09, .03]);
  }
  box(white, [-1.65 * sign, 2.6, -2.18], [.07, 2.18, .08]);
  box(white, [-1.65 * sign, 1.58, -2.2], [2.38, .14, .45]);
  // Framed Arcade face, floating shelf and a little vinyl collection.
  box(dark, [.55 * sign, 2.95, -2.32], [1.36, 1.43, .13]);
  box(gold, [.55 * sign, 2.95, -2.24], [1.22, 1.3, .06]);
  box(dark, [.55 * sign, 2.95, -2.18], [.95, .67, .12], .14);
  for (const j of [-1, 1]) box(white, [.55 * sign + j * .18, 2.95, -2.1], [.11, .3, .09]);
  box(wood, [2.35 * sign, 2.62, -2.14], [1.67, .11, .54]);
  for (let i = 0; i < 5; i++) box([dark,0xdb3434,white,0x2ca387,gold][i], [(1.87 + i * .19) * sign, 2.97, -2.15], [.18, .62, .37]).rotation.z = i === 4 ? -.19 * sign : 0;
  // Three bands of flat woven rug, a low coffee table and pepperoni.
  for (const [r, c, y] of [[1.77, 0x17456a, .02],[1.61,white,.035],[1.52,0x216b93,.05]]) {
    round(c, [.2, y, .5], r, .022).scale.x = 1.35;
  }
  shadow(home, .65, .08, 1.48, 2.7, 1.55);
  for (const x of [-.1,1.4]) box(wood, [x, .3, 1.53], [.14,.55,.55]);
  box(0xffcd83, [.65,.62,1.53], [2.06,.15,1.12], .07);
  round(0xd37834, [.42,.73,1.53], .43,.08);
  round(0xffbf28, [.42,.78,1.53], .39,.04);
  for (let i=0;i<6;i++) round(0xd33120, [.42+Math.sin(i*1.05)*.25,.81,1.53+Math.cos(i*1.05)*.25], .079,.028);
  round(0xeb3927, [1.32,.92,1.46], .21,.47,.16);
  round(white, [1.32,.93,1.46], .201,.12);
  const corn = Array.from({length: 11}, (_, i) => orb(i % 3 ? white : gold,[1.32+.13*Math.cos(i*2.4),1.17,1.46+.13*Math.sin(i*2.4)], .077));
  // Sofa and arms.
  shadow(home, .55 * sign, .081, -.8, 5.7, 3);
  box(sofa, [.55 * sign,.44,-1.11], [4.32,.7,1.88],.2);
  box(sofa, [.55 * sign,1.22,-1.89], [4.33,1.57,.45],.18);
  for (const x of [-1,1]) {
    box(cushion, [.55 * sign+x*.87,.8,-.92], [1.71,.38,1.46],.18);
    box(cushion, [.55 * sign+x*.87,1.49,-1.58], [1.71,1.19,.4],.19).rotation.x=-.14;
    box(sofa, [.55 * sign+x*1.98,.87,-1.05], [.53,1.08,1.95],.23);
  }
  box(gold, [2.07 * sign,1.34,-.97], [.53,.8,.68],.15).rotation.z=.33*sign;
  // Console, live race still and speakers on the short wall.
  box(wood, [-2.71*sign,.41,-.12], [.91,.81,3.32],.08);
  box(dark, [-2.22*sign,.43,-.12], [.07,.44,2.83]);
  box(white, [-2.17*sign,.42,.25], [.1,.18,.85]);
  box(dark, [-2.8*sign,1.94,-.12], [.17,2.02,3.14], .075);
  const image = new T.TextureLoader().load("/previews/racing.jpg");
  image.colorSpace = T.SRGBColorSpace;
  const tv = new T.Mesh(new T.PlaneGeometry(2.94,1.8),new T.MeshBasicMaterial({map:image}));
  tv.rotation.y = sign * Math.PI/2;
  tv.position.set(-2.7*sign,1.94,-.12);
  home.add(tv);
  shadow(home, 2.92*sign, .02, .84, 1.22, 1.18);
  shadow(home, .42, .702, 1.53, 1.12, 1.06);
  // Reading lamp and rubber tree.
  round(dark,[3*sign,1.4,-1.48],.033,2.8);
  round(dark,[3*sign,.08,-1.48],.3,.12);
  const lamp = round(gold,[3*sign,2.64,-1.48],.32,.65,.5);
  round(white,[2.92*sign,.35,.84],.39,.7,.29);
  for (let i=0;i<9;i++){
    const a = i*2.4;
    const leaf = orb(i%2 ? 0x268046 : 0x56ab3e,[(2.92+.29*Math.cos(a))*sign,1.03+i*.04,.84+.29*Math.sin(a)],.18);
    leaf.scale.set(1,3,.6);
    leaf.rotation.set(.55*Math.sin(a),0,-.6*Math.cos(a)*sign);
  }

  function friend(id: Sport, side: number) {
    const bot = buildRobot(id);
    const settings = defaults(id);
    settings.gear = "none";
    settings.motion = "Idle";
    settings.face = "Happy";
    home.add(bot.root);
    const seat = shadow(home, 0, .997, -.74, 1.54, 1.12, .68);
    bot.root.rotation.y = -.23 * sign;
    const handset = new T.Group();
    handset.add(box(0x191825,[0,0,0],[.65,.33,.08],.036),
      box(0x55556a,[0,0,.04],[.26,.035,.02]),
      box(0xffb72e,[.2,.07,.045],[.12,.1,.02]),
      box(0x497edb,[0,0,-.044],[.56,.26,.02]));
    bot.body.add(handset);
    return (t: number, joined: number, cheer: number) => {
      const amount = side === 1 ? joined : 1;
      seat.position.x = (.48 + side*.8*joined)*sign;
      seat.material.opacity = amount * .68;
      bot.root.visible = amount > .01;
      if (!bot.root.visible) return;
      const hop = Math.max(0, Math.sin(cheer*Math.PI*3 + side*.18)) * Math.sin(cheer*Math.PI);
      bot.root.scale.setScalar(.78 * amount);
      bot.root.position.set((.48 + side*.8*joined)*sign,1+hop*.49,-.65);
      pose(bot,settings,t);
      bot.athlete.position.y = .19;
      bot.head.rotation.y -= sign * (.18 + .36*Math.cos(t*1.4) - .68*hop);
      bot.body.rotation.x = .12 - hop*.41;
      handset.position.set(0, -.075+hop*.74+.028*Math.sin(t*3), .61-hop*.19);
      handset.rotation.set(.62-hop*.52,0,.13*Math.sin(t*2+side));
      handset.updateMatrix();
      for (const arm of [bot.left,bot.right]) {
        arm.upper.rotation.set(-1.46,0,arm.side*.15);
        arm.lower.rotation.x = 1.35 + .14*Math.sin(t*4+side);
        grip(arm, new T.Vector3(arm.side*.34,0,0).applyMatrix4(handset.matrix),
          new T.Vector3(arm.side*.7,-1,0));
      }
    };
  }
  const a = friend(remote ? "ember" : "wave",-1), b = friend(remote ? "orbit" : "flare",1);
  return { home, aerial, beacon, update(t: number, joined: number, cheer: number) {
    a(t,joined,cheer);
    b(t+.6,joined,cheer);
    lamp.material.emissive.setRGB(.4+.5*cheer,.18,.01);
    corn.forEach((item,i) => { item.position.y=1.16 + Math.sin(i)*.035 + Math.sin(cheer*Math.PI)*(.4+.34*Math.cos(i)); });
  }};
}
