# LP Salário-Maternidade — Dra. Halia Georgete Lima Pimenta · OAB/MA 19.117

> Landing page de direct response, mobile first, com o quiz como ferramenta central de conversão
> e qualificação. Dados do cliente e pendências em `DADOS-CLIENTE.md` (fora do repositório).

No ar em **https://lp-haliapimenta.vercel.app** · repositório
`github.com/huggomagelo-commits/lp-haliapimenta` · deploy automático a cada push na `main`.

| Arquivo | O que é |
|---|---|
| `index.html` | A página |
| `styles.css` | Estilos (também usado pelas páginas legais) |
| `legal.css` | Tipografia de documento das páginas legais |
| `script.js` | Quiz, UTM, rastreamento, interações |
| `politica-privacidade.html` | Política de Privacidade (LGPD) |
| `termos-de-uso.html` | Termos de Uso |
| `vercel.json` | Cache e headers de segurança |
| `img/logo.png` | Brasão MP — header, rodapé e favicon |
| `img/halia.jpg` | Retrato de estúdio da Dra. Halia, 960×1200 — seção "A advogada" |
| `img/caso-1.jpg` | Carta de concessão real, dados pessoais tarjados — hero |

A documentação de projeto (`ESTRUTURA.md`, `COPY.md`, `DADOS-CLIENTE.md`, `DESIGN.md`) fica fora
do repositório por conter dados do cliente — está apenas na pasta local.

---

## Deploy

Sem build step — é HTML, CSS e JS estáticos. O `.gitignore` deixa de fora a documentação
interna, a pasta `.claude/` e as cópias soltas das imagens na raiz.

Na Vercel: projeto importado do GitHub, framework **Other**, sem build command, output na raiz.
Publicar é só `git commit` + `git push` na `main`.

### Onde o projeto é editado

| Máquina | Pasta | Observação |
|---|---|---|
| PC do escritório | `D:\LP` | Git e Python instalados; preview `lp` do `.claude/launch.json` |
| Notebook | `OneDrive\Área de Trabalho\design\summit\TNF\LP Halia` | **Sem Git e sem Python.** Preview `lp-notebook` (servidor em PowerShell, porta 8901). Para publicar daqui, instalar o Git: `winget install Git.Git` |

As duas pastas apontam para o mesmo repositório. **Antes de editar numa máquina, `git pull`** —
senão o push da outra conflita.

### Cache

Os arquivos têm nome fixo, sem build que gere hash. Cachear CSS e JS por tempo faz o HTML novo
encontrar o CSS antigo depois de um deploy, e a página quebra para quem já visitou. Por isso
`max-age=0, must-revalidate`: o navegador manda um condicional e recebe `304` quando nada mudou.
Imagens ficam em 1 dia, já que a foto e a logo ainda podem ser trocadas.

`cleanUrls: true` serve `politica-privacidade.html` em `/politica-privacidade`; os links internos
com `.html` são redirecionados e mantêm a query string (UTM).

> ⚠️ **O `vercel.json` não aceita propriedades fora do schema.** Uma chave `comment` dentro de
> `headers[]` faz a validação falhar e o deploy não acontece — silenciosamente, com check `0/1`
> no commit do GitHub e o site continuando no build anterior. JSON não tem comentários; a
> documentação das regras mora aqui.

---

## 1. Hierarquia

```
Header ................ marca + menu (seção atual marcada) + CTA
                        mobile: ☰ no canto esquerdo + marca; o ☰ abre a barra lateral
Hero .................. texto + CTA + 2 destaques  |  cartão da carta de concessão  ← dobra
Números ............... faixa escura: 120 dias · 5 anos · 100% online · < 1 min (contam ao aparecer)
Quem tem direito ...... 6 cartões com ícone
O benefício ........... 2 cartões (CLT + contribuinte individual) ligados por "+" + ressalva
Relatos ............... 7 depoimentos reais (4 do WhatsApp, 3 do Google) como mensagens, em faixa contínua
Dúvida + base legal ... bloco escuro: "Isso é legal?" + cartão com arts. 71–73, 15 e 103
Como funciona ......... 4 compromissos com ícone + 4 etapas ligadas por linha
Verificação ........... 1ª pergunta do quiz na própria página
A advogada ............ retrato com selo OAB + "Prazer, sou a Halia" + 3 selos + CTA
Dúvidas ............... 5 perguntas com ícone +/−
Rodapé ................ navegação, contato, institucional, bloco legal
[ Barra fixa de CTA — mobile, entra ao sair do hero ]
```

Toda seção termina com o mesmo CTA, "Verificar minha situação", que abre o quiz. Cada botão tem
um `data-quiz` diferente, que vira o parâmetro `origem` no rastreamento (`header`, `hero`,
`identificacao`, `beneficio`, `atendimento`, `advogada`, `faq`, `barra_fixa`, `menu`). A pergunta
da seção Verificação usa `origem: verificacao_pagina` e abre o quiz já na 2ª pergunta.

O menu do header funciona também como **sitelinks** nos anúncios.

### Navegação

- **Desktop:** menu no topo; o link da seção visível ganha sublinhado dourado (`.ativo`).
- **Mobile:** o botão de três linhas, no canto superior esquerdo, abre uma barra lateral com as 8
  seções numeradas, o CTA do quiz e o WhatsApp. Fecha no ×, no fundo escuro, com Esc ou ao
  escolher um link. O foco fica preso no painel enquanto aberto e volta ao botão ao fechar; a
  página não rola por trás. A seção atual aparece marcada também ali.

### Carta de concessão no hero

O cartão do hero mostra uma **carta de concessão real** (`img/caso-1.jpg`, 900×1125). Com a
`<img>` presente, o CSS mostra o selo **"Caso real"** e a legenda "Carta de concessão emitida…
Dados pessoais da cliente ocultos". Sem a imagem, o cartão volta ao documento ilustrativo e não
afirma caso nenhum.

**Como a imagem foi gerada (repetir assim em cartas novas):**

1. Só a **página 1** do PDF. A página 2 tem QR code e código de autenticidade, que permitem a
   qualquer pessoa baixar o documento original no Meu INSS — nunca publicar.
2. Página renderizada em PNG pelo renderizador de PDF do próprio Windows (WinRT
   `Windows.Data.Pdf`), sem enviar o arquivo a nenhum serviço.
3. **Tarjas sólidas** (pixels substituídos, não desfoque) sobre: nome da titular, CPF, número
   do benefício, banco/agência e endereço da agência. Ficam visíveis: valor, datas, espécie.
4. Recorte 4:5 e exportação como JPEG novo, sem metadados (conferido: sem Exif/XMP).
5. O PDF original não entra no repositório.

---

## 2. O quiz

**Sem número fixo de perguntas.** O fluxo ramifica — de 1 a 4 perguntas —, então a página promete
*"leva menos de um minuto"* e o progresso aparece como **"Análise 45% concluída"**.

```
Quando o bebê nasceu/vai nascer?            15%
├─ há mais de 5 anos      → saída: prazo
├─ ainda não engravidei   → saída: antes da hora
└─ grávida / <1 ano / 1-5 anos
   │
   Qual o seu vínculo?                      45%
   ├─ nunca contribuí     → saída: sem vínculo
   └─ CLT / MEI / doméstica / rural / graça
      │
      ├─ grávida → Para quando é o parto?   72%
      └─ já nasceu → Já pediu ao INSS?      72%
                     └─ negado → Tem a carta?  86%
      │
      Analisando suas respostas             92%
      Resultado                            100%
```

As perguntas extras não existem por volume:

- **"Para quando é o parto?"** segmenta urgência. Resposta "neste mês" mostra o aviso de
  prioridade na tela final e marca `urgente` no evento `qualified`.
- **"Tem a carta de negativa?"** define se a equipe consegue ler o motivo real da recusa já na
  primeira conversa.

As três saídas levam ao Instagram do escritório (`@m.p_advocacia`), que fala dos demais
benefícios do INSS.

**UX:** uma pergunta por tela · alvos de 64–66px · avanço automático no clique · nenhum dropdown
· nenhum campo de digitação · botão Voltar com histórico real · modal em `100dvh` no mobile.

### A tela "Analisando"

Três checagens aparecem em sequência antes do resultado (~1,7s). Os itens descrevem a avaliação
que de fato acontece com as respostas — prazo de 5 anos, vínculo, qualidade de segurada. Separa
`quiz_complete` de `qualified`.

### A mensagem do WhatsApp

O resultado monta a mensagem com as respostas, para que a equipe não precise perguntar de novo:

```
Olá! Vim pelo site e fiz a verificação.

Bebê: nasceu há menos de 1 ano
Na época: MEI, autônoma ou pagava por conta
INSS: pedi e foi negado
Carta de negativa: tenho a carta em mãos

Quero saber se tenho direito ao salário-maternidade.

Origem: facebook / nome-da-campanha / conjunto / anuncio
```

O horário mostrado abaixo do botão muda conforme o dia e a hora (seg–sex, 8h–18h, no relógio do
aparelho de quem acessa).

---

## 3. UTM

Capturados de `utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, gclid,
ttclid`. Persistem em `sessionStorage`, sobrevivem à ida e volta da Política de Privacidade e
são propagados nos links internos.

**Se a URL traz qualquer parâmetro de campanha, o conjunto é substituído — não mesclado.**
Mesclar fazia o `utm_content` de um anúncio antigo vazar para a atribuição do anúncio atual.

### ⚠️ A UTM precisa estar na URL do anúncio

**Chrome, Brave, Firefox e Safari apagam o `fbclid` da URL antes da página carregar.** Se o
anúncio mandar só o `fbclid`, não chega nada — e o navegador in-app do Instagram normalmente
também não envia referrer.

### Dedução de origem quando falta UTM

| Situação | Resultado |
|---|---|
| Navegador in-app do Instagram (user agent) | `instagram / social_inapp` |
| Navegador in-app do Facebook (`FBAN`, `FBAV`) | `facebook / social_inapp` |
| `fbclid` sobreviveu | `facebook / paid_sem_utm` |
| `gclid` presente | `google / paid_sem_utm` |
| Tem referrer | `<dominio> / referral` |
| Nada identificável | `desconhecido / desconhecido` |

**"desconhecido", não "direto".** Rotular de direto o que não se consegue identificar faz
tráfego pago parecer orgânico no relatório.

### ⚠️ A origem aparece na mensagem do WhatsApp

É o que permite atribuir a conversa a um anúncio. **Mas a lead lê isso.** Duas opções:

1. Nomear campanhas de forma apresentável — recomendado
2. `CFG.origemNaMensagem = false` no `script.js`, e atribuir só pelo Pixel

**Sugestão de URL no anúncio:**
```
?utm_source=facebook&utm_medium=paid&utm_campaign={{campaign.name}}
&utm_term={{adset.name}}&utm_content={{ad.name}}
```

Anúncio pode abrir o quiz direto com `?quiz=1` ou `#quiz`.

---

## 4. Rastreamento

`CFG.pixelId` no `script.js` — Pixel **1887940685517084**. Todo evento vai para o `dataLayer`
com todos os parâmetros, e para o `fbq` (Pixel) **só com parâmetros de funil**.

### O que o Meta recebe — e o que não recebe

O `track()` filtra os parâmetros antes de chamar o `fbq`. Passam só:

`etapa` · `etapas` · `progresso` · `origem` · `profundidade` · `utm_source` · `utm_campaign` · `utm_content`

**Nunca vão para o Meta:** a resposta de cada pergunta, o perfil (gestante/pós-parto), o vínculo,
o motivo da saída e a pergunta do FAQ aberta. São dado de saúde ou permitem inferi-lo:

- a Política de Privacidade promete que o conteúdo das respostas não sai do navegador;
- o Meta restringe Pixels que recebem informação de saúde, o que pode limitar a otimização da
  campanha ou a conta de anúncios.

O detalhe completo continua no `dataLayer`. Hoje não há GTM instalado, então ele não sai do
navegador. **Se um dia instalar GTM, não repassar esses campos para o Meta nem para outra
ferramenta.** Ao criar um parâmetro novo de evento, ele só chega ao Pixel se for incluído na
lista `PERMITIDOS`.

### Eventos

| Evento | Quando | Parâmetros no dataLayer | Vai ao Meta com |
|---|---|---|---|
| `page_view` | Carregamento | — | — (Pixel manda `PageView`) |
| `cta_click` | Clique num CTA do quiz | `origem` | `origem` |
| `quiz_start` | Abertura do quiz | `origem` | `origem` |
| `quiz_step` | Cada resposta | `etapa`, `pergunta`, `resposta` | `etapa` |
| `quiz_complete` | Fim da análise | `etapas` | `etapas` |
| `quiz_abandon` | Fechar o quiz sem concluir | `etapa`, `progresso` | `etapa`, `progresso` |
| `qualified` | Resultado positivo | `perfil`, `vinculo`, `urgente` | — |
| `unqualified` | Tela de saída | `motivo` | — |
| `whatsapp_click` | Clique no WhatsApp | `origem`, `perfil` | `origem` |
| `whatsapp_bypass` | "Falar no WhatsApp" do hero, sem quiz | `origem` | `origem` |
| `instagram_redirect` | Clique numa saída | `motivo` | — |
| `quiz_restart` | "Refazer" | `etapa` | `etapa` |
| `scroll_depth` | 25/50/75/100% | `profundidade` | `profundidade` |
| `faq_open` | Abrir uma pergunta | `pergunta` | — |
| `consentimento` | Aceite ou recusa de cookies | `escolha` | só dataLayer |
| `relatos_interacao` | Arrastar ou usar as setas dos relatos (1ª vez por gesto) | `origem` (`arrastar`/`seta`) | só dataLayer |
| `menu_abrir` | Abrir a barra lateral no mobile | — | só dataLayer |
| `menu_navegar` | Escolher uma seção na barra lateral | `origem` (id da seção) | só dataLayer |

Todos levam também `utm_source`, `utm_campaign` e `utm_content`.

**`quiz_abandon`** é o mais útil para otimizar: mostra em qual pergunta o funil vaza.
**`whatsapp_bypass`** acima de ~25% dos cliques de WhatsApp indica quiz pesado demais.

### Eventos padrão do Meta

`whatsapp_click` com `origem: "quiz"` → **`Lead`** · `quiz_start` → `ViewContent`

**Otimize as campanhas para `Lead`**, não para PageView. O `Lead` dispara só quando quem
terminou o quiz sai para o WhatsApp — o único clique que chega já qualificado (gestante ou
dentro do prazo, com vínculo), e por isso o único sinal que vale ensinar ao Meta.

Ficam de fora do `Lead`, de propósito:

| Não conta como Lead | Por quê |
|---|---|
| `whatsapp_bypass` (atalho "prefiro falar direto") | Chega ao WhatsApp sem nenhuma qualificação. Junto com o lead do quiz, faria o Meta buscar quem pula etapas. |
| `whatsapp_click` com `origem: "rodape"` ou `"pagina"` | Mesmo problema: clique solto, sem caso levantado. |
| `qualified` (chegar na tela de resultado) | Parte das pessoas para ali sem clicar. |

Os três continuam registrados como evento custom no Pixel e no `dataLayer` — dá para ler,
comparar e criar público com eles. Só não entram na coluna de conversão que otimiza a entrega.

**Se o volume de `Lead` ficar abaixo de ~50/semana**, o Meta não sai da fase de aprendizado.
Nesse caso otimize para `ViewContent` (abertura do quiz) e use `Lead` como leitura, não como alvo.

### ⚠️ Consentimento vs. volume de eventos

**Está em `imediato`, a pedido do cliente.** O Pixel carrega junto com a página, antes de a
pessoa responder ao banner.

| | `consentimento` | `imediato` (atual) |
|---|---|---|
| Quem ignora o banner | não é medido | é medido |
| Quem aceita | medido | medido |
| Quem **recusa** | não é medido | PageView inicial já saiu; nada depois disso |
| Política publicada | coerente | **divergente** |

A diferença de volume é tipicamente 20–40%: é quanta gente fecha o banner sem responder.

**A recusa explícita continua valendo.** Quem clica em "Recusar" cala o Pixel pelo resto da
visita (`PIXEL_MUDO` em `track`) e nas visitas seguintes o script do Meta nem chega a carregar —
a escolha fica no `localStorage` e é consultada antes de tudo. O único evento que escapa é o
`PageView` disparado no load, antes de haver resposta.

Isso é proposital. "Medir antes de perguntar" é uma escolha de risco que boa parte do mercado
faz; "medir depois de ouvir não" é a que vira processo. São coisas diferentes e o código trata
cada uma do seu jeito.

**O que isso custou na Política:** a tabela do item 4 dizia que o Meta Pixel "Requer
consentimento". Passou a dizer "Ativo por padrão; desativado se você recusar", e o item 3.2
deixou de citar o art. 7º, I. A ressalva de que o `PageView` do load pode sair antes da resposta
ao aviso está declarada no texto
— a Política foi reescrita em 10/12/2026 para acompanhar as duas. Ver `POLITICA-REVISAO.md`.

Voltar atrás é trocar uma palavra: `modoPixel: "consentimento"` em `script.js`.

Para recuperar o que o navegador bloqueia, o caminho é a **API de Conversões do Meta** (server
side). Não implementada: exige backend, e o site é estático.

---

## 4b. Planilha de leads (Google Apps Script)

O site é estático e não tem backend. A planilha é o mais perto disso que dá para chegar sem
servidor: a página manda os eventos para um **Apps Script** vinculado a uma Google Planilha, que
grava e monta o resumo sozinho.

Código em `apps-script/Codigo.gs`, com as instruções de instalação no topo do arquivo.

### Já provisionado

A planilha, o projeto do Apps Script e a implantação **já existem**, na conta
`huggo@suntechmidia.com.br`:

- Planilha: "LP Halia - Leads e qualificacao" (abas Leads, Resumo, Eventos)
- Projeto: "LP Halia - recebedor de eventos", vinculado a ela
- Implantação: App da Web, acesso "Qualquer pessoa"

### Está ligada

Desde 10/12/2026. `CFG.planilha.url` e `token` estão preenchidos em `script.js`, e lead real cai
na aba **Leads** desde então.

### Sobre o token estar no repositório

Está, e é deliberado. **Não existe jeito de esconder.** Quem faz o envio é o navegador do
visitante, então o token tem de chegar ao `script.js`, que qualquer pessoa baixa. Tirar do
repositório público só mudaria onde ele é lido: no GitHub ou no "ver código-fonte".

Duas coisas mantêm isso dentro do aceitável:

1. **O que está exposto é só escrita.** `doPost` grava; `doGet` devolve a contagem de leads e
   mais nada. Token vazado **não lê a planilha**. O risco é spam, não vazamento.
2. **O controle real está no `Codigo.gs`**, não no token: `recusar()` valida formato,
   `limiteSessao()` corta em 60 requisições por sessão por hora, `limiteDiarioLeads()` em 300
   linhas novas por dia, e `sanear()` impede que o payload vire fórmula na planilha.

Se aparecer spam: troque `SEGREDO` no `Codigo.gs`, publique **nova versão** da implantação,
atualize `token` no `script.js`. Leva cinco minutos e invalida o token antigo na hora.

### O proxy `/api/lead` — escrito, esperando duas variáveis

`api/lead.js` já está no repositório: função serverless da Vercel que recebe o lead **sem
token** e acrescenta o token do ambiente antes de repassar ao Apps Script. Com ela a URL `/exec`
e o segredo saem do código público, e rotacionar o token deixa de exigir deploy do site.

**Ainda não está em uso.** O `script.js` continua postando direto no `/exec`, porque trocar antes
das variáveis existirem derrubaria a coleta no intervalo.

Para ligar — **Vercel > o projeto > Settings > Environment Variables**, as duas em *Production*,
*Preview* e *Development*:

| Nome | Valor |
|---|---|
| `LEAD_URL` | a URL `/exec` que hoje está em `CFG.planilha.url` |
| `LEAD_TOKEN` | o mesmo valor de `SEGREDO` no `Codigo.gs` |

Depois **Deployments > o último > Redeploy** (variável nova não entra em deploy já feito), e
confirme em `https://lp-haliapimenta.vercel.app/api/lead`:

```json
{"ok":true,"configurado":true,"destino":"script.google.com"}
```

Com `configurado: true`, a troca no `script.js` é de uma linha — `url: "/api/lead"` e o `token`
vira `""`. Nada mais muda: o envio continua `sendBeacon` com `text/plain`, agora para a própria
origem, onde nem CORS existe.

O que o proxy **não** resolve: `/api/lead` segue aberto a quem quiser postar, e `Origin` se
falsifica fora do navegador. Quem segura abuso continua sendo o `Codigo.gs`. O ganho é o segredo
sair do cliente e a rotação ficar barata — não uma barreira nova.

É também o que destrava a **API de Conversões do Meta**, hoje impossível por falta de backend:
com a função no ar, o mesmo `/api/lead` pode espelhar o evento para o Meta pelo servidor, o que
recupera o que o bloqueador de anúncio e o iOS derrubam no Pixel.

Sem `url` preenchida nada é enviado e a LP funciona exatamente como antes.

**O envio não depende mais do banner de cookies** (`exigeCookies: false`). O banner fala de
medição e publicidade; a planilha existe para atendimento. O que autoriza é o botão "Ver minha
análise" na tela de contato — ato afirmativo da titular, LGPD art. 7º, V e art. 11, I. Para
voltar a exigir o aceite: `exigeCookies: true`.

### Abas

O formato copia o da exportação de formulário nativo do Meta: uma planilha plana, uma linha por
lead, uma coluna por pergunta, com o texto da pergunta no cabeçalho.

| Aba | O que é |
|---|---|
| **Leads** | Uma linha por lead. Gravada pelo script, não por fórmula — **dá para digitar nela**. Filtro ligado. É a aba de trabalho do escritório. |
| **Resumo** | Só fórmulas. Contagem por resposta de cada pergunta, por campanha, por anúncio e por status. |
| **Eventos** | Log bruto, uma linha por evento. Para depurar e para medir abandono. |
| **Falhas** | Só aparece se algum envio quebrar. Se existir, vale olhar. |

**A linha só nasce quando chegam nome e telefone**, na tela de contato. É o mesmo recorte do Meta:
lá também só existe lead quem enviou o formulário. Quem abriu a verificação e desistiu antes
disso aparece só em **Eventos**, e no bloco ABANDONO do Resumo.

Colunas de **Leads**, nesta ordem: Data e hora · Nome · WhatsApp · as 5 perguntas · Falou no
WhatsApp · Origem · Campanha · Anúncio · Dispositivo · Código · Status · Observações.

### As duas colunas que o escritório preenche à mão

`Status` (lista suspensa) e `Observações`, no fim da aba **Leads**, na faixa verde. São elas que
transformam a planilha de um medidor de tráfego num medidor de qualificação: nada no envio
automático sabe se a pessoa respondeu, contratou ou sumiu.

`Status` também decide o descarte: lead com Status preenchido e diferente de "Novo" virou
atendimento e **não é apagado** pelo gatilho de limpeza.

O elo com a conversa é a coluna **Código**: o mesmo código aparece no fim da mensagem de WhatsApp
que a pessoa envia. Achou a conversa, acha a linha.

**Limitação conhecida:** o código só entra na mensagem montada pelo quiz. Quem clica pelo atalho
"prefiro falar direto" ou pelo link do rodapé manda uma mensagem em branco, sem código — essas
linhas não são ligáveis à conversa.

### Nível de dado: `etapas` vs `respostas`

| | `etapas` | `respostas` |
|---|---|---|
| Etapa alcançada, origem, dispositivo, cliques | sim | sim |
| Gravidez, vínculo, prazo, INSS, motivo da saída | **não sai do navegador** | sim |
| Política de Privacidade publicada | coerente | **divergente, ver abaixo** |

Está em `respostas` a pedido do cliente. **A Política publicada foi reescrita em 10/12/2026**
para descrever essa coleta: o item 2 perdeu a afirmação de que a verificação não coleta nada, o
3.1 ganhou parágrafo sobre dado sensível, e o 6 passou a prometer 12 meses.

O que mudou, a discussão de base legal (LGPD art. 7º, V e art. 11, I), o que ainda depende de
decisão dela e o caminho de volta estão em **`POLITICA-REVISAO.md`**, na raiz. **A coleta
continua desligada** (`url` vazia) até a leitura da Dra. Halia.

Com `nivel: "respostas"` e consentimento dado, a página mostra duas coisas que não existem no
nível `etapas`:

- um aviso na primeira pergunta do quiz, com link para a Política;
- o rodapé do quiz troca de "Nenhuma resposta é armazenada" para "Suas respostas ficam sob
  sigilo profissional" — a frase original vira mentira com o registro ligado.

Os três estados (nível, consentimento, url) controlam os dois textos juntos. Se mudar um, confira
os dois.

### Dado sensível na planilha

Gravidez é dado de saúde (LGPD art. 5º, II). Com o nível `respostas`, a planilha vira um
repositório disso. Na prática:

- **Nunca compartilhe por link.** Só convite por e-mail, pessoa a pessoa.
- **O gatilho diário de limpeza é o que cumpre o prazo de descarte.** Se alguém desativar,
  a promessa de retenção deixa de ser verdade. Está em `RETENCAO_LEADS_DIAS` e
  `RETENCAO_EVENTOS_DIAS`.
- **A planilha identifica a pessoa.** Com a tela de contato, nome e WhatsApp ficam ao lado da
  gravidez. Pedido de eliminação (art. 18, VI) se resolve procurando o nome ou o telefone na aba
  **Leads** — ficou mais fácil de atender, e mais obrigatório.

### Duas decisões de implementação que parecem arbitrárias e não são

**`text/plain`, não `application/json`.** O Apps Script não responde a requisição `OPTIONS`. Com
`application/json` o navegador manda preflight de CORS, não recebe resposta e o envio morre antes
de sair. `text/plain` está na lista segura do CORS, então não há preflight. O `doPost` faz o
`JSON.parse` na mão.

**`sendBeacon`, não `fetch`.** O evento mais valioso da LP (`whatsapp_click`) acontece no exato
momento em que a aba é abandonada. Um `fetch` comum seria cancelado no meio. O `sendBeacon`
sobrevive à saída da página. O `fetch` com `keepalive` fica só como reserva.

### Depois de editar o `Codigo.gs`

Implantar > Gerenciar implantações > lápis > Versão: **Nova versão** > Implantar.

Salvar não basta: sem nova versão, a URL `/exec` continua servindo o código antigo. É a pegadinha
nº 1 do Apps Script e custa uma tarde de depuração de algo que já estava certo.

---

## 5. Urgência

Só urgência real. Nada de contador regressivo ou "últimas vagas" — em site de advogado isso é
risco de publicidade irregular além de queimar confiança.

- **Prazo de 5 anos** — na chamada do hero, na faixa do art. 103 e na saída "prazo" do quiz
- **Período de graça** — no card "grávida e desempregada" e na faixa do art. 15
- **Parto neste mês** — o quiz mostra o aviso de prioridade quando a resposta indica

---

## 6. Performance

- Duas famílias de fonte (Cormorant Garamond 500/600 com itálico + DM Sans 400/700).
  `font-variant-numeric: lining-nums` no body: sem isso a Cormorant desenha "120" como "I20"
- Ícones em um sprite SVG inline (`<symbol>` + `<use>`), sem requisição extra
- `preload` + carregamento não bloqueante das fontes
- `script.js` com `defer`
- Imagem com `width`/`height`, `loading="lazy"`, `decoding="async"` — sem CLS
- Scroll com `requestAnimationFrame` e listeners `passive`
- Reveal via `IntersectionObserver`, sem biblioteca
- Zero dependência externa além das fontes e do Pixel
- `prefers-reduced-motion` desliga animações e transições

### Movimento

- **Hero:** entrada em cascata; o termo-chave em itálico dourado ganha sublinhado que se desenha;
  o cartão da carta entra inclinado e flutua devagar
- **Números:** contam do zero quando a faixa aparece
- **Cartões** (casos, benefício, compromissos, etapas): entram em cascata, sobem no hover; os
  casos ganham uma barra dourada no topo e o ícone inverte de cor
- **Relatos:** cada balão chega com "digitando…"; depois a faixa rola sozinha (28 px/s) em loop.
  Pausa com o mouse em cima e fora da tela; arrasta com dedo ou mouse; setas e teclado avançam
  uma mensagem. Os clones do loop ficam com `aria-hidden`
- **Etapas:** acendem uma a uma quando chegam a ~70% da altura da tela, e a linha que liga os
  círculos avança junto (`--prog`)
- **A advogada:** moldura dourada desliza para fora da foto, selo da OAB e selos entram em sequência
- **FAQ:** ícone +/− gira; a resposta abre com altura animada onde o navegador suporta
- **Botões:** seta avança e um brilho atravessa no hover

Itens de grade usam `.surge` (animação com fill `backwards`), não `.reveal` (transição): assim o
transform da entrada não fica preso e o hover funciona. Os estados iniciais ficam sob `.js` ou
`.anima`, postas pelo script. `prefers-reduced-motion` desliga tudo, inclusive a rolagem
automática dos relatos e a contagem dos números.

**Menu no mobile.** Antes ficava escondido para não abrir rota de fuga no tráfego pago. Agora
fica atrás do botão de três linhas: não ocupa a primeira dobra e permite buscar uma seção a
qualquer momento. O CTA do header continua fora no mobile — a barra fixa cumpre o papel.

---

## 7. Verificação — 25/10/2026

Feita no site no ar e no preview local, desktop e mobile 375px.

**Quiz, todos os caminhos:** grávida · pós-parto · pós-parto negado · saída prazo · saída sem
vínculo · saída antes da hora · Voltar · Refazer · Fechar. Mensagem do WhatsApp conferida nas
três variações, inclusive o aviso de urgência.

**Também conferido:** zero erro no console · zero overflow horizontal em 375px · UTM capturada,
persistida e propagada para os links legais · Pixel recebendo só parâmetros permitidos (testado
com `fbq` simulado, sem enviar nada ao Meta) · páginas legais com o visual da LP e favicon.

### Correções desta rodada

1. **Pixel recebia as respostas do quiz** (resposta, perfil gestante, vínculo, motivo, FAQ).
   Agora só parâmetros de funil — ver seção 4.
2. **Política apontava para um e-mail inexistente** como canal da LGPD. Trocado pelo WhatsApp.
3. **Termos exibiam a nota interna "Revisão recomendada"** no site. Removida.
4. **Política e Termos diziam "três" / "três a quatro" perguntas.** Agora "até 4".
5. **Política citava Google Analytics, Tag Manager e Google Ads**, que não estão instalados.
   Removidos; a tabela de cookies lista só o que existe (essenciais + Meta Pixel).
6. **Páginas legais com o visual antigo** (Playfair, ouro claro, caixas arredondadas, Política
   sem favicon). Agora usam o `styles.css` da LP + `legal.css`.

---

## 8. Pendências

| # | Item | Trava? |
|---|---|---|
| 1 | **Leitura da Política reescrita pela Dra. Halia** — e as duas decisões em aberto nela (caixa de seleção no consentimento; segurar o envio até a tela de contato). Ver `POLITICA-REVISAO.md`. **A coleta já está ligada**, então isto virou leitura de algo que já está acontecendo | 🔴 |
| 2 | Conferir nomes de campanha (aparecem na mensagem do WhatsApp) | 🟡 |
| 3 | Confirmar horário de atendimento (assumido seg–sex, 8h–18h) | 🟡 |
| 4 | E-mail profissional — opcional; hoje o canal de contato e da LGPD é o WhatsApp | 🟡 |
| 6 | Logo em vetor (SVG) — a atual é PNG extraído de um post | 🟡 |
| 7 | Leitura final da Política e dos Termos pela própria advogada | 🟡 |

✅ Já resolvidos: WhatsApp, Instagram, Pixel, razão social, CNPJ, endereço, Termos de Uso, logo,
foto, depoimentos e **autorização das 4 clientes para publicação** (confirmada em 25/10/2026).
