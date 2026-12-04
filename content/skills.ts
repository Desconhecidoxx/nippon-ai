import type { DialogueLine, Example, Lesson, StudyItem } from './types.ts';

const phraseItems = (prefix: string, examples: Example[]): StudyItem[] =>
  examples.map((e) => ({ key: `phrase:${prefix}:${e.jp}`, kind: 'phrase', jp: e.jp, reading: e.reading, romaji: e.romaji, meaning: e.pt }));

/* ───────────────────────────── LEITURA ───────────────────────────── */

export const READING_LESSONS: Lesson[] = [
  {
    id: 'reading-n5-jikoshoukai', module: 'leitura', level: 'N5', order: 1,
    title: 'Apresentação da Ana', subtitle: 'Texto curto · 自己紹介', estimatedMinutes: 8,
    explanation: [{ heading: 'Como estudar leitura', body: ['Leia o texto uma vez inteiro sem traduzir. Depois ouça o áudio, leia de novo e só então abra a tradução. Responda às perguntas no final.'] }],
    items: [
      { key: 'vocab:学生', kind: 'vocab', jp: '学生', reading: 'がくせい', romaji: 'gakusei', meaning: 'estudante' },
      { key: 'vocab:大学', kind: 'vocab', jp: '大学', reading: 'だいがく', romaji: 'daigaku', meaning: 'universidade' },
      { key: 'vocab:趣味', kind: 'vocab', jp: '趣味', reading: 'しゅみ', romaji: 'shumi', meaning: 'hobby' },
    ],
    examples: [],
    reading: {
      title: 'はじめまして',
      text: 'はじめまして。私はアナです。ブラジル人です。二十歳です。サンパウロの大学の学生です。趣味は音楽とアニメです。毎日日本語を勉強します。どうぞよろしくお願いします。',
      reading: 'はじめまして。わたしはアナです。ブラジルじんです。はたちです。サンパウロのだいがくのがくせいです。しゅみはおんがくとアニメです。まいにちにほんごをべんきょうします。どうぞよろしくおねがいします。',
      translation: 'Muito prazer. Eu sou a Ana. Sou brasileira. Tenho vinte anos. Sou estudante de uma universidade de São Paulo. Meus hobbies são música e anime. Estudo japonês todos os dias. Conto com você.',
      questions: [
        { question: 'De onde a Ana é?', options: ['Japão', 'Brasil', 'China', 'Portugal'], answer: 1 },
        { question: 'Quantos anos ela tem?', options: ['12', '18', '20', '22'], answer: 2 },
        { question: 'Quais são os hobbies dela?', options: ['Esportes e cinema', 'Música e anime', 'Leitura e culinária', 'Viagens'], answer: 1 },
      ],
    },
  },
  {
    id: 'reading-n5-ichinichi', module: 'leitura', level: 'N5', order: 2,
    title: 'O dia do Kenta', subtitle: 'Rotina · 毎日の生活', estimatedMinutes: 10,
    explanation: [{ heading: 'Rotina diária', body: ['Este texto usa verbos na forma ～ます e a partícula に com horários. Preste atenção na sequência dos acontecimentos.'] }],
    items: [
      { key: 'vocab:起きる', kind: 'vocab', jp: '起きる', reading: 'おきる', romaji: 'okiru', meaning: 'acordar' },
      { key: 'vocab:寝る', kind: 'vocab', jp: '寝る', reading: 'ねる', romaji: 'neru', meaning: 'dormir' },
      { key: 'vocab:働く', kind: 'vocab', jp: '働く', reading: 'はたらく', romaji: 'hataraku', meaning: 'trabalhar' },
    ],
    examples: [],
    reading: {
      title: 'けんたさんの一日',
      text: 'けんたさんは毎朝六時に起きます。朝ご飯はパンとコーヒーです。七時半に電車で会社へ行きます。会社は東京にあります。十二時に同僚と昼ご飯を食べます。夜七時に家へ帰ります。晩ご飯の後で、テレビを見ます。十一時に寝ます。',
      reading: 'けんたさんはまいあさろくじにおきます。あさごはんはパンとコーヒーです。しちじはんにでんしゃでかいしゃへいきます。かいしゃはとうきょうにあります。じゅうにじにどうりょうとひるごはんをたべます。よるしちじにいえへかえります。ばんごはんのあとで、テレビをみます。じゅういちじにねます。',
      translation: 'Kenta acorda todas as manhãs às seis. O café da manhã é pão e café. Às sete e meia, vai para a empresa de trem. A empresa fica em Tóquio. Ao meio-dia, almoça com colegas. Às sete da noite, volta para casa. Depois do jantar, assiste TV. Dorme às onze.',
      questions: [
        { question: 'A que horas Kenta acorda?', options: ['5h', '6h', '7h', '7h30'], answer: 1 },
        { question: 'Como ele vai para a empresa?', options: ['De ônibus', 'De carro', 'De trem', 'A pé'], answer: 2 },
        { question: 'O que ele faz depois do jantar?', options: ['Estuda', 'Assiste TV', 'Lê um livro', 'Vai dormir'], answer: 1 },
      ],
    },
  },
  {
    id: 'reading-n5-shuumatsu', module: 'leitura', level: 'N5', order: 3,
    title: 'Fim de semana em Kyoto', subtitle: 'Passado · 週末', estimatedMinutes: 10,
    explanation: [{ heading: 'Narrativa no passado', body: ['O texto conta o que aconteceu, usando ～ました e adjetivos no passado (～かったです).'] }],
    items: [
      { key: 'vocab:お寺', kind: 'vocab', jp: 'お寺', reading: 'おてら', romaji: 'otera', meaning: 'templo budista' },
      { key: 'vocab:写真', kind: 'vocab', jp: '写真', reading: 'しゃしん', romaji: 'shashin', meaning: 'foto' },
      { key: 'vocab:人が多い', kind: 'vocab', jp: '多い', reading: 'おおい', romaji: 'ōi', meaning: 'muitos, numeroso' },
    ],
    examples: [],
    reading: {
      title: '京都の週末',
      text: '先週の土曜日、友だちと京都へ行きました。新幹線で行きました。古いお寺をたくさん見ました。とてもきれいでした。でも、人が多かったです。お昼に抹茶のアイスを食べました。おいしかったです。写真をたくさん撮りました。楽しい週末でした。',
      reading: 'せんしゅうのどようび、ともだちときょうとへいきました。しんかんせんでいきました。ふるいおてらをたくさんみました。とてもきれいでした。でも、ひとがおおかったです。おひるにまっちゃのアイスをたべました。おいしかったです。しゃしんをたくさんとりました。たのしいしゅうまつでした。',
      translation: 'No sábado passado, fui a Kyoto com um amigo. Fomos de trem-bala. Vimos muitos templos antigos. Eram muito bonitos. Mas havia muita gente. No almoço, tomei sorvete de matchá. Estava gostoso. Tirei muitas fotos. Foi um fim de semana divertido.',
      questions: [
        { question: 'Como foram para Kyoto?', options: ['De avião', 'De ônibus', 'De trem-bala', 'De carro'], answer: 2 },
        { question: 'O que havia de negativo?', options: ['Estava frio', 'Havia muita gente', 'Era caro', 'Choveu'], answer: 1 },
        { question: 'O que comeu no almoço?', options: ['Sorvete de matchá', 'Lámen', 'Sushi', 'Tempurá'], answer: 0 },
      ],
    },
  },
];

/* ───────────────────────────── ESCUTA ───────────────────────────── */

const listeningSet = (id: string, order: number, title: string, subtitle: string, intro: string, examples: Example[]): Lesson => ({
  id: `listening-n5-${id}`, module: 'escuta', level: 'N5', order, title, subtitle, estimatedMinutes: 8,
  explanation: [{ heading: 'Treino de escuta', body: [intro, 'Ouça cada frase quantas vezes quiser. Tente entender **antes** de ler a tradução. Use o controle de velocidade nas configurações para ouvir mais devagar.'] }],
  items: phraseItems(`escuta-${id}`, examples),
  examples,
});

export const LISTENING_LESSONS: Lesson[] = [
  listeningSet('numeros', 1, 'Números e preços', 'Ouvir valores', 'Entender números falados é essencial em lojas e estações.', [
    { jp: 'これは五百円です。', reading: 'これはごひゃくえんです。', romaji: 'kore wa gohyaku en desu.', pt: 'Isto custa 500 ienes.' },
    { jp: '全部で千二百円です。', reading: 'ぜんぶでせんにひゃくえんです。', romaji: 'zenbu de sen nihyaku en desu.', pt: 'O total é 1.200 ienes.' },
    { jp: '電話番号は０９０です。', reading: 'でんわばんごうはぜろきゅうぜろです。', romaji: 'denwa bangō wa zero kyū zero desu.', pt: 'O número de telefone começa com 090.' },
    { jp: '三時十五分です。', reading: 'さんじじゅうごふんです。', romaji: 'sanji jūgo-fun desu.', pt: 'São três e quinze.' },
  ]),
  listeningSet('perguntas', 2, 'Perguntas do dia a dia', 'Entender perguntas', 'Perguntas que as pessoas vão fazer para você no Japão.', [
    { jp: 'お名前は何ですか。', reading: 'おなまえはなんですか。', romaji: 'onamae wa nan desu ka.', pt: 'Qual é o seu nome?' },
    { jp: 'どこから来ましたか。', reading: 'どこからきましたか。', romaji: 'doko kara kimashita ka.', pt: 'De onde você veio?' },
    { jp: '袋はいりますか。', reading: 'ふくろはいりますか。', romaji: 'fukuro wa irimasu ka.', pt: 'Precisa de sacola?' },
    { jp: '何名様ですか。', reading: 'なんめいさまですか。', romaji: 'nanmei-sama desu ka.', pt: 'Quantas pessoas? (restaurante)' },
  ]),
  listeningSet('avisos', 3, 'Avisos e anúncios', 'Estações e lojas', 'Frases curtas que você ouve em alto-falantes e no comércio.', [
    { jp: 'いらっしゃいませ。', romaji: 'irasshaimase.', pt: 'Seja bem-vindo! (loja)' },
    { jp: 'ドアが閉まります。', reading: 'ドアがしまります。', romaji: 'doa ga shimarimasu.', pt: 'As portas vão se fechar.' },
    { jp: '次は東京です。', reading: 'つぎはとうきょうです。', romaji: 'tsugi wa Tōkyō desu.', pt: 'A próxima é Tóquio.' },
    { jp: '少々お待ちください。', reading: 'しょうしょうおまちください。', romaji: 'shōshō omachi kudasai.', pt: 'Aguarde um momento, por favor.' },
  ]),
];

/* ───────────────────────────── PRONÚNCIA ───────────────────────────── */

const pronunciationSet = (id: string, order: number, title: string, body: string[], examples: Example[]): Lesson => ({
  id: `pron-n5-${id}`, module: 'pronuncia', level: 'N5', order, title, subtitle: 'Fale e receba avaliação', estimatedMinutes: 8,
  explanation: [{ heading: title, body: [...body, 'Pressione o microfone e leia a frase em voz alta. O reconhecimento de voz do navegador compara o que você disse com o texto esperado.'] }],
  items: phraseItems(`pron-${id}`, examples),
  examples,
});

export const PRONUNCIATION_LESSONS: Lesson[] = [
  pronunciationSet('vogais-longas', 1, 'Vogais longas', [
    'Em japonês, a duração da vogal muda o significado: **おばさん** (tia) × **おばあさん** (avó).',
    'Cada vogal longa dura duas batidas (mora). Conte mentalmente.',
  ], [
    { jp: 'おばあさん', romaji: 'obāsan', pt: 'avó' },
    { jp: 'おばさん', romaji: 'obasan', pt: 'tia' },
    { jp: 'ビール', romaji: 'bīru', pt: 'cerveja' },
    { jp: 'ビル', romaji: 'biru', pt: 'prédio' },
  ]),
  pronunciationSet('sokuon', 2, 'Consoantes duplas (っ)', [
    'O っ pequeno é uma pausa de uma batida antes da consoante: **きって** = ki-(pausa)-te.',
    'Compare: **きて** (venha) × **きって** (selo).',
  ], [
    { jp: 'きって', romaji: 'kitte', pt: 'selo' },
    { jp: 'ちょっと', romaji: 'chotto', pt: 'um pouco' },
    { jp: 'がっこう', romaji: 'gakkō', pt: 'escola' },
    { jp: 'いっしょに', romaji: 'issho ni', pt: 'juntos' },
  ]),
  pronunciationSet('r', 3, 'O som do R', [
    'O R japonês é um toque rápido da língua atrás dos dentes, entre o nosso "r" de "caro" e um "l".',
    'Nunca use o "r" forte de "rato".',
  ], [
    { jp: 'ありがとう', romaji: 'arigatō', pt: 'obrigado' },
    { jp: 'くるま', romaji: 'kuruma', pt: 'carro' },
    { jp: 'れいぞうこ', romaji: 'reizōko', pt: 'geladeira' },
    { jp: 'よろしくおねがいします', romaji: 'yoroshiku onegai shimasu', pt: 'conto com você' },
  ]),
  pronunciationSet('frases', 4, 'Frases completas', [
    'Agora pratique frases inteiras com ritmo natural. O japonês tem um ritmo regular: cada mora dura o mesmo tempo.',
  ], [
    { jp: 'はじめまして', romaji: 'hajimemashite', pt: 'muito prazer' },
    { jp: 'にほんごをべんきょうしています', romaji: 'nihongo o benkyō shite imasu', pt: 'estou estudando japonês' },
    { jp: 'すみません、もういちどおねがいします', romaji: 'sumimasen, mō ichido onegai shimasu', pt: 'desculpe, mais uma vez, por favor' },
    { jp: 'えきはどこですか', romaji: 'eki wa doko desu ka', pt: 'onde fica a estação?' },
  ]),
];

/* ───────────────────────────── CONVERSAÇÃO ───────────────────────────── */

const conversationLesson = (
  id: string, order: number, title: string, subtitle: string, intro: string, dialogue: DialogueLine[], scenario: string,
): Lesson => ({
  id: `conv-n5-${id}`, module: 'conversacao', level: 'N5', order, title, subtitle, estimatedMinutes: 12,
  explanation: [{ heading: 'Situação', body: [intro, 'Estude o diálogo modelo, ouça cada fala e depois pratique a situação com o Sensei — por texto ou por voz.'] }],
  items: phraseItems(`conv-${id}`, dialogue.map((d) => ({ jp: d.jp, romaji: d.romaji, pt: d.pt }))),
  examples: dialogue.map((d) => ({ jp: d.jp, romaji: d.romaji, pt: d.pt })),
  dialogue,
  scenario,
});

export const CONVERSATION_LESSONS: Lesson[] = [
  conversationLesson('apresentacao', 1, 'Apresentando-se', '自己紹介', 'Você conhece alguém pela primeira vez em um evento.', [
    { speaker: 'A', jp: 'はじめまして。田中です。', romaji: 'hajimemashite. Tanaka desu.', pt: 'Muito prazer. Sou Tanaka.' },
    { speaker: 'B', jp: 'はじめまして。マリアです。ブラジルから来ました。', romaji: 'hajimemashite. Maria desu. Burajiru kara kimashita.', pt: 'Muito prazer. Sou Maria. Vim do Brasil.' },
    { speaker: 'A', jp: 'そうですか。お仕事は何ですか。', romaji: 'sō desu ka. oshigoto wa nan desu ka.', pt: 'É mesmo? Qual é o seu trabalho?' },
    { speaker: 'B', jp: 'エンジニアです。よろしくお願いします。', romaji: 'enjinia desu. yoroshiku onegai shimasu.', pt: 'Sou engenheira. Conto com você.' },
  ], 'Você está em um evento de intercâmbio em Tóquio. O Sensei faz o papel de Tanaka, um japonês simpático que acabou de conhecer o aluno. Pergunte nome, origem, trabalho e hobbies.'),
  conversationLesson('restaurante', 2, 'No restaurante', 'レストランで', 'Você chega a um restaurante e faz o pedido.', [
    { speaker: 'Garçom', jp: 'いらっしゃいませ。何名様ですか。', romaji: 'irasshaimase. nanmei-sama desu ka.', pt: 'Bem-vindo. Quantas pessoas?' },
    { speaker: 'Você', jp: '二人です。', romaji: 'futari desu.', pt: 'Duas pessoas.' },
    { speaker: 'Garçom', jp: 'ご注文はお決まりですか。', romaji: 'gochūmon wa okimari desu ka.', pt: 'Já decidiram o pedido?' },
    { speaker: 'Você', jp: 'ラーメンを二つお願いします。', romaji: 'rāmen o futatsu onegai shimasu.', pt: 'Dois lámens, por favor.' },
  ], 'O Sensei é o garçom de um restaurante de lámen em Osaka. Receba o aluno, pergunte quantas pessoas, apresente 3 itens do cardápio com preços, anote o pedido e feche a conta.'),
  conversationLesson('compras', 3, 'Fazendo compras', '買い物', 'Você quer comprar uma camiseta e pergunta o preço.', [
    { speaker: 'Você', jp: 'すみません、このTシャツはいくらですか。', romaji: 'sumimasen, kono tīshatsu wa ikura desu ka.', pt: 'Com licença, quanto custa esta camiseta?' },
    { speaker: 'Vendedor', jp: '二千円です。', romaji: 'nisen en desu.', pt: 'São 2.000 ienes.' },
    { speaker: 'Você', jp: 'もう少し大きいのはありますか。', romaji: 'mō sukoshi ōkii no wa arimasu ka.', pt: 'Tem um um pouco maior?' },
    { speaker: 'Vendedor', jp: 'はい、こちらです。', romaji: 'hai, kochira desu.', pt: 'Sim, aqui está.' },
  ], 'O Sensei é vendedor em uma loja de roupas em Harajuku. O aluno quer comprar algo; negocie tamanhos, cores e preços em ienes, e finalize a compra.'),
  conversationLesson('direcoes', 4, 'Pedindo direções', '道を聞く', 'Você está perdido e precisa chegar à estação.', [
    { speaker: 'Você', jp: 'すみません、駅はどこですか。', romaji: 'sumimasen, eki wa doko desu ka.', pt: 'Com licença, onde fica a estação?' },
    { speaker: 'Pessoa', jp: 'まっすぐ行って、二つ目の信号を右です。', romaji: 'massugu itte, futatsume no shingō o migi desu.', pt: 'Siga reto e vire à direita no segundo semáforo.' },
    { speaker: 'Você', jp: '歩いて何分ぐらいですか。', romaji: 'aruite nanpun gurai desu ka.', pt: 'Quantos minutos a pé, mais ou menos?' },
    { speaker: 'Pessoa', jp: '五分ぐらいです。', romaji: 'gofun gurai desu.', pt: 'Uns cinco minutos.' },
  ], 'O Sensei é um morador de Kyoto na rua. O aluno está perdido e pergunta como chegar à estação ou a um templo. Dê direções simples (reto, direita, esquerda, semáforo) e confira se o aluno entendeu.'),
  conversationLesson('konbini', 5, 'Na loja de conveniência', 'コンビニで', 'Pagando no caixa de uma konbini.', [
    { speaker: 'Caixa', jp: 'お弁当、温めますか。', romaji: 'obentō, atatamemasu ka.', pt: 'Quer que esquente o bentô?' },
    { speaker: 'Você', jp: 'はい、お願いします。', romaji: 'hai, onegai shimasu.', pt: 'Sim, por favor.' },
    { speaker: 'Caixa', jp: '袋はご利用ですか。', romaji: 'fukuro wa goriyō desu ka.', pt: 'Vai querer sacola?' },
    { speaker: 'Você', jp: 'いいえ、大丈夫です。', romaji: 'iie, daijōbu desu.', pt: 'Não, tudo bem.' },
  ], 'O Sensei é o atendente do caixa de uma konbini. Faça as perguntas típicas (esquentar, sacola, hashi, forma de pagamento, cartão de pontos) e informe o total.'),
];

/* ───────────────────────────── JAPONÊS COTIDIANO ───────────────────────────── */

const dailySet = (id: string, order: number, title: string, subtitle: string, body: string[], examples: Example[]): Lesson => ({
  id: `daily-n5-${id}`, module: 'cotidiano', level: 'N5', order, title, subtitle, estimatedMinutes: 8,
  explanation: [{ heading: title, body }],
  items: phraseItems(`daily-${id}`, examples),
  examples,
});

export const DAILY_LESSONS: Lesson[] = [
  dailySet('essenciais', 1, 'Frases de sobrevivência', 'Para o primeiro dia no Japão', [
    'Com estas frases você consegue se virar em quase qualquer situação.',
    '**すみません** é a palavra mais versátil do japonês: serve para chamar alguém, pedir licença, agradecer e se desculpar.',
  ], [
    { jp: 'すみません', romaji: 'sumimasen', pt: 'com licença / desculpe' },
    { jp: '日本語が少し分かります。', reading: 'にほんごがすこしわかります。', romaji: 'nihongo ga sukoshi wakarimasu.', pt: 'Entendo um pouco de japonês.' },
    { jp: 'もう一度お願いします。', reading: 'もういちどおねがいします。', romaji: 'mō ichido onegai shimasu.', pt: 'Mais uma vez, por favor.' },
    { jp: '英語のメニューはありますか。', reading: 'えいごのメニューはありますか。', romaji: 'eigo no menyū wa arimasu ka.', pt: 'Tem cardápio em inglês?' },
    { jp: 'カードで払えますか。', reading: 'カードではらえますか。', romaji: 'kādo de haraemasu ka.', pt: 'Posso pagar com cartão?' },
  ]),
  dailySet('trem', 2, 'Trem e transporte', '電車に乗る', [
    'O sistema de trens japonês é pontual e muito sinalizado. Estas frases ajudam quando você precisa perguntar algo.',
  ], [
    { jp: 'この電車は新宿に行きますか。', reading: 'このでんしゃはしんじゅくにいきますか。', romaji: 'kono densha wa Shinjuku ni ikimasu ka.', pt: 'Este trem vai para Shinjuku?' },
    { jp: '何番線ですか。', reading: 'なんばんせんですか。', romaji: 'nanbansen desu ka.', pt: 'Qual plataforma?' },
    { jp: '乗り換えはどこですか。', reading: 'のりかえはどこですか。', romaji: 'norikae wa doko desu ka.', pt: 'Onde faço baldeação?' },
    { jp: '切符はどこで買えますか。', reading: 'きっぷはどこでかえますか。', romaji: 'kippu wa doko de kaemasu ka.', pt: 'Onde compro a passagem?' },
  ]),
  dailySet('casual', 3, 'Japonês casual', 'Entre amigos', [
    'Entre amigos, os japoneses deixam o ～ます de lado e usam formas curtas. Use só com pessoas próximas!',
    '**うん** = sim, **ううん** = não, **まじ？** = sério?, **やばい** = incrível / terrível (depende do contexto).',
  ], [
    { jp: '元気？', reading: 'げんき？', romaji: 'genki?', pt: 'Tudo bem?' },
    { jp: 'うん、元気だよ。', reading: 'うん、げんきだよ。', romaji: 'un, genki da yo.', pt: 'Sim, tô bem.' },
    { jp: 'また明日ね。', reading: 'またあしたね。', romaji: 'mata ashita ne.', pt: 'Até amanhã!' },
    { jp: 'これ、めっちゃおいしい！', romaji: 'kore, meccha oishii!', pt: 'Isso é muito gostoso!' },
  ]),
  dailySet('keigo', 4, 'Educação e etiqueta', '丁寧な表現', [
    'Expressões de cortesia usadas em casas, empresas e lojas.',
    'Ao entrar na casa de alguém, diga **おじゃまします**; ao sair, **おじゃましました**.',
  ], [
    { jp: 'おじゃまします。', romaji: 'ojama shimasu.', pt: 'Com licença (ao entrar na casa de alguém).' },
    { jp: 'お疲れ様です。', reading: 'おつかれさまです。', romaji: 'otsukaresama desu.', pt: 'Bom trabalho / obrigado pelo esforço.' },
    { jp: 'よろしくお願いします。', reading: 'よろしくおねがいします。', romaji: 'yoroshiku onegai shimasu.', pt: 'Conto com você.' },
    { jp: '失礼します。', reading: 'しつれいします。', romaji: 'shitsurei shimasu.', pt: 'Com licença (ao entrar/sair de uma sala).' },
  ]),
];
