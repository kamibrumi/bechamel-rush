// Every number in the game. Change one, save, reload the page.
(globalThis.BR ??= {}).config =
{
 "about": "World units: David is about 100 tall, y grows downwards, time in seconds. Tested numbers come from reference/source/terrain.py. \"proposed\" marks numbers that are not confirmed yet.",
 "screen": {
  "width": 844,
  "height": 390,
  "zoom": 0.62,
  "davidFromLeft": 0.27,
  "davidFromTop": 0.6,
  "groundInViewWithin": 520
 },
 "physics": {
  "step": 0.04,
  "gravity": 1875,
  "firstJump": 800,
  "secondJump": 900,
  "tapCooldown": 0.2,
  "startPace": 480,
  "speedUp": {
   "fromPoints": 150,
   "perSecond": 3
  },
  "slopeAccel": 600,
  "slopeAccelDown": 1700,
  "paceFollow": 1.3,
  "slowDownFollow": 2,
  "minSpeed": 260,
  "landingKeeps": 0.9,
  "topSpeed": 1.75,
  "oilExtraSpeed": 300,
  "oilSeconds": 1.4,
  "bounce": {
   "stump": 800,
   "pine": 800,
   "olive": 800,
   "sled": 800,
   "flan": 1160
  },
  "airTapsAfterJump": 1,
  "maxSpins": 4,
  "spinSeconds": 0.5,
  "spinSecondsWhenMoreWait": 0.38,
  "spinCountsFrom": 0.8
 },
 "hitboxes": {
  "stump": {
   "halfWidth": 38,
   "height": 38
  },
  "pine": {
   "halfWidth": 30,
   "height": 135
  },
  "icicle": {
   "halfWidth": 12,
   "height": 82
  },
  "mayo": {
   "halfWidth": 42,
   "height": 50
  },
  "olive": {
   "halfWidth": 36,
   "height": 80
  },
  "sled": {
   "halfWidth": 42,
   "height": 78
  },
  "flan": {
   "halfWidth": 48,
   "height": 46
  },
  "sledEmpty": {
   "halfWidth": 42,
   "height": 42
  },
  "davidExtraHalfWidth": 10,
  "topLandingTolerance": 34
 },
 "collect": {
  "food": {
   "ahead": 12,
   "x": 48,
   "bodyAbove": 50,
   "y": 78
  },
  "flag": {
   "x": 26,
   "y": 80
  },
  "oil": {
   "x": 40,
   "centreAbove": 20,
   "y": 110
  }
 },
 "movers": {
  "sled": {
   "ratio": 0.4,
   "startsMovingAt": 1500,
   "chainSpacing": 118
  },
  "olive": {
   "ratio": 0.4,
   "ratioRange": [
    0.35,
    0.55
   ],
   "startsMovingAt": 1500
  },
  "rule": "x = meet + ratio*D/(1+ratio) - ratio*max(0, davidX - (thatX - D)); y follows the snow"
 },
 "mayo": {
  "startsFallingWhenAhead": 150,
  "fromHeight": 900,
  "rain": {
   "everySeconds": 12,
   "heavierFromPoints": 100,
   "everySecondsThen": 7,
   "twiceAsOftenAfter": 45,
   "atMostEvery": 0.8,
   "clearSecondsAround": 0.75
  },
  "note": "height above the snow = clamp((jarX - davidX - 150)*1.1, 0, fromHeight); red ring on the snow marks the spot; the splat stays dangerous"
 },
 "croquetas": {
  "perSled": 3,
  "ahead": "davidSpeed*0.98 + 50 + i*75",
  "flySeconds": 0.45
 },
 "generator": {
  "noRepeatWithin": 20,
  "scenes": [
   {
    "name": "Ski jump over a gap",
    "unlockAt": 0,
    "function": "ski_jump"
   },
   {
    "name": "Two ways: tower or tunnel",
    "unlockAt": 0,
    "function": "two_ways"
   },
   {
    "name": "Uphill tower launch",
    "unlockAt": 0.1,
    "function": "launch_tower"
   },
   {
    "name": "Pillars with flags and mayo",
    "unlockAt": 0.2,
    "function": "pillars"
   },
   {
    "name": "Beam bridge",
    "unlockAt": 0.15,
    "function": "beam_bridge"
   },
   {
    "name": "Hill with a hidden drop",
    "unlockAt": 0,
    "function": "hill"
   },
   {
    "name": "Cliff steps down",
    "unlockAt": 0,
    "function": "ledges"
   },
   {
    "name": "Olive, tower and sled",
    "unlockAt": 0.1,
    "function": "under_tower"
   },
   {
    "name": "Flan canyon",
    "unlockAt": 0.2,
    "function": "flan_canyon"
   },
   {
    "name": "Lasaña stepping stones",
    "unlockAt": 0.25,
    "function": "lasagna_steps"
   },
   {
    "name": "Olive oil chute",
    "unlockAt": 0.3,
    "function": "oil_chute"
   },
   {
    "name": "Forest groups",
    "unlockAt": 0.1,
    "function": "forest"
   },
   {
    "name": "Treetop hops",
    "unlockAt": 0.1,
    "function": "hops"
   },
   {
    "name": "Spike fields",
    "unlockAt": 0.1,
    "function": "spikes"
   },
   {
    "name": "Sled train",
    "unlockAt": 0.15,
    "function": "sled_train"
   },
   {
    "name": "Rolling olives",
    "unlockAt": 0.15,
    "function": "olive_roll"
   },
   {
    "name": "Stump rows",
    "unlockAt": 0.1,
    "function": "stump_rows"
   }
  ]
 },
 "groups": {
  "proposed": true,
  "treeSpacing": 66,
  "spikeSpacing": 46,
  "stumpSpacing": 124,
  "slackOneTap": 0.12,
  "slackTwoTaps": 0.3,
  "restSeconds": 1.5
 },
 "points": {
  "proposed": true,
  "canelon": 1,
  "canelonChain": "+1 per piece for every 5 in a row, up to 5",
  "flag": 1,
  "everyFifthFlag": 10,
  "flip": 1,
  "doubleFlip": 2,
  "tripleFlip": 3,
  "quadrupleFlip": 4,
  "icicle": 1,
  "tortilla": 2,
  "croqueta": 2,
  "sledBounce": 3,
  "oliveBounce": 3,
  "treetop": 5,
  "stumpBounce": 5,
  "lasanaPerHalfSecond": 1
 },
 "colours": {
  "outline": "#1c1a22",
  "rock": "#565b7d",
  "rockLight": "#6b7299",
  "rockDark": "#484c6b",
  "snow": "#ffffff",
  "snowShade": "#b9dff3",
  "wood": "#b5743f",
  "woodDark": "#8c5630",
  "woodLight": "#d49a62",
  "pasta": "#f3cf78",
  "ragu": "#b5371f",
  "bechamel": "#fffaf0",
  "gratin": "#e0a040",
  "gratinDark": "#b8702a",
  "bechamelShade": "#f3dfb8",
  "raguDark": "#8c2513",
  "raguLight": "#dc5f3c",
  "cheese": "#ffe08a",
  "handle": "#d8402c",
  "handleLight": "#f58a70",
  "haze": "#d8eefa",
  "oil": "#f2c21b",
  "crust": "#d98f35",
  "crustDark": "#a8601f",
  "crumb": "#f8dca0",
  "fork": "#c3ccd9",
  "forkLight": "#f4f8fc"
 }
};
