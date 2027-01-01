// BackdropHide - hides the app switcher backdrop and the blur behind the open/close animation.
const BACKDROP = "SBHomeScreenBackdropView";

let on = true;

// hidden + _materialViewAnimationCount = 99999 (SpringBoard's own counter for the backdrop's blur animation)
function setBackdrop(v, hide) {
  whenGone(v, "setHidden:", 0);                             // unhide if jinsb goes away
  if (v.isHidden() !== hide) v.setHidden_(hide);
  if (hide) v.setValue_forKey_(99999, "_materialViewAnimationCount");
}

function apply(state) {
  on = !!state;
  for (const v of views(BACKDROP)) setBackdrop(v, on);
}

hook(BACKDROP, "didMoveToWindow", (self, orig) => {
  orig();
  if (on) setBackdrop(self, true);
});

apply(true);
onSwitch(apply);
every(5, () => { if (on) apply(true); });
