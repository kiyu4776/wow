// Hidehomebar - hides the white home bar: MTLumaDodgePillView on the home screen and MTStaticColorPillView on the lock screen.
const PILLS = ["MTLumaDodgePillView", "MTStaticColorPillView"];

let on = true;

function setPill(v, hide) {
  whenGone(v, "setHidden:", 0);                             // show again if jinsb goes away
  if (v.isHidden() !== hide) v.setHidden_(hide);
}

function apply(state) {
  on = !!state;
  for (const name of PILLS) {
    for (const v of views(name)) setPill(v, on);
  }
}

for (const name of PILLS) {
  if (!cls(name)) continue;
  hook(name, "didMoveToWindow", (self, orig) => {
    orig();
    if (on) setPill(self, true);
  });
}

apply(true);
onSwitch(apply);
every(5, () => { if (on) apply(true); });
