/* حزمة مولّدة تلقائيًا — لا تعدّلها يدويًا */
window.__PACK__("core", {
  "id": "core",
  "version": 1,
  "images": {
    "knight": "assets/core/knight.png",
    "enemies": "assets/core/enemies.png",
    "fx": "assets/core/fx.png",
    "props": "assets/core/props.png"
  },
  "knight": {
    "image": "knight",
    "cellW": 32,
    "cellH": 40,
    "cols": 8,
    "footY": 38,
    "anims": {
      "idle": {
        "frames": [
          0,
          1,
          2,
          3
        ],
        "fps": 6,
        "loop": true
      },
      "run": {
        "frames": [
          8,
          9,
          10,
          11,
          12,
          13
        ],
        "fps": 14,
        "loop": true
      },
      "jump": {
        "frames": [
          16
        ],
        "fps": 1,
        "loop": false
      },
      "fall": {
        "frames": [
          17
        ],
        "fps": 1,
        "loop": false
      },
      "dash": {
        "frames": [
          18
        ],
        "fps": 1,
        "loop": false
      },
      "hurt": {
        "frames": [
          19
        ],
        "fps": 1,
        "loop": false
      },
      "focus": {
        "frames": [
          20,
          21
        ],
        "fps": 8,
        "loop": true
      },
      "cast": {
        "frames": [
          22,
          23
        ],
        "fps": 14,
        "loop": false
      }
    }
  },
  "enemies": {
    "crawler": {
      "name": "زاحف",
      "hp": 10,
      "damage": 1,
      "w": 14,
      "h": 10,
      "speed": 26,
      "gravity": true,
      "geo": 2,
      "draw": {
        "image": "enemies",
        "cellW": 24,
        "cellH": 24,
        "cols": 4,
        "frames": [
          0,
          1
        ],
        "fps": 6,
        "anchorX": 12,
        "anchorY": 22
      }
    },
    "flyer": {
      "name": "طنّان",
      "hp": 15,
      "damage": 1,
      "w": 16,
      "h": 12,
      "speed": 32,
      "gravity": false,
      "geo": 3,
      "range": 54,
      "bob": 7,
      "draw": {
        "image": "enemies",
        "cellW": 24,
        "cellH": 24,
        "cols": 4,
        "frames": [
          4,
          5
        ],
        "fps": 8,
        "anchorX": 12,
        "anchorY": 20
      }
    }
  },
  "fx": {
    "image": "fx",
    "cell": 48,
    "cols": 3,
    "side": [
      0,
      1,
      2
    ],
    "up": [
      3,
      4,
      5
    ],
    "down": [
      6,
      7,
      8
    ]
  },
  "props": {
    "image": "props",
    "cellW": 32,
    "cellH": 48,
    "bench": 0,
    "gate": 1,
    "sign": 2,
    "lamp": 3
  }
});
