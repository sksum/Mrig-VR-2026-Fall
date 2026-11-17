/*
   RUBIK'S CUBE, AFTER https://github.com/AmirabbasJ/rubik

   TO ACTIVATE keydown() AND keyup(), TYPE 'k' WHILE HOLDING DOWN THE SPACE KEY.

   IN THIS EXAMPLE:
      w = Up, s = Front, d = Right, a = Left, q = Down, e = Back.
      HOLD SHIFT TO TURN THE FACE THE OTHER WAY.

   MOVES ARE SHARED (kbdEvents2 PATTERN): A KEY PRESSED ON ONE CLIENT
   (E.G. THE LAPTOP BROWSER) ALSO TURNS THE CUBE ON THE QUEST.
*/

import { mIdentity, mMultiply, mRotateX, mRotateY, mRotateZ } from "../render/core/cg.js";
import { G2 } from "../util/g2.js";

// KEY → FACE, FROM THE RUBIK REPO'S keyToMoveSideMap.tsx
const keyToMove = { w:'U', s:'F', d:'R', a:'L', q:'D', e:'B' };
// FACE → [axis, layer, sign] (clockwise seen from that face)
const moves = { U:[1, 1,-1], D:[1,-1, 1], R:[0, 1,-1], L:[0,-1, 1], F:[2, 1,-1], B:[2,-1, 1] };
// FACE → [sticker normal, color, rotation to face outward (+Z default)]
const faces = [
   { n:[ 1,0,0], color:'red',    rot:() => mRotateY( Math.PI/2) },
   { n:[-1,0,0], color:'orange', rot:() => mRotateY(-Math.PI/2) },
   { n:[0, 1,0], color:'white',  rot:() => mRotateX(-Math.PI/2) },
   { n:[0,-1,0], color:'yellow', rot:() => mRotateX( Math.PI/2) },
   { n:[0,0, 1], color:'green',  rot:() => mIdentity()          },
   { n:[0,0,-1], color:'blue',   rot:() => mRotateY( Math.PI)   },
];
const axes = [mRotateX, mRotateY, mRotateZ];
const GAP = .105; // spacing between cubie centers

window.rubikInfo = { n: 0, key: '', shift: false };

export const init = async model => {

   // SIDE PANEL: KEYBOARD SHORTCUTS (STATIC TRANSFORM, LIKE widgets.js)

   let g2Panel = new G2();
   model.txtrSrc(8, g2Panel.getCanvas());
   model.add('square').txtr(8).move(-.55,1.4,-.3).scale(.14);
   g2Panel.render = function() {
      this.setColor([0,0,0,.6]);
      this.fillRect(-1,-1,2,2);
      this.setColor('white');
      this.textHeight(.07);
      this.text('RUBIK SHORTCUTS', 0, .82, 'center');
      this.textHeight(.06);
      let rows = [['w','Up'], ['s','Front'], ['d','Right'], ['a','Left'], ['q','Down'], ['e','Back']];
      for (let i = 0 ; i < rows.length ; i++) {
         this.setColor('yellow');
         this.text(rows[i][0], -.45, .6 - .2*i, 'center');
         this.setColor('white');
         this.text(rows[i][1], .05, .6 - .2*i, 'center');
      }
      this.setColor('gray');
      this.textHeight(.045);
      this.text('SHIFT + key = reverse\nSPACE+k to capture keys', 0, -.72, 'center');
   }

   // TRANSIENT KEY PRESSES, SHOWN ABOVE THE CUBE

   let g2Keys = new G2();
   model.txtrSrc(9, g2Keys.getCanvas());
   model.add('square').txtr(9).move(0,1.72,-.3).scale(.14);
   let keyLog = []; // { text, time }
   g2Keys.render = function() {
      this.setColor('white');
      this.textHeight(.3);
      if (keyLog.length)
         this.text(keyLog.map(k => k.text).join(' '), 0, 0, 'center');
   }

   // THE CUBE

   let root = model.add().move(0,1.4,-.3).scale(1/3);
   let pieces = [];
   for (let x = -1; x <= 1; x++)
   for (let y = -1; y <= 1; y++)
   for (let z = -1; z <= 1; z++) {
      let node = root.add();
      node.add('cube').scale(.049).color(0,0,0);
      for (let f of faces)
         if (f.n[0]*x + f.n[1]*y + f.n[2]*z == 1) {
            let m = f.rot();               // orient the sticker outward,
            m[12] = f.n[0]*GAP/2;          // then offset it along its normal
            m[13] = f.n[1]*GAP/2;
            m[14] = f.n[2]*GAP/2;
            node.add('square').setMatrix(m).scale(.043).color(f.color);
         }
      pieces.push({ node, pos:[x,y,z], m: mIdentity(), turning: false });
   }

   let anim = null; // { axis, layer, dir, start }
   let lastN = 0;

   const applyMove = (key, shift) => {
      keyLog.push({ text: (shift ? '⇧' : '') + key.toUpperCase(), time: model.time });
      let face = keyToMove[key];
      if (anim || ! face) return;
      let [axis, layer, sign] = moves[face];
      anim = { axis, layer, dir: shift ? -sign : sign, start: model.time };
      for (let p of pieces)
         p.turning = p.pos[axis] == layer;
   }

   window.keydown = e => {
      let key = String.fromCharCode(e.keyCode).toLowerCase();
      if (! keyToMove[key]) return;
      window.rubikInfo = { n: window.rubikInfo.n + 1, key, shift: e.shiftKey };
      server.broadcastGlobal('rubikInfo');
   }
   window.keyup = e => {}

   const bake = () => { // apply the finished quarter-turn to piece state
      let R = axes[anim.axis](anim.dir * Math.PI/2);
      for (let p of pieces) if (p.turning) {
         p.pos = [0,1,2].map(r => Math.round(R[r] * p.pos[0] + R[4+r] * p.pos[1] + R[8+r] * p.pos[2]));
         p.m = mMultiply(R, p.m).map(v => Math.round(v));
      }
   }

   model.animate(() => {
      g2Panel.update();
      g2Keys.update();

      // PICK UP MOVES FROM ANY CLIENT (INCLUDING THIS ONE) VIA THE SYNC SERVER
      let info = server.synchronize('rubikInfo');
      if (info.n > lastN) {
         lastN = info.n;
         applyMove(info.key, info.shift);
      }

      let rot = null;
      if (anim) {
         let t = Math.min(1, (model.time - anim.start) / .25);
         let ease = t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2) / 2;
         rot = axes[anim.axis](anim.dir * ease * Math.PI/2);
         if (t >= 1) { bake(); anim = null; }
      }

      // FORGET KEYS AFTER 2 SECONDS
      while (keyLog.length && model.time - keyLog[0].time > 2)
         keyLog.shift();

      // SET PIECE MATRICES
      for (let p of pieces) {
         let pm = p.m.slice();
         pm[12] = p.pos[0] * GAP; pm[13] = p.pos[1] * GAP; pm[14] = p.pos[2] * GAP;
         p.node.setMatrix(rot && p.turning ? mMultiply(rot, pm) : pm);
      }
   });
}
