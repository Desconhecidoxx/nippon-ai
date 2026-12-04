import type { Example, ExplanationBlock, Lesson } from './types.ts';

interface GrammarPoint {
  id: string;
  pattern: string;
  title: string;
  meaning: string;
  explanation: ExplanationBlock[];
  examples: Example[];
}

const POINTS: GrammarPoint[] = [
  {
    id: 'wa-desu', pattern: 'A は B です', title: 'A は B です — "A é B"', meaning: 'A é B',
    explanation: [{
      heading: 'A frase mais básica do japonês',
      body: [
        '**は** (lida "wa") marca o **tópico** da frase — aquilo de que estamos falando. **です** encerra a frase de forma educada, como o verbo "ser".',
        'A ordem é: **tópico は + informação です**. Não existe artigo (o/a/um) nem plural obrigatório.',
        'Para negar, troque です por **じゃありません** (ou ではありません, mais formal).',
      ],
      table: { head: ['Forma', 'Exemplo', 'Tradução'], rows: [['afirmativa', '学生です', 'sou estudante'], ['negativa', '学生じゃありません', 'não sou estudante'], ['passado', '学生でした', 'era estudante']] },
    }],
    examples: [
      { jp: '私は学生です。', reading: 'わたしはがくせいです。', romaji: 'watashi wa gakusei desu.', pt: 'Eu sou estudante.', parts: ['私は', '学生', 'です。'], blank: 'は', distractors: ['を', 'に', 'で'] },
      { jp: '田中さんは先生です。', reading: 'たなかさんはせんせいです。', romaji: 'Tanaka-san wa sensei desu.', pt: 'O(A) Sr(a). Tanaka é professor(a).', parts: ['田中さんは', '先生', 'です。'], blank: 'です', distractors: ['ます', 'ません', 'でした'] },
      { jp: '私はブラジル人です。', reading: 'わたしはブラジルじんです。', romaji: 'watashi wa burajiru-jin desu.', pt: 'Eu sou brasileiro(a).', parts: ['私は', 'ブラジル人', 'です。'], blank: 'ブラジル人', distractors: ['ブラジル語', 'ブラジル', 'ブラジル国'] },
      { jp: '私は医者じゃありません。', reading: 'わたしはいしゃじゃありません。', romaji: 'watashi wa isha ja arimasen.', pt: 'Eu não sou médico.', parts: ['私は', '医者', 'じゃありません。'], blank: 'じゃありません', distractors: ['です', 'でした', 'ますか'] },
    ],
  },
  {
    id: 'ka', pattern: '～か', title: '～か — perguntas', meaning: 'partícula interrogativa',
    explanation: [{
      heading: 'Transformando afirmações em perguntas',
      body: [
        'Basta colocar **か** no fim da frase. A ordem das palavras não muda!',
        'Palavras interrogativas: **何** (なに/なん, o quê), **どこ** (onde), **だれ** (quem), **いつ** (quando), **いくら** (quanto custa).',
        'Na escrita formal, o ponto de interrogação não é necessário: a partícula か já faz esse papel.',
      ],
    }],
    examples: [
      { jp: 'あなたは学生ですか。', reading: 'あなたはがくせいですか。', romaji: 'anata wa gakusei desu ka.', pt: 'Você é estudante?', parts: ['あなたは', '学生', 'ですか。'], blank: 'か', distractors: ['ね', 'よ', 'を'] },
      { jp: 'これは何ですか。', reading: 'これはなんですか。', romaji: 'kore wa nan desu ka.', pt: 'O que é isto?', parts: ['これは', '何', 'ですか。'], blank: '何', distractors: ['どこ', 'だれ', 'いつ'] },
      { jp: 'トイレはどこですか。', romaji: 'toire wa doko desu ka.', pt: 'Onde é o banheiro?', parts: ['トイレは', 'どこ', 'ですか。'], blank: 'どこ', distractors: ['何', 'だれ', 'いくら'] },
      { jp: 'あの人はだれですか。', reading: 'あのひとはだれですか。', romaji: 'ano hito wa dare desu ka.', pt: 'Quem é aquela pessoa?', parts: ['あの人は', 'だれ', 'ですか。'], blank: 'だれ', distractors: ['どこ', 'いつ', '何'] },
    ],
  },
  {
    id: 'no', pattern: 'A の B', title: 'A の B — posse e relação', meaning: 'B de A',
    explanation: [{
      heading: 'Ligando substantivos',
      body: [
        '**の** liga dois substantivos. A ordem é inversa à do português: **私の本** = "livro de mim" = meu livro.',
        'Também indica origem ou categoria: **日本の車** (carro japonês), **日本語の先生** (professor de japonês).',
      ],
    }],
    examples: [
      { jp: 'これは私の本です。', reading: 'これはわたしのほんです。', romaji: 'kore wa watashi no hon desu.', pt: 'Este é o meu livro.', parts: ['これは', '私の', '本', 'です。'], blank: 'の', distractors: ['は', 'を', 'が'] },
      { jp: '日本語の先生です。', reading: 'にほんごのせんせいです。', romaji: 'nihongo no sensei desu.', pt: 'É professor(a) de japonês.', parts: ['日本語の', '先生', 'です。'], blank: 'の', distractors: ['に', 'と', 'で'] },
      { jp: '友だちのかばんです。', reading: 'ともだちのかばんです。', romaji: 'tomodachi no kaban desu.', pt: 'É a bolsa do meu amigo.', parts: ['友だちの', 'かばん', 'です。'], blank: 'の', distractors: ['が', 'へ', 'も'] },
    ],
  },
  {
    id: 'kosoado', pattern: 'これ・それ・あれ・どれ', title: 'これ・それ・あれ — demonstrativos', meaning: 'isto, isso, aquilo, qual',
    explanation: [{
      heading: 'O sistema ko-so-a-do',
      body: [
        '**こ** = perto de quem fala, **そ** = perto de quem ouve, **あ** = longe de ambos, **ど** = pergunta.',
        'これ/それ/あれ/どれ substituem um substantivo. この/その/あの/どの vêm **antes** de um substantivo: この本 (este livro).',
      ],
      table: { head: ['', 'こ', 'そ', 'あ', 'ど'], rows: [['coisa', 'これ', 'それ', 'あれ', 'どれ'], ['+ subst.', 'この', 'その', 'あの', 'どの'], ['lugar', 'ここ', 'そこ', 'あそこ', 'どこ']] },
    }],
    examples: [
      { jp: 'それは何ですか。', reading: 'それはなんですか。', romaji: 'sore wa nan desu ka.', pt: 'O que é isso (perto de você)?', parts: ['それは', '何', 'ですか。'], blank: 'それ', distractors: ['その', 'そこ', 'どの'] },
      { jp: 'この本は高いです。', reading: 'このほんはたかいです。', romaji: 'kono hon wa takai desu.', pt: 'Este livro é caro.', parts: ['この', '本は', '高い', 'です。'], blank: 'この', distractors: ['これ', 'ここ', 'どれ'] },
      { jp: 'あそこは駅です。', reading: 'あそこはえきです。', romaji: 'asoko wa eki desu.', pt: 'Ali é a estação.', parts: ['あそこは', '駅', 'です。'], blank: 'あそこ', distractors: ['あれ', 'あの', 'どこ'] },
    ],
  },
  {
    id: 'masu', pattern: '～ます／～ません', title: 'Verbos em ～ます', meaning: 'forma educada dos verbos',
    explanation: [{
      heading: 'A forma educada (masu-kei)',
      body: [
        'A forma **～ます** é usada com pessoas que você não conhece bem, no trabalho e em lojas. Ela serve tanto para presente quanto para futuro.',
        'O verbo fica sempre **no final da frase**. Ordem típica: sujeito は + objeto を + verbo.',
      ],
      table: { head: ['Tempo', 'Afirmativo', 'Negativo'], rows: [['presente/futuro', '食べます', '食べません'], ['passado', '食べました', '食べませんでした']] },
    }],
    examples: [
      { jp: '毎朝コーヒーを飲みます。', reading: 'まいあさコーヒーをのみます。', romaji: 'maiasa kōhī o nomimasu.', pt: 'Toda manhã bebo café.', parts: ['毎朝', 'コーヒーを', '飲みます。'], blank: '飲みます', distractors: ['飲みません', '飲みました', '飲む'] },
      { jp: '肉を食べません。', reading: 'にくをたべません。', romaji: 'niku o tabemasen.', pt: 'Não como carne.', parts: ['肉を', '食べません。'], blank: '食べません', distractors: ['食べます', '食べました', '食べ'] },
      { jp: '昨日映画を見ました。', reading: 'きのうえいがをみました。', romaji: 'kinō eiga o mimashita.', pt: 'Ontem assisti a um filme.', parts: ['昨日', '映画を', '見ました。'], blank: '見ました', distractors: ['見ます', '見ません', '見る'] },
    ],
  },
  {
    id: 'wo', pattern: '～を', title: '～を — objeto direto', meaning: 'marca o objeto da ação',
    explanation: [{
      heading: 'O que sofre a ação',
      body: [
        '**を** (lida "o") marca o objeto direto: aquilo que é comido, lido, comprado…',
        'Estrutura: **objeto を verbo**. Ex.: パンを食べます (como pão).',
      ],
    }],
    examples: [
      { jp: '水を飲みます。', reading: 'みずをのみます。', romaji: 'mizu o nomimasu.', pt: 'Bebo água.', parts: ['水を', '飲みます。'], blank: 'を', distractors: ['は', 'に', 'の'] },
      { jp: '日本語を勉強します。', reading: 'にほんごをべんきょうします。', romaji: 'nihongo o benkyō shimasu.', pt: 'Estudo japonês.', parts: ['日本語を', '勉強します。'], blank: 'を', distractors: ['が', 'へ', 'で'] },
      { jp: '本を読みました。', reading: 'ほんをよみました。', romaji: 'hon o yomimashita.', pt: 'Li um livro.', parts: ['本を', '読みました。'], blank: 'を', distractors: ['の', 'と', 'も'] },
    ],
  },
  {
    id: 'ni-he', pattern: '～に／～へ', title: '～に・～へ — destino e tempo', meaning: 'para, em (tempo)',
    explanation: [{
      heading: 'Para onde e quando',
      body: [
        '**へ** (lida "e") e **に** indicam destino com verbos de movimento: 学校に行きます / 学校へ行きます.',
        '**に** também marca horários e datas específicas: 七時に起きます (acordo às 7). Palavras como 今日, 明日, 毎日 **não** levam に.',
      ],
    }],
    examples: [
      { jp: '東京に行きます。', reading: 'とうきょうにいきます。', romaji: 'Tōkyō ni ikimasu.', pt: 'Vou para Tóquio.', parts: ['東京に', '行きます。'], blank: 'に', distractors: ['を', 'で', 'の'] },
      { jp: '七時に起きます。', reading: 'しちじにおきます。', romaji: 'shichi-ji ni okimasu.', pt: 'Acordo às sete.', parts: ['七時に', '起きます。'], blank: 'に', distractors: ['で', 'は', 'を'] },
      { jp: '家へ帰ります。', reading: 'いえへかえります。', romaji: 'ie e kaerimasu.', pt: 'Volto para casa.', parts: ['家へ', '帰ります。'], blank: 'へ', distractors: ['を', 'が', 'と'] },
    ],
  },
  {
    id: 'de', pattern: '～で', title: '～で — local da ação e meio', meaning: 'em (lugar de ação), de/com (meio)',
    explanation: [{
      heading: 'Onde a ação acontece e com o quê',
      body: [
        '**で** marca o lugar onde uma ação acontece: 図書館で勉強します (estudo na biblioteca).',
        'Também marca o meio ou instrumento: 電車で行きます (vou de trem), はしで食べます (como com hashi).',
      ],
    }],
    examples: [
      { jp: 'レストランで食べます。', reading: 'レストランでたべます。', romaji: 'resutoran de tabemasu.', pt: 'Como no restaurante.', parts: ['レストランで', '食べます。'], blank: 'で', distractors: ['に', 'を', 'へ'] },
      { jp: 'バスで会社に行きます。', reading: 'バスでかいしゃにいきます。', romaji: 'basu de kaisha ni ikimasu.', pt: 'Vou para a empresa de ônibus.', parts: ['バスで', '会社に', '行きます。'], blank: 'で', distractors: ['を', 'の', 'は'] },
      { jp: '日本語で話します。', reading: 'にほんごではなします。', romaji: 'nihongo de hanashimasu.', pt: 'Falo em japonês.', parts: ['日本語で', '話します。'], blank: 'で', distractors: ['が', 'に', 'と'] },
    ],
  },
  {
    id: 'ga-arimasu', pattern: '～があります／～がいます', title: 'あります・います — existir', meaning: 'há, ter',
    explanation: [{
      heading: 'Existência de coisas e de seres vivos',
      body: [
        '**あります** é usado para coisas e plantas; **います** para pessoas e animais.',
        'Estrutura: **lugar に + coisa が あります**. Ex.: 机の上に本があります (há um livro sobre a mesa).',
        'Também expressa posse: 車があります (tenho carro).',
      ],
    }],
    examples: [
      { jp: '公園に猫がいます。', reading: 'こうえんにねこがいます。', romaji: 'kōen ni neko ga imasu.', pt: 'Há um gato no parque.', parts: ['公園に', '猫が', 'います。'], blank: 'います', distractors: ['あります', 'です', 'します'] },
      { jp: '机の上に本があります。', reading: 'つくえのうえにほんがあります。', romaji: 'tsukue no ue ni hon ga arimasu.', pt: 'Há um livro em cima da mesa.', parts: ['机の上に', '本が', 'あります。'], blank: 'あります', distractors: ['います', 'です', 'きます'] },
      { jp: '時間がありません。', reading: 'じかんがありません。', romaji: 'jikan ga arimasen.', pt: 'Não tenho tempo.', parts: ['時間が', 'ありません。'], blank: 'が', distractors: ['を', 'で', 'へ'] },
    ],
  },
  {
    id: 'adjetivos', pattern: 'adjetivos い／な', title: 'Adjetivos い e な', meaning: 'descrever coisas',
    explanation: [{
      heading: 'Dois tipos de adjetivos',
      body: [
        '**Adjetivos-い** terminam em い e conjugam sozinhos: 高い → 高くない (não é caro) → 高かった (era caro).',
        '**Adjetivos-な** recebem な antes do substantivo: 静かな町 (cidade tranquila). No fim da frase, usam です normalmente: 静かです.',
        'Exceção importante: **いい** (bom) vira **よくない** / **よかった**.',
      ],
      table: { head: ['', 'い (高い)', 'な (静か)'], rows: [['antes do subst.', '高い本', '静かな町'], ['negativo', '高くないです', '静かじゃないです'], ['passado', '高かったです', '静かでした']] },
    }],
    examples: [
      { jp: 'この部屋は広いです。', reading: 'このへやはひろいです。', romaji: 'kono heya wa hiroi desu.', pt: 'Este quarto é espaçoso.', parts: ['この', '部屋は', '広い', 'です。'], blank: '広い', distractors: ['広いな', '広く', '広かっ'] },
      { jp: 'きれいな花ですね。', reading: 'きれいなはなですね。', romaji: 'kirei na hana desu ne.', pt: 'Que flor bonita, né?', parts: ['きれいな', '花', 'ですね。'], blank: 'な', distractors: ['の', 'い', 'を'] },
      { jp: '昨日は寒かったです。', reading: 'きのうはさむかったです。', romaji: 'kinō wa samukatta desu.', pt: 'Ontem estava frio.', parts: ['昨日は', '寒かった', 'です。'], blank: '寒かった', distractors: ['寒い', '寒くない', '寒いでした'] },
    ],
  },
  {
    id: 'te-kudasai', pattern: '～てください', title: '～てください — pedidos', meaning: 'por favor, faça…',
    explanation: [{
      heading: 'A forma て e pedidos educados',
      body: [
        'A **forma て** é uma das mais importantes do japonês. Com **ください** ela vira um pedido educado: 見てください (por favor, olhe).',
        'Regras para verbos do grupo 1: う・つ・る → **って**; む・ぶ・ぬ → **んで**; く → **いて**; ぐ → **いで**; す → **して**. Exceção: 行く → 行って.',
        'Verbos do grupo 2 (terminam em -eru/-iru): troque る por **て**: 食べる → 食べて. Irregulares: する → して, 来る → 来て.',
      ],
      table: { head: ['Dicionário', 'Forma て'], rows: [['書く', '書いて'], ['飲む', '飲んで'], ['待つ', '待って'], ['話す', '話して'], ['食べる', '食べて'], ['する', 'して']] },
    }],
    examples: [
      { jp: 'ちょっと待ってください。', reading: 'ちょっとまってください。', romaji: 'chotto matte kudasai.', pt: 'Espere um pouco, por favor.', parts: ['ちょっと', '待って', 'ください。'], blank: '待って', distractors: ['待ちて', '待んで', '待いて'] },
      { jp: 'ゆっくり話してください。', reading: 'ゆっくりはなしてください。', romaji: 'yukkuri hanashite kudasai.', pt: 'Fale devagar, por favor.', parts: ['ゆっくり', '話して', 'ください。'], blank: '話して', distractors: ['話って', '話んで', '話いて'] },
      { jp: 'ここに名前を書いてください。', reading: 'ここになまえをかいてください。', romaji: 'koko ni namae o kaite kudasai.', pt: 'Escreva seu nome aqui, por favor.', parts: ['ここに', '名前を', '書いて', 'ください。'], blank: '書いて', distractors: ['書って', '書んで', '書きて'] },
    ],
  },
  {
    id: 'tai', pattern: '～たいです', title: '～たい — querer fazer', meaning: 'quero (fazer algo)',
    explanation: [{
      heading: 'Expressando desejos',
      body: [
        'Tire o ます do verbo e adicione **たい**: 行きます → 行き**たい**です (quero ir).',
        'たい se comporta como um adjetivo-い: 行きたくないです (não quero ir), 行きたかったです (queria ir).',
        'Use apenas para os seus próprios desejos ou em perguntas. Perguntar diretamente o desejo de superiores pode soar invasivo.',
      ],
    }],
    examples: [
      { jp: '日本に行きたいです。', reading: 'にほんにいきたいです。', romaji: 'Nihon ni ikitai desu.', pt: 'Quero ir ao Japão.', parts: ['日本に', '行きたい', 'です。'], blank: '行きたい', distractors: ['行きます', '行くたい', '行ったい'] },
      { jp: 'すしを食べたいです。', reading: 'すしをたべたいです。', romaji: 'sushi o tabetai desu.', pt: 'Quero comer sushi.', parts: ['すしを', '食べたい', 'です。'], blank: '食べたい', distractors: ['食べるたい', '食べます', '食べた'] },
      { jp: '今日は何もしたくないです。', reading: 'きょうはなにもしたくないです。', romaji: 'kyō wa nani mo shitakunai desu.', pt: 'Hoje não quero fazer nada.', parts: ['今日は', '何も', 'したくない', 'です。'], blank: 'したくない', distractors: ['したい', 'しません', 'するたくない'] },
    ],
  },
];

function buildGrammarLesson(point: GrammarPoint, index: number): Lesson {
  return {
    id: `grammar-n5-${point.id}`,
    module: 'gramatica',
    level: 'N5',
    order: index + 1,
    title: point.title,
    subtitle: point.pattern,
    estimatedMinutes: 12,
    explanation: point.explanation,
    items: [{ key: `grammar:n5:${point.id}`, kind: 'grammar', jp: point.pattern, meaning: point.meaning }],
    examples: point.examples,
  };
}

export const GRAMMAR_LESSONS: Lesson[] = POINTS.map(buildGrammarLesson);
