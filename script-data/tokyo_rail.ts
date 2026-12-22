// The railways of central Tokyo as a map of lines (doc/map-block-line.md#the-railways-of-tokyo):
// the thirteen subway lines whole (Tokyo Metro, Toei), and the JR and private lines inside the area
// they cover, cut at its edge. The map is geometry and names only: every railway is a line, every
// station a named key point of it, on a point of the grid; what a line looks like is said by the
// drawings at the end of this file, which the demonstration gives the map.
//
// Written here is what a schematic map is made of, not its coordinates one by one:
//
//   AT          where a station lies, [col, row], for the stations that fix the shape: where lines
//               meet, where a line ends or turns. A station two lines stop at lies here once.
//   LINE_LIST   each line as its stations in order. A station AT does not name is put between its
//               neighbours that are named, evenly, on a point of the grid.
//
// Between two fixed points a line runs along the grid or across it at 45 degrees: straight first,
// then across (">" before a name: across first). In a list of stations:
//
//   '渋谷'      a station           '~原宿'    the line passes the point of that station without stopping
//   '@38,31'    a point it turns at  '>'        the run to the next fixed point goes across first
//
// Names are those the operator of the line uses (市ケ谷 on Tokyo Metro and JR, 市ヶ谷 on Toei);
// SAME says which of them are one place.
//
//   npx tsx script-data/tokyo_rail.ts            checks the map and says what it holds
//   npx tsx script-data/tokyo_rail.ts --shared   also lists the runs two lines share (to be read once)
import { fileURLToPath } from 'node:url'

type Point = [number, number]

// [col, row]
const AT: Record<string, Point> = {
	// the Yamanote line, clockwise from Tokyo
	東京: [70, 40], 神田: [70, 36], 秋葉原: [70, 32], 御徒町: [70, 28], 上野: [70, 25], 鶯谷: [68, 23], 日暮里: [66, 21], 西日暮里: [64, 19],
	田端: [62, 17], 駒込: [57, 17], 巣鴨: [52, 17], 大塚: [47, 17], 池袋: [42, 20], 目白: [39, 23], 高田馬場: [38, 25], 新大久保: [38, 29],
	新宿: [38, 33], 代々木: [38, 38], 原宿: [38, 42], 渋谷: [38, 46], 恵比寿: [41, 49], 目黒: [44, 52], 五反田: [47, 55], 大崎: [50, 58],
	品川: [58, 58], 高輪ゲートウェイ: [61, 57], 田町: [64, 54], 浜松町: [67, 51], 新橋: [70, 48], 有楽町: [70, 44],
	// the Chuo and Sobu lines
	御茶ノ水: [65, 32], 水道橋: [61, 32], 飯田橋: [57, 32], 市ケ谷: [54, 35], 四ツ谷: [51, 38], 信濃町: [47, 38], 千駄ケ谷: [43, 38],
	大久保: [36, 29], 東中野: [31, 29], 中野: [28, 29], 高円寺: [25, 29], 阿佐ケ谷: [22, 29], 荻窪: [19, 29],
	浅草橋: [76, 32], 両国: [80, 32], 錦糸町: [86, 32], 本八幡: [98, 32], 西船橋: [102, 32],
	// the north: Keihin-Tohoku, Saikyo, Joban
	王子: [58, 11], 赤羽: [55, 5], 板橋: [45, 13], 南千住: [76, 19], 北千住: [78, 15], 大井町: [57, 63], 大森: [57, 67],
	// Shinjuku and the west
	新宿三丁目: [42, 33], 新宿御苑前: [45, 33], 四谷三丁目: [49, 36], 西新宿: [36, 34], 中野坂上: [33, 34], 新高円寺: [24, 34], 方南町: [30, 40],
	都庁前: [35, 32], 新宿西口: [37, 31], 東新宿: [42, 30], 西新宿五丁目: [34, 36], 曙橋: [50, 35], 西武新宿: [39, 30],
	中井: [30, 26], 練馬: [27, 22], 光が丘: [21, 16], 落合: [33, 27], 早稲田: [44, 27], 神楽坂: [51, 29], 沼袋: [24, 26],
	小竹向原: [33, 18], 和光市: [16, 7],
	// inside the loop
	赤坂見附: [53, 42], 永田町: [54, 41], 国会議事堂前: [57, 43], 溜池山王: [57, 44], 霞ケ関: [61, 45], 日比谷: [65, 45], 桜田門: [61, 43],
	'二重橋前〈丸の内〉': [65, 41], 大手町: [67, 38], 竹橋: [63, 38], 九段下: [59, 36], 神保町: [62, 36], 小川町: [66, 35], 淡路町: [67, 35], 新御茶ノ水: [66, 34],
	湯島: [66, 30], 後楽園: [58, 30], 春日: [59, 29], 本郷三丁目: [63, 29], 麹町: [54, 38],
	表参道: [43, 44], 青山一丁目: [48, 42], '明治神宮前〈原宿〉': [40, 43], 北参道: [42, 40], 国立競技場: [44, 39], 乃木坂: [47, 44], 赤坂: [52, 44],
	代々木公園: [35, 43], 代々木上原: [30, 43], 下北沢: [28, 45],
	六本木: [51, 50], 神谷町: [56, 50], 虎ノ門ヒルズ: [60, 48], 虎ノ門: [63, 48], 麻布十番: [57, 52], 赤羽橋: [61, 52], 大門: [66, 50],
	白金高輪: [52, 54], 三田: [63, 53], 内幸町: [64, 47], 御成門: [64, 49], 芝公園: [64, 51], 泉岳寺: [60, 56],
	// Ginza, Nihombashi and the east
	銀座: [73, 45], 銀座一丁目: [74, 43], 東銀座: [76, 46], 京橋: [73, 42], 日本橋: [73, 39], 三越前: [73, 36], 茅場町: [76, 40], 八丁堀: [79, 42],
	築地: [78, 45], 人形町: [77, 36], 水天宮前: [78, 38], 小伝馬町: [73, 35], 岩本町: [71, 34], 馬喰横山: [76, 34], 東日本橋: [77, 34],
	末広町: [69, 30], 上野広小路: [69, 28], 仲御徒町: [71, 28], 上野御徒町: [70, 29], 新御徒町: [74, 29], 蔵前: [77, 29], 田原町: [76, 26], 浅草: [79, 26], '浅草@TX': [77, 25],
	'押上〈スカイツリー前〉': [86, 27], 森下: [82, 36], 清澄白河: [82, 39], 住吉: [86, 36], 門前仲町: [83, 44], 月島: [82, 47], 豊洲: [84, 50], 新木場: [89, 54],
	汐留: [72, 49], 築地市場: [77, 48],
	// the north-east
	京成上野: [69, 25], 町屋: [71, 16], とうきょうスカイツリー: [84, 25], 曳舟: [86, 23], 青砥: [88, 14], 京成高砂: [91, 14],
	綾瀬: [82, 13], 北綾瀬: [84, 11], 六町: [80, 9],
	// the north and the north-west
	新板橋: [47, 12], 志村坂上: [41, 6], 西高島平: [28, 3], 赤羽岩淵: [60, 4],
	// the south and the bay
	中目黒: [36, 51], 代官山: [38, 48], 学芸大学: [34, 55], 駒沢大学: [29, 49], 西小山: [41, 58], 西馬込: [43, 63],
	青物横丁: [61, 64], 立会川: [61, 68], 芝浦ふ頭: [73, 56], お台場海浜公園: [76, 58], 台場: [78, 58], テレコムセンター: [80, 62], 青海: [82, 62],
	東京ビッグサイト: [84, 61], 有明: [85, 59], 東雲: [87, 56], 国際展示場: [84, 58], 東京テレポート: [81, 61], 天王洲アイル: [72, 63], 品川シーサイド: [65, 63],
	流通センター: [72, 69], 舞浜: [97, 54],
}

// one place written two ways (by two operators), or a name a line has of its own for a station
// it shares: the name on the left lies where the one on the right does
const SAME: Record<string, string> = {
	'市ヶ谷': '市ケ谷',
	押上: '押上〈スカイツリー前〉',
	モノレール浜松町: '浜松町',
}

type LineSeed = { id: string; label: string; operator: 'metro' | 'toei' | 'jr' | 'private'; color: string; isClosed?: boolean; stationList: string[] }

// in the order they are drawn beside one another where they run together: within a bundle the
// lines that stop lie together, a line that only passes at its edge
const LINE_LIST: LineSeed[] = [
	// ---------- JR East ----------
	{ id: 'jr-saikyo', label: '埼京線', operator: 'jr', color: '#00AC9A', stationList: ['赤羽', '十条', '板橋', '池袋', '~目白', '~高田馬場', '~新大久保', '新宿', '~代々木', '~原宿', '渋谷', '恵比寿', '~目黒', '~五反田', '大崎'] },
	{ id: 'jr-yamanote', label: '山手線', operator: 'jr', color: '#9ACD32', isClosed: true, stationList: ['東京', '神田', '秋葉原', '御徒町', '上野', '鶯谷', '日暮里', '西日暮里', '田端', '駒込', '巣鴨', '大塚', '池袋', '目白', '高田馬場', '新大久保', '新宿', '代々木', '原宿', '渋谷', '恵比寿', '目黒', '五反田', '大崎', '品川', '高輪ゲートウェイ', '田町', '浜松町', '新橋', '有楽町'] },
	{ id: 'jr-keihin-tohoku', label: '京浜東北線', operator: 'jr', color: '#00B2E5', stationList: ['赤羽', '東十条', '王子', '上中里', '田端', '西日暮里', '日暮里', '鶯谷', '上野', '御徒町', '秋葉原', '神田', '東京', '有楽町', '新橋', '浜松町', '田町', '高輪ゲートウェイ', '>', '品川', '大井町', '大森'] },
	{ id: 'jr-joban', label: '常磐線', operator: 'jr', color: '#00B261', stationList: ['上野', '~鶯谷', '日暮里', '>', '三河島', '南千住', '北千住'] },
	{ id: 'jr-chuo-sobu', label: '中央・総武線（各駅停車）', operator: 'jr', color: '#FFD400', stationList: ['荻窪', '阿佐ケ谷', '高円寺', '中野', '東中野', '大久保', '@38,31', '新宿', '代々木', '千駄ケ谷', '信濃町', '四ツ谷', '市ケ谷', '飯田橋', '水道橋', '御茶ノ水', '秋葉原', '浅草橋', '両国', '錦糸町', '亀戸', '平井', '新小岩', '小岩', '市川', '本八幡', '下総中山', '西船橋'] },
	{ id: 'jr-chuo', label: '中央線（快速）', operator: 'jr', color: '#F15A22', stationList: ['東京', '神田', '>', '御茶ノ水', '~水道橋', '~飯田橋', '~市ケ谷', '四ツ谷', '~信濃町', '~千駄ケ谷', '~代々木', '新宿', '@38,31', '~大久保', '~東中野', '中野', '高円寺', '阿佐ケ谷', '荻窪'] },
	{ id: 'jr-keiyo', label: '京葉線', operator: 'jr', color: '#C9252F', stationList: ['東京', '@71,41', '@78,41', '八丁堀', '>', '越中島', '潮見', '新木場', '葛西臨海公園', '舞浜'] },
	// ---------- Tokyo Metro ----------
	{ id: 'metro-ginza', label: '銀座線', operator: 'metro', color: '#FF9500', stationList: ['渋谷', '表参道', '>', '外苑前', '青山一丁目', '赤坂見附', '溜池山王', '>', '@61,48', '虎ノ門', '新橋', '銀座', '京橋', '日本橋', '三越前', '神田', '@69,35', '末広町', '上野広小路', '上野', '稲荷町', '田原町', '浅草'] },
	{ id: 'metro-marunouchi', label: '丸ノ内線', operator: 'metro', color: '#F62E36', stationList: ['荻窪', '南阿佐ケ谷', '新高円寺', '東高円寺', '新中野', '中野坂上', '西新宿', '新宿', '新宿三丁目', '新宿御苑前', '四谷三丁目', '四ツ谷', '赤坂見附', '国会議事堂前', '霞ケ関', '銀座', '>', '東京', '大手町', '淡路町', '御茶ノ水', '本郷三丁目', '後楽園', '>', '茗荷谷', '新大塚', '池袋'] },
	{ id: 'metro-marunouchi-branch', label: '丸ノ内線（方南町支線）', operator: 'metro', color: '#F62E36', stationList: ['中野坂上', '>', '中野新橋', '中野富士見町', '方南町'] },
	{ id: 'metro-hibiya', label: '日比谷線', operator: 'metro', color: '#B5B5AC', stationList: ['中目黒', '恵比寿', '広尾', '六本木', '神谷町', '虎ノ門ヒルズ', '>', '霞ケ関', '日比谷', '銀座', '東銀座', '>', '築地', '八丁堀', '>', '茅場町', '人形町', '>', '小伝馬町', '>', '秋葉原', '>', '仲御徒町', '上野', '入谷', '三ノ輪', '南千住', '北千住'] },
	{ id: 'metro-tozai', label: '東西線', operator: 'metro', color: '#009BBF', stationList: ['中野', '@30,27', '落合', '高田馬場', '早稲田', '神楽坂', '飯田橋', '九段下', '>', '竹橋', '大手町', '日本橋', '茅場町', '>', '門前仲町', '木場', '東陽町', '南砂町', '西葛西', '葛西', '浦安', '南行徳', '行徳', '妙典', '原木中山', '西船橋'] },
	{ id: 'metro-chiyoda', label: '千代田線', operator: 'metro', color: '#00BB85', stationList: ['代々木上原', '代々木公園', '明治神宮前〈原宿〉', '表参道', '乃木坂', '赤坂', '国会議事堂前', '霞ケ関', '日比谷', '二重橋前〈丸の内〉', '大手町', '新御茶ノ水', '湯島', '>', '根津', '千駄木', '西日暮里', '町屋', '北千住', '綾瀬', '北綾瀬'] },
	{ id: 'metro-yurakucho', label: '有楽町線', operator: 'metro', color: '#C1A470', stationList: ['和光市', '>', '地下鉄成増', '地下鉄赤塚', '平和台', '氷川台', '小竹向原', '>', '千川', '要町', '池袋', '東池袋', '護国寺', '江戸川橋', '飯田橋', '市ケ谷', '麹町', '永田町', '桜田門', '有楽町', '銀座一丁目', '>', '新富町', '月島', '豊洲', '辰巳', '新木場'] },
	{ id: 'metro-fukutoshin', label: '副都心線', operator: 'metro', color: '#9C5E31', stationList: ['和光市', '>', '地下鉄成増', '地下鉄赤塚', '平和台', '氷川台', '小竹向原', '>', '千川', '要町', '池袋', '雑司が谷', '西早稲田', '東新宿', '新宿三丁目', '北参道', '明治神宮前〈原宿〉', '渋谷'] },
	{ id: 'metro-hanzomon', label: '半蔵門線', operator: 'metro', color: '#8F76D6', stationList: ['渋谷', '表参道', '>', '青山一丁目', '永田町', '半蔵門', '九段下', '神保町', '大手町', '三越前', '水天宮前', '清澄白河', '住吉', '錦糸町', '押上〈スカイツリー前〉'] },
	{ id: 'metro-namboku', label: '南北線', operator: 'metro', color: '#00AC9B', stationList: ['目黒', '白金台', '白金高輪', '麻布十番', '六本木一丁目', '溜池山王', '永田町', '四ツ谷', '市ケ谷', '飯田橋', '後楽園', '東大前', '本駒込', '駒込', '西ケ原', '王子', '>', '王子神谷', '志茂', '赤羽岩淵'] },
	// ---------- Toei ----------
	{ id: 'toei-asakusa', label: '都営浅草線', operator: 'toei', color: '#E85298', stationList: ['西馬込', '>', '馬込', '中延', '戸越', '五反田', '>', '高輪台', '泉岳寺', '三田', '大門', '新橋', '東銀座', '宝町', '日本橋', '人形町', '東日本橋', '浅草橋', '蔵前', '浅草', '本所吾妻橋', '押上'] },
	{ id: 'toei-mita', label: '都営三田線', operator: 'toei', color: '#0079C2', stationList: ['目黒', '白金台', '白金高輪', '三田', '芝公園', '御成門', '内幸町', '>', '日比谷', '~二重橋前〈丸の内〉', '大手町', '>', '神保町', '水道橋', '春日', '白山', '千石', '巣鴨', '西巣鴨', '新板橋', '板橋区役所前', '板橋本町', '本蓮沼', '志村坂上', '志村三丁目', '蓮根', '西台', '高島平', '新高島平', '西高島平'] },
	{ id: 'toei-shinjuku', label: '都営新宿線', operator: 'toei', color: '#6CBB5A', stationList: ['新宿', '新宿三丁目', '>', '曙橋', '市ヶ谷', '九段下', '神保町', '小川町', '@70,35', '岩本町', '馬喰横山', '浜町', '森下', '菊川', '住吉', '西大島', '大島', '東大島', '船堀', '一之江', '瑞江', '篠崎', '本八幡'] },
	{ id: 'toei-oedo', label: '都営大江戸線', operator: 'toei', color: '#B6007A', stationList: ['光が丘', '練馬春日町', '豊島園', '練馬', '新江古田', '落合南長崎', '中井', '>', '東中野', '>', '中野坂上', '>', '西新宿五丁目', '>', '都庁前', '新宿西口', '東新宿', '若松河田', '牛込柳町', '牛込神楽坂', '飯田橋', '>', '春日', '本郷三丁目', '上野御徒町', '新御徒町', '蔵前', '両国', '>', '森下', '清澄白河', '門前仲町', '>', '月島', '>', '勝どき', '築地市場', '>', '汐留', '>', '大門', '@63,50', '赤羽橋', '麻布十番', '>', '六本木', '>', '青山一丁目', '>', '国立競技場', '代々木', '新宿', '都庁前'] },
	// ---------- private railways and others, as far as the edge of the map ----------
	{ id: 'tokyu-toyoko', label: '東急東横線', operator: 'private', color: '#DA0442', stationList: ['渋谷', '代官山', '中目黒', '祐天寺', '学芸大学'] },
	{ id: 'tokyu-denentoshi', label: '東急田園都市線', operator: 'private', color: '#20A288', stationList: ['渋谷', '>', '池尻大橋', '三軒茶屋', '駒沢大学'] },
	{ id: 'tokyu-meguro', label: '東急目黒線', operator: 'private', color: '#009CD2', stationList: ['目黒', '不動前', '武蔵小山', '西小山'] },
	{ id: 'odakyu', label: '小田急小田原線', operator: 'private', color: '#2288CC', stationList: ['新宿', '>', '南新宿', '参宮橋', '代々木八幡', '代々木上原', '東北沢', '下北沢'] },
	{ id: 'keio-inokashira', label: '京王井の頭線', operator: 'private', color: '#000088', stationList: ['渋谷', '神泉', '駒場東大前', '池ノ上', '下北沢'] },
	{ id: 'seibu-ikebukuro', label: '西武池袋線', operator: 'private', color: '#F08300', stationList: ['池袋', '@40,22', '椎名町', '東長崎', '江古田', '桜台', '練馬'] },
	{ id: 'seibu-shinjuku', label: '西武新宿線', operator: 'private', color: '#0099CC', stationList: ['西武新宿', '高田馬場', '下落合', '中井', '新井薬師前', '沼袋'] },
	{ id: 'tobu-tojo', label: '東武東上線', operator: 'private', color: '#004098', stationList: ['池袋', '>', '北池袋', '下板橋', '大山', '中板橋', 'ときわ台', '上板橋', '東武練馬', '下赤塚', '成増', '和光市'] },
	{ id: 'tobu-skytree', label: '東武スカイツリーライン', operator: 'private', color: '#0F6CC3', stationList: ['浅草', '>', 'とうきょうスカイツリー', '曳舟', '東向島', '鐘ヶ淵', '堀切', '牛田', '北千住'] },
	{ id: 'keisei-main', label: '京成本線', operator: 'private', color: '#1A3B9D', stationList: ['京成上野', '@66,22', '日暮里', '新三河島', '町屋', '千住大橋', '京成関屋', '堀切菖蒲園', 'お花茶屋', '青砥', '京成高砂'] },
	{ id: 'keisei-oshiage', label: '京成押上線', operator: 'private', color: '#1A3B9D', stationList: ['押上', '>', '京成曳舟', '八広', '四ツ木', '京成立石', '青砥'] },
	{ id: 'keikyu', label: '京急本線', operator: 'private', color: '#E5171F', stationList: ['泉岳寺', '品川', '>', '北品川', '新馬場', '青物横丁', '鮫洲', '立会川'] },
	{ id: 'tx', label: 'つくばエクスプレス', operator: 'private', color: '#2E3192', stationList: ['秋葉原', '>', '新御徒町', '>', '浅草@TX', '南千住', '北千住', '>', '青井', '六町'] },
	{ id: 'yurikamome', label: 'ゆりかもめ', operator: 'private', color: '#1662B8', stationList: ['新橋', '汐留', '竹芝', '日の出', '芝浦ふ頭', 'お台場海浜公園', '台場', '東京国際クルーズターミナル', 'テレコムセンター', '青海', '東京ビッグサイト', '有明', '有明テニスの森', '市場前', '新豊洲', '豊洲'] },
	{ id: 'rinkai', label: 'りんかい線', operator: 'private', color: '#00418E', stationList: ['新木場', '東雲', '国際展示場', '東京テレポート', '天王洲アイル', '品川シーサイド', '大井町', '大崎'] },
	{ id: 'monorail', label: '東京モノレール', operator: 'private', color: '#00A0DE', stationList: ['モノレール浜松町', '天王洲アイル', '大井競馬場前', '流通センター'] },
]

// ---------- from the lists to key points ----------

const nameOfKey = (key: string) => key.split('@')[0]
const atOf = (name: string): Point | null => AT[name] ?? AT[SAME[name] ?? ''] ?? null
const pointKey = ([x, y]: Point) => `${x},${y}`

// the steps from one fixed point to the next, one point of the grid each: along the grid for the
// difference of the two distances, across it for the smaller one
function runStepListGet(from: Point, to: Point, isAcrossFirst: boolean): Point[] {
	const dx = to[0] - from[0]
	const dy = to[1] - from[1]
	const across = Math.min(Math.abs(dx), Math.abs(dy))
	const along = Math.max(Math.abs(dx), Math.abs(dy)) - across
	const acrossStep: Point = [Math.sign(dx), Math.sign(dy)]
	const alongStep: Point = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]
	const stepOrder = isAcrossFirst ? [...Array(across).fill(acrossStep), ...Array(along).fill(alongStep)] : [...Array(along).fill(alongStep), ...Array(across).fill(acrossStep)]
	const stepList: Point[] = []
	let point = from
	for (const [stepX, stepY] of stepOrder) {
		point = [point[0] + stepX, point[1] + stepY]
		stepList.push(point)
	}
	return stepList
}

type KeyPoint = { at: Point; name: string }

// the key points of a line: its fixed points, the points it turns at, and the stations between
// two fixed points put evenly on the points of the run between them
function lineKeyPointListBuild(line: LineSeed, problemList: string[]): KeyPoint[] {
	type Item = { at: Point; name: string }
	const keyPointList: KeyPoint[] = []
	let fixedLast: Item | null = null
	let betweenList: string[] = []
	let isAcrossFirst = false
	const runPut = (fixed: Item) => {
		if (!fixedLast) {
			if (betweenList.length > 0) problemList.push(`${line.label}: ${betweenList.join(', ')} come before any station that is placed`)
			keyPointList.push({ at: fixed.at, name: fixed.name })
		} else {
			const stepList = runStepListGet(fixedLast.at, fixed.at, isAcrossFirst)
			const stationCount = betweenList.length
			if (stepList.length === 0) problemList.push(`${line.label}: ${fixedLast.name || pointKey(fixedLast.at)} and ${fixed.name || pointKey(fixed.at)} lie on the same point`)
			if (stepList.length < stationCount + 1) problemList.push(`${line.label}: no room for ${betweenList.join(', ')} between ${fixedLast.name || pointKey(fixedLast.at)} and ${fixed.name || pointKey(fixed.at)} (${stepList.length} steps)`)
			// the stations between, evenly along the steps, never two on one point
			const indexList: number[] = []
			betweenList.forEach((_name, index) => {
				const indexEven = Math.round((stepList.length * (index + 1)) / (stationCount + 1)) - 1
				indexList.push(Math.max(indexEven, (indexList[indexList.length - 1] ?? -1) + 1))
			})
			// where the run turns (from along to across, or back), when no station lies there
			const turnIndex = stepList.findIndex((point, index) => {
				const before = index === 0 ? fixedLast!.at : stepList[index - 1]
				const after = stepList[index + 1]
				return after !== undefined && (point[0] - before[0] !== after[0] - point[0] || point[1] - before[1] !== after[1] - point[1])
			})
			stepList.forEach((point, index) => {
				const stationIndex = indexList.indexOf(index)
				if (index === stepList.length - 1) keyPointList.push({ at: point, name: fixed.name })
				else if (stationIndex >= 0) keyPointList.push({ at: point, name: betweenList[stationIndex] })
				else if (index === turnIndex) keyPointList.push({ at: point, name: '' })
			})
		}
		fixedLast = fixed
		betweenList = []
		isAcrossFirst = false
	}
	for (const token of line.stationList) {
		if (token === '>') {
			isAcrossFirst = true
			continue
		}
		if (token.startsWith('@')) {
			const [x, y] = token.slice(1).split(',').map(Number)
			runPut({ at: [x, y], name: '' })
			continue
		}
		const isPassed = token.startsWith('~')
		const key = isPassed ? token.slice(1) : token
		const at = atOf(key)
		if (at) runPut({ at, name: isPassed ? '' : nameOfKey(key) })
		else if (isPassed) problemList.push(`${line.label}: ${key} is passed, but lies nowhere`)
		else betweenList.push(key)
	}
	if (betweenList.length > 0) problemList.push(`${line.label}: ${betweenList.join(', ')} come after the last station that is placed`)
	return keyPointList
}

// ---------- where the names stand ----------

type Box = { left: number; right: number; top: number; bottom: number }
const PLACE_LIST = ['right', 'left', 'below', 'above', 'lower-right', 'upper-right', 'lower-left', 'upper-left'] as const
type Place = typeof PLACE_LIST[number]
const NAME_SIZE = 0.62
const NAME_GAP = 0.42

const textLengthGet = (text: string) => Array.from(text).reduce((sum, letter) => sum + (letter.charCodeAt(0) < 0x2000 ? 0.6 : 1), 0) * NAME_SIZE

// the box the name of a point takes at a place (a name above or below its point is written downward)
function nameBoxGet([x, y]: Point, name: string, place: Place): Box {
	const length = textLengthGet(name)
	const half = NAME_SIZE / 2
	if (place === 'right') return { left: x + NAME_GAP, right: x + NAME_GAP + length, top: y - half, bottom: y + half }
	if (place === 'left') return { left: x - NAME_GAP - length, right: x - NAME_GAP, top: y - half, bottom: y + half }
	if (place === 'below') return { left: x - half, right: x + half, top: y + NAME_GAP, bottom: y + NAME_GAP + length }
	if (place === 'above') return { left: x - half, right: x + half, top: y - NAME_GAP - length, bottom: y - NAME_GAP }
	const isRight = place.endsWith('right')
	const isLower = place.startsWith('lower')
	return {
		left: isRight ? x + NAME_GAP * 0.8 : x - NAME_GAP * 0.8 - length,
		right: isRight ? x + NAME_GAP * 0.8 + length : x - NAME_GAP * 0.8,
		top: isLower ? y + 0.12 : y - 0.12 - NAME_SIZE,
		bottom: isLower ? y + 0.12 + NAME_SIZE : y - 0.12,
	}
}

// where the name of a station stands when the rule below would put it badly: the few places
// where many lines and names meet
const PLACE: Record<string, Place> = {
	新宿三丁目: 'upper-right',
	新宿: 'lower-left',
	御茶ノ水: 'upper-left',
	新御茶ノ水: 'lower-left',
	小川町: 'left',
	淡路町: 'lower-right',
	大手町: 'lower-left',
	東京: 'right',
	秋葉原: 'upper-left',
	上野御徒町: 'lower-right',
	御徒町: 'upper-right',
	上野広小路: 'left',
	仲御徒町: 'right',
	末広町: 'left',
	湯島: 'left',
	馬喰横山: 'upper-left',
	岩本町: 'lower-right',
	八丁堀: 'right',
	門前仲町: 'lower-right',
	北千住: 'upper-left',
	都庁前: 'left',
	新宿西口: 'upper-left',
	西武新宿: 'right',
}

// Each name stands where it covers least: no line, no other station, no other name. The stations
// lines meet at choose first. A place is tried in the order of PLACE_LIST, a later one costing a little.
function namePlaceMapBuild(lineKeyPointList: KeyPoint[][]): Map<string, Place> {
	// what a name must not cover: the lines, as points along them
	const samplePointList: Point[] = []
	for (const keyPointList of lineKeyPointList) {
		keyPointList.forEach((keyPoint, index) => {
			const next = keyPointList[index + 1]
			if (!next) return
			const count = Math.max(Math.abs(next.at[0] - keyPoint.at[0]), Math.abs(next.at[1] - keyPoint.at[1])) * 4
			for (let step = 0; step <= count; step += 1) samplePointList.push([keyPoint.at[0] + ((next.at[0] - keyPoint.at[0]) * step) / count, keyPoint.at[1] + ((next.at[1] - keyPoint.at[1]) * step) / count])
		})
	}
	const stationByKey = new Map<string, { at: Point; name: string; lineCount: number }>()
	for (const keyPointList of lineKeyPointList) {
		for (const keyPoint of keyPointList) {
			if (!keyPoint.name) continue
			const station = stationByKey.get(pointKey(keyPoint.at))
			if (station) station.lineCount += 1
			else stationByKey.set(pointKey(keyPoint.at), { at: keyPoint.at, name: keyPoint.name, lineCount: 1 })
		}
	}
	const stationList = [...stationByKey.values()].sort((a, b) => b.lineCount - a.lineCount || a.at[1] - b.at[1] || a.at[0] - b.at[0])
	const isInside = ([x, y]: Point, box: Box, margin: number) => x > box.left - margin && x < box.right + margin && y > box.top - margin && y < box.bottom + margin
	const overlapGet = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left) + 0.1) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) + 0.1)
	const boxPlacedList: Box[] = []
	const placeByKey = new Map<string, Place>()
	for (const station of stationList) {
		let best: { place: Place; cost: number; box: Box } | null = null
		PLACE_LIST.forEach((place, order) => {
			const box = nameBoxGet(station.at, station.name, place)
			let cost = order * 0.35 + (PLACE[station.name] && PLACE[station.name] !== place ? 1e6 : 0)
			// the line the station is on passes its own mark: only what lies beyond the mark counts
			for (const point of samplePointList) if (isInside(point, box, 0.12) && Math.hypot(point[0] - station.at[0], point[1] - station.at[1]) > NAME_GAP) cost += 6
			for (const other of stationList) if (other !== station && isInside(other.at, box, 0.3)) cost += 40
			for (const boxPlaced of boxPlacedList) cost += overlapGet(box, boxPlaced) * 60
			if (!best || cost < best.cost) best = { place, cost, box }
		})
		placeByKey.set(pointKey(station.at), best!.place)
		boxPlacedList.push(best!.box)
	}
	return placeByKey
}

// ---------- the map ----------

export function tokyoRailBuild() {
	const problemList: string[] = []
	const lineKeyPointList = LINE_LIST.map((line) => lineKeyPointListBuild(line, problemList))
	// one station, one point; one point, one station
	const atByName = new Map<string, string>()
	const nameByAt = new Map<string, string>()
	LINE_LIST.forEach((line, lineIndex) => {
		for (const keyPoint of lineKeyPointList[lineIndex]) {
			if (!keyPoint.name) continue
			const at = pointKey(keyPoint.at)
			const place = SAME[keyPoint.name] ?? keyPoint.name
			// two stations of one name (浅草 of the Tsukuba Express) are told apart in AT, and so are not checked
			const isNamedTwice = Object.keys(AT).some((key) => key.includes('@') && nameOfKey(key) === keyPoint.name)
			if (!isNamedTwice && atByName.has(place) && atByName.get(place) !== at) problemList.push(`${keyPoint.name} lies at ${atByName.get(place)} and, on ${line.label}, at ${at}: place it in AT`)
			atByName.set(place, at)
			if (nameByAt.has(at) && nameByAt.get(at) !== place) problemList.push(`${nameByAt.get(at)} and ${keyPoint.name} (${line.label}) both lie at ${at}`)
			nameByAt.set(at, place)
		}
	})
	const placeByKey = namePlaceMapBuild(lineKeyPointList)
	// the range of the grid: every point and every name, and a cell of room around them
	let colStart = Infinity
	let colEnd = -Infinity
	let rowStart = Infinity
	let rowEnd = -Infinity
	for (const keyPointList of lineKeyPointList) {
		for (const keyPoint of keyPointList) {
			const box = keyPoint.name ? nameBoxGet(keyPoint.at, keyPoint.name, placeByKey.get(pointKey(keyPoint.at)) ?? 'right') : { left: keyPoint.at[0], right: keyPoint.at[0], top: keyPoint.at[1], bottom: keyPoint.at[1] }
			colStart = Math.min(colStart, Math.floor(Math.min(box.left, keyPoint.at[0])) - 1)
			colEnd = Math.max(colEnd, Math.ceil(Math.max(box.right, keyPoint.at[0])) + 1)
			rowStart = Math.min(rowStart, Math.floor(Math.min(box.top, keyPoint.at[1])) - 1)
			rowEnd = Math.max(rowEnd, Math.ceil(Math.max(box.bottom, keyPoint.at[1])) + 1)
		}
	}
	const stationCount = nameByAt.size
	const data = {
		label: '首都圏の鉄道路線図',
		description: `The railways of central Tokyo as lines through points of the grid: the 13 subway lines of Tokyo Metro and Toei whole, and the JR and private lines inside the area they cover, cut at its edge. ${LINE_LIST.length} lines, ${stationCount} stations, each a named key point of its line. The map says where the lines run and what their stations are called; how a line is drawn is given by the drawing it is shown with.`,
		subject: { area: 'jp/tokyo', unit: 'station', variant: 'schematic' },
		grid: { rowStart, rowEnd: rowEnd - 1, colStart, colEnd: colEnd - 1, cellAspectRatio: { width: 1, height: 1 } },
		view: { mapWidthMax: 980, backgroundColor: '#fbfaf6', groupGreyedIdList: [] },
		compList: [
			{ id: 'jr', kind: 'group', label: 'JR東日本', childIdList: LINE_LIST.filter((line) => line.operator === 'jr').map((line) => line.id) },
			{ id: 'metro', kind: 'group', label: '東京メトロ', childIdList: LINE_LIST.filter((line) => line.operator === 'metro').map((line) => line.id) },
			{ id: 'toei', kind: 'group', label: '都営地下鉄', childIdList: LINE_LIST.filter((line) => line.operator === 'toei').map((line) => line.id) },
			{ id: 'private', kind: 'group', label: '私鉄・その他', childIdList: LINE_LIST.filter((line) => line.operator === 'private').map((line) => line.id) },
			...LINE_LIST.map((line, lineIndex) => ({
				id: line.id,
				kind: 'line',
				label: line.label,
				// [row, col, name?, place?]
				pointList: lineKeyPointList[lineIndex].map((keyPoint) => {
					if (!keyPoint.name) return [keyPoint.at[1], keyPoint.at[0]]
					const place = placeByKey.get(pointKey(keyPoint.at)) ?? 'right'
					return place === 'right' ? [keyPoint.at[1], keyPoint.at[0], keyPoint.name] : [keyPoint.at[1], keyPoint.at[0], keyPoint.name, place]
				}),
				...(line.isClosed ? { isClosed: true } : {}),
				classList: ['rail', line.operator, line.id],
			})),
		],
	}
	return { data, problemList, lineKeyPointList, stationCount }
}

// ---------- the drawings the demonstration gives the map (MapBlockDrawing.ts) ----------
//
// Nothing below is in the map. Each drawing is rules by class: "rail" every line of the map has,
// then the class of its operator, then its own id.

const RAIL_RULE = {
	class: 'rail',
	strokeList: [{ color: 'own', width: 0.3 }],
	point: { shape: 'circle', size: 0.5, fill: '#FFFFFF', stroke: 'own', strokeWidth: 0.09, strokeShared: '#1F2937' },
	text: { size: NAME_SIZE, color: '#1F2937', isBoldShared: true, isDownAboveBelow: true, halo: '#FBFAF6' },
}
// a JR line: a dark band with a dashed white middle, as railways are drawn on a map of Japan
const JR_STROKE_LIST = [{ color: 'own', width: 0.34, cap: 'butt' }, { color: '#FFFFFF', width: 0.1, dash: [0.5, 0.5], cap: 'butt' }]

export const tokyoRailDrawingList = [
	{
		key: 'rail-line-color',
		name: 'Each line in its own color',
		data: {
			label: 'Each line in its own color',
			description: 'Every line in the color its operator gives it; a JR line as a band with a dashed middle, a private railway thinner. Lines running together are drawn side by side.',
			bundle: 'beside',
			ruleList: [
				RAIL_RULE,
				{ class: 'jr', strokeList: JR_STROKE_LIST },
				{ class: 'private', strokeList: [{ color: 'own', width: 0.22 }] },
				...LINE_LIST.map((line) => ({ class: line.id, color: line.color })),
			],
		},
	},
	{
		key: 'rail-operator',
		name: 'By operator',
		data: {
			label: 'By operator',
			description: 'The same lines in four colors, one an operator: JR East, Tokyo Metro, Toei, the private railways.',
			bundle: 'beside',
			ruleList: [
				RAIL_RULE,
				{ class: 'jr', color: '#3F8F3A', strokeList: JR_STROKE_LIST },
				{ class: 'metro', color: '#1E73BE' },
				{ class: 'toei', color: '#C2267A' },
				{ class: 'private', color: '#8A6D4B', strokeList: [{ color: 'own', width: 0.22 }] },
			],
		},
	},
	{
		key: 'rail-subway',
		name: 'The subway, the rest faint',
		data: {
			label: 'The subway, the rest faint',
			description: 'The lines of Tokyo Metro and Toei in their colors over the JR and private lines in grey: the same map read as a subway map.',
			bundle: 'beside',
			ruleList: [
				{ ...RAIL_RULE, color: '#C9CED6', strokeList: [{ color: 'own', width: 0.16 }], point: { ...RAIL_RULE.point, size: 0.34, strokeWidth: 0.06 } },
				{ class: 'metro', strokeList: [{ color: 'own', width: 0.32 }], point: { size: 0.5, strokeWidth: 0.09 } },
				{ class: 'toei', strokeList: [{ color: 'own', width: 0.32 }], point: { size: 0.5, strokeWidth: 0.09 } },
				...LINE_LIST.filter((line) => line.operator === 'metro' || line.operator === 'toei').map((line) => ({ class: line.id, color: line.color })),
			],
		},
	},
]

// ---------- run alone: check, and say what the map holds ----------

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const { data, problemList, lineKeyPointList, stationCount } = tokyoRailBuild()
	for (const problem of problemList) console.log(`PROBLEM  ${problem}`)
	console.log(`${LINE_LIST.length} lines, ${stationCount} stations, grid ${data.grid.colEnd - data.grid.colStart + 1} x ${data.grid.rowEnd - data.grid.rowStart + 1}, ${problemList.length} problems`)
	if (process.argv.includes('--shared')) {
		// the steps two lines both run through: meant where they share tracks or a street, a mistake elsewhere
		const useByStep = new Map<string, Set<number>>()
		lineKeyPointList.forEach((keyPointList, lineIndex) => {
			keyPointList.forEach((keyPoint, index) => {
				const next = keyPointList[index + 1]
				if (!next) return
				const count = Math.max(Math.abs(next.at[0] - keyPoint.at[0]), Math.abs(next.at[1] - keyPoint.at[1]))
				for (let step = 0; step < count; step += 1) {
					const a: Point = [keyPoint.at[0] + ((next.at[0] - keyPoint.at[0]) * step) / count, keyPoint.at[1] + ((next.at[1] - keyPoint.at[1]) * step) / count]
					const b: Point = [keyPoint.at[0] + ((next.at[0] - keyPoint.at[0]) * (step + 1)) / count, keyPoint.at[1] + ((next.at[1] - keyPoint.at[1]) * (step + 1)) / count]
					const key = [pointKey(a), pointKey(b)].sort().join('|')
					useByStep.set(key, (useByStep.get(key) ?? new Set()).add(lineIndex))
				}
			})
		})
		const countByPair = new Map<string, number>()
		for (const use of useByStep.values()) {
			const list = [...use]
			for (let a = 0; a < list.length; a += 1) for (let b = a + 1; b < list.length; b += 1) {
				const key = `${LINE_LIST[list[a]].label} + ${LINE_LIST[list[b]].label}`
				countByPair.set(key, (countByPair.get(key) ?? 0) + 1)
			}
		}
		for (const [pair, count] of [...countByPair].sort((a, b) => b[1] - a[1])) console.log(`shared ${String(count).padStart(3)}  ${pair}`)
	}
}
