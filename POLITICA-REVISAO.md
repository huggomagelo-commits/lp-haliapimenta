# Revisão da Política de Privacidade — para leitura da Dra. Halia

**Status: a Política publicada JÁ FOI ALTERADA.** O que está pendente é a
leitura e o aval da senhora, não a edição.

Data da alteração: 10 de dezembro de 2026.
Arquivo: `politica-privacidade.html`. O histórico está no git, e voltar atrás é
um comando.

Este documento existe para que a senhora não precise comparar dois HTML lado a
lado: ele diz o que mudou, por que mudou, e onde a senhora pode discordar.

---

## O que aconteceu, em uma frase

A página passou a fazer duas coisas que a Política antiga dizia que ela não
fazia. Em vez de deixar a contradição no ar, a Política foi reescrita para
descrever a página como ela é hoje.

**Uma Política que promete menos do que o site faz é o pior dos dois mundos:**
a prova da divergência fica publicada no próprio site, acessível a qualquer
titular e a qualquer fiscal da ANPD. Era essa a situação até hoje.

---

## Mudança 1 — a verificação agora registra respostas e pede contato

### O que a página faz

A verificação tem até 4 perguntas sobre a situação da pessoa. Entre a última
pergunta e o resultado foi acrescentada uma tela que pede **nome e WhatsApp**.
As respostas e o contato são gravados numa planilha do escritório.

Isso significa que a página passou a guardar **gravidez, vínculo de trabalho e
histórico de INSS** — dado pessoal sensível pela LGPD, art. 5º, II — **com nome
e telefone ao lado**.

Dado sensível pseudonimizado é um problema administrável. Dado sensível
identificado é outro, bem maior: um vazamento dessa planilha expõe quem está
grávida, com nome e telefone, numa lista. Vale dimensionar o risco pelo pior
caso, não pelo caso normal.

### O que a Política dizia, e agora não diz mais

| Trecho removido | Por quê |
|---|---|
| "A verificação do site **não coleta dados pessoais**" (título do item 2) | Passou a coletar |
| "não pede nome, telefone, CPF, e-mail nem qualquer documento" | Passa a pedir nome e WhatsApp |
| "As respostas **não são enviadas para nós nem armazenadas em nenhum servidor**" | São |
| "registramos apenas em qual etapa da verificação você chegou, **nunca o conteúdo das suas respostas**" | O conteúdo é registrado |
| "Se você fechar a página sem clicar em 'Falar no WhatsApp', **nada do que você respondeu chega até nós**" | Chega, só não identificado |
| Item 6: "Respostas da verificação: **não são guardadas em momento algum**" | São, por até 12 meses |

### O que entrou no lugar

Item 2, agora sem a afirmação do título. O texto descreve a coleta, diz que
ela não depende do banner de cookies, aponta o botão **"Ver minha análise"**
como o ato que autoriza, e explica o que acontece com quem desiste antes da
tela de contato.

Item 3.1 ganhou um parágrafo tratando as respostas como dado sensível, sob
sigilo profissional do advogado (art. 7º, XIX da Lei nº 8.906/94).

Item 6 passou a prometer **12 meses** para quem não contrata.

### Base legal adotada

A tela de contato resolveu um problema que antes era espinhoso. O botão **"Ver
minha análise"** é ato afirmativo da titular, e a finalidade está escrita logo
abaixo dele:

> "Ao continuar, você autoriza a equipe da Dra. Halia a usar o seu contato e as
> suas respostas para analisar o seu caso e falar com você."

Isso sustenta duas bases ao mesmo tempo:

- **Art. 7º, V** — procedimentos preliminares a pedido do titular. A pessoa
  está pedindo uma análise do caso dela.
- **Art. 11, I** — consentimento específico e destacado para dado sensível,
  com finalidade declarada no próprio ato.

### 🔴 Onde a senhora precisa decidir

**O consentimento destacado exige caixa de seleção separada, ou o botão com a
frase acima basta?**

A leitura conservadora pede a caixa: o art. 11, I fala em consentimento
"específico e destacado", e há quem entenda que um botão de avanço não é
destacado o bastante. A leitura corrente de mercado aceita o botão, desde que a
frase esteja visível e a finalidade seja específica — que é o caso aqui.

Trocar para caixa de seleção é meia hora de trabalho. O custo é atrito: numa
landing page de resposta direta, cada clique a mais derruba conversão.

---

## Mudança 2 — o Meta Pixel passou a carregar sem consentimento prévio

### O que a página faz

`CFG.modoPixel` foi de `"consentimento"` para `"imediato"` em `script.js`. O
Pixel carrega junto com a página, antes de a pessoa responder ao banner.

O motivo é de medição: no modo anterior, quem fechava o banner sem responder
nunca era medido — tipicamente **20 a 40% do tráfego pago**. Sem esses eventos
o Meta otimiza a entrega dos anúncios no escuro, e o custo por lead sobe.

### O que o código faz, exatamente

- Quem **ignora** o banner: o Pixel carrega no load e mede normalmente.
- Quem **recusa**: o `PageView` do carregamento já saiu; daí em diante nenhum
  evento é enviado, e nas visitas seguintes o script do Meta não carrega.
- Quem **aceita**: sem mudança.

Ou seja: **silêncio passou a valer como permissão, recusa continua valendo como
recusa.** Essa separação é deliberada. "Medir antes de perguntar" é uma escolha
de apetite de risco que boa parte do mercado faz. "Medir depois de ouvir não" é
outra coisa — ali some qualquer defesa de legítimo interesse, porque a titular
se manifestou.

### O que mudou na Política

| Trecho | Antes | Agora |
|---|---|---|
| Tabela do item 4, linha do Pixel | "Requer consentimento" | "Ativo por padrão; desativado se você recusar" |
| Parágrafo de abertura do item 4 | "com o seu consentimento, para medição e publicidade" | "começam ativos (...) se você recusar, param imediatamente" |
| Base legal do item 3.2 | legítimo interesse **e** consentimento (art. 7º, I) | legítimo interesse (art. 7º, IX), com recusa a qualquer momento |

Foi acrescentada também a ressalva de que o `PageView` do carregamento pode ter
saído antes da resposta ao aviso. É um detalhe desconfortável de escrever, e
justamente por isso vale: declarar a limitação é mais defensável do que
descrever um controle perfeito que o navegador não permite construir.

### 🟡 A ressalva que a senhora precisa pesar

A LGPD não tem artigo sobre cookies, e a ANPD ainda não editou regulamento
específico. Convivem duas leituras:

- **Estrita** — sem consentimento prévio, nenhum cookie não essencial. É o
  modelo europeu, e é o que a Política antiga adotava.
- **Corrente de mercado** — legítimo interesse para medição (art. 7º, IX), com
  opt-out visível e honrado. É o que a página faz agora.

A maioria das landing pages de resposta direta no Brasil está na segunda,
escritórios de advocacia inclusive. Isso não as torna corretas; significa que o
risco hoje é difuso, e que uma mudança de entendimento da ANPD atingiria muita
gente ao mesmo tempo.

**Nenhum dado de saúde vai para o Meta.** O filtro de parâmetros em `track()`
continua barrando resposta do quiz, perfil, vínculo e motivo de saída. O Pixel
recebe apenas etapa, progresso, origem e UTM. Isso não mudou e não deve mudar:
além da LGPD, o próprio Meta restringe Pixel que recebe dado de saúde.

---

## Mudança 3 — a planilha deixou de depender do banner de cookies

Antes, a planilha só gravava quem clicasse em "Aceitar todos". Agora grava todo
mundo que preencher a tela de contato.

A coerência disso está no desacoplamento: **o banner fala de medição e
publicidade, a planilha existe para atendimento.** São finalidades diferentes,
com bases legais diferentes. Quem recusa cookies de anúncio mas digita nome e
WhatsApp e clica em "Ver minha análise" está pedindo uma análise — recusou uma
coisa e pediu outra.

O que isso implica, e está escrito no item 2 da Política nova: **recusar
cookies não interrompe o registro da verificação.** A saída oferecida à titular
é não iniciar a verificação, ou pedir eliminação pelo canal do item 8.

**O ponto desconfortável, dito com todas as letras:** o registro começa na
primeira resposta, não na tela de contato. Quem responde "estou grávida" e
fecha a página no meio já teve essa resposta registrada, sem nome e sem
telefone, ligada apenas a um código no navegador dela. Não é identificável, mas
também não é nada.

Se a senhora preferir que **nada** saia do navegador antes do botão "Ver minha
análise", dá para segurar o envio até lá. O custo é perder a informação de em
qual pergunta as pessoas desistem — que é metade do motivo de a planilha
existir. É uma troca legítima e a decisão é sua.

---

## Três consequências práticas, que valem mais que qualquer cláusula

1. **Compartilhamento da planilha.** Nunca por link público, nunca "qualquer
   pessoa com o link". Só convite por e-mail, pessoa a pessoa, para quem atua
   nos casos. Com nome e telefone ao lado da gravidez, isto deixou de ser boa
   prática e virou o principal controle de segurança que existe aqui.

2. **Prazo de descarte.** O gatilho diário do Apps Script é o que cumpre a
   promessa de 12 meses do item 6. Se alguém desativar o gatilho, a Política
   passa a mentir. Está em `RETENCAO_LEADS_DIAS = 365` e
   `RETENCAO_EVENTOS_DIAS = 60`, no `apps-script/Codigo.gs`.

3. **Pedido de eliminação (art. 18, VI).** Ficou mais fácil de atender e mais
   obrigatório: basta procurar o nome ou o telefone na aba **Leads**. Antes a
   planilha era pseudonimizada e o pedido era difícil de cumprir; hoje não há
   essa desculpa.

---

## Como voltar atrás

| O quê | Onde | Efeito |
|---|---|---|
| Pixel volta a esperar o aceite | `script.js` → `modoPixel: "consentimento"` | Perde 20–40% dos eventos |
| Planilha volta a exigir cookies | `script.js` → `planilha.exigeCookies: true` | Grava só quem aceitou |
| Respostas param de sair do navegador | `script.js` → `planilha.nivel: "etapas"` | Só etapa e progresso; o aviso no quiz some junto |
| Coleta desligada por inteiro | `script.js` → `planilha.url: ""` | Nada é enviado; a LP funciona igual |
| Política volta ao texto anterior | `git revert` do commit desta data | Volta a divergir do site, se o site não voltar junto |

A tela de contato é independente desses controles: ela faz parte do funil, não
do rastreamento. Para tirá-la, os três `ir("contato")` em `script.js` voltam a
ser `ir("analisando")`.

---

## O que ainda está em aberto, além desta leitura

- **A coleta foi ligada em 10/12/2026**, a pedido do cliente, antes desta
  leitura. A planilha está recebendo lead real desde então. Desligar é esvaziar
  `CFG.planilha.url` em `script.js`, e leva um minuto — se a senhora quiser
  parar enquanto lê, é só dizer.
- Caixa de seleção separada no consentimento, ou o botão basta (acima).
- Segurar o envio até a tela de contato, ou manter a partir da primeira
  resposta (acima).
- Leitura final da Política **e dos Termos** pela senhora — item que já estava
  na lista de pendências antes desta revisão.
