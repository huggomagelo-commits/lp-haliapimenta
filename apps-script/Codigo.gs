/**
 * ==========================================================================
 * LP Salário-Maternidade — Dra. Halia Georgete Lima Pimenta · OAB/MA 19.117
 * Recebedor de eventos da landing page → Google Planilhas
 * ==========================================================================
 *
 * COMO INSTALAR (uma vez só)
 *
 *  1. Crie uma planilha nova no Google Planilhas.
 *  2. Nela: Extensões > Apps Script.
 *  3. Apague o conteúdo do editor e cole este arquivo inteiro.
 *  4. Troque o valor de SEGREDO abaixo por uma frase sua.
 *  5. Salve (Ctrl+S). Rode a função `configurar` uma vez (menu de funções >
 *     configurar > Executar). Ela cria as abas, os cabeçalhos, o painel e o
 *     gatilho de limpeza. O Google vai pedir autorização: aceite.
 *  6. Implantar > Nova implantação > engrenagem > App da Web.
 *       Descrição.............: LP Halia
 *       Executar como.........: Eu
 *       Quem pode acessar.....: Qualquer pessoa
 *     Implantar. Copie a URL que termina em /exec.
 *  7. No script.js da LP, preencha CFG.planilha.url com essa URL e
 *     CFG.planilha.token com o mesmo valor de SEGREDO.
 *
 * DEPOIS DE QUALQUER ALTERAÇÃO NESTE ARQUIVO: Implantar > Gerenciar
 * implantações > lápis > Versão: Nova versão > Implantar. Sem isso a URL
 * continua servindo o código antigo. Essa é a pegadinha nº 1 do Apps Script.
 *
 * ⚠️ DADO SENSÍVEL
 *
 * Com CFG.planilha.nivel = "respostas" no script.js, esta planilha passa a
 * guardar gravidez, vínculo de trabalho e histórico de INSS. Isso é dado
 * pessoal SENSÍVEL pela LGPD (art. 5º, II) e exige: base legal própria
 * (art. 11), a Política de Privacidade dizendo que isso acontece, acesso
 * restrito e prazo de descarte. Ver POLITICA-AJUSTE-PENDENTE.md na raiz do
 * projeto — a Política publicada hoje promete o contrário.
 *
 * Em termos práticos, para esta planilha:
 *   · Não compartilhe por link público. Só por e-mail, pessoa a pessoa.
 *   · Quem não atua nos casos não precisa de acesso.
 *   · O gatilho de limpeza abaixo é o que cumpre o prazo de descarte.
 */

/* ========================================================================
   Configuração
   ======================================================================== */

/** Precisa ser igual a CFG.planilha.token no script.js da LP.
 *  Não é segurança de verdade (está no JavaScript da página, qualquer um lê).
 *  Serve para impedir que um robô aleatório descubra a URL e suje a planilha. */
var SEGREDO = 'TROQUE-ESTE-VALOR';

/** Retenção, em dias. O gatilho criado por `configurar` roda de madrugada e
 *  apaga o que passou do prazo. Com respostas na planilha, prazo curto deixa
 *  de ser higiene e passa a ser obrigação: é dado sensível parado. */
var RETENCAO_EVENTOS_DIAS = 90;

/** Sessões sem nada escrito na coluna Status são apagadas depois disso.
 *  Espelha o "até 12 meses" que a Política promete para conversas que não
 *  viram contratação. Linhas com Status preenchido ficam. */
var RETENCAO_SESSOES_DIAS = 365;

var ABA_EVENTOS = 'Eventos';
var ABA_SESSOES = 'Sessoes';
var ABA_PAINEL  = 'Painel';
var ABA_LEADS   = 'Leads';

var CAB_EVENTOS = [
  'Quando', 'Código', 'Evento', 'Etapa', 'Progresso', 'Origem do clique',
  'utm_source', 'utm_campaign', 'utm_content', 'Dispositivo', 'Referrer',
  'Detalhe'
];

var CAB_SESSOES = [
  'Primeiro acesso', 'Última atividade', 'Código',
  /* Contato, informado na última tela antes do resultado */
  'Nome', 'WhatsApp',
  'utm_source', 'utm_campaign', 'utm_content', 'Dispositivo',
  'Abriu o quiz por', 'Etapa máxima', 'Progresso máximo', 'Desfecho',
  'Clicou no WhatsApp', 'Minutos até o clique',
  /* Respostas da verificação */
  'Situação', 'Vínculo', 'Parto previsto', 'Recebeu do INSS',
  'Carta de negativa', 'Motivo da saída',
  /* Preenchidas à mão pelo escritório */
  'Status', 'Observações'
];

/* Índices de coluna em Sessoes, 1-based. Mexer aqui exige mexer em
   CAB_SESSOES e nas referências de coluna do Painel. */
var S = {
  primeiro: 1, ultima: 2, codigo: 3,
  nome: 4, fone: 5,
  source: 6, campaign: 7, content: 8, dispositivo: 9, abriuPor: 10,
  etapaMax: 11, progressoMax: 12, desfecho: 13, whatsapp: 14, minutos: 15,
  situacao: 16, vinculo: 17, parto: 18, inss: 19, carta: 20, motivo: 21,
  status: 22, obs: 23
};

/** Ordem igual à de `resp` no payload que o script.js monta. */
var CAMPOS_RESP = [
  ['nome',     S.nome],
  ['fone',     S.fone],
  ['situacao', S.situacao],
  ['vinculo',  S.vinculo],
  ['parto',    S.parto],
  ['inss',     S.inss],
  ['carta',    S.carta],
  ['motivo',   S.motivo]
];

/** Opções da coluna Status. É de preenchimento manual: é aqui que o
 *  escritório fecha o ciclo, ligando o código da planilha à conversa real do
 *  WhatsApp. Sem isso, a planilha mede tráfego; com isso, mede qualificação. */
var STATUS_OPCOES = [
  'Não respondeu',
  'Respondeu',
  'Qualificada',
  'Não tem direito',
  'Contratou',
  'Perdida'
];

/* ========================================================================
   Entrada
   ======================================================================== */

function doPost(e) {
  if (!e || !e.postData || !e.postData.contents) return devolver(false, 'sem corpo');

  var dados;
  try {
    dados = JSON.parse(e.postData.contents);
  } catch (err) {
    return devolver(false, 'json invalido');
  }

  if (dados.token !== SEGREDO) return devolver(false, 'token');

  var eventos = dados.eventos || [];
  if (!eventos.length) return devolver(true, 'nada a gravar');

  /* Sem o lock, dois visitantes simultâneos podem ler o mesmo getLastRow() e
     um sobrescrever a linha do outro. */
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
  } catch (err) {
    return devolver(false, 'ocupado');
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    gravarEventos(ss, dados, eventos);
    atualizarSessao(ss, dados, eventos);
    return devolver(true, eventos.length + ' evento(s)');
  } catch (err) {
    registrarFalha(err, e.postData.contents);
    return devolver(false, String(err));
  } finally {
    lock.releaseLock();
  }
}

/** Abrir a URL /exec no navegador cai aqui. Serve para conferir se a
 *  implantação está no ar sem precisar da LP. */
function doGet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ev = ss.getSheetByName(ABA_EVENTOS);
  var se = ss.getSheetByName(ABA_SESSOES);
  return devolver(true, 'no ar', {
    configurado: !!(ev && se),
    eventos: ev ? Math.max(0, ev.getLastRow() - 1) : 0,
    sessoes: se ? Math.max(0, se.getLastRow() - 1) : 0,
    segredoTrocado: SEGREDO !== 'TROQUE-ESTE-VALOR'
  });
}

function devolver(ok, msg, extra) {
  var corpo = { ok: ok, msg: msg };
  if (extra) for (var k in extra) corpo[k] = extra[k];
  return ContentService
    .createTextOutput(JSON.stringify(corpo))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ========================================================================
   Gravação
   ======================================================================== */

function gravarEventos(ss, dados, eventos) {
  var aba = ss.getSheetByName(ABA_EVENTOS) || criarAba(ss, ABA_EVENTOS, CAB_EVENTOS);

  var linhas = eventos.map(function (ev) {
    return [
      new Date(ev.t || dados.t || Date.now()),
      dados.sid || '',
      ev.e || '',
      ev.etapa === undefined ? '' : ev.etapa,
      ev.progresso === undefined ? '' : ev.progresso / 100,
      ev.origem || '',
      dados.utm_source || '',
      dados.utm_campaign || '',
      dados.utm_content || '',
      dados.disp || '',
      dados.ref || '',
      ev.detalhe || ''
    ];
  });

  aba.getRange(aba.getLastRow() + 1, 1, linhas.length, CAB_EVENTOS.length)
     .setValues(linhas);
}

function atualizarSessao(ss, dados, eventos) {
  var aba = ss.getSheetByName(ABA_SESSOES) || criarAba(ss, ABA_SESSOES, CAB_SESSOES);
  var codigo = dados.sid || '';
  if (!codigo) return;

  var linha = linhaDaSessao(aba, codigo);
  var agora = new Date(dados.t || Date.now());

  if (!linha) {
    linha = aba.getLastRow() + 1;
    var vazia = [];
    for (var i = 0; i < CAB_SESSOES.length; i++) vazia.push('');
    vazia[S.primeiro - 1]    = agora;
    vazia[S.ultima - 1]      = agora;
    vazia[S.codigo - 1]      = codigo;
    vazia[S.source - 1]      = dados.utm_source || '';
    vazia[S.campaign - 1]    = dados.utm_campaign || '';
    vazia[S.content - 1]     = dados.utm_content || '';
    vazia[S.dispositivo - 1] = dados.disp || '';
    vazia[S.desfecho - 1]    = 'Só visitou';
    vazia[S.whatsapp - 1]    = 'Não';
    aba.getRange(linha, 1, 1, CAB_SESSOES.length).setValues([vazia]);
  }

  var atual = aba.getRange(linha, 1, 1, CAB_SESSOES.length).getValues()[0];
  var v = function (i) { return atual[i - 1]; };

  var abriuPor     = v(S.abriuPor);
  var etapaMax     = Number(v(S.etapaMax)) || 0;
  /* A célula guarda fração (0,45) porque está formatada como %. Os eventos
     chegam em 0–100. Sem o ×100 aqui, o máximo regride a cada requisição. */
  var progressoMax = (Number(v(S.progressoMax)) || 0) * 100;
  var desfecho     = v(S.desfecho) || 'Só visitou';
  var whatsapp     = v(S.whatsapp) || 'Não';
  var minutos      = v(S.minutos);
  var primeiro     = v(S.primeiro) instanceof Date ? v(S.primeiro) : agora;

  eventos.forEach(function (ev) {
    var nome = ev.e;
    var quando = new Date(ev.t || agora);

    if (ev.etapa !== undefined && Number(ev.etapa) > etapaMax) etapaMax = Number(ev.etapa);
    if (ev.progresso !== undefined && Number(ev.progresso) > progressoMax) {
      progressoMax = Number(ev.progresso);
    }

    if (nome === 'quiz_start' && !abriuPor) abriuPor = ev.origem || 'desconhecida';

    /* A ordem importa: um desfecho mais avançado nunca é rebaixado por um
       evento que chega depois (o quiz_abandon do fechamento do modal depois
       de uma tela de saída, por exemplo). */
    if (nome === 'quiz_start'   && desfecho === 'Só visitou') desfecho = 'Abriu o quiz';
    if (nome === 'quiz_abandon' && posicao(desfecho) < 2)     desfecho = 'Abandonou na etapa ' + (ev.etapa || '?');
    if (nome === 'unqualified'  && posicao(desfecho) < 3)     desfecho = 'Tela de saída';
    if (nome === 'qualified')                                 desfecho = 'Chegou ao resultado';

    if (nome === 'whatsapp_click' || nome === 'whatsapp_bypass') {
      whatsapp = nome === 'whatsapp_bypass' ? 'Atalho'
               : ev.origem === 'quiz'       ? 'Pelo quiz'
               : ev.origem === 'rodape'     ? 'Rodapé'
               :                              'Página';
      if (minutos === '' || minutos === null) {
        minutos = Math.round((quando - primeiro) / 600) / 100;
      }
    }
  });

  aba.getRange(linha, S.ultima).setValue(agora);
  aba.getRange(linha, S.abriuPor).setValue(abriuPor);
  aba.getRange(linha, S.etapaMax, 1, 4).setValues([[
    etapaMax || '', progressoMax ? progressoMax / 100 : '', desfecho, whatsapp
  ]]);
  aba.getRange(linha, S.minutos).setValue(minutos);

  gravarRespostas(aba, linha, dados.resp);
}

/** Só grava o que veio preenchido: um envio posterior sem `resp` (um
 *  scroll_depth, por exemplo) não pode apagar a resposta já registrada. */
function gravarRespostas(aba, linha, resp) {
  if (!resp) return;
  CAMPOS_RESP.forEach(function (par) {
    var valor = resp[par[0]];
    if (valor === undefined || valor === null || String(valor).trim() === '') return;
    aba.getRange(linha, par[1]).setValue(valor);
  });
}

/** Ranking de desfechos, para nunca rebaixar. */
function posicao(desfecho) {
  if (desfecho === 'Chegou ao resultado') return 4;
  if (desfecho === 'Tela de saída')       return 3;
  if (String(desfecho).indexOf('Abandonou') === 0) return 2;
  if (desfecho === 'Abriu o quiz')        return 1;
  return 0;
}

/** Busca de baixo para cima: sessão ativa quase sempre está nas últimas linhas. */
function linhaDaSessao(aba, codigo) {
  var ultima = aba.getLastRow();
  if (ultima < 2) return 0;
  var col = aba.getRange(2, S.codigo, ultima - 1, 1).getValues();
  for (var i = col.length - 1; i >= 0; i--) {
    if (String(col[i][0]) === codigo) return i + 2;
  }
  return 0;
}

function registrarFalha(err, corpo) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var aba = ss.getSheetByName('Falhas') ||
              criarAba(ss, 'Falhas', ['Quando', 'Erro', 'Corpo recebido']);
    aba.appendRow([new Date(), String(err), String(corpo).slice(0, 2000)]);
  } catch (e) { /* se nem isso der, não há o que fazer */ }
}

/* ========================================================================
   Separador de argumentos das fórmulas
   ======================================================================== */

/* Planilha em pt-BR usa ";" para separar argumentos; em en-US usa ",". Uma
   fórmula escrita com o separador errado entra como #ERROR!, e só as de um
   argumento só escapam. Em vez de adivinhar pela localidade (são dezenas, e a
   regra não é óbvia), escrevemos "=SUM(1,2)" numa aba descartável e vemos se
   o Sheets devolve 3. Resposta empírica, vale para qualquer idioma.

   As fórmulas deste arquivo usam "|" onde vai o separador, e passam por fx()
   antes de serem gravadas. Dentro das strings de QUERY a vírgula é literal e
   precisa continuar vírgula — por isso o marcador, e não um replace geral. */

var _SEP = null;

function sep(ss) {
  if (_SEP) return _SEP;
  var nome = '__sep__' + Date.now();
  var aba = ss.insertSheet(nome);
  try {
    aba.getRange('A1').setFormula('=SUM(1,2)');
    SpreadsheetApp.flush();
    _SEP = aba.getRange('A1').getValue() === 3 ? ',' : ';';
  } catch (e) {
    _SEP = ';';
  } finally {
    ss.deleteSheet(aba);
  }
  return _SEP;
}

function fx(ss, formula) {
  return formula.replace(/\|/g, sep(ss));
}

/* ========================================================================
   Instalação
   ======================================================================== */

function configurar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var ev = ss.getSheetByName(ABA_EVENTOS) || criarAba(ss, ABA_EVENTOS, CAB_EVENTOS);
  var se = ss.getSheetByName(ABA_SESSOES) || criarAba(ss, ABA_SESSOES, CAB_SESSOES);

  atualizarCabecalho(ev, CAB_EVENTOS);
  atualizarCabecalho(se, CAB_SESSOES);

  ev.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm:ss');
  ev.getRange('E:E').setNumberFormat('0%');
  ev.setColumnWidth(1, 140);

  se.getRange('A:B').setNumberFormat('dd/mm/yyyy hh:mm');
  se.getRange('L:L').setNumberFormat('0%');
  se.getRange('O:O').setNumberFormat('0.0');
  /* Telefone como texto: senão o Sheets come o zero do DDD e vira número. */
  se.getRange('E:E').setNumberFormat('@');
  se.setColumnWidth(S.primeiro, 130);
  se.setColumnWidth(S.ultima, 130);
  se.setColumnWidth(S.nome, 170);
  se.setColumnWidth(S.fone, 150);
  se.setColumnWidth(S.desfecho, 170);
  se.setColumnWidth(S.situacao, 160);
  se.setColumnWidth(S.vinculo, 170);
  se.setColumnWidth(S.obs, 300);

  /* Dado identificado e dado sensível ficam visualmente separados: quem bate o
     olho na planilha precisa perceber na hora onde isso começa. */
  se.getRange(1, S.nome, 1, 2).setBackground('#7A3B3B');
  se.getRange(1, S.situacao, 1, 6).setBackground('#7A3B3B');
  se.getRange(1, S.status, 1, 2).setBackground('#2F5D50');

  /* Dropdown na coluna Status, que é a parte preenchida à mão. */
  var regra = SpreadsheetApp.newDataValidation()
    .requireValueInList(STATUS_OPCOES, true)
    .setAllowInvalid(true)
    .setHelpText('Preencha depois de falar com a pessoa no WhatsApp.')
    .build();
  se.getRange(2, S.status, se.getMaxRows() - 1, 1).setDataValidation(regra);

  montarPainel(ss);
  montarLeads(ss);
  criarGatilhoLimpeza();
  removerAbaPadrao(ss);

  ss.setActiveSheet(ss.getSheetByName(ABA_PAINEL));

  try {
    SpreadsheetApp.getUi().alert(
      'Pronto.\n\n' +
      'Abas: Painel, Leads, Sessoes, Eventos.\n' +
      'Limpeza automática: eventos com mais de ' + RETENCAO_EVENTOS_DIAS +
      ' dias e sessões sem Status com mais de ' + RETENCAO_SESSOES_DIAS + ' dias.\n\n' +
      (SEGREDO === 'TROQUE-ESTE-VALOR'
        ? 'ATENÇÃO: troque o valor de SEGREDO no topo do código antes de implantar.'
        : 'Agora: Implantar > Nova implantação > App da Web.')
    );
  } catch (e) {
    /* getUi() não existe quando a função roda por gatilho. Não é erro. */
  }
}

/* Rodar configurar() de novo depois de o esquema mudar precisa reescrever o
   cabe\u00e7alho: criarAba() s\u00f3 roda quando a aba n\u00e3o existe, ent\u00e3o coluna
   nova ficaria sem nome e o painel apontaria para c\u00e9lula errada.

   S\u00f3 com a aba vazia. Com dados gravados no esquema antigo, renomear
   coluna n\u00e3o move o dado: transformaria a planilha numa mentira
   silenciosa, que \u00e9 pior que um erro barulhento. */
function atualizarCabecalho(aba, cab) {
  if (!aba) return;

  if (aba.getLastRow() > 1) {
    var atual = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].join('|');
    if (atual !== cab.join('|')) {
      throw new Error('A aba "' + aba.getName() + '" tem dados no esquema antigo. ' +
        'Exporte o que interessa, apague as linhas de dados e rode configurar() de novo.');
    }
    return;
  }

  aba.getRange(1, 1, 1, cab.length).setValues([cab])
     .setFontWeight('bold').setBackground('#1C1C20').setFontColor('#FFFFFF');
  aba.setFrozenRows(1);
}

function criarAba(ss, nome, cabecalho) {
  var aba = ss.insertSheet(nome);
  aba.getRange(1, 1, 1, cabecalho.length)
     .setValues([cabecalho])
     .setFontWeight('bold')
     .setBackground('#1C1C20')
     .setFontColor('#FFFFFF');
  aba.setFrozenRows(1);
  return aba;
}

function removerAbaPadrao(ss) {
  ['Sheet1', 'Planilha1', 'Página1'].forEach(function (n) {
    var a = ss.getSheetByName(n);
    if (a && ss.getSheets().length > 1 && a.getLastRow() === 0) ss.deleteSheet(a);
  });
}

/* ========================================================================
   Painel
   ======================================================================== */

/** Tudo por fórmula, de propósito: o painel se atualiza sozinho a cada evento
 *  novo e o escritório pode editar sem mexer em código.
 *
 *  Os blocos QUERY ficam em grupos de colunas separados (D, H, K, N) porque
 *  cada um cresce para baixo conforme aparecem valores novos. Empilhados, um
 *  cresceria para cima do outro e o Sheets devolveria #REF!. */
function montarPainel(ss) {
  var p = ss.getSheetByName(ABA_PAINEL);
  if (p) ss.deleteSheet(p);
  p = ss.insertSheet(ABA_PAINEL, 0);

  var T    = 'Sessoes!';
  var desf = T + '$M$2:$M';
  var wpp  = T + '$N$2:$N';
  var stat = T + '$V$2:$V';

  var linhas = [
    ['CHEGADA DOS LEADS', ''],
    ['Visitas', '=COUNTA(' + T + '$C$2:$C)'],
    ['Abriram a verifica\u00e7\u00e3o', '=COUNTA(' + desf + ')-COUNTIF(' + desf + '|"S\u00f3 visitou")'],
    ['Chegaram ao resultado', '=COUNTIF(' + desf + '|"Chegou ao resultado")'],
    ['Ca\u00edram em tela de sa\u00edda', '=COUNTIF(' + desf + '|"Tela de sa\u00edda")'],
    ['Abandonaram no meio', '=COUNTIF(' + desf + '|"Abandonou*")'],
    ['Clicaram no WhatsApp', '=COUNTA(' + wpp + ')-COUNTIF(' + wpp + '|"N\u00e3o")'],
    ['', ''],
    ['TAXAS', ''],
    ['Visita \u2192 abriu a verifica\u00e7\u00e3o', '=IFERROR(B3/B2|0)'],
    ['Abriu \u2192 chegou ao resultado', '=IFERROR(B4/B3|0)'],
    ['Resultado \u2192 clicou no WhatsApp', '=IFERROR(COUNTIFS(' + desf + '|"Chegou ao resultado"|' + wpp + '|"Pelo quiz")/B4|0)'],
    ['Visita \u2192 clicou no WhatsApp', '=IFERROR(B7/B2|0)'],
    ['', ''],
    ['ONDE O FUNIL VAZA', 'Pararam ali'],
    ['Abriu e n\u00e3o respondeu nada', '=COUNTIF(' + desf + '|"Abriu o quiz")'],
    ['Parou na etapa 1 (beb\u00ea / gravidez)', '=COUNTIF(' + desf + '|"Abandonou na etapa 1")'],
    ['Parou na etapa 2 (v\u00ednculo)', '=COUNTIF(' + desf + '|"Abandonou na etapa 2")'],
    ['Parou na etapa 3 (prazo / INSS)', '=COUNTIF(' + desf + '|"Abandonou na etapa 3")'],
    ['Parou na etapa 4 (carta)', '=COUNTIF(' + desf + '|"Abandonou na etapa 4")'],
    ['', ''],
    ['COMO CHEGARAM AO WHATSAPP', ''],
    ['Pelo quiz (qualificadas)', '=COUNTIF(' + wpp + '|"Pelo quiz")'],
    ['Pelo atalho "prefiro falar direto"', '=COUNTIF(' + wpp + '|"Atalho")'],
    ['Pelo rodap\u00e9', '=COUNTIF(' + wpp + '|"Rodap\u00e9")'],
    ['Atalho sobre o total de cliques', '=IFERROR(B24/B7|0)'],
    ['', ''],
    ['DESFECHO REAL (coluna Status, \u00e0 m\u00e3o)', ''],
    ['Respondeu no WhatsApp', '=COUNTIF(' + stat + '|"Respondeu")+COUNTIF(' + stat + '|"Qualificada")+COUNTIF(' + stat + '|"Contratou")'],
    ['Qualificada', '=COUNTIF(' + stat + '|"Qualificada")'],
    ['Contratou', '=COUNTIF(' + stat + '|"Contratou")'],
    ['N\u00e3o tem direito', '=COUNTIF(' + stat + '|"N\u00e3o tem direito")'],
    ['Clique \u2192 resposta', '=IFERROR(B29/B7|0)'],
    ['Clique \u2192 contrata\u00e7\u00e3o', '=IFERROR(B31/B7|0)']
  ].map(function (par) {
    return [par[0], par[1] ? fx(ss, par[1]) : ''];
  });

  p.getRange(1, 1, linhas.length, 2).setValues(linhas);

  [1, 9, 15, 22, 28].forEach(function (l) {
    p.getRange(l, 1, 1, 2)
     .setFontWeight('bold').setBackground('#1C1C20').setFontColor('#FFFFFF');
  });
  [10, 11, 12, 13, 26, 33, 34].forEach(function (l) {
    p.getRange(l, 2).setNumberFormat('0.0%');
  });

  p.setColumnWidth(1, 300);
  p.setColumnWidth(2, 90);

  quadro(ss, p, 'D1', 'POR CAMPANHA', 3,
    '=IFERROR(QUERY(' + T + 'F2:G|' +
    '"select Col1, Col2, count(Col1) where Col1 is not null ' +
    'group by Col1, Col2 order by count(Col1) desc ' +
    'label Col1 \'Origem\', Col2 \'Campanha\', count(Col1) \'Visitas\'"|0)|"sem dados")');

  quadro(ss, p, 'H1', 'QUALIFICA\u00c7\u00c3O \u2014 V\u00cdNCULO', 2,
    '=IFERROR(QUERY(' + T + 'Q2:Q|' +
    '"select Col1, count(Col1) where Col1 is not null ' +
    'group by Col1 order by count(Col1) desc ' +
    'label Col1 \'V\u00ednculo\', count(Col1) \'Leads\'"|0)|"sem dados")');

  quadro(ss, p, 'K1', 'SITUA\u00c7\u00c3O', 2,
    '=IFERROR(QUERY(' + T + 'P2:P|' +
    '"select Col1, count(Col1) where Col1 is not null ' +
    'group by Col1 order by count(Col1) desc ' +
    'label Col1 \'Situa\u00e7\u00e3o\', count(Col1) \'Leads\'"|0)|"sem dados")');

  quadro(ss, p, 'N1', 'POR QUE FORAM DESQUALIFICADAS', 2,
    '=IFERROR(QUERY(' + T + 'U2:U|' +
    '"select Col1, count(Col1) where Col1 is not null ' +
    'group by Col1 order by count(Col1) desc ' +
    'label Col1 \'Motivo da sa\u00edda\', count(Col1) \'Leads\'"|0)|"sem dados")');

  [4, 8, 11, 14].forEach(function (c) { p.setColumnWidth(c, 170); });
  p.setColumnWidth(5, 190);

  p.getRange('D20').setValue(
    'Lead por lead, com as respostas de cada um: aba LEADS.'
  ).setFontWeight('bold');
  p.getRange('D21').setValue(
    'O "C\u00f3digo" \u00e9 o mesmo que aparece no fim da mensagem de WhatsApp que a ' +
    'pessoa envia. \u00c9 por ele que se liga a linha daqui \u00e0 conversa real. ' +
    'Preenchendo a coluna Status, na aba Sessoes, o bloco DESFECHO REAL sai do ' +
    'zero \u2014 e a\u00ed d\u00e1 para comparar o que a verifica\u00e7\u00e3o previu com o que de ' +
    'fato aconteceu.'
  ).setWrap(true).setFontColor('#55524C');
  p.getRange('D21:K23').merge();

  p.setFrozenRows(1);
}

/* Uma linha por lead, com as respostas lado a lado. É a aba de leitura: sai
   de fórmula, então atualiza sozinha, mas não aceita digitação. O que se
   escreve à mão (Status, Observações) vai na aba Sessoes e reaparece aqui.

   Filtra por "Etapa máxima não vazia": quem só passou pela página sem abrir a
   verificação não é lead e só faria volume. */
function montarLeads(ss) {
  var l = ss.getSheetByName(ABA_LEADS);
  if (l) ss.deleteSheet(l);
  l = ss.insertSheet(ABA_LEADS, 1);

  /* Nome e WhatsApp primeiro: numa lista de leads é por eles que se procura.
     O Código vai lá para o fim, porque só serve para casar com a conversa de
     quem mandou mensagem sem deixar contato aqui. */
  l.getRange('A1').setFormula(fx(ss,
    '=IFERROR(QUERY(Sessoes!A2:W|' +
    '"select Col4, Col5, Col1, Col16, Col17, Col18, Col19, Col20, Col21, ' +
    'Col13, Col14, Col15, Col6, Col7, Col3, Col22, Col23 ' +
    'where Col11 is not null ' +
    'order by Col1 desc ' +
    'label Col4 \'Nome\', Col5 \'WhatsApp\', Col1 \'Quando\', ' +
    'Col16 \'Situação\', Col17 \'Vínculo\', Col18 \'Parto previsto\', ' +
    'Col19 \'Recebeu do INSS\', Col20 \'Carta de negativa\', ' +
    'Col21 \'Motivo da saída\', Col13 \'Desfecho\', ' +
    'Col14 \'Clicou no WhatsApp\', Col15 \'Min. até o clique\', ' +
    'Col6 \'Origem\', Col7 \'Campanha\', Col3 \'Código\', ' +
    'Col22 \'Status\', Col23 \'Observações\'"|0)|' +
    '"Nenhum lead ainda. A primeira pessoa que abrir a verificação aparece aqui.")'));

  l.getRange(1, 1, 1, 17)
   .setFontWeight('bold').setBackground('#1C1C20').setFontColor('#FFFFFF');
  l.setFrozenRows(1);
  l.setFrozenColumns(2);

  l.setColumnWidth(1, 180);   /* Nome */
  l.setColumnWidth(2, 150);   /* WhatsApp */
  l.setColumnWidth(3, 130);   /* Quando */
  [4, 5, 6, 7, 8, 9].forEach(function (c) { l.setColumnWidth(c, 150); });
  l.setColumnWidth(10, 165);
  l.setColumnWidth(17, 260);
  /* Texto, nunca número: senão o Sheets come o zero do DDD. */
  l.getRange('B:B').setNumberFormat('@');
  l.getRange('C:C').setNumberFormat('dd/mm/yyyy hh:mm');
}

function quadro(ss, p, celula, titulo, largura, formula) {
  var r = p.getRange(celula);
  var l = r.getRow(), c = r.getColumn();
  p.getRange(l, c, 1, largura)
   .setBackground('#1C1C20').setFontColor('#FFFFFF').setFontWeight('bold');
  p.getRange(l, c).setValue(titulo);
  p.getRange(l + 1, c).setFormula(fx(ss, formula));
  p.getRange(l + 1, c, 1, largura).setFontWeight('bold');
}

/* ========================================================================
   Retenção
   ======================================================================== */

function criarGatilhoLimpeza() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'limparAntigos') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('limparAntigos').timeBased().everyDays(1).atHour(4).create();
}

function limparAntigos() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  limparBloco(ss.getSheetByName(ABA_EVENTOS), 1, RETENCAO_EVENTOS_DIAS);
  limparLinhaPorLinha(ss.getSheetByName(ABA_SESSOES), S.ultima, RETENCAO_SESSOES_DIAS, S.status);
}

/** Eventos são sempre acrescentados em ordem, então o que vence está sempre
 *  no topo: dá para apagar o bloco inteiro de uma vez. Apagar linha por linha
 *  aqui estouraria o limite de 6 minutos do Apps Script com volume alto. */
function limparBloco(aba, colData, dias) {
  if (!aba || aba.getLastRow() < 2) return;
  var limite = Date.now() - dias * 86400000;
  var n = aba.getLastRow() - 1;
  var datas = aba.getRange(2, colData, n, 1).getValues();

  var quantas = 0;
  for (var i = 0; i < datas.length; i++) {
    var d = datas[i][0];
    if (d instanceof Date && d.getTime() < limite) quantas++;
    else break;
  }
  if (quantas) aba.deleteRows(2, quantas);
}

/**
 * @param colProteger coluna que, se preenchida, preserva a linha
 */
function limparLinhaPorLinha(aba, colData, dias, colProteger) {
  if (!aba || aba.getLastRow() < 2) return;

  var limite = Date.now() - dias * 86400000;
  var n = aba.getLastRow() - 1;
  var largura = Math.max(colData, colProteger);
  var dados = aba.getRange(2, 1, n, largura).getValues();

  /* De baixo para cima: apagar linha muda o índice de tudo que vem depois. */
  for (var i = dados.length - 1; i >= 0; i--) {
    var d = dados[i][colData - 1];
    if (!(d instanceof Date) || d.getTime() >= limite) continue;
    if (String(dados[i][colProteger - 1] || '').trim() !== '') continue;
    aba.deleteRow(i + 2);
  }
}

/* ========================================================================
   Teste
   ======================================================================== */

/** Roda daqui mesmo, sem a LP, para ver se as abas recebem direito.
 *  Depois apague a linha de teste à mão. */
function testar() {
  var corpo = JSON.stringify({
    token: SEGREDO,
    sid: 'TESTE1',
    t: Date.now(),
    disp: 'mobile',
    ref: '(teste)',
    utm_source: 'teste',
    utm_campaign: 'instalacao',
    utm_content: '',
    resp: {
      nome: 'Teste da Silva',
      fone: '11987654321',
      situacao: 'estou grávida',
      vinculo: 'carteira assinada',
      parto: 'neste mês',
      inss: '',
      carta: '',
      motivo: ''
    },
    eventos: [
      { e: 'page_view',      t: Date.now() },
      { e: 'quiz_start',     t: Date.now(), origem: 'hero' },
      { e: 'quiz_step',      t: Date.now(), etapa: 1, progresso: 15 },
      { e: 'quiz_step',      t: Date.now(), etapa: 2, progresso: 45 },
      { e: 'qualified',      t: Date.now(), progresso: 100 },
      { e: 'whatsapp_click', t: Date.now(), origem: 'quiz' }
    ]
  });
  var r = doPost({ postData: { contents: corpo } });
  Logger.log(r.getContent());
}
