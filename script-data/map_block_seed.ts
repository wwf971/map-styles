// The maps of the package written by hand, and the script putting them into its frontend objects
// (doc/map-block-atlas.md). A tile map is easiest to write as what it is, a table of cells, so
// each map here is a small table or a list of shapes; the script makes the map of it
// (MapBlockData), and writes it as an asset of kind "map" through the api of a running doc page:
// a map the object has not is made, one whose text differs gets its next version, one that is
// the same is left alone. Run again, it changes nothing.
//
//   node <react-doc>/main/frontend/cli/doc-cli.js dev <this package> --port 45187     the page, open in a browser
//   npx tsx script-data/map_block_seed.ts --server http://localhost:45187             write
//   npx tsx script-data/map_block_seed.ts --server http://localhost:45187 --only seat-train,seat-theatre    these maps alone
//   npx tsx script-data/map_block_seed.ts --print jp-prefecture-square                one map's text, no page
//
// The api bridge of the development server forwards a call to a page connected to it, so a
// browser must have the page open (react-doc: main/doc_page_impl_api.md).
import { mapBlockDataNormalize, mapBlockDataTextBuild, type MapBlockData } from '../comp-mdx/map-block/MapBlockData.ts'
import { mapBlockDrawingNormalize, mapBlockDrawingTextBuild } from '../comp-mdx/map-block/MapBlockDrawing.ts'
import { tokyoRailBuild, tokyoRailDrawingList } from './tokyo_rail.ts'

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

// one square a prefecture: id, label, column, row, and how many rows it takes where it is longer
// (兵庫 reaches from the Sea of Japan to the Seto Inland Sea). neighbours on the map are neighbours
// on the ground wherever a table of squares allows it
const JP_SQUARE_LIST: [string, string, number, number, number?][] = [
	['hokkaido', '北海道', 13, 1],
	['aomori', '青森', 13, 2],
	['akita', '秋田', 12, 3], ['iwate', '岩手', 13, 3],
	['yamagata', '山形', 12, 4], ['miyagi', '宮城', 13, 4],
	['ishikawa', '石川', 10, 5], ['toyama', '富山', 11, 5], ['niigata', '新潟', 12, 5], ['fukushima', '福島', 13, 5],
	['fukui', '福井', 9, 6], ['gifu', '岐阜', 10, 6], ['nagano', '長野', 11, 6], ['gunma', '群馬', 12, 6], ['tochigi', '栃木', 13, 6],
	['shimane', '島根', 5, 7], ['tottori', '鳥取', 6, 7], ['hyogo', '兵庫', 7, 7, 2], ['kyoto', '京都', 8, 7], ['shiga', '滋賀', 9, 7], ['aichi', '愛知', 10, 7], ['yamanashi', '山梨', 11, 7], ['saitama', '埼玉', 12, 7], ['ibaraki', '茨城', 13, 7],
	['nagasaki', '長崎', 1, 8], ['saga', '佐賀', 2, 8], ['fukuoka', '福岡', 3, 8], ['yamaguchi', '山口', 4, 8], ['hiroshima', '広島', 5, 8], ['okayama', '岡山', 6, 8], ['osaka', '大阪', 8, 8], ['nara', '奈良', 9, 8], ['mie', '三重', 10, 8], ['shizuoka', '静岡', 11, 8], ['tokyo', '東京', 12, 8], ['chiba', '千葉', 13, 8],
	['kumamoto', '熊本', 2, 9], ['oita', '大分', 3, 9], ['wakayama', '和歌山', 9, 9], ['kanagawa', '神奈川', 12, 9],
	['kagoshima', '鹿児島', 2, 10], ['miyazaki', '宮崎', 3, 10], ['ehime', '愛媛', 5, 10], ['kagawa', '香川', 6, 10],
	['kochi', '高知', 5, 11], ['tokushima', '徳島', 6, 11],
	['okinawa', '沖縄', 1, 12],
]

// where the names of the groups stand on the square map: in the empty sea north of Honshu, a cell
// of sea between them and any prefecture (関東 beside 秋田 would read as one of its neighbours)
const JP_SQUARE_GROUP_PLACE: Record<string, [number, number]> = {
	'group-hokkaido-tohoku': [2, 9],
	'group-kanto': [3, 9],
	'group-chubu': [3, 7],
	'group-kinki': [3, 5],
	'group-chugoku-shikoku': [3, 3],
	'group-kyushu-okinawa': [4, 3],
}

const jpPrefectureSquare = {
	label: '日本都道府県タイルマップ（正方形）',
	description: 'Squares of one size in place of the outline: a large prefecture does not hide a small one, and the whole fits a small place.',
	subject: { area: 'jp', unit: 'prefecture', variant: 'square' },
	grid: { rowStart: 1, rowEnd: 12, colStart: 1, colEnd: 13, cellAspectRatio: { width: 1, height: 1 } },
	view: { mapWidthMax: 560, backgroundColor: '#eaf5ff', groupGreyedIdList: [], labelSize: 0.28 },
	compList: [
		...JP_GROUP_LIST.map((group) => ({ id: group.id, kind: 'group', label: group.label, shape: rect(JP_SQUARE_GROUP_PLACE[group.id][0], JP_SQUARE_GROUP_PLACE[group.id][0], JP_SQUARE_GROUP_PLACE[group.id][1], JP_SQUARE_GROUP_PLACE[group.id][1] + 1), childIdList: group.childIdList })),
		...JP_SQUARE_LIST.map(([id, label, col, row, rowCount = 1]) => ({ id, kind: 'block', label, shape: rect(row, row + rowCount - 1, col, col) })),
	],
}

// ---------- Japan styled: a record of travels ----------

// The square map of the prefectures, each drawn in the style of how well a traveller knows it:
// lived there, stayed a night, visited, set foot (a station, an airport), passed through, not yet.
// A map of styles, the legend made of them; the record is an example of a traveller, not anyone's.
const JP_TRAVEL_LEVEL_LIST: { id: string; label: string; fill: string; textColor?: string; border?: string; borderLine?: string }[] = [
	{ id: 'lived', label: '住んだ', fill: '#C8414BFF', textColor: '#FFFFFFFF' },
	{ id: 'stayed', label: '泊まった', fill: '#EE9B3BFF' },
	{ id: 'visited', label: '訪れた', fill: '#F6D86BFF' },
	{ id: 'landed', label: '降り立った', fill: '#9ED3B8FF' },
	{ id: 'passed', label: '通っただけ', fill: '#C9DDF2FF' },
	{ id: 'notyet', label: 'まだ', fill: '#FFFFFFFF', textColor: '#8A94A3FF', border: '#B9C2CEFF', borderLine: 'dashed' },
]
const JP_TRAVEL_LEVEL_BY_ID: Record<string, string> = {
	tokyo: 'lived', kanagawa: 'lived', miyagi: 'lived',
	hokkaido: 'stayed', kyoto: 'stayed', osaka: 'stayed', okinawa: 'stayed', fukuoka: 'stayed', nagano: 'stayed', shizuoka: 'stayed', ishikawa: 'stayed', hiroshima: 'stayed', aomori: 'stayed', nagasaki: 'stayed', kagoshima: 'stayed', tochigi: 'stayed',
	saitama: 'visited', chiba: 'visited', gunma: 'visited', yamanashi: 'visited', nara: 'visited', hyogo: 'visited', aichi: 'visited', gifu: 'visited', niigata: 'visited', yamagata: 'visited', iwate: 'visited', kagawa: 'visited', kumamoto: 'visited', oita: 'visited', toyama: 'visited',
	ibaraki: 'landed', okayama: 'landed', akita: 'landed', ehime: 'landed', shimane: 'landed',
	fukushima: 'passed', shiga: 'passed', mie: 'passed', yamaguchi: 'passed', fukui: 'passed', saga: 'passed',
}
const jpTravelCount = JP_SQUARE_LIST.filter(([id]) => ['lived', 'stayed', 'visited', 'landed'].includes(JP_TRAVEL_LEVEL_BY_ID[id] ?? 'notyet')).length

const jpTravel = {
	label: '旅の記録（都道府県）',
	description: 'The prefectures, each in the style of how well a traveller knows it, from lived to not yet: a map of styles, its legend made of them.',
	subject: { area: 'jp', unit: 'prefecture', variant: 'travel record' },
	grid: { rowStart: 1, rowEnd: 12, colStart: 1, colEnd: 13, cellAspectRatio: { width: 1, height: 1 } },
	view: { mapWidthMax: 560, backgroundColor: '#F2F6FAFF', groupGreyedIdList: [], labelSize: 0.28, isLegendShown: true },
	styleList: JP_TRAVEL_LEVEL_LIST.map((level) => ({ ...level, ...(level.border ? {} : { border: '#FFFFFFFF' }), borderWidth: 0.05, radius: 0.1 })),
	compList: JP_SQUARE_LIST.map(([id, label, col, row, rowCount = 1]) => ({ id, kind: 'block', label, shape: rect(row, row + rowCount - 1, col, col), styleId: JP_TRAVEL_LEVEL_BY_ID[id] ?? 'notyet' })),
	noteList: [
		{ id: 'title', text: '旅の記録', at: [1.6, 1.3], color: '#1C2430FF', size: 0.62, isBold: true },
		{ id: 'count', text: `足を踏み入れたのは 47 のうち ${jpTravelCount}`, at: [2.5, 1.3], color: '#5F6878FF', size: 0.3 },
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
		crossing('border-ru-west', 'ロシア国境', [2, 44.6], { place: 'lower-right' }),
		crossing('border-ru-east', 'ロシア国境', [2, 54], { place: 'lower-right' }),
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

// ---------- the United States by state ----------

// The states drawn on a grid of meridians and parallels: most of their borders are, which makes the
// country a map of rectangles. A shape is written in degrees (latitude, longitude: north and west
// negative as usual for the west), a vertex where two borders meet, and put on the grid: a row a
// degree of latitude, a column a degree of longitude west of 77°W and half a degree east of it, so
// that the small states of the Northeast get room (the stretch any tile map of the country makes).
// Alaska and Hawaii are insets, drawn on the grid directly. Labels are postal codes.
const US_LON_STRETCH = -77
const usRow = (lat: number) => 50 - lat
const usCol = (lon: number) => (lon <= US_LON_STRETCH ? lon + 126 : 49 + 2 * (lon - US_LON_STRETCH))
const usShape = (...pointList: [number, number][]) => {
	const point = pointList.map(([lat, lon]) => [usRow(lat), usCol(lon)] as [number, number])
	const rowList = point.map(([row]) => row)
	const colList = point.map(([, col]) => col)
	const isRect = point.length === 4 && point.every(([row, col]) => (row === Math.min(...rowList) || row === Math.max(...rowList)) && (col === Math.min(...colList) || col === Math.max(...colList)))
	if (isRect) return rect(Math.min(...rowList), Math.max(...rowList) - 1, Math.min(...colList), Math.max(...colList) - 1)
	return { type: 'polygon', pointList: point }
}
const usBox = (latNorth: number, latSouth: number, lonWest: number, lonEast: number) => usShape([latNorth, lonWest], [latNorth, lonEast], [latSouth, lonEast], [latSouth, lonWest])

// a state: its postal code, its region, its shape, and where its label stands when the middle of
// its shape is no good place (Michigan's is in the strait between its two peninsulas)
const US_STATE_LIST: [string, string, Record<string, unknown>, [number, number]?][] = [
	// the West
	['WA', 'west', usBox(49, 46, -125, -117)],
	['OR', 'west', usBox(46, 42, -125, -117)],
	['CA', 'west', usShape([42, -125], [42, -120], [39, -120], [35, -114], [32, -114], [32, -117], [34, -119], [35, -121], [38, -123], [40, -125])],
	['NV', 'west', usShape([42, -120], [42, -114], [35, -114], [39, -120])],
	['ID', 'west', usShape([49, -117], [49, -116], [47, -116], [45, -114], [45, -111], [42, -111], [42, -117])],
	['MT', 'west', usShape([49, -116], [49, -104], [45, -104], [45, -114], [47, -116])],
	['WY', 'west', usBox(45, 41, -111, -104)],
	['UT', 'west', usShape([42, -114], [42, -111], [41, -111], [41, -109], [37, -109], [37, -114])],
	['CO', 'west', usBox(41, 37, -109, -102)],
	['AZ', 'west', usShape([37, -114], [37, -109], [31, -109], [31, -111], [32, -114])],
	['NM', 'west', usShape([37, -109], [37, -103], [32, -103], [32, -107], [31, -107], [31, -109])],
	// the Midwest
	['ND', 'midwest', usBox(49, 46, -104, -97)],
	['SD', 'midwest', usBox(46, 43, -104, -97)],
	['NE', 'midwest', usShape([43, -104], [43, -96], [40, -96], [40, -102], [41, -102], [41, -104])],
	['KS', 'midwest', usBox(40, 37, -102, -95)],
	['MN', 'midwest', usShape([49, -97], [49, -90], [47, -92], [45, -93], [43, -91], [43, -97])],
	['IA', 'midwest', usBox(43, 40, -96, -91)],
	['MO', 'midwest', usShape([40, -95], [40, -91], [39, -91], [38, -90], [37, -89], [36, -90], [36, -94], [37, -94], [37, -95])],
	['WI', 'midwest', usShape([47, -92], [47, -90], [45, -87], [42, -87], [42, -91], [43, -91], [45, -93])],
	['IL', 'midwest', usShape([42, -91], [42, -87], [39, -87], [38, -88], [37, -89], [38, -90], [39, -91])],
	['MI', 'midwest', usShape([47, -90], [47, -85], [46, -84], [44, -83], [44, -82], [42, -83], [42, -86], [44, -86], [45, -85], [46, -85], [46, -86], [45, -87]), [usRow(43.6), usCol(-84.6)]],
	['IN', 'midwest', usShape([42, -87], [42, -85], [39, -85], [38, -86], [38, -88], [39, -87])],
	['OH', 'midwest', usShape([42, -85], [42, -80], [40, -80], [39, -82], [38, -83], [39, -85])],
	// the South
	['OK', 'south', usShape([37, -103], [37, -94], [34, -94], [34, -100], [36, -100], [36, -103])],
	['TX', 'south', usShape([36, -103], [36, -100], [34, -100], [34, -94], [29, -94], [28, -97], [26, -97], [28, -100], [29, -103], [31, -105], [32, -107], [32, -103])],
	['AR', 'south', usShape([36, -94], [36, -90], [35, -90], [33, -91], [33, -94])],
	['LA', 'south', usShape([33, -94], [33, -91], [31, -91], [31, -89], [29, -89], [29, -94])],
	['KY', 'south', usShape([38, -88], [38, -86], [39, -85], [38, -83], [37, -82], [37, -89])],
	['TN', 'south', usShape([37, -89], [37, -82], [35, -84], [35, -90], [36, -90])],
	['MS', 'south', usShape([35, -90], [35, -88], [30, -88], [30, -89], [31, -89], [31, -91], [33, -91])],
	['AL', 'south', usShape([35, -88], [35, -85], [31, -85], [31, -87], [30, -87], [30, -88])],
	['GA', 'south', usShape([35, -85], [35, -83], [32, -81], [31, -81], [31, -85])],
	['FL', 'south', usShape([31, -87], [31, -81], [25, -80], [25, -81], [28, -83], [30, -84], [30, -87])],
	['SC', 'south', usShape([35, -81], [34, -79], [32, -81], [35, -83])],
	['NC', 'south', usShape([37, -82], [37, -76], [35, -75.5], [34, -77.5], [34, -79], [35, -81], [35, -84])],
	['VA', 'south', usShape([39, -77], [38, -76], [38, -75], [37, -76], [37, -82], [38, -80])],
	['WV', 'south', usShape([40, -80], [40, -79], [39, -77], [38, -80], [37, -82], [38, -83], [39, -82])],
	['MD', 'south', usShape([40, -79], [40, -76], [38, -76], [39, -77])],
	['DE', 'south', usBox(40, 38, -76, -75)],
	// the Northeast
	['PA', 'northeast', usShape([42, -80], [42, -75.5], [41, -75], [40, -75], [40, -80])],
	['NY', 'northeast', usShape([42, -80], [43, -79], [43, -76.5], [45, -75], [45, -73.5], [41, -73.5], [41, -72], [40, -72], [40, -74], [41, -74], [41, -75], [42, -75.5])],
	['NJ', 'northeast', usShape([41, -75], [41, -74], [40, -74], [39, -74.5], [39, -75])],
	['CT', 'northeast', usBox(42, 41, -73.5, -72)],
	['RI', 'northeast', usBox(42, 41, -72, -71)],
	['MA', 'northeast', usShape([43, -73.5], [43, -70.5], [42, -70], [41, -70], [41, -71], [42, -71], [42, -73.5])],
	['VT', 'northeast', usShape([45, -73.5], [45, -71.5], [43, -72.5], [43, -73.5])],
	['NH', 'northeast', usShape([45, -71.5], [45, -71], [43, -70.5], [43, -72.5])],
	['ME', 'northeast', usShape([43, -70.5], [45, -71], [47, -70], [48, -69], [47, -68], [45, -67], [44, -68.5])],
	// the insets, on the grid itself: Alaska under California, Hawaii under Arizona
	['AK', 'west', polygon([19, 1], [19, 7], [22, 7], [24, 10], [24, 9], [23, 7], [22, 5], [24, 1])],
	['HI', 'west', polygon([21, 13], [21, 15], [23, 18], [24, 18], [24, 16], [22, 13])],
]

const US_REGION_LIST: { id: string; label: string; color: string; shape: Record<string, unknown> }[] = [
	{ id: 'west', label: 'West', color: '#BCEEE0FF', shape: rect(20, 20, 51, 58) },
	{ id: 'midwest', label: 'Midwest', color: '#F3E889FF', shape: rect(20, 20, 60, 67) },
	{ id: 'south', label: 'South', color: '#F2A391FF', shape: rect(22, 22, 51, 58) },
	{ id: 'northeast', label: 'Northeast', color: '#B994D1FF', shape: rect(22, 22, 60, 67) },
]

const usState = {
	label: 'United States by state',
	description: 'The fifty states on a grid of meridians and parallels: most of their borders are, so most states are rectangles. The Northeast is drawn wider than it is, Alaska and Hawaii as insets.',
	subject: { area: 'us', unit: 'state', variant: 'outline' },
	grid: { rowStart: 1, rowEnd: 24, colStart: 1, colEnd: 68, cellAspectRatio: { width: 0.8, height: 1 } },
	view: { mapWidthMax: 900, backgroundColor: '#eaf5ff', groupGreyedIdList: [], labelSize: 0.75 },
	compList: [
		...US_REGION_LIST.map((region) => ({ id: `group-${region.id}`, kind: 'group', label: region.label, shape: region.shape, childIdList: US_STATE_LIST.filter(([, regionId]) => regionId === region.id).map(([code]) => code.toLowerCase()), color: region.color })),
		...US_STATE_LIST.map(([code, , shape, labelAt]) => ({ id: code.toLowerCase(), kind: 'block', label: code, shape, ...(labelAt ? { labelAt } : {}) })),
	],
}

// ---------- the maps the package had, said what they are maps of ----------

// ---------- seats: maps drawn by transforms (doc/map-block-tree.md#two-seat-maps) ----------
//
// A seat map is one seat and what is done to it: an array makes the bench, an array of the bench
// the rows, an array of the car the train. Written here are the few components of each map; the
// seats are drawn by the map itself (MapBlockResolve.ts), every one a block that is selected.

const arrayOf = (id: string, label: string, source: string, count: number, step: [number, number], counter?: Record<string, unknown>, turn?: { turn: number; center: [number, number] }) => (
	{ id, kind: 'transform', type: 'array', label, bind: { source }, count, step, ...(turn ?? {}), ...(counter ? { counter } : {}) }
)

// a car of an express train, two seats and three across an aisle, thirteen rows, drawn twice.
// a seat is 2 x 2 cells; a row takes 3 columns (a seat and the room for the knees)
const seatTrain = {
	label: 'Train car seats (2+3)',
	description: 'Two cars of an express train, 65 seats each, from two seats: a bench is an array of a seat, the rows an array of a row, the second car an array of the first. Each seat is a block, named by the counters of the arrays that drew it.',
	subject: { area: 'train/car', unit: 'seat', variant: '2+3' },
	grid: { rowStart: 1, rowEnd: 32, colStart: 1, colEnd: 47, cellAspectRatio: { width: 1, height: 1 } },
	view: { mapWidthMax: 980, backgroundColor: '#f4f6f8', groupGreyedIdList: ['fixture'], labelSize: 0.46 },
	styleList: [
		{ id: 'seat', label: '', fill: '#C5DBF2', border: '#3F6FA3', borderWidth: 0.07, radius: 0.32 },
		{ id: 'fixture', label: '', fill: '#D3D9E0', border: '#6B7785', borderWidth: 0.06, radius: 0.14, textColor: '#2F3A46' },
		{ id: 'sign', label: '', fill: '#27323F', border: '#27323F', radius: 0.2, textColor: '#FFFFFF', textSize: 0.62 },
	],
	compList: [
		{ id: 'car', kind: 'group', label: 'Car', childIdList: ['seats', 'fixture'] },
		{ id: 'seats', kind: 'group', label: 'Seats', childIdList: ['row', 'rows'] },
		{ id: 'row', kind: 'group', label: 'Row', childIdList: ['seat-a', 'bench-abc', 'seat-d', 'bench-de'] },
		{ id: 'seat-a', kind: 'block', label: '{car}-{row}{seat}', shape: rect(3, 4, 6, 7), styleId: 'seat' },
		arrayOf('bench-abc', 'Bench A B C', 'seat-a', 3, [2, 0], { name: 'seat', start: 'A' }),
		{ id: 'seat-d', kind: 'block', label: '{car}-{row}{seat}', shape: rect(11, 12, 6, 7), styleId: 'seat' },
		arrayOf('bench-de', 'Bench D E', 'seat-d', 2, [2, 0], { name: 'seat', start: 'D' }),
		arrayOf('rows', 'Rows 1 to 13', 'row', 13, [0, 3], { name: 'row', start: 1 }),
		{ id: 'fixture', kind: 'group', label: 'Fixtures', childIdList: ['sign', 'door-1', 'door-2', 'toilet', 'luggage'] },
		{ id: 'sign', kind: 'block', label: 'Car {car}', shape: rect(9, 10, 2, 4), styleId: 'sign' },
		{ id: 'door-1', kind: 'block', label: 'Door', shape: rect(3, 6, 2, 4), styleId: 'fixture' },
		{ id: 'door-2', kind: 'block', label: 'Door', shape: rect(11, 14, 2, 4), styleId: 'fixture' },
		{ id: 'toilet', kind: 'block', label: 'WC', shape: rect(3, 7, 45, 46), styleId: 'fixture' },
		{ id: 'luggage', kind: 'block', label: 'Luggage', shape: rect(10, 14, 45, 46), styleId: 'fixture', labelDirection: 'vertical' },
		arrayOf('cars', 'Cars 5 and 6', 'car', 2, [16, 0], { name: 'car', start: 5 }),
	],
}

// a theatre whose rows face the stage: every seat turned about one point behind the stage. a tier
// is a seat, an array of it away from the stage (the rows of one column), a turn of that column to
// the left edge of the tier, and an array turning it step by step to the right edge
const THEATRE_FOCUS: [number, number] = [-5, 28]
const theatreTier = (id: string, label: string, styleId: string, rowStart: number, rowList: string[], angle: number, turn: number, count: number) => [
	{ id, kind: 'group', label, childIdList: [`${id}-seat`, `${id}-rows`, `${id}-edge`, `${id}-fan`] },
	{ id: `${id}-seat`, kind: 'block', label: '{row}{no}', shape: rect(rowStart, rowStart + 1, 27, 28), styleId },
	arrayOf(`${id}-rows`, `Rows ${rowList[0]} to ${rowList[rowList.length - 1]}`, `${id}-seat`, rowList.length, [3, 0], { name: 'row', list: rowList }),
	{ id: `${id}-edge`, kind: 'transform', type: 'rotate', label: 'To the left edge', bind: { source: `${id}-rows` }, angle, center: THEATRE_FOCUS, isSourceKept: false },
	arrayOf(`${id}-fan`, `Seats 1 to ${count}`, `${id}-edge`, count, [0, 0], { name: 'no', start: 1 }, { turn, center: THEATRE_FOCUS }),
]
const seatTheatre = {
	label: 'Theatre seats (fan)',
	description: 'A theatre of 149 seats and six boxes from three seats and a box: each tier is a seat arrayed into a column of rows, the column turned to the left edge and arrayed about a point behind the stage; the boxes of one side are mirrored to the other.',
	subject: { area: 'theatre', unit: 'seat', variant: 'fan' },
	grid: { rowStart: 1, rowEnd: 54, colStart: 1, colEnd: 55, cellAspectRatio: { width: 1, height: 1 } },
	view: { mapWidthMax: 980, backgroundColor: '#f7f4ef', groupGreyedIdList: ['house'], labelSize: 0.56, isLegendShown: true },
	// a seat turned is a polygon, which has no round corners: the seats have none, so that the
	// column that is not turned looks as the others do
	styleList: [
		{ id: 'front', label: 'Front stalls', fill: '#F2B9AA', border: '#A5432C', borderWidth: 0.07 },
		{ id: 'rear', label: 'Rear stalls', fill: '#F3D49E', border: '#9C6B1F', borderWidth: 0.07 },
		{ id: 'circle', label: 'Circle', fill: '#BDDBC3', border: '#3E7A4C', borderWidth: 0.07 },
		{ id: 'box', label: 'Boxes', fill: '#D2C7EE', border: '#5A4599', borderWidth: 0.08, radius: 0.3 },
		{ id: 'stage', label: '', fill: '#3A404C', border: '#3A404C', textColor: '#FFFFFF', textSize: 1.1 },
	],
	compList: [
		{ id: 'house', kind: 'group', label: 'House', childIdList: ['stage'] },
		{ id: 'stage', kind: 'block', label: 'Stage', shape: polygon([2, 15], [2, 41], [9, 41], [12, 37], [12, 19], [9, 15]), styleId: 'stage' },
		...theatreTier('front', 'Front stalls', 'front', 16, ['A', 'B', 'C', 'D'], 26, -6.5, 9),
		...theatreTier('rear', 'Rear stalls', 'rear', 30, ['E', 'F', 'G', 'H'], 26, -4, 14),
		...theatreTier('circle', 'Circle', 'circle', 45, ['J', 'K', 'L'], 25.2, -2.8, 19),
		{ id: 'boxes', kind: 'group', label: 'Boxes', childIdList: ['box', 'box-down', 'box-mirror'] },
		{ id: 'box', kind: 'block', label: 'Box {side}{n}', shape: rect(14, 16, 5, 8), styleId: 'box' },
		arrayOf('box-down', 'Boxes 1 to 3', 'box', 3, [4, 0], { name: 'n', start: 1 }),
		{ id: 'box-mirror', kind: 'transform', type: 'mirror', label: 'The other side', bind: { source: 'box-down' }, axis: 'vertical', at: 28, isSourceKept: true, counter: { name: 'side', list: ['L', 'R'] } },
	],
}

// what a map of the reference implementation is a map of, added to it as it is: its shapes stay
const SUBJECT_PATCH_LIST: { object: string; key: string; patch: Record<string, unknown> }[] = [
	{ object: OBJECT_JAPAN, key: 'jp-prefecture', patch: { description: 'Blocks one or two squares long following the outline of the country, on a grid of half squares (Shikoku half a square to the west and half a square up): the tile map the selector of Japanese areas opens with.', subject: { area: 'jp', unit: 'prefecture', variant: 'tile' } } },
	{ object: OBJECT_JAPAN, key: 'jp-prefecture-wide', patch: { description: 'The same prefectures on a wider grid, with more sea between the islands.', subject: { area: 'jp', unit: 'prefecture', variant: 'wide' } } },
]

const SEED_LIST: MapSeed[] = [
	{ object: OBJECT_JAPAN, key: 'jp-prefecture-square', name: '日本都道府県タイルマップ（正方形）', data: jpPrefectureSquare },
	{ object: OBJECT_JAPAN, key: 'jp-region', name: '日本地方区分マップ', data: jpRegion },
	{ object: OBJECT_JAPAN, key: 'jp-kanto', name: '関東地方マップ', data: jpKanto },
	{ object: OBJECT_JAPAN, key: 'jp-tokyo-ward', name: '東京23区タイルマップ', data: jpTokyoWard },
	{ object: OBJECT_EXAMPLE, key: 'cn-transit', name: '240時間トランジットビザ免除で行ける地域', data: cnTransit },
	{ object: OBJECT_EXAMPLE, key: 'us-state', name: 'United States by state', data: usState },
	{ object: OBJECT_EXAMPLE, key: 'jp-travel', name: '旅の記録（都道府県）', data: jpTravel },
	{ object: OBJECT_EXAMPLE, key: 'seat-train', name: 'Train car seats (2+3)', data: seatTrain },
	{ object: OBJECT_EXAMPLE, key: 'seat-theatre', name: 'Theatre seats (fan)', data: seatTheatre },
	// a map of lines (tokyo_rail.ts): every railway a line, every station a named key point of it
	{ object: OBJECT_EXAMPLE, key: 'tokyo-rail', name: '東京の鉄道路線図', data: tokyoRailBuild().data },
]

// The drawings (MapBlockDrawing.ts): how the objects of a map are drawn, assets of their own, of
// kind "drawing". A map names none of them: the document or the portal showing a map says which
// drawing it is shown with (param.drawing, drawingByMap).
const DRAWING_SEED_LIST: { object: string; key: string; name: string; data: Record<string, unknown> }[] = tokyoRailDrawingList.map((drawing) => ({ object: OBJECT_EXAMPLE, ...drawing }))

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

async function seedWrite(server: string, keyList: string[] = []) {
	const assetByKeyByObject = new Map<string, Map<string, { key: string; itemId: string; kind: string }>>()
	const assetByKeyGet = async (objectRef: string) => {
		if (!assetByKeyByObject.has(objectRef)) assetByKeyByObject.set(objectRef, await assetByKeyRead(server, objectRef))
		return assetByKeyByObject.get(objectRef)!
	}
	// --only: the maps named, and nothing else of what the script holds
	const isWanted = (key: string) => keyList.length === 0 || keyList.includes(key)
	for (const seed of SEED_LIST.filter((one) => isWanted(one.key))) {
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
	for (const seed of DRAWING_SEED_LIST.filter((one) => isWanted(one.key))) {
		const text = mapBlockDrawingTextBuild(mapBlockDrawingNormalize(seed.data))
		const asset = (await assetByKeyGet(seed.object)).get(seed.key)
		if (!asset) {
			await apiCall(server, 'object/create', {
				memberOf: { ref: seed.object, key: seed.key, data: { kind: 'drawing', name: seed.name, pathList: [`/example/drawing/${seed.key}`], partition: 'example' } },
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
	for (const one of SUBJECT_PATCH_LIST.filter((patch) => isWanted(patch.key))) {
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
	await seedWrite(argGet('--server').replace(/\/$/, ''), argGet('--only').split(',').map((key) => key.trim()).filter(Boolean))
} else {
	for (const seed of SEED_LIST) console.log(`${seed.key}: ${seedTextBuild(seed).length} characters`)
	for (const seed of DRAWING_SEED_LIST) console.log(`${seed.key} (drawing): ${mapBlockDrawingTextBuild(mapBlockDrawingNormalize(seed.data)).length} characters`)
	console.log('nothing written: --server <the address of the doc page> writes the maps, --print <key> prints one')
}
