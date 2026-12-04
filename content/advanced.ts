import type { JlptLevel, LessonStub, ModuleId } from './types.ts';

/**
 * Lessons from N4 to N1. Their syllabus (topic) is fixed here; the full
 * content is written by the Sensei (Gemini) the first time any student opens
 * the lesson, validated against a schema and cached in the database.
 */
type Row = [title: string, topic: string];

const SYLLABUS: Partial<Record<ModuleId, Partial<Record<JlptLevel, Row[]>>>> = {
  kanji: {
    N4: [
      ['Kanji N4: casa e rotina', '8 kanji do JLPT N4 ligados a casa e rotina: 家 室 起 寝 朝 昼 夕 洗'],
      ['Kanji N4: estudo e trabalho', '8 kanji do JLPT N4 sobre estudo e trabalho: 勉 強 習 試 験 仕 事 働'],
      ['Kanji N4: sentimentos e pensamento', '8 kanji do JLPT N4: 思 考 知 意 味 楽 悪 急'],
      ['Kanji N4: cidade e transporte', '8 kanji do JLPT N4: 町 村 区 都 地 図 館 運'],
    ],
    N3: [
      ['Kanji N3: sociedade', '8 kanji do JLPT N3 sobre sociedade: 政 治 経 済 際 民 権 法'],
      ['Kanji N3: emoções', '8 kanji do JLPT N3 sobre emoções: 感 情 怒 悲 喜 恥 怖 驚'],
      ['Kanji N3: saúde e corpo', '8 kanji do JLPT N3: 健 康 痛 治 血 骨 息 疲'],
    ],
    N2: [
      ['Kanji N2: negócios', '8 kanji do JLPT N2 usados em negócios: 契 約 締 販 輸 財 貿 賃'],
      ['Kanji N2: notícias', '8 kanji do JLPT N2 frequentes em notícias: 災 被 避 犯 捜 撃 爆 汚'],
    ],
    N1: [
      ['Kanji N1: textos acadêmicos', '8 kanji do JLPT N1 de textos acadêmicos: 概 譲 披 顕 掌 諮 閲 遂'],
      ['Kanji N1: literatura', '8 kanji do JLPT N1 de literatura: 儚 憂 慕 粛 哀 寂 虚 朽'],
    ],
  },
  vocabulario: {
    N4: [
      ['Viagens e hospedagem', 'Vocabulário JLPT N4 de viagens: reservar, hotel, bagagem, passaporte, turismo'],
      ['Saúde e corpo', 'Vocabulário JLPT N4 de saúde: resfriado, febre, remédio, hospital, partes do corpo'],
      ['Trabalho e escritório', 'Vocabulário JLPT N4 de trabalho: reunião, chefe, documento, hora extra, salário'],
      ['Verbos de transição', 'Pares de verbos transitivos/intransitivos N4: 開ける/開く, 閉める/閉まる, 付ける/付く, 始める/始まる'],
    ],
    N3: [
      ['Relacionamentos', 'Vocabulário JLPT N3 de relacionamentos e emoções'],
      ['Meio ambiente', 'Vocabulário JLPT N3 sobre natureza e meio ambiente'],
      ['Tecnologia', 'Vocabulário JLPT N3 sobre tecnologia e internet'],
    ],
    N2: [
      ['Economia', 'Vocabulário JLPT N2 de economia e finanças'],
      ['Expressões idiomáticas', 'Expressões idiomáticas comuns (慣用句) de nível N2 com partes do corpo: 気になる, 顔が広い, 手を貸す'],
    ],
    N1: [
      ['Política e direito', 'Vocabulário JLPT N1 de política e direito'],
      ['Yojijukugo', 'Expressões de quatro kanji (四字熟語) frequentes no JLPT N1'],
    ],
  },
  gramatica: {
    N4: [
      ['～ています', 'Forma ～ています: ação em progresso e estado resultante'],
      ['～たことがある', '～たことがある: experiências passadas'],
      ['～たり～たりする', '～たり～たりする: listar ações de forma não exaustiva'],
      ['～なければならない', '～なければならない／～なくてもいい: obrigação e dispensa'],
      ['～てもいい', '～てもいいです／～てはいけません: permissão e proibição'],
      ['～と思う', '～と思います: dar opinião com forma simples'],
      ['Forma potencial', 'Forma potencial (可能形): 食べられる, 話せる, できる'],
      ['Condicionais ～たら／～ば', 'Condicionais ～たら e ～ば: diferenças e usos'],
      ['Voz passiva', 'Voz passiva (受身形): ～られる, incluindo passiva de incômodo'],
      ['～そうだ', '～そうです: aparência (おいしそう) e boato (～そうです)'],
    ],
    N3: [
      ['～ようだ／～みたい', '～ようだ e ～みたいだ: suposição e semelhança'],
      ['～らしい', '～らしい: boato e "típico de"'],
      ['～ばかり', '～たばかり e ～てばかりいる'],
      ['～わけ', '～わけだ／～わけではない／～わけがない'],
      ['～ために', '～ために: finalidade e causa'],
      ['～ことにする／～ことになる', '～ことにする (decisão própria) × ～ことになる (decisão externa)'],
    ],
    N2: [
      ['～わけにはいかない', '～わけにはいかない: não poder fazer por razões morais ou sociais'],
      ['～ものの', '～ものの: embora, apesar de'],
      ['～に違いない', '～に違いない: com certeza, sem dúvida'],
      ['～ざるを得ない', '～ざるを得ない: não ter escolha senão'],
      ['～をきっかけに', '～をきっかけに: a partir de, motivado por'],
    ],
    N1: [
      ['～をもって', '～をもって: por meio de / a partir de (formal)'],
      ['～ならでは', '～ならではの: característico de, só possível com'],
      ['～んばかりに', '～んばかりに: como se fosse, quase'],
      ['～をよそに', '～をよそに: ignorando, indiferente a'],
      ['～にかたくない', '～にかたくない: não é difícil (imaginar, compreender)'],
    ],
  },
  leitura: {
    N4: [['Carta para um amigo', 'Texto N4: e-mail informal contando uma viagem, usando ～たり～たり e ～たことがある'], ['Aviso do prédio', 'Texto N4: aviso de condomínio sobre coleta de lixo']],
    N3: [['Coluna de opinião', 'Texto N3: coluna curta sobre o uso de smartphones por jovens'], ['Notícia local', 'Texto N3: notícia sobre um festival de verão']],
    N2: [['Ensaio', 'Texto N2: ensaio sobre trabalho remoto no Japão']],
    N1: [['Editorial', 'Texto N1: editorial sobre envelhecimento da população']],
  },
  escuta: {
    N4: [['Recados telefônicos', 'Frases N4 de recados e ligações telefônicas'], ['Planos de fim de semana', 'Frases N4 sobre planos e convites']],
    N3: [['Instruções no trabalho', 'Frases N3 de instruções e pedidos no trabalho']],
    N2: [['Entrevista', 'Frases N2 de uma entrevista de emprego']],
    N1: [['Palestra', 'Frases N1 de uma palestra acadêmica']],
  },
  pronuncia: {
    N4: [['Acento tonal', 'Pares mínimos de acento tonal: 箸/橋, 雨/飴, 柿/牡蠣']],
    N3: [['Ritmo e entonação', 'Entonação de perguntas e frases com ね e よ']],
    N2: [['Fala rápida', 'Contrações da fala natural: ～ちゃう, ～てる, ～なきゃ']],
    N1: [['Keigo falado', 'Pronúncia fluente de expressões de keigo formal']],
  },
  conversacao: {
    N4: [['No médico', 'Consulta médica: descrever sintomas'], ['Convite', 'Convidar e recusar educadamente']],
    N3: [['Reclamação', 'Fazer uma reclamação educada em um hotel'], ['Opinião', 'Dar e defender opiniões sobre um filme']],
    N2: [['Entrevista de emprego', 'Entrevista de emprego em uma empresa japonesa']],
    N1: [['Negociação', 'Negociação formal de contrato com keigo']],
  },
  cotidiano: {
    N4: [['Correio e banco', 'Frases para correio, banco e prefeitura'], ['Gírias leves', 'Expressões coloquiais comuns entre jovens']],
    N3: [['Keigo no trabalho', 'Sonkeigo e kenjōgo no ambiente de trabalho']],
    N2: [['Emails formais', 'Expressões de e-mails formais de negócios']],
    N1: [['Discursos', 'Expressões de cerimônias e discursos formais']],
  },
};

const slug = (s: string): string =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ぁ-んァ-ヶ一-龯ー]+/g, '-').replace(/^-|-$/g, '');

export function advancedStubs(): LessonStub[] {
  const stubs: LessonStub[] = [];
  for (const [module, levels] of Object.entries(SYLLABUS) as [ModuleId, Partial<Record<JlptLevel, Row[]>>][]) {
    for (const [level, rows] of Object.entries(levels) as [JlptLevel, Row[]][]) {
      rows.forEach(([title, topic], i) => {
        stubs.push({
          id: `gen-${module}-${level.toLowerCase()}-${i + 1}-${slug(title)}`,
          module,
          level,
          order: i + 1,
          title,
          subtitle: 'Aula escrita pelo Sensei AI',
          estimatedMinutes: 12,
          generated: true,
          topic,
        });
      });
    }
  }
  return stubs;
}
