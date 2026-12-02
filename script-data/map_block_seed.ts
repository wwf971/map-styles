// The maps of the package written by hand, and the script putting them into its frontend objects
// (doc/map-block-atlas.md). A tile map is easiest to write as what it is, a table of cells, so
// each map here is a small table or a list of shapes; the script makes the map of it
// (MapBlockData), and writes it as an asset of kind "map" through the api of a running doc page:
// a map the object has not is made, one whose text differs gets its next version, one that is
// the same is left alone. Run again, it changes nothing.
//
//   node <react-doc>/main/frontend/cli/doc-cli.js dev <this package> --port 45187     the page, open in a browser
//   npx tsx script-data/map_block_seed.ts --server http://localhost:45187             write
//   npx tsx script-data/map_block_seed.ts --print jp-prefecture-square                one map's text, no page
//
// The api bridge of the development server forwards a call to a page connected to it, so a
// browser must have the page open (react-doc: main/doc_page_impl_api.md).
import { mapBlockDataNormalize, mapBlockDataTextBuild, type MapBlockData } from '../comp-mdx/map-block/MapBlockData.ts'

const OBJECT_JAPAN = 'frontend:w65il1ops1t'
const OBJECT_EXAMPLE = 'frontend:w65ikqwco79'

type MapSeed = { object: string; key: string; name: string; data: Record<string, unknown> }

const rect = (rowStart: number, rowEnd: number, colStart: number, colEnd: number) => ({ type: 'rect', rowStart, rowEnd, colStart, colEnd })
const polygon = (...pointList: [number, number][]) => ({ type: 'polygon', pointList })
const cell = (row: number, col: number) => rect(row, row, col, col)

// ---------- Japan by prefecture ----------

// the six groups of the tile maps of the prefectures, and the prefectures of each: the ids and
// the labels are those of every map of the prefectures, so a selection means the same on each
const JP_GROUP_LIST: { id: string; label: string; childIdList: string[] }[] = [
	{ id: 'group-hokkaido-tohoku', label: '北海道・東北', childIdList: ['hokkaido', 'aomori', 'iwate', 'miyagi', 'akita', 'yamagata', 'fukushima'] },
	{ id: 'group-kanto', label: '関東', childIdList: ['ibaraki', 'tochigi', 'gunma', 'saitama', 'chiba', 'tokyo', 'kanagawa'] },
	{ id: 'group-chubu', label: '中部', childIdList: ['niigata', 'toyama', 'ishikawa', 'fukui', 'yamanashi', 'nagano', 'gifu', 'shizuoka', 'aichi'] },
	{ id: 'group-kinki', label: '近畿', childIdList: ['mie', 'shiga', 'kyoto', 'osaka', 'hyogo', 'nara', 'wakayama'] },
	{ id: 'group-chugoku-shikoku', label: '中国・四国', childIdList: ['tottori', 'shimane', 'okayama', 'hiroshima', 'yamaguchi', 'tokushima', 'kagawa', 'ehime', 'kochi'] },
	{ id: 'group-kyushu-okinawa', label: '九州・沖縄', childIdList: ['fukuoka', 'saga', 'nagasaki', 'kumamoto', 'oita', 'miyazaki', 'kagoshima', 'okinawa'] },
]

// one square a prefecture: id, label, column, row. neighbours on the map are neighbours on the
// ground wherever a table of squares allows it
const JP_SQUARE_LIST: [string, string, number, number][] = [
	['hokkaido', '北海道', 13, 1],
	['aomori', '青森', 13, 2],
	['akita', '秋田', 12, 3], ['iwate', '岩手', 13, 3],
	['yamagata', '山形', 12, 4], ['miyagi', '宮城', 13, 4],
	['ishikawa', '石川', 10, 5], ['toyama', '富山', 11, 5], ['niigata', '新潟', 12, 5], ['fukushima', '福島', 13, 5],
	['fukui', '福井', 9, 6], ['gifu', '岐阜', 10, 6], ['nagano', '長野', 11, 6], ['gunma', '群馬', 12, 6], ['tochigi', '栃木', 13, 6],
	['shimane', '島根', 5, 7], ['tottori', '鳥取', 6, 7], ['hyogo', '兵庫', 7, 7], ['kyoto', '京都', 8, 7], ['shiga', '滋賀', 9, 7], ['aichi', '愛知', 10, 7], ['yamanashi', '山梨', 11, 7], ['saitama', '埼玉', 12, 7], ['ibaraki', '茨城', 13, 7],
	['nagasaki', '長崎', 1, 8], ['saga', '佐賀', 2, 8], ['fukuoka', '福岡', 3, 8], ['yamaguchi', '山口', 4, 8], ['hiroshima', '広島', 5, 8], ['okayama', '岡山', 6, 8], ['osaka', '大阪', 8, 8], ['nara', '奈良', 9, 8], ['mie', '三重', 10, 8], ['shizuoka', '静岡', 11, 8], ['tokyo', '東京', 12, 8], ['chiba', '千葉', 13, 8],
	['kumamoto', '熊本', 2, 9], ['oita', '大分', 3, 9], ['wakayama', '和歌山', 9, 9], ['kanagawa', '神奈川', 12, 9],
	['kagoshima', '鹿児島', 2, 10], ['miyazaki', '宮崎', 3, 10], ['ehime', '愛媛', 5, 10], ['kagawa', '香川', 6, 10],
	['kochi', '高知', 5, 11], ['tokushima', '徳島', 6, 11],
	['okinawa', '沖縄', 1, 12],
]

// where the names of the groups stand on the square map: in the empty sea north of Honshu
const JP_SQUARE_GROUP_PLACE: Record<string, [number, number]> = {
	'group-hokkaido-tohoku': [2, 10],
	'group-kanto': [3, 10],
	'group-chubu': [3, 8],
	'group-kinki': [3, 6],
	'group-chugoku-shikoku': [3, 4],
	'group-kyushu-okinawa': [4, 4],
}

const jpPrefectureSquare = {
	label: '日本都道府県タイルマップ（正方形）',
	description: 'Every prefecture one square of the same size: no prefecture outweighs another, and the whole fits a small place.',
	subject: { area: 'jp', unit: 'prefecture', variant: 'square' },
	grid: { rowStart: 1, rowEnd: 12, colStart: 1, colEnd: 13, cellAspectRatio: { width: 1, height: 1 } },
	view: { mapWidthMax: 560, backgroundColor: '#eaf5ff', groupGreyedIdList: [], labelSize: 0.28 },
	compList: [
		...JP_GROUP_LIST.map((group) => ({ id: group.id, kind: 'group', label: group.label, shape: rect(JP_SQUARE_GROUP_PLACE[group.id][0], JP_SQUARE_GROUP_PLACE[group.id][0], JP_SQUARE_GROUP_PLACE[group.id][1], JP_SQUARE_GROUP_PLACE[group.id][1] + 1), childIdList: group.childIdList })),
		...JP_SQUARE_LIST.map(([id, label, col, row]) => ({ id, kind: 'block', label, shape: cell(row, col) })),
	],
}

// ---------- Japan by region ----------

// the eight regions, each a block: a map of the same country at a coarser unit. a region is drawn
// in the color its prefectures have on the maps of the prefectures
const jpRegion = {
	label: '日本地方区分マップ',
	description: 'The eight regions of Japan, each one block: the same country at a coarser unit.',
	subject: { area: 'jp', unit: 'region', variant: 'tile' },
	grid: { rowStart: 1, rowEnd: 8, colStart: 1, colEnd: 12, cellAspectRatio: { width: 1, height: 1 } },
	view: { mapWidthMax: 560, backgroundColor: '#eaf5ff', groupGreyedIdList: [], labelSize: 0.36 },
	styleList: [
		{ id: 'north', label: '', fill: '#BCEEE0' },
		{ id: 'kanto', label: '', fill: '#F3E889' },
		{ id: 'chubu', label: '', fill: '#F2A391' },
		{ id: 'kinki', label: '', fill: '#EE8CAD' },
		{ id: 'west', label: '', fill: '#B994D1' },
		{ id: 'south', label: '', fill: '#8A91D9' },
	],
	compList: [
		{ id: 'hokkaido', kind: 'block', label: '北海道', shape: rect(1, 2, 10, 12), styleId: 'north' },
		{ id: 'tohoku', kind: 'block', label: '東北', shape: rect(3, 5, 11, 12), styleId: 'north' },
		{ id: 'kanto', kind: 'block', label: '関東', shape: rect(6, 7, 11, 12), styleId: 'kanto' },
		{ id: 'chubu', kind: 'block', label: '中部', shape: polygon([4, 9], [4, 11], [8, 11], [8, 8], [5, 8], [5, 9]), styleId: 'chubu' },
		{ id: 'kinki', kind: 'block', label: '近畿', shape: rect(6, 8, 6, 7), styleId: 'kinki' },
		{ id: 'chugoku', kind: 'block', label: '中国', shape: rect(6, 6, 3, 5), styleId: 'west' },
		{ id: 'shikoku', kind: 'block', label: '四国', shape: rect(8, 8, 4, 5), styleId: 'west' },
		{ id: 'kyushu-okinawa', kind: 'block', label: '九州・沖縄', shape: rect(6, 8, 1, 2), styleId: 'south' },
	],
}

// ---------- Kanto by prefecture ----------

// one region at a finer grain: its seven prefectures as polygons along the grid lines and across
// them, so that each keeps something of its outline (the long Tokyo, the boot of Chiba)
const jpKanto = {
	label: '関東地方マップ',
	description: 'The seven prefectures of Kanto as polygons: one region drawn closer, each prefecture keeping something of its outline.',
	subject: { area: 'jp/kanto', unit: 'prefecture', variant: 'outline' },
	grid: { rowStart: 1, rowEnd: 7, colStart: 1, colEnd: 9, cellAspectRatio: { width: 1, height: 1 } },
	view: { mapWidthMax: 520, backgroundColor: '#eaf5ff', groupGreyedIdList: [], labelSize: 0.44 },
	compList: [
		{ id: 'group-kanto', kind: 'group', label: '関東', shape: rect(6, 7, 1, 1), childIdList: ['gunma', 'tochigi', 'ibaraki', 'saitama', 'tokyo', 'kanagawa', 'chiba'], color: '#F3E889FF' },
		{ id: 'gunma', kind: 'block', label: '群馬', shape: polygon([1, 1], [1, 4], [3, 4], [3, 3], [4, 3], [4, 1]) },
		{ id: 'tochigi', kind: 'block', label: '栃木', shape: rect(1, 2, 4, 6) },
		{ id: 'ibaraki', kind: 'block', label: '茨城', shape: polygon([1, 7], [1, 10], [4, 10], [4, 6], [3, 6], [3, 7]) },
		{ id: 'saitama', kind: 'block', label: '埼玉', shape: polygon([3, 3], [3, 6], [4, 6], [4, 7], [5, 7], [5, 1], [4, 1], [4, 3]) },
		{ id: 'tokyo', kind: 'block', label: '東京', shape: rect(5, 5, 1, 6) },
		{ id: 'kanagawa', kind: 'block', label: '神奈川', shape: polygon([6, 2], [6, 6], [7, 6], [8, 5], [8, 2]) },
		{ id: 'chiba', kind: 'block', label: '千葉', shape: polygon([4, 7], [4, 10], [6, 10], [8, 8], [8, 7]) },
	],
}

// ---------- Tokyo by ward ----------

// the 23 special wards, one square each: id, label, column, row, the code of the municipality
const TOKYO_WARD_LIST: [string, string, number, number, string][] = [
	['itabashi', '板橋', 2, 1, '13119'], ['kita', '北', 3, 1, '13117'], ['arakawa', '荒川', 4, 1, '13118'], ['adachi', '足立', 5, 1, '13121'], ['katsushika', '葛飾', 6, 1, '13122'],
	['nerima', '練馬', 1, 2, '13120'], ['toshima', '豊島', 2, 2, '13116'], ['bunkyo', '文京', 3, 2, '13105'], ['taito', '台東', 4, 2, '13106'], ['sumida', '墨田', 5, 2, '13107'], ['edogawa', '江戸川', 6, 2, '13123'],
	['suginami', '杉並', 1, 3, '13115'], ['nakano', '中野', 2, 3, '13114'], ['shinjuku', '新宿', 3, 3, '13104'], ['chiyoda', '千代田', 4, 3, '13101'], ['chuo', '中央', 5, 3, '13102'], ['koto', '江東', 6, 3, '13108'],
	['setagaya', '世田谷', 1, 4, '13112'], ['shibuya', '渋谷', 2, 4, '13113'], ['minato', '港', 3, 4, '13103'],
	['meguro', '目黒', 2, 5, '13110'], ['shinagawa', '品川', 3, 5, '13109'],
	['ota', '大田', 3, 6, '13111'],
]

// the wards by the side of the old castle they lie on: a grouping in everyday use, drawn here
// one way among the several it is told in. their names stand in a row of their own above the
// wards, a row of sea between, so that a name is not taken for a ward
const TOKYO_GROUP_LIST: { id: string; label: string; at: [number, number]; childIdList: string[] }[] = [
	{ id: 'group-toshin', label: '都心', at: [-1, 2], childIdList: ['chiyoda', 'chuo', 'minato'] },
	{ id: 'group-joto', label: '城東', at: [-1, 3], childIdList: ['taito', 'sumida', 'koto', 'katsushika', 'edogawa'] },
	{ id: 'group-josai', label: '城西', at: [-1, 4], childIdList: ['shinjuku', 'shibuya', 'nakano', 'suginami', 'nerima', 'setagaya'] },
	{ id: 'group-jonan', label: '城南', at: [-1, 5], childIdList: ['shinagawa', 'meguro', 'ota'] },
	{ id: 'group-johoku', label: '城北', at: [-1, 6], childIdList: ['bunkyo', 'toshima', 'kita', 'arakawa', 'itabashi', 'adachi'] },
]

const jpTokyoWard = {
	label: '東京23区タイルマップ',
	description: 'The 23 special wards of Tokyo, one square each, with the code of its municipality: one prefecture drawn by its municipalities.',
	subject: { area: 'jp/tokyo', unit: 'ward', variant: 'square' },
	grid: { rowStart: -1, rowEnd: 6, colStart: 1, colEnd: 6, cellAspectRatio: { width: 1, height: 0.86 } },
	view: { mapWidthMax: 480, backgroundColor: '#eaf5ff', groupGreyedIdList: [], labelSize: 0.27 },
	compList: [
		...TOKYO_GROUP_LIST.map((group) => ({ id: group.id, kind: 'group', label: group.label, shape: cell(group.at[0], group.at[1]), childIdList: group.childIdList })),
		...TOKYO_WARD_LIST.map(([id, label, col, row, municipalityId]) => ({ id, kind: 'block', label, shape: cell(row, col), metadata: { municipalityId } })),
	],
}

// ---------- a thematic map: where a transit without a visa reaches ----------

// Drawn after a slide made by hand: provinces as rectangles and polygons on a fine grid, a style
// for what each is under the rule, notes for the exceptions inside a province and marks on the
// border crossings. Lengths are in cells of this grid (64 x 55). An illustration of the format:
// the rule changes, and a traveller reads the office that makes it.
const borderWidth = 0.13
const province = (id: string, label: string, shape: Record<string, unknown>, styleId: string, more: Record<string, unknown> = {}) => ({ id, kind: 'block', label, shape, styleId, ...more })
const vertical = { labelDirection: 'vertical' }
const NOTE_RED = '#C81E1E'
const NOTE_GREEN = '#15803D'
const NOTE_BLUE = '#3B4CCA'
const crossing = (id: string, text: string, at: [number, number], more: Record<string, unknown> = {}) => ({ id, text, at, symbol: 'cross', color: NOTE_RED, size: 0.9, symbolSize: 1.7, ...more })
const except = (id: string, text: string, at: [number, number], size = 0.85) => ({ id, text, at, color: NOTE_RED, size })

const cnTransit = {
	label: '240時間トランジットビザ免除で行ける地域',
	description: 'A thematic map of the provinces of China drawn after a hand-made slide: a style says what a province is under the rule, notes say the exceptions, marks stand on the border crossings. An illustration of what a block map holds, not advice for a journey.',
	subject: { area: 'cn', unit: 'province', variant: 'transit-240h' },
	grid: { rowStart: 1, rowEnd: 55, colStart: 1, colEnd: 64, cellAspectRatio: { width: 1, height: 1 } },
	view: { mapWidthMax: 860, backgroundColor: '#ffffff', groupGreyedIdList: [], labelSize: 1.7, isLegendShown: true },
	styleList: [
		{ id: 'no', label: '訪問不可', fill: '#FF8A84', border: '#111111', borderWidth, radius: 0.06 },
		{ id: 'part', label: '一部のみ訪問可', fill: '#FCE487', border: '#111111', borderWidth, radius: 0.06 },
		{ id: 'ok', label: '訪問可', fill: '#FFFFFF', border: '#111111', borderWidth, radius: 0.06 },
		{ id: 'free', label: '常時ビザ免除（30日・90日）', fill: '#8FAEF7', border: '#111111', borderWidth, radius: 0.06 },
		{ id: 'zone', label: '特区ビザあり', fill: '#FFFFFF', border: '#22A447', borderWidth: 0.1, radius: 0.06, textColor: '#15803D', textSize: 0.82 },
		// what is no province under the rule at all: drawn in a look of its own
		{ id: 'apart', label: '台湾：独自の入境制度', fill: '#F4F4EF', border: '#77776E', borderWidth: 0.1, borderLine: 'dashed', radius: 0.7, textColor: '#55554E', pattern: 'hatch', patternColor: '#D2D2C8' },
		{ id: 'apart-small', label: '', fill: '#F4F4EF', border: '#77776E', borderWidth: 0.07, borderLine: 'dashed', radius: 0.3, textColor: '#55554E', textSize: 0.72 },
	],
	compList: [
		province('xinjiang', '新疆', polygon([5, 3], [5, 21], [23, 21], [23, 14], [27, 14], [27, 3]), 'no'),
		province('xizang', '西藏', polygon([27, 3], [27, 14], [36, 14], [36, 23], [44, 23], [44, 3]), 'no'),
		province('qinghai', '青海', polygon([23, 14], [23, 26], [32, 26], [32, 23], [36, 23], [36, 14]), 'no'),
		province('gansu', '甘肃', polygon([11, 21], [11, 29], [30, 29], [30, 34], [32, 34], [32, 26], [23, 26], [23, 21]), 'no', { ...vertical, labelAt: [17.5, 25] }),
		province('neimenggu', '内蒙古', polygon([11, 29], [11, 43], [2, 43], [2, 52], [16, 52], [16, 50], [18, 50], [18, 42], [24, 42], [24, 29]), 'no'),
		province('ningxia', '宁夏', rect(24, 29, 29, 33), 'no', vertical),
		province('heilongjiang', '黑龙江', rect(2, 10, 52, 63), 'part', { labelAt: [7.2, 58] }),
		province('jilin', '吉林', rect(11, 15, 52, 63), 'no'),
		province('liaoning', '辽宁', rect(16, 22, 50, 58), 'ok'),
		province('hebei', '河北', rect(18, 27, 42, 49), 'ok', { labelAt: [26.5, 45.4] }),
		province('beijing', '北京', rect(19, 21, 45, 48), 'ok'),
		province('tianjin', '天津', rect(22, 24, 45, 48), 'ok'),
		province('shanxi', '山西', rect(24, 29, 38, 41), 'part', { ...vertical, labelAt: [27.7, 40] }),
		province('shaanxi', '陕西', rect(24, 36, 34, 37), 'ok', vertical),
		province('shandong', '山东', polygon([26, 50], [26, 53], [31, 53], [31, 45], [28, 45], [28, 50]), 'ok', { ...vertical, labelAt: [28.6, 51.4] }),
		province('henan', '河南', polygon([30, 38], [30, 42], [28, 42], [28, 45], [35, 45], [35, 38]), 'ok'),
		province('anhui', '安徽', rect(31, 38, 45, 48), 'ok', vertical),
		province('jiangsu', '江苏', rect(31, 35, 49, 51), 'ok', { ...vertical, labelAt: [33, 50.3] }),
		province('zhejiang', '浙江', rect(36, 41, 49, 53), 'ok', { ...vertical, labelAt: [39.6, 51.5] }),
		province('shanghai', '上海', rect(35, 36, 51, 55), 'ok'),
		province('hubei', '湖北', rect(35, 39, 38, 44), 'ok'),
		province('chongqing', '重庆', rect(37, 40, 33, 37), 'ok'),
		province('sichuan', '四川', polygon([32, 23], [32, 34], [37, 34], [37, 33], [42, 33], [42, 23]), 'part', { labelAt: [38.6, 28.3] }),
		province('guizhou', '贵州', polygon([41, 33], [41, 38], [45, 38], [45, 31], [42, 31], [42, 33]), 'ok', { labelAt: [43.2, 34.8] }),
		province('hunan', '湖南', rect(40, 44, 38, 43), 'ok', vertical),
		province('jiangxi', '江西', polygon([40, 44], [40, 45], [39, 45], [39, 49], [42, 49], [42, 48], [46, 48], [46, 44]), 'part', { ...vertical, labelAt: [42.6, 46.1] }),
		province('fujian', '福建', rect(42, 47, 48, 51), 'ok', { ...vertical, labelAt: [44.6, 50] }),
		province('yunnan', '云南', rect(42, 48, 23, 30), 'part', { labelAt: [46, 27] }),
		province('guangxi', '广西', rect(45, 49, 31, 39), 'part'),
		province('guangdong', '广东', polygon([45, 40], [45, 44], [46, 44], [46, 48], [50, 48], [50, 40]), 'ok', { labelAt: [47.1, 44] }),
		province('zhuhai', '珠海', rect(48, 48, 40, 41), 'zone'),
		province('shenzhen', '深圳', rect(48, 48, 46, 47), 'zone'),
		province('xiamen', '厦門', rect(47, 47, 48, 49), 'zone'),
		province('aomen', '澳', rect(49, 50, 41, 42), 'free'),
		province('xianggang', '港', rect(49, 50, 44, 45), 'free'),
		province('hainan', '海南', rect(52, 54, 36, 40), 'free'),
		province('taiwan', '台湾', rect(45, 49, 54, 56), 'apart', vertical),
		province('jinmen', '金門', rect(48, 48, 50, 51), 'apart-small'),
	],
	noteList: [
		crossing('border-kz', 'カザフスタン国境', [11.3, 3]),
		crossing('border-mn', 'モンゴル国境', [11, 33], { place: 'above' }),
		crossing('border-ru-west', 'ロシア国境', [2.7, 44.6]),
		crossing('border-ru-east', 'ロシア国境', [2.7, 54]),
		crossing('border-kp', '北朝鮮国境', [23, 54.6], { place: 'below' }),
		crossing('border-vn', 'ベトナム国境', [50, 32.6], { place: 'below' }),
		{ id: 'border-la', text: 'ラオス国境', at: [49, 24.7], place: 'below', symbol: 'circle', color: NOTE_GREEN, size: 0.9, symbolSize: 1.1 },
		{ id: 'crossing-legend', text: '× 口岸が対象外　○ 対象', at: [26.4, 55], color: NOTE_RED, size: 0.85 },
		except('except-heilongjiang', '×ハルビン以外', [4.5, 53.2], 0.9),
		except('except-shanxi', '×平遥古城', [25, 38.3], 0.62),
		except('except-sichuan-1', '×九寨溝', [33.6, 24]),
		except('except-sichuan-2', '×パンダ基地の一部', [34.6, 24]),
		except('except-sichuan-3', '×黄龍', [35.6, 24]),
		except('except-yunnan', '×シャングリラ', [43.2, 23.7], 0.66),
		{ id: 'day-aomen-xianggang', text: '90日', at: [51.7, 43.5], place: 'center', color: NOTE_BLUE, size: 0.8 },
		{ id: 'day-hainan', text: '30日', at: [53.5, 41.6], color: NOTE_BLUE, size: 1.2 },
		{ id: 'day-taiwan', text: '90日', at: [51, 55.5], place: 'center', color: '#55554E', size: 1.2 },
	],
}

// ---------- the maps the package had, said what they are maps of ----------

// what a map of the reference implementation is a map of, added to it as it is: its shapes stay
const SUBJECT_PATCH_LIST: { object: string; key: string; patch: Record<string, unknown> }[] = [
	{ object: OBJECT_JAPAN, key: 'jp-prefecture', patch: { description: 'Blocks of one or two cells following the outline of the country: the tile map the selector of Japanese areas opens with.', subject: { area: 'jp', unit: 'prefecture', variant: 'tile' } } },
	{ object: OBJECT_JAPAN, key: 'jp-prefecture-wide', patch: { description: 'The same prefectures on a wider grid, with more sea between the islands.', subject: { area: 'jp', unit: 'prefecture', variant: 'wide' } } },
]

const SEED_LIST: MapSeed[] = [
	{ object: OBJECT_JAPAN, key: 'jp-prefecture-square', name: '日本都道府県タイルマップ（正方形）', data: jpPrefectureSquare },
	{ object: OBJECT_JAPAN, key: 'jp-region', name: '日本地方区分マップ', data: jpRegion },
	{ object: OBJECT_JAPAN, key: 'jp-kanto', name: '関東地方マップ', data: jpKanto },
	{ object: OBJECT_JAPAN, key: 'jp-tokyo-ward', name: '東京23区タイルマップ', data: jpTokyoWard },
	{ object: OBJECT_EXAMPLE, key: 'cn-transit', name: '240時間トランジットビザ免除で行ける地域', data: cnTransit },
]

function seedTextBuild(seed: MapSeed) {
	const data = mapBlockDataNormalize({ formatVersion: 2, ...seed.data })
	// what the map says must be what was written: a shape or a style dropped while it was read
	// is a mistake of the table above
	const compCount = (seed.data.compList as unknown[]).length
	if (data.compList.length !== compCount) throw new Error(`${seed.key}: ${compCount - data.compList.length} of its components are not valid`)
	return mapBlockDataTextBuild(data, 'tight')
}

// ---------- the api of the page ----------

async function apiCall(server: string, api: string, params: Record<string, unknown>) {
	const response = await fetch(`${server}/__doc-api/call`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ api, params }) })
	const answer = await response.json() as { code: number; message?: string; data?: any }
	if (answer.code !== 0) throw new Error(`${api}: ${answer.message ?? `code ${answer.code}`}`)
	return answer.data
}

// the assets of an object by key: { itemId, kind }
async function assetByKeyRead(server: string, objectRef: string) {
	const data = await apiCall(server, 'object/read', { ref: objectRef })
	const assetList = (data?.content?.assetList ?? data?.assetList ?? []) as { key: string; itemId: string; kind: string }[]
	return new Map(assetList.map((asset) => [asset.key, asset]))
}

async function assetTextRead(server: string, itemId: string) {
	const data = await apiCall(server, 'object/read', { ref: `asset:local/${itemId}` })
	return String(data?.content?.text ?? '')
}

async function seedWrite(server: string) {
	const assetByKeyByObject = new Map<string, Map<string, { key: string; itemId: string; kind: string }>>()
	const assetByKeyGet = async (objectRef: string) => {
		if (!assetByKeyByObject.has(objectRef)) assetByKeyByObject.set(objectRef, await assetByKeyRead(server, objectRef))
		return assetByKeyByObject.get(objectRef)!
	}
	for (const seed of SEED_LIST) {
		const text = seedTextBuild(seed)
		const asset = (await assetByKeyGet(seed.object)).get(seed.key)
		if (!asset) {
			await apiCall(server, 'object/create', {
				memberOf: { ref: seed.object, key: seed.key, data: { kind: 'map', name: seed.name, pathList: [`/example/map/${seed.key}`], partition: 'example' } },
				content: { text, lang: 'json', name: seed.name },
			})
			console.log(`made     ${seed.key}`)
			continue
		}
		if (await assetTextRead(server, asset.itemId) === text) {
			console.log(`same     ${seed.key}`)
			continue
		}
		await apiCall(server, 'object/update', { ref: `asset:local/${asset.itemId}`, patch: { text } })
		console.log(`updated  ${seed.key}`)
	}
	for (const one of SUBJECT_PATCH_LIST) {
		const asset = (await assetByKeyGet(one.object)).get(one.key)
		if (!asset) {
			console.log(`missing  ${one.key}`)
			continue
		}
		const textNow = await assetTextRead(server, asset.itemId)
		const text = mapBlockDataTextBuild(mapBlockDataNormalize({ ...JSON.parse(textNow), ...one.patch }) as MapBlockData, 'tight')
		if (text === textNow) {
			console.log(`same     ${one.key}`)
			continue
		}
		await apiCall(server, 'object/update', { ref: `asset:local/${asset.itemId}`, patch: { text } })
		console.log(`updated  ${one.key}`)
	}
}

const argList = process.argv.slice(2)
const argGet = (name: string) => (argList.includes(name) ? argList[argList.indexOf(name) + 1] ?? '' : '')
if (argList.includes('--print')) {
	const seed = SEED_LIST.find((one) => one.key === argGet('--print'))
	if (!seed) throw new Error(`no map ${argGet('--print')}: ${SEED_LIST.map((one) => one.key).join(', ')}`)
	console.log(seedTextBuild(seed))
} else if (argGet('--server')) {
	await seedWrite(argGet('--server').replace(/\/$/, ''))
} else {
	for (const seed of SEED_LIST) console.log(`${seed.key}: ${seedTextBuild(seed).length} characters`)
	console.log('nothing written: --server <the address of the doc page> writes the maps, --print <key> prints one')
}
