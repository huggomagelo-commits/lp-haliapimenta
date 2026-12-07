# Ajuste pendente na Política de Privacidade

**Status: aguardando aprovação da Dra. Halia Georgete Lima Pimenta (OAB/MA 19.117).**
Nada deste documento foi publicado. A `politica-privacidade.html` no ar continua
com o texto antigo.

## Por que existe este documento

A planilha de leads foi configurada para registrar as respostas da verificação
(`CFG.planilha.nivel = "respostas"` em `script.js`), a pedido do cliente. Com
isso a página passa a guardar **gravidez, vínculo de trabalho e histórico de
INSS** — dado pessoal sensível pela LGPD, art. 5º, II.

A Política publicada hoje promete exatamente o contrário, em três lugares.
Enquanto ela não for reescrita, existe coleta divergente do que a própria
página declara ao titular. Isso é o tipo de contradição que, num pedido de
titular ou numa fiscalização da ANPD, é difícil de defender: a prova está no
próprio site.

## O que a Política diz hoje, e precisa mudar

### Item 2 — "A verificação do site não coleta dados pessoais"

| Trecho publicado | Situação |
|---|---|
| "As respostas **não são enviadas para nós nem armazenadas em nenhum servidor**. Elas ficam apenas no seu navegador" | Falso a partir de agora |
| "registramos apenas em qual etapa da verificação você chegou, **nunca o conteúdo das suas respostas**" | Falso a partir de agora |
| "Se você fechar a página sem clicar em 'Falar no WhatsApp', **nada do que você respondeu chega até nós**" | Falso a partir de agora |
| O título do item — "não coleta dados pessoais" | Falso a partir de agora |

### Item 6 — "Por quanto tempo guardamos"

| Trecho publicado | Situação |
|---|---|
| "Respostas da verificação: **não são guardadas em momento algum**" | Falso a partir de agora |

## Texto proposto

### Substituir o item 2 inteiro

> ### 2. A verificação do site
>
> A verificação disponível nesta página tem até 4 perguntas e **não pede nome,
> telefone, CPF, e-mail nem qualquer documento**. Não há como identificar você
> por ela.
>
> Se você aceitar os cookies de medição, registramos as suas respostas junto
> com um código aleatório, sem qualquer dado que identifique você. Usamos esse
> registro para duas coisas: entender quais situações mais aparecem, para
> preparar melhor o atendimento, e descobrir em qual pergunta as pessoas
> desistem, para melhorar a página.
>
> Se você **recusar** os cookies de medição, nada do que você respondeu é
> registrado.
>
> Quando você clica em "Falar no WhatsApp", as suas respostas vão no texto da
> mensagem, no seu próprio aplicativo. Você vê o texto antes de enviar e pode
> apagar o que quiser.

### Acrescentar ao item 3.1, no parágrafo "Sobre dados sensíveis"

> As respostas da verificação, quando registradas conforme o item 2, incluem
> informação sobre gravidez e condição de segurada, que são dados sensíveis.
> Elas ficam sob **sigilo profissional do advogado** (art. 7º, XIX da Lei nº
> 8.906/94), com acesso restrito a quem atua no atendimento, e são eliminadas
> nos prazos do item 6.

### Substituir a linha do item 6

> **Respostas da verificação:** mantidas por até 12 meses quando não há
> contratação, e depois eliminadas. Se você contratar, passam a seguir o prazo
> dos dados de clientes.

## A decisão que não é minha

A base legal para tratar dado sensível (LGPD art. 11) tem dois caminhos aqui, e
a escolha muda o que precisa ser construído:

**Caminho A — consentimento específico (art. 11, I).**
O art. 11, I exige consentimento "específico e destacado, para finalidades
específicas". Um banner de cookies genérico **provavelmente não cumpre** esse
requisito para gravidez: ele fala de medição, não de registro de condição de
saúde. O caminho ortodoxo é uma caixa de seleção dentro do próprio quiz.
Custo: atrito num funil de resposta direta, e queda de conclusão da verificação.

**Caminho B — registro só de quem procura o escritório (art. 7º, V e art. 11, II, "d").**
Registrar as respostas apenas de quem clica para o WhatsApp. Aí há
"procedimentos preliminares a pedido do titular", que é a base que a Política
já invoca no item 3.1, e o escritório recebe essas mesmas respostas no texto da
mensagem de qualquer forma. Sem atrito nenhum. **Custo: você perde justamente
quem preencheu e desistiu** — que é a informação nova que a planilha traria.

O que está implementado hoje é um meio-caminho: registra todo mundo que aceitou
os cookies de medição, com um aviso visível na primeira pergunta do quiz
("Suas respostas são registradas para a análise do seu caso, sob sigilo
profissional"), mas sem caixa de seleção.

Isso é mais transparente do que a maioria das LPs do mercado e menos ortodoxo
do que o art. 11, I pede ao pé da letra. **É uma decisão de apetite de risco, e
é da advogada.** Não dá para eu decidir, e não é algo que se resolva no código.

## Também precisa de atenção

A planilha passa a ser um repositório de dado sensível. Três consequências
práticas que valem mais que qualquer cláusula:

1. **Compartilhamento.** Nunca por link público, nunca "qualquer pessoa com o
   link". Só convite por e-mail, pessoa a pessoa, para quem atua nos casos.
2. **Prazo de descarte.** O gatilho diário do Apps Script é o que cumpre o item
   6. Se alguém desativar o gatilho, a promessa de prazo deixa de ser verdade.
   Está em `RETENCAO_SESSOES_DIAS = 365` e `RETENCAO_EVENTOS_DIAS = 90`.
3. **Pedido de titular.** Se alguém exercer o direito de eliminação (art. 18,
   VI), a busca é pelo código da sessão — que é o mesmo que aparece no fim da
   mensagem de WhatsApp dela. Sem esse código, não há como localizar a linha,
   porque não existe nome nem telefone na planilha.

## Como voltar atrás

Em `script.js`, `CFG.planilha.nivel = "etapas"`. As respostas param de sair do
navegador na hora, sem precisar mexer em mais nada — e a Política publicada
volta a ser verdadeira. As colunas de resposta já gravadas continuam na
planilha e precisam ser apagadas à mão.
