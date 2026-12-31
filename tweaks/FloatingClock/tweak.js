// FloatingClock - a small draggable clock window over everything.
// Port of the Logos tweak (FloatingClockWindow): shown near the top left, drag with one finger, haptic on the edges.
const SHOW_TIME = true;
const SHOW_BATTERY = false;

const W = Math.max((SHOW_TIME ? 75 : 0) + (SHOW_BATTERY ? 42 : 0), 42);
const H = 20;
const SCREEN = cls("UIScreen").mainScreen().bounds();       // [x, y, width, height]
const SCREEN_W = SCREEN[2], SCREEN_H = SCREEN[3];
const WINDOW_LEVEL = 1100;                                  // UIWindowLevelStatusBar + 100

let active = true;
let win = null, content = null, label = null, haptic = null;
let dragTouch = null, atEdge = false, lastOrient = -1, lastText = "";

const pad2 = n => (n < 10 ? "0" : "") + n;
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

function clockText() {
  let s = "";
  if (SHOW_TIME) {
    const d = new Date();
    s = pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
  }
  if (SHOW_BATTERY) {
    const level = cls("UIDevice").currentDevice().batteryLevel();
    if (level >= 0) s += (s ? " " : "") + Math.round(level * 100) + "%";
  }
  return s;
}

// The foreground active UIWindowScene; null while SpringBoard has none yet.
function activeScene() {
  const scenes = cls("UIApplication").sharedApplication().connectedScenes().objectEnumerator();
  let scene;
  while ((scene = scenes.nextObject())) {
    if (scene.activationState() === 0 && scene.isKindOfClass_(cls("UIWindowScene"))) return scene;
  }
  return null;
}

function createWindow(scene) {
  win = cls("UIWindow").alloc().initWithWindowScene_(scene);
  win.setWindowLevel_(WINDOW_LEVEL);
  win.setBackgroundColor_(cls("UIColor").clearColor());
  win.setOpaque_(false);
  win.setFrame_([100, 100, W, H]);

  content = cls("UIView").alloc().initWithFrame_([0, 0, W, H]);
  content.setBackgroundColor_(cls("UIColor").blackColor().colorWithAlphaComponent_(0.5));
  content.setClipsToBounds_(true);
  content.setUserInteractionEnabled_(false);
  content.layer().setCornerRadius_(4);
  win.addSubview_(content);

  label = cls("UILabel").alloc().initWithFrame_([0, 0, W, H]);
  label.setTextColor_(cls("UIColor").whiteColor());
  label.setTextAlignment_(1);
  label.setFont_(cls("UIFont").monospacedDigitSystemFontOfSize_weight_(12, 0.4));
  label.setAutoresizingMask_(18);                           // flexible width | flexible height
  content.addSubview_(label);

  haptic = cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(1);
  if (SHOW_BATTERY) cls("UIDevice").currentDevice().setBatteryMonitoringEnabled_(true);

  whenGone(win, "setHidden:", 1);                           // SpringBoard hides it by itself if jinsb goes away
  win.setHidden_(!active);
  lastText = "";
  lastOrient = -1;
}

function rotateContent() {
  const o = cls("UIDevice").currentDevice().orientation();
  if (o === lastOrient) return;
  lastOrient = o;
  const a = o === 3 ? Math.PI / 2 : o === 4 ? -Math.PI / 2 : o === 2 ? Math.PI : 0;
  content.setBounds_([0, 0, W, H]);
  content.setTransform_([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]);
  content.setCenter_([W / 2, H / 2]);
}

function tick() {
  if (!win) {
    const scene = activeScene();
    if (scene) createWindow(scene);
    return;
  }
  rotateContent();
  const s = clockText();
  if (s !== lastText) { lastText = s; label.setText_(s); }
}

// Drag: UIWindow sendEvent: is called for the touches on our window. Blocks cannot be passed to SpringBoard,
// so a pan gesture recognizer is out; touch phases and positions are enough.
function handleTouch(t) {
  const phase = t.phase();
  if (phase === 0) {                                        // began
    dragTouch = t;
    atEdge = false;
    haptic.prepare();
  } else if (phase === 1) {                                 // moved
    if (!dragTouch || !t.isEqual_(dragTouch)) return;
    const loc = t.locationInView_(null), prev = t.previousLocationInView_(null);
    const f = win.frame();
    const nx = f[0] + (loc[0] - prev[0]), ny = f[1] + (loc[1] - prev[1]);
    const cx = clamp(nx, 0, SCREEN_W - W), cy = clamp(ny, 0, SCREEN_H - H);
    const hit = cx !== nx || cy !== ny;
    if (hit && !atEdge) { haptic.impactOccurred(); haptic.prepare(); }
    atEdge = hit;
    win.setFrame_([cx, cy, W, H]);
  } else if (phase === 3 || phase === 4) {                  // ended, cancelled
    if (dragTouch && t.isEqual_(dragTouch)) { dragTouch = null; atEdge = false; }
  }
}

hook("UIWindow", "sendEvent:", (self, orig, event) => {
  orig(event);
  if (!win || !active || !self.isEqual_(win)) return;
  const touches = event.allTouches().objectEnumerator();
  let t;
  while ((t = touches.nextObject())) handleTouch(t);
});

onSwitch(state => {
  active = !!state;
  if (win) win.setHidden_(!active);
});

tick();
every(0.5, tick);
