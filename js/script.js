/* TaskFlow — gerenciador de tarefas com localStorage */

const CHAVE = 'taskflow_tarefas';
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hojeISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const PESO = { alta: 0, media: 1, baixa: 2 };
const NOME_PRIO = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

const banco = {
  ler() { try { return JSON.parse(localStorage.getItem(CHAVE)) || null; } catch { return null; } },
  salvar(v) { try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch { /* sem storage */ } }
};

// Primeira visita: algumas tarefas de exemplo
let tarefas = banco.ler() ?? [
  { id: 1, titulo: 'Enviar orçamento para o cliente', prioridade: 'alta', prazo: hojeISO(), feita: false, notas: '', criada: Date.now() - 3000 },
  { id: 2, titulo: 'Revisar layout da página inicial', prioridade: 'media', prazo: '', feita: false, notas: 'Conferir versão mobile', criada: Date.now() - 2000 },
  { id: 3, titulo: 'Fazer backup dos arquivos', prioridade: 'baixa', prazo: '', feita: true, notas: '', criada: Date.now() - 1000 }
];

const estado = { filtro: 'todas', busca: '', ordem: 'criacao', editando: null };
let ultimaExcluida = null, timerAviso = null;

const ICONES = {
  editar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
  excluir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'
};

function formatarPrazo(iso) {
  if (!iso) return '';
  const hoje = hojeISO();
  const amanha = new Date(Date.now() + 864e5); amanha.setMinutes(amanha.getMinutes() - amanha.getTimezoneOffset());
  if (iso === hoje) return 'Hoje';
  if (iso === amanha.toISOString().slice(0, 10)) return 'Amanhã';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}${a !== hoje.slice(0, 4) ? `/${a}` : ''}`;
}

function salvarERender() { banco.salvar(tarefas); render(); }

function render() {
  const termo = estado.busca.trim().toLowerCase();
  let lista = tarefas.filter((t) =>
    (estado.filtro === 'todas' || (estado.filtro === 'pendentes' ? !t.feita : t.feita)) &&
    (!termo || t.titulo.toLowerCase().includes(termo) || t.notas.toLowerCase().includes(termo)));

  lista.sort((a, b) => {
    if (a.feita !== b.feita) return a.feita - b.feita; // concluídas por último
    if (estado.ordem === 'prazo') return (a.prazo || '9999') .localeCompare(b.prazo || '9999');
    if (estado.ordem === 'prioridade') return PESO[a.prioridade] - PESO[b.prioridade];
    return b.criada - a.criada;
  });

  const hoje = hojeISO();
  $('#lista').innerHTML = lista.length ? lista.map((t) => {
    const atrasada = t.prazo && t.prazo < hoje && !t.feita;
    return `<li class="tarefa ${t.feita ? 'feita' : ''}" data-id="${t.id}" data-prio="${t.prioridade}">
      <input class="check" type="checkbox" ${t.feita ? 'checked' : ''} aria-label="Concluir ${escapar(t.titulo)}">
      <div class="tarefa__texto">
        <b>${escapar(t.titulo)}</b>
        <div class="tarefa__meta">
          <span class="tag">${NOME_PRIO[t.prioridade]}</span>
          ${t.prazo ? `<span class="${atrasada ? 'atrasada' : ''}">${atrasada ? 'Atrasada · ' : ''}${formatarPrazo(t.prazo)}</span>` : ''}
        </div>
        ${t.notas ? `<p class="notas">${escapar(t.notas)}</p>` : ''}
      </div>
      <div class="acoes">
        <button class="icone" data-acao="editar" aria-label="Editar">${ICONES.editar}</button>
        <button class="icone icone--perigo" data-acao="excluir" aria-label="Excluir">${ICONES.excluir}</button>
      </div>
    </li>`;
  }).join('') : `<li class="vazio"><b>${termo ? 'Nada encontrado' : estado.filtro === 'concluidas' ? 'Nenhuma tarefa concluída ainda' : 'Tudo em dia!'}</b>${termo ? 'Tente outra palavra.' : 'Adicione uma tarefa no campo acima.'}</li>`;

  // Contadores e progresso
  const feitas = tarefas.filter((t) => t.feita).length;
  $('#c-todas').textContent = tarefas.length;
  $('#c-pendentes').textContent = tarefas.length - feitas;
  $('#c-concluidas').textContent = feitas;
  const pct = tarefas.length ? Math.round((feitas / tarefas.length) * 100) : 0;
  $('#progresso-num').textContent = `${pct}%`;
  $('#progresso-txt').textContent = tarefas.length ? `${feitas} de ${tarefas.length} concluídas` : 'nenhuma tarefa';
  $('#anel').style.strokeDashoffset = 113.1 * (1 - pct / 100);
}

// Adicionar
$('#form-nova').addEventListener('submit', (e) => {
  e.preventDefault();
  const titulo = $('#nova-titulo').value.trim();
  if (!titulo) return;
  tarefas.push({ id: Date.now(), titulo, prioridade: $('#nova-prioridade').value, prazo: $('#nova-prazo').value, feita: false, notas: '', criada: Date.now() });
  $('#nova-titulo').value = ''; $('#nova-prazo').value = '';
  if (estado.filtro === 'concluidas') trocarFiltro('todas');
  salvarERender();
  $('#nova-titulo').focus();
});

// Concluir, editar e excluir
$('#lista').addEventListener('change', (e) => {
  if (!e.target.classList.contains('check')) return;
  const t = tarefas.find((x) => x.id === Number(e.target.closest('.tarefa').dataset.id));
  t.feita = e.target.checked;
  salvarERender();
});
$('#lista').addEventListener('click', (e) => {
  const b = e.target.closest('[data-acao]'); if (!b) return;
  const id = Number(b.closest('.tarefa').dataset.id);
  if (b.dataset.acao === 'editar') abrirEdicao(id);
  if (b.dataset.acao === 'excluir') excluir(id);
});

function excluir(id) {
  const i = tarefas.findIndex((t) => t.id === id);
  ultimaExcluida = { tarefas: [tarefas[i]], posicoes: [i] };
  tarefas.splice(i, 1);
  salvarERender();
  mostrarAviso('Tarefa excluída');
}

$('#limpar').addEventListener('click', () => {
  const feitas = tarefas.filter((t) => t.feita);
  if (!feitas.length) return mostrarAviso('Nenhuma tarefa concluída', false);
  ultimaExcluida = { tarefas: feitas, posicoes: feitas.map((t) => tarefas.indexOf(t)) };
  tarefas = tarefas.filter((t) => !t.feita);
  salvarERender();
  mostrarAviso(`${feitas.length} tarefa(s) excluída(s)`);
});

function mostrarAviso(texto, comDesfazer = true) {
  $('#aviso-txt').textContent = texto;
  $('#desfazer').hidden = !comDesfazer;
  $('#aviso').hidden = false;
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => { $('#aviso').hidden = true; }, 5000);
}
$('#desfazer').addEventListener('click', () => {
  if (!ultimaExcluida) return;
  ultimaExcluida.tarefas.forEach((t, k) => tarefas.splice(ultimaExcluida.posicoes[k], 0, t));
  ultimaExcluida = null;
  $('#aviso').hidden = true;
  salvarERender();
});

// Modal de edição
function abrirEdicao(id) {
  const t = tarefas.find((x) => x.id === id);
  estado.editando = id;
  $('#ed-titulo').value = t.titulo; $('#ed-notas').value = t.notas;
  $('#ed-prioridade').value = t.prioridade; $('#ed-prazo').value = t.prazo;
  $('#modal').showModal();
}
$('#form-editar').addEventListener('submit', (e) => {
  const titulo = $('#ed-titulo').value.trim();
  if (!titulo) { e.preventDefault(); return; }
  const t = tarefas.find((x) => x.id === estado.editando);
  Object.assign(t, { titulo, notas: $('#ed-notas').value.trim(), prioridade: $('#ed-prioridade').value, prazo: $('#ed-prazo').value });
  salvarERender();
});
$('#ed-cancelar').addEventListener('click', () => $('#modal').close());

// Filtros, busca e ordem
function trocarFiltro(f) {
  estado.filtro = f;
  $$('.filtro').forEach((b) => { const a = b.dataset.filtro === f; b.classList.toggle('ativo', a); b.setAttribute('aria-selected', a); });
  render();
}
$('.filtros').addEventListener('click', (e) => { const b = e.target.closest('.filtro'); if (b) trocarFiltro(b.dataset.filtro); });
$('#busca').addEventListener('input', (e) => { estado.busca = e.target.value; render(); });
$('#ordem').addEventListener('change', (e) => { estado.ordem = e.target.value; render(); });

// Atalho: "/" foca a busca, "n" foca nova tarefa
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea, select')) return;
  if (e.key === '/') { e.preventDefault(); $('#busca').focus(); }
  if (e.key === 'n') { e.preventDefault(); $('#nova-titulo').focus(); }
});

const dataHoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
$('#hoje').textContent = dataHoje.charAt(0).toUpperCase() + dataHoje.slice(1);
banco.salvar(tarefas);
render();
