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

var CAB_EVENTOS = [
  'Quando', 'Código', 'Evento', 'Etapa', 'Progresso', 'Origem do clique',
  'utm_source', 'utm_campaign', 'utm_content', 'Dispositivo', 'Referrer',
  'Detalhe'
];

var CAB_SESSOES = [
  'Primeiro acesso', 'Última atividade', 'Código', 'utm_source',
  'utm_campaign', 'utm_content', 'Dispositivo', 'Abriu o quiz por',
  'Etapa máxima', 'Progresso máximo', 'Desfecho', 'Clicou no WhatsApp',
  'Minutos até o clique',
  /* Respostas da verificação — só chegam no nível "respostas" */
  'Situação', 'Vínculo', 'Parto previsto', 'Recebeu do INSS',
  'Carta de negativa', 'Motivo da saída',
  /* Preenchidas à mão pelo escritório */
  'Status', 'Observações'
];

/* Índices de coluna em Sessoes, 1-based. Mexer aqui exige mexer em
   CAB_SESSOES e nas referências de coluna do Painel. */
var S = {
  primeiro: 1, ultima: 2, codigo: 3, source: 4, campaign: 5, content: 6,
  dispositivo: 7, abriuPor: 8, etapaMax: 9, progressoMax: 10, desfecho: 11,
  whatsapp: 12, minutos: 13,
  situacao: 14, vinculo: 15, parto: 16, inss: 17, carta: 18, motivo: 19,
  status: 20, obs: 21
};

/** Ordem igual à de `resp` no payload que o script.js monta. */
var CAMPOS_RESP = [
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
   Instalação
   ======================================================================== */

function configurar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var ev = ss.getSheetByName(ABA_EVENTOS) || criarAba(ss, ABA_EVENTOS, CAB_EVENTOS);
  var se = ss.getSheetByName(ABA_SESSOES) || criarAba(ss, ABA_SESSOES, CAB_SESSOES);

  ev.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm:ss');
  ev.getRange('E:E').setNumberFormat('0%');
  ev.setColumnWidth(1, 140);

  se.getRange('A:B').setNumberFormat('dd/mm/yyyy hh:mm');
  se.getRange('J:J').setNumberFormat('0%');
  se.getRange('M:M').setNumberFormat('0.0');
  se.setColumnWidth(S.primeiro, 130);
  se.setColumnWidth(S.ultima, 130);
  se.setColumnWidth(S.desfecho, 170);
  se.setColumnWidth(S.situacao, 160);
  se.setColumnWidth(S.vinculo, 170);
  se.setColumnWidth(S.obs, 300);

  /* As colunas de resposta ficam visualmente separadas: quem bate o olho na
     planilha precisa perceber na hora que ali começa dado sensível. */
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
  criarGatilhoLimpeza();
  removerAbaPadrao(ss);

  ss.setActiveSheet(ss.getSheetByName(ABA_PAINEL));

  try {
    SpreadsheetApp.getUi().alert(
      'Pronto.\n\n' +
      'Abas: Painel, Sessoes, Eventos.\n' +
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
  var desf = T + '$K$2:$K';
  var wpp  = T + '$L$2:$L';
  var stat = T + '$T$2:$T';

  var linhas = [
    ['CHEGADA DOS LEADS', ''],
    ['Visitas', '=COUNTA(' + T + '$C$2:$C)'],
    ['Abriram a verificação', '=COUNTA(' + desf + ')-COUNTIF(' + desf + ',"Só visitou")'],
    ['Chegaram ao resultado', '=COUNTIF(' + desf + ',"Chegou ao resultado")'],
    ['Caíram em tela de saída', '=COUNTIF(' + desf + ',"Tela de saída")'],
    ['Abandonaram no meio', '=COUNTIF(' + desf + ',"Abandonou*")'],
    ['Clicaram no WhatsApp', '=COUNTA(' + wpp + ')-COUNTIF(' + wpp + ',"Não")'],
    ['', ''],
    ['TAXAS', ''],
    ['Visita → abriu a verificação', '=IFERROR(B3/B2,0)'],
    ['Abriu → chegou ao resultado', '=IFERROR(B4/B3,0)'],
    ['Resultado → clicou no WhatsApp', '=IFERROR(COUNTIFS(' + desf + ',"Chegou ao resultado",' + wpp + ',"Pelo quiz")/B4,0)'],
    ['Visita → clicou no WhatsApp', '=IFERROR(B7/B2,0)'],
    ['', ''],
    ['ONDE O FUNIL VAZA', 'Pararam ali'],
    ['Abriu e não respondeu nada', '=COUNTIF(' + desf + ',"Abriu o quiz")'],
    ['Parou na etapa 1 (bebê / gravidez)', '=COUNTIF(' + desf + ',"Abandonou na etapa 1")'],
    ['Parou na etapa 2 (vínculo)', '=COUNTIF(' + desf + ',"Abandonou na etapa 2")'],
    ['Parou na etapa 3 (prazo / INSS)', '=COUNTIF(' + desf + ',"Abandonou na etapa 3")'],
    ['Parou na etapa 4 (carta)', '=COUNTIF(' + desf + ',"Abandonou na etapa 4")'],
    ['', ''],
    ['COMO CHEGARAM AO WHATSAPP', ''],
    ['Pelo quiz (qualificadas)', '=COUNTIF(' + wpp + ',"Pelo quiz")'],
    ['Pelo atalho "prefiro falar direto"', '=COUNTIF(' + wpp + ',"Atalho")'],
    ['Pelo rodapé', '=COUNTIF(' + wpp + ',"Rodapé")'],
    ['Atalho sobre o total de cliques', '=IFERROR(B24/B7,0)'],
    ['', ''],
    ['DESFECHO REAL (coluna Status, à mão)', ''],
    ['Respondeu no WhatsApp', '=COUNTIF(' + stat + ',"Respondeu")+COUNTIF(' + stat + ',"Qualificada")+COUNTIF(' + stat + ',"Contratou")'],
    ['Qualificada', '=COUNTIF(' + stat + ',"Qualificada")'],
    ['Contratou', '=COUNTIF(' + stat + ',"Contratou")'],
    ['Não tem direito', '=COUNTIF(' + stat + ',"Não tem direito")'],
    ['Clique → resposta', '=IFERROR(B29/B7,0)'],
    ['Clique → contratação', '=IFERROR(B31/B7,0)']
  ];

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

  quadro(p, 'D1', 'POR CAMPANHA', 3,
    '=IFERROR(QUERY(' + T + 'D2:E,' +
    '"select Col1, Col2, count(Col1) where Col1 is not null ' +
    'group by Col1, Col2 order by count(Col1) desc ' +
    'label Col1 \'Origem\', Col2 \'Campanha\', count(Col1) \'Visitas\'",0),"sem dados")');

  quadro(p, 'H1', 'QUALIFICAÇÃO — VÍNCULO', 2,
    '=IFERROR(QUERY(' + T + 'O2:O,' +
    '"select Col1, count(Col1) where Col1 is not null ' +
    'group by Col1 order by count(Col1) desc ' +
    'label Col1 \'Vínculo\', count(Col1) \'Leads\'",0),"sem dados")');

  quadro(p, 'K1', 'SITUAÇÃO', 2,
    '=IFERROR(QUERY(' + T + 'N2:N,' +
    '"select Col1, count(Col1) where Col1 is not null ' +
    'group by Col1 order by count(Col1) desc ' +
    'label Col1 \'Situação\', count(Col1) \'Leads\'",0),"sem dados")');

  quadro(p, 'N1', 'POR QUE FORAM DESQUALIFICADAS', 2,
    '=IFERROR(QUERY(' + T + 'S2:S,' +
    '"select Col1, count(Col1) where Col1 is not null ' +
    'group by Col1 order by count(Col1) desc ' +
    'label Col1 \'Motivo da saída\', count(Col1) \'Leads\'",0),"sem dados")');

  [4, 8, 11, 14].forEach(function (c) { p.setColumnWidth(c, 170); });
  p.setColumnWidth(5, 190);

  /* Longe dos quadros acima, que crescem. */
  quadro(p, 'D40', 'ÚLTIMAS 20 SESSÕES', 8,
    '=IFERROR(QUERY(' + T + 'A2:U,' +
    '"select Col3, Col1, Col4, Col14, Col15, Col11, Col12, Col20 ' +
    'where Col3 is not null order by Col1 desc limit 20 ' +
    'label Col3 \'Código\', Col1 \'Quando\', Col4 \'Origem\', ' +
    'Col14 \'Situação\', Col15 \'Vínculo\', Col11 \'Desfecho\', ' +
    'Col12 \'WhatsApp\', Col20 \'Status\'",0),"sem dados")');

  p.getRange('D36').setValue(
    'O "Código" é o mesmo que aparece no fim da mensagem de WhatsApp que a ' +
    'pessoa envia. É por ele que se liga a linha daqui à conversa real. ' +
    'Preenchendo a coluna Status, na aba Sessoes, o bloco DESFECHO REAL sai ' +
    'do zero — e aí dá para comparar o que a verificação previu com o que ' +
    'de fato aconteceu.'
  ).setWrap(true).setFontColor('#55524C');
  p.getRange('D36:K38').merge();

  p.setFrozenRows(1);
}

function quadro(p, celula, titulo, largura, formula) {
  var r = p.getRange(celula);
  var l = r.getRow(), c = r.getColumn();
  p.getRange(l, c, 1, largura)
   .setBackground('#1C1C20').setFontColor('#FFFFFF').setFontWeight('bold');
  p.getRange(l, c).setValue(titulo);
  p.getRange(l + 1, c).setFormula(formula);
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
