# NIPPON AI · 日本語の先生

Plataforma para aprender japonês do zero até o N1, com um professor de IA (o **Sensei**), conversa por voz, repetição espaçada (FSRS) e um plano diário que se ajusta ao seu desempenho.

Tudo roda na sua máquina: o banco é um arquivo SQLite local, a IA usa o plano gratuito da **Groq** (ou, se preferir, do Google Gemini) e a voz é uma **voz natural do Gemini** gerada pelo próprio app (30 vozes, você escolhe a sua), igual em qualquer computador ou celular.

---

## Requisitos

- **Node.js 22.13 ou mais novo** (usa o módulo nativo `node:sqlite`; testado no Node 24)
- Uma **chave gratuita da Groq**: <https://console.groq.com/keys> (ou do Gemini: <https://aistudio.google.com/apikey>)
- Para a voz natural: a mesma **chave do Gemini** (veja "Voz natural do app")
- Para falar com o Sensei pelo microfone: **Chrome, Edge ou Safari**

## Instalação

```bash
npm install
cp .env.example .env      # no Windows: copy .env.example .env
```

Abra o `.env` e cole sua chave em `GROQ_API_KEY=`. Sem a chave o app funciona normalmente (aulas N5, exercícios, revisão, plano, progresso), mas o Sensei, os exercícios gerados por IA e as aulas N4–N1 ficam desativados, com aviso na tela.

## Executar

| Comando | O que faz |
|---|---|
| `npm run dev` | Desenvolvimento: API em `:8787` + site em <http://localhost:5173> (com recarga automática) |
| `npm run build` | Verifica os tipos e gera o site em `dist/` |
| `npm start` | Produção: um único servidor em `PORT` serve o site e a API |
| `npm test` | Roda os 67 testes (integração da API + lógica) |
| `npm run test:coverage` | Testes com relatório de cobertura |

Abra o site, crie uma conta (fica só no seu banco local), escolha seu nível e comece.

## Variáveis de ambiente (`.env`)

| Variável | Padrão | Descrição |
|---|---|---|
| `AI_PROVIDER` | `groq` | `groq` ou `gemini`. Sem valor, usa o provedor cuja chave estiver preenchida. |
| `GROQ_API_KEY` | — | Chave da Groq. **Só o servidor a lê**; nunca vai para o navegador. |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Modelo principal da Groq |
| `GROQ_FALLBACK_MODEL` | `openai/gpt-oss-20b` | Usado quando o principal está sobrecarregado ou não responde. Vazio desativa. |
| `GROQ_BASE_URL` | `https://api.groq.com/openai/v1` | Endpoint padrão da Groq (compatível com OpenAI) |
| `GEMINI_API_KEY` | — | Chave do Gemini, para `AI_PROVIDER=gemini` |
| `GEMINI_MODEL` | `gemini-3.6-flash` | Modelo principal do Gemini |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.6-flash` | Modelo reserva do Gemini. Vazio desativa. |
| `TTS_PROVIDER` | `gemini` se houver `GEMINI_API_KEY` | Motor da voz do app: `gemini` ou `azure` |
| `GEMINI_TTS_MODEL` | `gemini-3.8-flash-tts` | Modelo de voz do Gemini |
| `GEMINI_TTS_FALLBACK_MODEL` | `gemini-3.8-flash-lite-tts` | Modelo de voz reserva (vazio desativa) |
| `TTS_VOICE` | `Kore` | Voz padrão do Gemini; cada aluno pode trocar em Configurações |
| `AZURE_SPEECH_KEY` | — | Chave do Azure AI Speech para a voz natural. Sem ela, o app usa a voz do navegador. |
| `AZURE_SPEECH_REGION` | `eastus` | Região do recurso Speech no Azure |
| `TTS_VOICE_JA` | `ja-JP-NanamiNeural` | Voz japonesa (feminina) |
| `TTS_VOICE_PT` | `pt-BR-FranciscaNeural` | Voz portuguesa (feminina) |
| `API_PORT` | `8787` | Porta da API no modo `dev` (o Vite repassa `/api` para ela) |
| `PORT` | `8787` | Porta do servidor no modo `start` |
| `DATABASE_PATH` | `./data/nippon.db` | Arquivo SQLite (criado automaticamente) |
| `APP_ORIGIN` | `http://localhost:5173` | Origem do site |

## Funcionalidades

- **Dashboard**: saudação, nível e progresso, sequência de dias, meta diária, tempo de estudo, palavras aprendidas, kanji dominados, gráfico de 30 dias, pontos fracos e progresso por módulo.
- **Sensei AI** (Groq ou Gemini): conversa em português e japonês, corrige erros com explicação, dá exemplos, faz perguntas, simula situações (restaurante, estação, trabalho…). Conhece seu nível, suas estatísticas e seus erros recentes, e mantém uma **memória pedagógica** salva no banco (pontos fortes, dificuldades, erros recorrentes, próximos focos), atualizada a cada 6 mensagens. As respostas chegam em streaming.
- **Voz**: reconhecimento de fala em pt-BR ou ja-JP, texto reconhecido na tela, respostas faladas (alternando voz japonesa e portuguesa no mesmo texto), modo conversa contínua com botão de iniciar e encerrar, e histórico salvo.
- **10 módulos**: Hiragana, Katakana, Kanji, Vocabulário, Gramática, Leitura, Escuta, Pronúncia, Conversação e Japonês cotidiano, organizados por JLPT N5→N1.
  - **N5**: conteúdo escrito à mão (todos os kana, cerca de 90 kanji, 120 palavras, 12 pontos de gramática, textos, diálogos).
  - **N4–N1**: ementa definida; cada aula é **gerada pela IA na primeira vez que é aberta**, validada e guardada no banco.
- **Exercícios**: múltipla escolha, JP→PT, PT→JP, completar lacunas, identificar kanji, reconhecer áudio, ditado, ordenar palavras, escrever em japonês (digite em romaji e o texto vira kana), pronúncia por microfone e exercícios criados pelo Sensei a partir dos seus erros.
- **Revisão espaçada FSRS** (`ts-fsrs`): os itens de cada aula concluída entram no baralho. Errar um exercício reagenda o item. O app mostra o próximo intervalo de cada botão.
- **Plano do dia**: montado por regras a partir das suas estatísticas (revisões vencidas, módulos com precisão baixa, próxima aula). Pode ser ajustado pelo Sensei com um clique.
- **Tema escuro e claro**, layout para celular e desktop, atalhos de teclado (1–4, Enter, espaço).

## Voz natural do app

As letras, palavras, frases e respostas do Sensei são lidas por uma voz natural gerada no servidor do app com o **Gemini TTS**. O som é igual em qualquer aparelho, sem instalar nada no Windows ou no celular. Uma única voz lê o português e o japonês, com a pronúncia certa de cada língua.

Como ativar:

1. Coloque sua chave do Google AI Studio em `GEMINI_API_KEY` no `.env` (a mesma do Sensei, se você usa o Gemini) e deixe `TTS_PROVIDER=gemini`.
2. Reinicie a API. O terminal mostra "Voz do app: ativa (Gemini, voz Kore)".
3. Em **Configurações → Voz do app**, escolha entre as 30 vozes (femininas e masculinas) e toque em **Ouvir** para comparar.

A velocidade escolhida em Configurações é passada ao Gemini como instrução de estilo ("devagar e claro"), porque o modelo não tem um controle numérico de velocidade.

**Cota:** o plano gratuito do Gemini para voz é pequeno e o Google muda os limites com frequência. Por isso cada frase é gerada uma vez e guardada em `data/tts-cache`: ouvir de novo não gasta nada. Quando a cota do modelo principal acaba, o app tenta o modelo reserva; se ele também estiver sem cota, usa a voz do navegador até a cota renovar. A chave fica só no servidor.

**Alternativa Azure:** com `TTS_PROVIDER=azure` e uma chave gratuita do Azure AI Speech (plano F0, 500 mil caracteres por mês) em `AZURE_SPEECH_KEY`, o app usa as vozes neurais Nanami (japonês) e Francisca (português). Crie o recurso **Speech** em <https://portal.azure.com>, copie a KEY 1 e a região para o `.env`.

## Escrita à mão

Nas aulas de hiragana e katakana, cada letra nova começa com **traçado**: a letra aparece clarinha e você passa o dedo (ou o mouse) por cima, traço por traço, a partir do ponto vermelho. Depois escreve de novo **sem guia**. Os exercícios "escreva em kana" também são feitos desenhando, um caractere por vez; respostas longas (mais de 6 caracteres) continuam no teclado, e há sempre o botão "Usar teclado".

Cada traço é conferido quando você levanta o dedo: forma, posição e direção. Traço ao contrário recebe o aviso "Direção invertida". Depois de alguns erros no mesmo traço, o app mostra como ele é feito (e a resposta não conta como certa).

A ordem dos traços vem do **KanjiVG** (© Ulrich Apel, CC BY-SA 3.0, <https://kanjivg.tagaini.net>), já incluído em `src/data/kana-strokes.json`. Para gerar de novo: `npm run strokes`.

## App no celular

O NIPPON AI é um **PWA**: no celular ele pode ser instalado na tela inicial e abre em tela cheia, como um aplicativo, com ícone próprio. Durante os exercícios os menus somem (modo foco), a resposta aparece numa barra verde ou vermelha no rodapé e há um som curto de acerto e de erro.

O celular precisa acessar o servidor por **https** (exigência dos navegadores para instalar app e usar o microfone):

1. No computador: `npm run build` e depois `npm start` (servidor na porta 8787).
2. Exponha essa porta com https. A forma mais simples e gratuita é um túnel, por exemplo o Cloudflare Tunnel: `cloudflared tunnel --url http://localhost:8787` mostra um endereço `https://….trycloudflare.com` (o computador precisa ficar ligado; o endereço muda a cada vez). Para ficar no ar sempre, hospede o servidor num serviço com disco persistente para o SQLite.
3. Abra esse endereço no Chrome do celular → menu ⋮ → **Instalar app**. No iPhone: Safari → Compartilhar → **Adicionar à Tela de Início**. Em Configurações → "App no celular" também há o botão **Instalar app**.

## Voz por navegador

| Navegador | Fala (TTS) | Reconhecimento (STT) |
|---|---|---|
| Chrome / Edge (desktop e Android) | ✅ | ✅ (usa o serviço de voz do navegador, precisa de internet) |
| Safari (macOS / iOS) | ✅ | ✅ |
| Firefox | ✅ | ❌ (o app avisa e oferece digitação) |

Isto vale só quando a voz natural do app não está ativada. A voz japonesa do navegador depende das vozes do navegador e do sistema. O **Google Chrome** (voz "Google 日本語") e o **Microsoft Edge** (vozes "Online (Natural)") já trazem voz japonesa. Outros navegadores, como o painel embutido de alguns apps, podem não ter nenhuma: aí o app mostra um aviso em vez de ficar mudo. Para ter a voz em qualquer navegador no Windows: **Configurações → Hora e idioma → Fala → Adicionar vozes → Japonês**.

## Arquitetura

```
content/   Currículo compartilhado (kana, kanji, vocabulário, gramática, habilidades, ementa N4–N1)
server/    API Express 5 + SQLite (node:sqlite)
  auth.ts      cadastro/login (scrypt), sessão em cookie httpOnly
  ai.ts        escolhe o provedor de IA (AI_PROVIDER)
  groq.ts      cliente da Groq (API compatível com OpenAI, streaming SSE, JSON Schema)
  gemini.ts    cliente REST do Gemini
  ai-http.ts   timeouts, retry, modelo reserva e validação compartilhados
  tts.ts       voz natural do app (cache em disco e rota /api/tts)
  tts-engines.ts  motores de voz: Gemini TTS e Azure AI Speech
  sensei.ts    chat, memória pedagógica, exercícios gerados
  lessons.ts   módulos, aulas, geração N4–N1, conclusão
  srs.ts       FSRS: sessão, avaliação, baralho
  plan.ts      plano diário (regras + IA)
  stats.ts     estatísticas, sequência, tempo de estudo
src/       React 19 + TypeScript + Tailwind v4
  pages/       Dashboard, Sensei, Aprender, Aula, Revisão, Plano, Prática, Progresso, Configurações
  lib/         cliente da API, voz, gerador de exercícios, utilitários de japonês
tests/     Vitest: integração da API (IA falsa) e lógica
```

## Segurança

- A chave da IA fica só no servidor: a da Groq vai no header `Authorization: Bearer`, a do Gemini no header `x-goog-api-key`. Nunca na URL nem no navegador.
- Senhas com **scrypt** e salt. A sessão é um token aleatório em cookie `httpOnly` + `SameSite=Strict`, e só o hash do token é gravado no banco.
- Toda requisição que altera dados exige o header `X-Requested-With` (proteção CSRF extra).
- Entradas validadas com **zod**, consultas SQL só com parâmetros, limite de requisições no login e nas chamadas de IA, e cabeçalhos de segurança (CSP, `X-Frame-Options`, etc.).
- Cada usuário só acessa os próprios dados (há teste de isolamento entre contas).

## Problemas comuns

- **"O serviço está instável / o Sensei demorou demais"**: o plano gratuito às vezes fica sem capacidade. O app tenta de novo e passa para o modelo reserva. Se continuar, troque o modelo no `.env` (lista em <https://console.groq.com/docs/models>).
- **Sem som nas letras e frases**: ative a voz natural do app (`GEMINI_API_KEY` com `TTS_PROVIDER=gemini`, veja "Voz natural do app"). Sem ela, o navegador precisa ter voz japonesa própria.
- **"Cota esgotada"**: o plano gratuito tem limite por minuto e por dia. Espere um pouco.
- **Microfone não funciona**: use Chrome/Edge/Safari, permita o microfone e acesse por `localhost` ou HTTPS.
- **Começar do zero**: pare o servidor e apague a pasta `data/`.
