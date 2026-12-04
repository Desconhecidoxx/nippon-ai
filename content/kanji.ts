import type { Lesson, StudyItem } from './types.ts';

/** [kanji, significado, on'yomi, kun'yomi, palavra exemplo, leitura, tradução] */
type KanjiRow = [string, string, string, string, string, string, string];

interface KanjiGroup { id: string; title: string; intro: string; kanji: KanjiRow[] }

const N5_GROUPS: KanjiGroup[] = [
  {
    id: 'numeros-1', title: 'Números 1 a 5',
    intro: 'Os primeiros kanji são pictogramas simples: um traço para 1, dois para 2, três para 3. Comece por eles para se acostumar com a ordem dos traços: de cima para baixo, da esquerda para a direita.',
    kanji: [
      ['一', 'um', 'イチ', 'ひと(つ)', '一つ', 'ひとつ', 'um (objeto)'],
      ['二', 'dois', 'ニ', 'ふた(つ)', '二人', 'ふたり', 'duas pessoas'],
      ['三', 'três', 'サン', 'みっ(つ)', '三月', 'さんがつ', 'março'],
      ['四', 'quatro', 'シ', 'よ・よん', '四時', 'よじ', 'quatro horas'],
      ['五', 'cinco', 'ゴ', 'いつ(つ)', '五分', 'ごふん', 'cinco minutos'],
    ],
  },
  {
    id: 'numeros-2', title: 'Números 6 a 10 000',
    intro: 'Com estes kanji você já consegue escrever qualquer número até 99 999. 二十三 = 2×10+3 = 23.',
    kanji: [
      ['六', 'seis', 'ロク', 'むっ(つ)', '六月', 'ろくがつ', 'junho'],
      ['七', 'sete', 'シチ', 'なな', '七時', 'しちじ', 'sete horas'],
      ['八', 'oito', 'ハチ', 'やっ(つ)', '八百', 'はっぴゃく', 'oitocentos'],
      ['九', 'nove', 'キュウ・ク', 'ここの(つ)', '九月', 'くがつ', 'setembro'],
      ['十', 'dez', 'ジュウ', 'とお', '十日', 'とおか', 'dia dez'],
      ['百', 'cem', 'ヒャク', '—', '百円', 'ひゃくえん', 'cem ienes'],
      ['千', 'mil', 'セン', 'ち', '千円', 'せんえん', 'mil ienes'],
      ['万', 'dez mil', 'マン', '—', '一万', 'いちまん', 'dez mil'],
    ],
  },
  {
    id: 'tempo', title: 'Dias e tempo',
    intro: 'Os dias da semana usam os elementos da natureza: 月 (lua) = segunda, 火 (fogo) = terça, 水 (água) = quarta, 木 (árvore) = quinta, 金 (metal) = sexta, 土 (terra) = sábado, 日 (sol) = domingo.',
    kanji: [
      ['日', 'sol, dia', 'ニチ・ジツ', 'ひ・か', '日曜日', 'にちようび', 'domingo'],
      ['月', 'lua, mês', 'ゲツ・ガツ', 'つき', '月曜日', 'げつようび', 'segunda-feira'],
      ['火', 'fogo', 'カ', 'ひ', '火曜日', 'かようび', 'terça-feira'],
      ['水', 'água', 'スイ', 'みず', '水曜日', 'すいようび', 'quarta-feira'],
      ['木', 'árvore', 'モク', 'き', '木曜日', 'もくようび', 'quinta-feira'],
      ['金', 'ouro, dinheiro', 'キン', 'かね', '金曜日', 'きんようび', 'sexta-feira'],
      ['土', 'terra', 'ド', 'つち', '土曜日', 'どようび', 'sábado'],
      ['年', 'ano', 'ネン', 'とし', '今年', 'ことし', 'este ano'],
    ],
  },
  {
    id: 'tempo-2', title: 'Horas e momentos',
    intro: 'Kanji para falar de horário e de quando as coisas acontecem.',
    kanji: [
      ['時', 'hora, tempo', 'ジ', 'とき', '時間', 'じかん', 'tempo, horas'],
      ['分', 'minuto, parte', 'フン・ブン', 'わ(かる)', '分かる', 'わかる', 'entender'],
      ['半', 'metade', 'ハン', 'なか(ば)', '三時半', 'さんじはん', 'três e meia'],
      ['今', 'agora', 'コン', 'いま', '今日', 'きょう', 'hoje'],
      ['午', 'meio-dia', 'ゴ', '—', '午後', 'ごご', 'tarde (p.m.)'],
      ['前', 'antes, frente', 'ゼン', 'まえ', '名前', 'なまえ', 'nome'],
      ['後', 'depois, trás', 'ゴ', 'あと・うし(ろ)', '後ろ', 'うしろ', 'atrás'],
      ['毎', 'cada', 'マイ', '—', '毎日', 'まいにち', 'todo dia'],
    ],
  },
  {
    id: 'pessoas', title: 'Pessoas e família',
    intro: '人 parece uma pessoa caminhando. 女 lembra uma figura ajoelhada e 子 uma criança de braços abertos.',
    kanji: [
      ['人', 'pessoa', 'ジン・ニン', 'ひと', '日本人', 'にほんじん', 'japonês (pessoa)'],
      ['男', 'homem', 'ダン', 'おとこ', '男の子', 'おとこのこ', 'menino'],
      ['女', 'mulher', 'ジョ', 'おんな', '女の人', 'おんなのひと', 'mulher'],
      ['子', 'criança', 'シ', 'こ', '子ども', 'こども', 'criança'],
      ['父', 'pai', 'フ', 'ちち', 'お父さん', 'おとうさん', 'pai (de outros)'],
      ['母', 'mãe', 'ボ', 'はは', 'お母さん', 'おかあさん', 'mãe (de outros)'],
      ['友', 'amigo', 'ユウ', 'とも', '友だち', 'ともだち', 'amigo'],
      ['先', 'antes, à frente', 'セン', 'さき', '先生', 'せんせい', 'professor'],
    ],
  },
  {
    id: 'corpo-natureza', title: 'Corpo e natureza',
    intro: '目 é um olho desenhado na vertical; 口 é uma boca; 山 tem três picos; 川 são três correntes de água.',
    kanji: [
      ['目', 'olho', 'モク', 'め', '目', 'め', 'olho'],
      ['口', 'boca', 'コウ', 'くち', '入口', 'いりぐち', 'entrada'],
      ['耳', 'orelha', 'ジ', 'みみ', '耳', 'みみ', 'orelha'],
      ['手', 'mão', 'シュ', 'て', '上手', 'じょうず', 'habilidoso'],
      ['足', 'pé, perna', 'ソク', 'あし', '足', 'あし', 'pé, perna'],
      ['山', 'montanha', 'サン', 'やま', '富士山', 'ふじさん', 'Monte Fuji'],
      ['川', 'rio', 'セン', 'かわ', '川', 'かわ', 'rio'],
      ['天', 'céu', 'テン', 'あま', '天気', 'てんき', 'tempo (clima)'],
    ],
  },
  {
    id: 'direcoes', title: 'Posições e direções',
    intro: '上 e 下 mostram uma marca acima e abaixo de uma linha. 中 é algo atravessado pelo meio.',
    kanji: [
      ['上', 'em cima', 'ジョウ', 'うえ・あ(がる)', '上', 'うえ', 'em cima'],
      ['下', 'embaixo', 'カ・ゲ', 'した・さ(がる)', '地下鉄', 'ちかてつ', 'metrô'],
      ['中', 'meio, dentro', 'チュウ', 'なか', '中国', 'ちゅうごく', 'China'],
      ['外', 'fora', 'ガイ', 'そと', '外国', 'がいこく', 'país estrangeiro'],
      ['右', 'direita', 'ウ', 'みぎ', '右', 'みぎ', 'direita'],
      ['左', 'esquerda', 'サ', 'ひだり', '左', 'ひだり', 'esquerda'],
      ['東', 'leste', 'トウ', 'ひがし', '東京', 'とうきょう', 'Tóquio'],
      ['西', 'oeste', 'セイ・サイ', 'にし', '西口', 'にしぐち', 'saída oeste'],
    ],
  },
  {
    id: 'lugares', title: 'Lugares e cidade',
    intro: 'Kanji que você vê em placas de estação, ruas e lojas.',
    kanji: [
      ['南', 'sul', 'ナン', 'みなみ', '南口', 'みなみぐち', 'saída sul'],
      ['北', 'norte', 'ホク', 'きた', '北海道', 'ほっかいどう', 'Hokkaido'],
      ['国', 'país', 'コク', 'くに', '国', 'くに', 'país'],
      ['駅', 'estação', 'エキ', '—', '駅', 'えき', 'estação'],
      ['店', 'loja', 'テン', 'みせ', '店', 'みせ', 'loja'],
      ['道', 'caminho', 'ドウ', 'みち', '道', 'みち', 'rua, caminho'],
      ['社', 'empresa, santuário', 'シャ', '—', '会社', 'かいしゃ', 'empresa'],
      ['校', 'escola', 'コウ', '—', '学校', 'がっこう', 'escola'],
    ],
  },
  {
    id: 'acoes', title: 'Verbos do dia a dia',
    intro: 'Kanji de verbos essenciais. A parte em hiragana depois do kanji (okurigana) mostra a conjugação: 食べる, 食べます.',
    kanji: [
      ['食', 'comer', 'ショク', 'た(べる)', '食べる', 'たべる', 'comer'],
      ['飲', 'beber', 'イン', 'の(む)', '飲む', 'のむ', 'beber'],
      ['見', 'ver', 'ケン', 'み(る)', '見る', 'みる', 'ver'],
      ['聞', 'ouvir', 'ブン', 'き(く)', '聞く', 'きく', 'ouvir, perguntar'],
      ['言', 'dizer', 'ゲン', 'い(う)', '言う', 'いう', 'dizer'],
      ['話', 'falar', 'ワ', 'はな(す)', '話す', 'はなす', 'falar'],
      ['読', 'ler', 'ドク', 'よ(む)', '読む', 'よむ', 'ler'],
      ['書', 'escrever', 'ショ', 'か(く)', '書く', 'かく', 'escrever'],
    ],
  },
  {
    id: 'acoes-2', title: 'Movimento',
    intro: 'Verbos de movimento: ir, vir, entrar, sair, descansar.',
    kanji: [
      ['行', 'ir', 'コウ', 'い(く)', '行く', 'いく', 'ir'],
      ['来', 'vir', 'ライ', 'く(る)', '来る', 'くる', 'vir'],
      ['入', 'entrar', 'ニュウ', 'はい(る)', '入る', 'はいる', 'entrar'],
      ['出', 'sair', 'シュツ', 'で(る)', '出口', 'でぐち', 'saída'],
      ['休', 'descansar', 'キュウ', 'やす(む)', '休み', 'やすみ', 'folga, férias'],
      ['買', 'comprar', 'バイ', 'か(う)', '買う', 'かう', 'comprar'],
      ['立', 'ficar de pé', 'リツ', 'た(つ)', '立つ', 'たつ', 'levantar-se'],
      ['学', 'estudar', 'ガク', 'まな(ぶ)', '学生', 'がくせい', 'estudante'],
    ],
  },
  {
    id: 'adjetivos', title: 'Qualidades',
    intro: 'Kanji de adjetivos comuns: grande, pequeno, novo, velho, alto, branco…',
    kanji: [
      ['大', 'grande', 'ダイ・タイ', 'おお(きい)', '大きい', 'おおきい', 'grande'],
      ['小', 'pequeno', 'ショウ', 'ちい(さい)', '小さい', 'ちいさい', 'pequeno'],
      ['高', 'alto, caro', 'コウ', 'たか(い)', '高い', 'たかい', 'alto, caro'],
      ['安', 'barato, seguro', 'アン', 'やす(い)', '安い', 'やすい', 'barato'],
      ['新', 'novo', 'シン', 'あたら(しい)', '新しい', 'あたらしい', 'novo'],
      ['古', 'velho', 'コ', 'ふる(い)', '古い', 'ふるい', 'velho (coisa)'],
      ['長', 'longo, chefe', 'チョウ', 'なが(い)', '長い', 'ながい', 'longo'],
      ['白', 'branco', 'ハク', 'しろ', '白い', 'しろい', 'branco'],
    ],
  },
  {
    id: 'diversos', title: 'Palavras essenciais',
    intro: 'Os últimos kanji do N5: língua, nome, carro, eletricidade, chuva e mais.',
    kanji: [
      ['本', 'livro, origem', 'ホン', 'もと', '日本', 'にほん', 'Japão'],
      ['語', 'idioma', 'ゴ', 'かた(る)', '日本語', 'にほんご', 'língua japonesa'],
      ['名', 'nome', 'メイ', 'な', '名前', 'なまえ', 'nome'],
      ['車', 'carro', 'シャ', 'くるま', '電車', 'でんしゃ', 'trem'],
      ['電', 'eletricidade', 'デン', '—', '電話', 'でんわ', 'telefone'],
      ['雨', 'chuva', 'ウ', 'あめ', '雨', 'あめ', 'chuva'],
      ['気', 'espírito, energia', 'キ', '—', '元気', 'げんき', 'animado, bem'],
      ['生', 'vida, nascer', 'セイ', 'い(きる)', '先生', 'せんせい', 'professor'],
    ],
  },
];

function buildKanjiLesson(group: KanjiGroup, index: number): Lesson {
  const items: StudyItem[] = group.kanji.map(([k, meaning, on, kun, word, reading, wordPt]) => ({
    key: `kanji:${k}`,
    kind: 'kanji',
    jp: k,
    meaning,
    onyomi: on,
    kunyomi: kun,
    reading: kun !== '—' ? kun.split('・')[0].replace(/[()]/g, '') : on.split('・')[0],
    note: `${word} (${reading}) — ${wordPt}`,
  }));
  return {
    id: `kanji-n5-${group.id}`,
    module: 'kanji',
    level: 'N5',
    order: index + 1,
    title: group.title,
    subtitle: `${group.kanji.length} kanji · ${group.kanji.map((k) => k[0]).join(' ')}`,
    estimatedMinutes: 10,
    explanation: [
      {
        heading: 'Como ler os kanji',
        body: [
          group.intro,
          'Cada kanji tem leituras **on\'yomi** (origem chinesa, em katakana) usadas principalmente em palavras compostas, e **kun\'yomi** (japonesa, em hiragana) usadas quando o kanji aparece sozinho ou com okurigana.',
        ],
        table: {
          head: ['Kanji', 'Significado', 'On', 'Kun'],
          rows: group.kanji.map((k) => [k[0], k[1], k[2], k[3]]),
        },
      },
    ],
    items,
    examples: group.kanji.map(([, , , , word, reading, wordPt]) => ({ jp: word, reading, pt: wordPt })),
  };
}

export const KANJI_LESSONS: Lesson[] = N5_GROUPS.map(buildKanjiLesson);
