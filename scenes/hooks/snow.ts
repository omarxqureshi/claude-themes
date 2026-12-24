import { clamp, floor, length, max, mod, picture, shader, shapes, size, step, table, time, vec2, vec4 } from 'claude-code/shader'

// The falling snow of Packers, and nothing else. The stadium is the still Svg
// under this, which the app draws once and keeps.
//
// Places are in the picture's own units, 1600 by 1000 with y down, so they match
// `source/packers.ts`, which decides where the flakes go. The build stops if the
// list here is not the one there.

/** Changes a second. The app draws at least 30 times a second, and every other one is the same. */
const MOVES = 15
const HEIGHT = 1000

// Where each flake rests: 118 far, 78 mid and 36 near, the smaller half of each first.
const FLAKES = table([
  [682, 0], [34, 312], [670, 860], [747, 517], [436, 472], [1138, 219], [580, 141], [1348, 588], [104, 383], [1174, 218], [896, 592], [358, 479],
  [1280, 308], [261, 12], [1158, 576], [579, 14], [860, 887], [959, 97], [530, 959], [25, 901], [1324, 717], [473, 949], [1277, 167], [1212, 948],
  [1329, 1000], [389, 431], [17, 616], [1378, 952], [1412, 352], [1046, 1], [910, 951], [826, 679], [711, 853], [1652, 928], [1312, 425], [345, 508],
  [29, 48], [170, 827], [876, 351], [747, 377], [576, 106], [902, 175], [1509, 551], [1572, 98], [1285, 994], [587, 565], [1064, 861], [478, 502],
  [398, 533], [943, 962], [239, 910], [1546, 159], [460, 691], [593, 826], [795, 879], [1271, 100], [428, 873], [550, 757], [-26, 1], [867, 33],
  [1299, 296], [1020, 317], [818, 990], [272, 757], [801, 654], [395, 244], [1004, 497], [468, 459], [815, 491], [992, 118], [813, 816], [329, 560],
  [607, 773], [896, 104], [291, 386], [1501, 512], [236, 394], [1374, 838], [383, 726], [348, 282], [1483, 312], [915, 691], [818, 422], [1199, 443],
  [1243, 14], [18, 782], [794, 784], [-9, 615], [1610, 845], [406, 898], [561, 168], [1625, 476], [764, 751], [1625, 604], [99, 314], [1562, 465],
  [109, 833], [1177, 579], [819, 859], [265, 364], [1088, 912], [868, 138], [1027, 344], [36, 840], [1421, 562], [1270, 808], [298, 159], [1271, 746],
  [1136, 97], [619, 848], [795, 344], [89, 195], [1283, 525], [881, 983], [1463, 954], [1467, 371], [1066, 473], [1371, 697], [308, 0], [126, 913],
  [115, 450], [273, 364], [14, 700], [-50, 122], [128, 550], [54, 463], [378, 119], [397, 80], [88, 539], [431, 667], [78, 64], [-9, 399],
  [140, 611], [190, 346], [394, 347], [256, 740], [164, 164], [396, 957], [30, 894], [255, 317], [299, 909], [345, 228], [453, 895], [347, 419],
  [1438, 109], [1596, 367], [1562, 235], [1545, 972], [1532, 613], [1598, 718], [1487, 485], [1522, 35], [1541, 363], [1532, 288], [1494, 84], [1643, 460],
  [1486, 179], [-46, 351], [399, 763], [356, 179], [179, 950], [-7, 810], [232, 582], [19, 329], [227, 458], [399, 270], [170, 499], [305, 705],
  [323, 83], [124, 121], [41, 633], [347, 727], [-76, 87], [393, 199], [30, 246], [409, 723], [43, 189], [83, 492], [167, 28], [264, 113],
  [65, 128], [366, 516], [371, 457], [1625, 655], [1491, 258], [1481, 27], [1594, 187], [1617, 290], [1514, 823], [1474, 368], [1615, 804], [1625, 339],
  [1516, 711], [1538, 898], [1590, 411], [1655, 741], [371, 0], [60, 47], [218, 237], [419, 493], [166, 3], [190, 326], [308, 41], [20, 833],
  [155, 571], [111, 127], [78, 216], [426, 847], [1618, 874], [1457, 48], [1516, 247], [1487, 530], [1614, 301], [1622, 530], [12, 454], [234, 602],
  [254, 785], [346, 947], [373, 363], [22, 292], [362, 232], [177, 685], [209, 77], [299, 872], [42, 971], [54, 359], [1514, 604], [1490, 147],
  [1527, 326], [1597, 634], [1496, 393], [1607, 159],
])
const COUNT = 232

// Far, mid and near: how solid, how far the wind carries it on the way down, and how many seconds that takes.
const LAYERS = table([
  [0.4, 60, 120],
  [0.66, 75, 78],
  [0.88, 90, 50],
])
/** How wide the flakes of each half layer are. */
const WIDTHS = table([2, 2.7, 3.8, 4.8, 6.6, 8.4])

/** The picture fills the window and is cut off at the sides or the top, as the Svg is. */
const zoom = () => max(size.x / 1600, size.y / HEIGHT)
const toTarget = (x: number, y: number) => vec2(((x - 800) * zoom() * 2) / size.x, ((500 - y) * zoom() * 2) / size.y)

const snow = shapes(
  // Each flake twice: the second is a picture's height behind, so the loop has no seam.
  { count: 4, instances: COUNT * 2, cover: 0.02, draw: 'strip' },
  (vertex, i) => {
    const flake = FLAKES.at(mod(i, COUNT))
    const n = mod(i, COUNT)
    const half = n < 59 ? 0 : n < 118 ? 1 : n < 157 ? 2 : n < 196 ? 3 : n < 214 ? 4 : 5
    const layer = LAYERS.at(floor(half / 2))
    const radius = WIDTHS.at(half) / 2
    const trip = layer.z * MOVES
    const way = mod(floor(time * MOVES), trip) / trip - step(COUNT, i)
    const x = flake.x + layer.y * way
    const y = flake.y + HEIGHT * way
    // Room for the soft edge.
    const reach = radius + 1.5
    const across = (mod(vertex, 2) * 2 - 1) * reach
    const down = (floor(vertex / 2) * 2 - 1) * reach

    return {
      at: toTarget(x + across, y + down),
      a: vec4(across, down, radius, layer.x),
      hide: y < -reach || y > HEIGHT + reach,
    }
  },
  spot => {
    const pixel = spot.px / zoom()
    const alpha = clamp((spot.a.z - length(spot.a.xy)) / pixel + 0.5, 0, 1) * spot.a.w

    // #f7f9fb
    return vec4(vec4(0.9686, 0.9765, 0.9843, 1) * alpha)
  },
)

const clear = picture(() => vec4(0, 0, 0, 0))

export default shader({ fps: 30, passes: [clear, snow] })
