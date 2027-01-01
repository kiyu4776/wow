// FloatingClock - a small draggable clock window over everything.
// Port of the Logos tweak (FloatingClockWindow): shown near the top left, drag with one finger, haptic on the edges.
const SHOW_TIME = true;
const SHOW_BATTERY = false;

const W = Math.max((SHOW_TIME ? 75 : 0) + (SHOW_BATTERY ? 42 : 0), 42);
const H = 20;
const SCREEN = cls("UIScreen").mainScreen().bounds();       // [x, y, width, height]
const SCREEN_W = SCREEN[2], SCREEN_H = SCREEN[3];
const WINDOW_LEVEL = 1100;                                  // UIWindowLevelStatusBar + 100
const PAN_CLASS = cls("UIPanGestureRecognizer");

let active = true;
let win = null, content = null, label = null, haptic = null, pan = null;
let panStart = [0, 0], atEdge = false, lastOrient = -1, lastText = "";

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

  // Pan gesture with the action sent to the window itself: sendEvent: would put every touch of SpringBoard
  // through the bridge (slow), so the action targets setRootViewController: on our window instead and the hook
  // below takes those calls. The original setRootViewController: is never called with a gesture recognizer.
  pan = PAN_CLASS.alloc().initWithTarget_action_(win, "setRootViewController:");
  win.addGestureRecognizer_(pan);
  pan.setEnabled_(active);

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

function handlePan(p) {
  const state = p.state();
  if (state === 1) {                                        // began
    panStart = win.center();
    atEdge = false;
    haptic.prepare();
  } else if (state === 2) {                                 // changed: start center + total translation
    const t = p.translationInView_(null);
    const nx = panStart[0] + t[0], ny = panStart[1] + t[1];
    const cx = clamp(nx, W / 2, SCREEN_W - W / 2), cy = clamp(ny, H / 2, SCREEN_H - H / 2);
    const hit = cx !== nx || cy !== ny;
    if (hit && !atEdge) { haptic.impactOccurred(); haptic.prepare(); }
    atEdge = hit;
    win.setCenter_([cx, cy]);
  } else if (state === 3 || state === 4) {                  // ended, cancelled
    atEdge = false;
  }
}

hook("UIWindow", "setRootViewController:", (self, orig, vc) => {
  if (vc && vc.isKindOfClass_(PAN_CLASS)) { if (active) handlePan(vc); return; }
  return orig(vc);
});

onSwitch(state => {
  active = !!state;
  if (pan) pan.setEnabled_(active);
  if (win) win.setHidden_(!active);
});

tick();
every(0.5, tick);
