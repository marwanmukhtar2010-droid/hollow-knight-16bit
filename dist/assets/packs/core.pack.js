/* حزمة مولّدة تلقائيًا — لا تعدّلها يدويًا */
window.__PACK__("core", {
  "id": "core",
  "version": 2,
  "images": {
    "knight": "assets/core/knight.png",
    "enemies": "assets/core/enemies.png",
    "fx": "assets/core/fx.png",
    "props": "assets/core/props.png",
    "bosses": "assets/core/bosses.png",
    "charms": "assets/core/charms.png"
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
      "kind": "walker",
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
      "kind": "flyer",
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
    },
    "armored": {
      "name": "الحارس المدرّع",
      "hp": 35,
      "damage": 1,
      "w": 18,
      "h": 16,
      "speed": 15,
      "gravity": true,
      "geo": 6,
      "kind": "walker",
      "draw": {
        "image": "enemies",
        "cellW": 24,
        "cellH": 24,
        "cols": 4,
        "frames": [
          8,
          9
        ],
        "fps": 5,
        "anchorX": 12,
        "anchorY": 22
      }
    },
    "hopper": {
      "name": "القافز",
      "hp": 15,
      "damage": 1,
      "w": 16,
      "h": 12,
      "speed": 34,
      "gravity": true,
      "geo": 4,
      "kind": "hopper",
      "draw": {
        "image": "enemies",
        "cellW": 24,
        "cellH": 24,
        "cols": 4,
        "frames": [
          12,
          13
        ],
        "fps": 7,
        "anchorX": 12,
        "anchorY": 22
      }
    },
    "spitter": {
      "name": "الباصق",
      "hp": 20,
      "damage": 1,
      "w": 14,
      "h": 16,
      "speed": 0,
      "gravity": true,
      "geo": 5,
      "kind": "spitter",
      "draw": {
        "image": "enemies",
        "cellW": 24,
        "cellH": 24,
        "cols": 4,
        "frames": [
          14,
          15
        ],
        "fps": 5,
        "anchorX": 12,
        "anchorY": 22
      }
    },
    "lobber": {
      "name": "القاذف",
      "hp": 22,
      "damage": 1,
      "w": 16,
      "h": 14,
      "speed": 12,
      "gravity": true,
      "geo": 5,
      "kind": "lobber",
      "draw": {
        "image": "enemies",
        "cellW": 24,
        "cellH": 24,
        "cols": 4,
        "frames": [
          16,
          17
        ],
        "fps": 5,
        "anchorX": 12,
        "anchorY": 22
      }
    },
    "floater": {
      "name": "العوّام",
      "hp": 18,
      "damage": 1,
      "w": 18,
      "h": 14,
      "speed": 24,
      "gravity": false,
      "geo": 4,
      "range": 64,
      "bob": 9,
      "kind": "flyer",
      "draw": {
        "image": "enemies",
        "cellW": 24,
        "cellH": 24,
        "cols": 4,
        "frames": [
          18,
          19
        ],
        "fps": 6,
        "anchorX": 12,
        "anchorY": 20
      }
    },
    "bomber": {
      "name": "المتفجر",
      "hp": 14,
      "damage": 1,
      "w": 14,
      "h": 15,
      "speed": 44,
      "gravity": true,
      "geo": 3,
      "kind": "bomber",
      "draw": {
        "image": "enemies",
        "cellW": 24,
        "cellH": 24,
        "cols": 4,
        "frames": [
          20,
          21
        ],
        "fps": 8,
        "anchorX": 12,
        "anchorY": 22
      }
    },
    "sniper": {
      "name": "القنّاص",
      "hp": 18,
      "damage": 1,
      "w": 14,
      "h": 16,
      "speed": 0,
      "gravity": true,
      "geo": 6,
      "kind": "sniper",
      "draw": {
        "image": "enemies",
        "cellW": 24,
        "cellH": 24,
        "cols": 4,
        "frames": [
          22,
          23
        ],
        "fps": 5,
        "anchorX": 12,
        "anchorY": 22
      }
    },
    "chargere": {
      "name": "الاندفاعي الكريستالي",
      "hp": 24,
      "damage": 1,
      "w": 18,
      "h": 14,
      "speed": 20,
      "gravity": true,
      "geo": 6,
      "kind": "chargere",
      "draw": {
        "image": "enemies",
        "cellW": 24,
        "cellH": 24,
        "cols": 4,
        "frames": [
          24,
          25
        ],
        "fps": 6,
        "anchorX": 12,
        "anchorY": 22
      }
    }
  },
  "charms": {
    "wayward_compass": {
      "name": "بوصلة الشارد",
      "slots": 1,
      "icon": 0,
      "desc": "سهم على الخريطة يشير إلى موقعك الحالي بدقة."
    },
    "gathering_swarm": {
      "name": "سرب الجمع",
      "slots": 1,
      "icon": 1,
      "desc": "الجيو المتساقط ينجذب إليك من مسافات بعيدة."
    },
    "stalwart_shell": {
      "name": "الصدفة الصلبة",
      "slots": 2,
      "icon": 2,
      "desc": "مناعة أطول بعد تلقّي الضرر."
    },
    "fury_of_fallen": {
      "name": "غضب الساقطين",
      "slots": 2,
      "icon": 3,
      "desc": "+50% ضرر المسمار والتعاويذ عند قناع واحد فقط."
    },
    "soul_catcher": {
      "name": "صائد الروح",
      "slots": 2,
      "icon": 4,
      "desc": "+3 روح إضافية مع كل ضربة مسمار ناجحة."
    },
    "grubsong": {
      "name": "أغنية اليرقات",
      "slots": 1,
      "icon": 5,
      "desc": "+15 روح عند تعرّضك للضرر."
    },
    "thorns_of_agony": {
      "name": "أشواك العذاب",
      "slots": 1,
      "icon": 6,
      "desc": "أشواك تنطلق حولك عند تلقّي الضرر وتجرح الأعداء القريبين."
    },
    "steady_body": {
      "name": "الجسم الثابت",
      "slots": 1,
      "icon": 7,
      "desc": "تراجع أقل بكثير عند تلقّي الضرر."
    },
    "longnail": {
      "name": "المسمار الطويل",
      "slots": 2,
      "icon": 8,
      "desc": "+25% مدى ضربة المسمار."
    },
    "sprintmaster": {
      "name": "سيد العدو",
      "slots": 1,
      "icon": 9,
      "desc": "+20% سرعة الجري."
    },
    "quick_focus": {
      "name": "التركيز السريع",
      "slots": 3,
      "icon": 10,
      "desc": "الشفاء بالتركيز أسرع بنسبة ملحوظة."
    },
    "baldur_shell": {
      "name": "صدفة بالدر",
      "slots": 2,
      "icon": 11,
      "desc": "درع يحميك من أول ضربة أثناء التركيز أو الشحن."
    },
    "lifeblood_heart": {
      "name": "قلب دم الحياة",
      "slots": 2,
      "icon": 12,
      "desc": "+2 من أقنعة دم الحياة عند الجلوس على المقعد."
    },
    "dashmaster": {
      "name": "سيد الاندفاع",
      "slots": 2,
      "icon": 13,
      "desc": "اندفاع أسرع تبريدًا، ويتيح الاندفاع للأسفل."
    },
    "heavy_blow": {
      "name": "الضربة الثقيلة",
      "slots": 2,
      "icon": 14,
      "desc": "ضربات المسمار تدفع الأعداء بقوة أكبر."
    },
    "quick_slash": {
      "name": "القطع السريع",
      "slots": 3,
      "icon": 15,
      "desc": "+25% سرعة ضرب المسمار."
    },
    "mark_of_pride": {
      "name": "وسام الفخر",
      "slots": 3,
      "icon": 16,
      "desc": "+25% مدى ضربة المسمار."
    },
    "spell_twister": {
      "name": "ملتوي التعاويذ",
      "slots": 2,
      "icon": 17,
      "desc": "تكلفة التعاويذ والتركيز 24 روحًا بدل 33."
    },
    "shaman_stone": {
      "name": "حجر الشامان",
      "slots": 3,
      "icon": 18,
      "desc": "+25% ضرر التعاويذ."
    },
    "soul_eater": {
      "name": "آكل الروح",
      "slots": 4,
      "icon": 19,
      "desc": "+6 روح إضافية مع كل ضربة مسمار."
    },
    "glowing_womb": {
      "name": "الرحم المتوهج",
      "slots": 2,
      "icon": 20,
      "desc": "يولّد رضعًا متفجرين يهاجمون أعداءك دوريًا."
    },
    "nailmasters_glory": {
      "name": "مجد سيد المسمار",
      "slots": 1,
      "icon": 21,
      "desc": "شحن الضربة العظمى أسرع."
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
    "lamp": 3,
    "chest": 4,
    "grub": 5,
    "station": 6
  }
});
