// ---------- Imports (sempre no topo, fora da função) ----------
import { useState } from 'react';
import { useCloudState } from './useCloudState';
import { useTheme } from './useTheme';
import TaskDialog from './TaskDialog';
import SprintDialog from './SprintDialog';
import ImageViewer from './ImageViewer';
import { PriorityFlag, TagBadge, TaskDate } from './TaskBadges';
import Daily from './Daily';
import PullRequests from './PullRequests';
import { KEY, COLS, TABS, seed, today, br, withDone } from './utils';

// ---------- App principal (recebe os dados já carregados da nuvem) ----------
function Sprintbook({ S, setS, status, saveNow, user, onLogout }) {
  const [theme, toggleTheme] = useTheme();           // tema atual + função para alternar
  const [taskDlg, setTaskDlg] = useState(null);       // null = fechado | {} = nova | task = editar
  const [sprintDlg, setSprintDlg] = useState(null);   // null = fechado | {} = nova | sprint = editar
  const [overCol, setOverCol] = useState(null);       // coluna destacada durante o drag
  const [viewer, setViewer] = useState(null);         // null = fechado | { src, title } = imagem em tela cheia

  // Sprint selecionada e as tasks dela
  const sprint = S.sprints.find(s => s.id === S.cur);
  const tasks = S.tasks.filter(t => t.sprint === S.cur);

  // Controle global das imagens. Se nunca foi mexido (undefined), conta como "mostrar"
  const showImages = S.showImages !== false;

  // ---------- Ações ----------

  // Move a task para outra coluna (e ajusta a data de conclusão)
  const moveTask = (id, st) =>
    setS(p => ({ ...p, tasks: p.tasks.map(t => (t.id === id ? withDone({ ...t, status: st }) : t)) }));

  // Cria ou atualiza uma task
  const saveTask = task => {
    const t = withDone(task);
    setS(p => ({
      ...p,
      tasks: p.tasks.some(x => x.id === t.id)
        ? p.tasks.map(x => (x.id === t.id ? t : x)) // já existe: atualiza
        : [...p.tasks, t],                           // nova: adiciona
    }));
    setTaskDlg(null);
  };

  // Exclui uma task
  const deleteTask = id => {
    setS(p => ({ ...p, tasks: p.tasks.filter(t => t.id !== id) }));
    setTaskDlg(null);
  };

  // Olho: esconde/mostra a imagem de UMA task (fica salvo em t.hideImg)
  const toggleImg = id =>
    setS(p => ({ ...p, tasks: p.tasks.map(t => (t.id === id ? { ...t, hideImg: !t.hideImg } : t)) }));

  // Leva uma task do backlog para a sprint atual
  const pullToSprint = id =>
    setS(p => ({ ...p, tasks: p.tasks.map(t => (t.id === id ? { ...t, sprint: p.cur, status: 'todo' } : t)) }));

  // Cria ou atualiza uma sprint
  const saveSprint = s => {
    setS(p => {
      const exists = p.sprints.some(x => x.id === s.id);
      return {
        ...p,
        sprints: exists ? p.sprints.map(x => (x.id === s.id ? s : x)) : [...p.sprints, s],
        cur: s.id,
        view: exists ? p.view : 'board',
      };
    });
    setSprintDlg(null);
  };

  // Exclui uma sprint: tasks não concluídas voltam pro backlog e concluídas ficam sem sprint
  const deleteSprint = id => {
    setS(p => {
      const sprints = p.sprints.filter(s => s.id !== id);
      return {
        ...p,
        sprints,
        cur: p.cur === id ? (sprints[sprints.length - 1]?.id || '') : p.cur,
        tasks: p.tasks.map(t => (
          t.sprint === id
            ? { ...t, sprint: '', status: t.status === 'done' ? 'done' : 'todo' }
            : t
        )),
      };
    });
    setSprintDlg(null);
  };

  // Encerra a sprint: tasks não concluídas voltam pro backlog
  const closeSprint = () => {
    const open = tasks.filter(t => t.status !== 'done');
    const msg = open.length
      ? `Encerrar a sprint? ${open.length} task(s) não concluída(s) voltam para o backlog.`
      : 'Encerrar a sprint?';
    if (!confirm(msg)) return;
    setS(p => ({
      ...p,
      tasks: p.tasks.map(t => (t.sprint === p.cur && t.status !== 'done' ? { ...t, sprint: '', status: 'todo' } : t)),
      sprints: p.sprints.map(s => (s.id === p.cur ? { ...s, closed: true } : s)),
    }));
  };

  // Atualiza um campo da daily de uma data
  const setDailyField = (date, field, value) =>
    setS(p => ({ ...p, dailies: { ...p.dailies, [date]: { ...(p.dailies[date] || {}), [field]: value } } }));

  // Salva explicitamente a daily da data atual (garante entrada em S.dailies e persiste na nuvem)
  const saveDaily = async date => {
    const entry = S.dailies[date] || {};
    const nextEntry = {
      ...entry,
      yesterday: entry.yesterday || '',
      today: entry.today || entry.done || '',
    };
    const nextState = {
      ...S,
      dailies: { ...S.dailies, [date]: nextEntry },
    };
    setS(nextState);
    return await saveNow(nextState);
  };

  // Pull Requests (S.prs pode não existir em dados antigos, por isso o "|| []")
  const addPr = pr =>
    setS(p => ({ ...p, prs: [pr, ...(p.prs || [])] }));
  const updatePr = (id, patch) =>
    setS(p => ({ ...p, prs: (p.prs || []).map(pr => (pr.id === id ? { ...pr, ...patch } : pr)) }));
  const deletePr = id =>
    setS(p => ({ ...p, prs: (p.prs || []).filter(pr => pr.id !== id) }));

  // Exclui uma daily salva
  const deleteDaily = date =>
    setS(p => {
      const dailies = { ...p.dailies };
      delete dailies[date];
      return { ...p, dailies };
    });

  // ---------- Barra da sprint (progresso) ----------
  // Progresso da sprint baseado na quantidade de tasks por status
  const count = st => tasks.filter(t => t.status === st).length;
  const total = tasks.length;
  const done = count('done');
  const review = count('review');
  const doing = count('doing');
  const pct = total ? Math.round((done / total) * 100) : 0;
  // Dias restantes até o fim da sprint
  const left = sprint ? Math.ceil((new Date(sprint.end + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5) : 0;
  const dayTxt = sprint?.closed ? 'Sprint encerrada'
    : left >= 0 ? `${left} dia${left === 1 ? '' : 's'} restante${left === 1 ? '' : 's'}`
    : `Atrasada ${-left} dia${left === -1 ? '' : 's'}`;

  // Alerta quando falta 1 semana (7 dias) ou menos para o fim da sprint aberta
  const openCount = total - done;
  const sprintAlert = sprint && !sprint.closed && left <= 7
    ? {
        level: left <= 0 ? 'danger' : 'warn',
        text: left < 0
          ? `Sprint atrasada há ${-left} dia${left === -1 ? '' : 's'}.`
          : left === 0
            ? 'A sprint termina hoje.'
            : left === 1
              ? 'Falta 1 dia para o fim da sprint.'
              : `Faltam ${left} dias para o fim da sprint.`,
        detail: openCount > 0 ? `${openCount} ${openCount === 1 ? 'task ainda em aberto' : 'tasks ainda em aberto'}.` : 'Todas as tasks concluídas!',
      }
    : null;
  // ---------- View: Board (colunas com cards arrastáveis) ----------
  const board = (
    <>
      <div className="section-heading board-heading">
        <div>
          <span className="eyebrow">ACOMPANHAMENTO</span>
          <h2>Quadro da sprint</h2>
          <p>Arraste as tasks entre as etapas ou abra um card para editar.</p>
        </div>
        <span className="count-pill">{tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}</span>
      </div>
      {/* Interruptor global: só aparece se alguma task da sprint tiver imagem */}
      {tasks.some(t => t.image) && (
        <label className="image-toggle">
          <input type="checkbox" style={{ width: 'auto' }} checked={showImages}
            onChange={e => setS(p => ({ ...p, showImages: e.target.checked }))} />
          Mostrar imagens nos cards
        </label>
      )}
      <div className="board">
        {COLS.map(([k, label]) => {
          const col = tasks.filter(t => t.status === k);
          return (
            <div key={k} className={`col${overCol === k ? ' over' : ''}`} data-status={k}
              onDragOver={e => { e.preventDefault(); setOverCol(k); }}
              onDragLeave={() => setOverCol(null)}
              onDrop={e => { e.preventDefault(); setOverCol(null); moveTask(e.dataTransfer.getData('text/plain'), k); }}>
              <h3 className="column-heading"><span className="status-dot" />{label}<span className="column-count">{col.length}</span></h3>
              {col.length === 0 && <div className="empty">Arraste uma task para cá</div>}
              {col.map(t => {
                const i = COLS.findIndex(c => c[0] === t.status); // posição da coluna atual
                const imgVisible = t.image && !t.hideImg && showImages; // imagem aparece neste card?
                return (
                  <div key={t.id} className={`card p-${t.prio}`} draggable
                    onDragStart={e => e.dataTransfer.setData('text/plain', t.id)}>
                    <button type="button" className="card-title" onClick={() => setTaskDlg(t)}>{t.title}</button>

                    {/* Miniatura: clicar abre em tela cheia. draggable={false} deixa o card arrastável */}
                    {imgVisible && (
                      <img className="thumb" src={t.image} alt={`Anexo de ${t.title}`} draggable={false}
                        onClick={() => setViewer({ src: t.image, title: t.title })} />
                    )}

                    <div className="m">
                      <span className="task-meta">
                        {t.tag && <TagBadge tag={t.tag} />}
                        <TaskDate date={t.start_date} />
                        <PriorityFlag priority={t.prio} />
                      </span>
                      <span className="row" style={{ gap: 4 }}>
                        {/* Só cards com anexo têm o olho */}
                        {t.image && (
                          <button type="button" className="mv" aria-label={t.hideImg ? 'Mostrar imagem' : 'Esconder imagem'}
                            title={t.hideImg ? 'Mostrar imagem' : 'Esconder imagem'} onClick={() => toggleImg(t.id)}>
                            {t.hideImg ? '🙈' : '👁'}
                          </button>
                        )}
                        {/* Botões ‹ › para mover sem arrastar (úteis no celular) */}
                        <button className="mv" disabled={i === 0} aria-label="Coluna anterior" onClick={() => moveTask(t.id, COLS[i - 1][0])}>‹</button>
                        <button className="mv" disabled={i === COLS.length - 1} aria-label="Próxima coluna" onClick={() => moveTask(t.id, COLS[i + 1][0])}>›</button>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </>
  );

  // ---------- View: Backlog (tasks sem sprint) ----------
  const backlogItems = S.tasks.filter(t => !t.sprint);
  const backlog = (
    <>
      <div className="section-heading">
        <div>
          <span className="eyebrow">IDEIAS E PRÓXIMOS PASSOS</span>
          <h2>Backlog</h2>
          <p>Tasks sem sprint ficam guardadas aqui até você priorizá-las.</p>
        </div>
        <span className="count-pill">{backlogItems.length} {backlogItems.length === 1 ? 'task' : 'tasks'}</span>
      </div>
      <div className="list">
        {backlogItems.length === 0 && <div className="empty">Backlog vazio. Novas ideias e demandas sem sprint aparecem aqui.</div>}
        {backlogItems.map(t => (
          <div className="item" key={t.id}>
            <div>
              <button type="button" className="list-task-title" onClick={() => setTaskDlg(t)}>{t.title}</button>
              <div className="muted task-list-meta">
                {t.tag && <TagBadge tag={t.tag} />}
                <TaskDate date={t.start_date} />
                <PriorityFlag priority={t.prio} />{t.image && ' · 📎'}
              </div>
            </div>
            {/* Só mostra o botão se existir uma sprint aberta */}
            {sprint && !sprint.closed && <button className="btn" onClick={() => pullToSprint(t.id)}>Levar para {sprint.name}</button>}
          </div>
        ))}
      </div>
    </>
  );

  // ---------- View: Histórico (tasks concluídas agrupadas por sprint) ----------
  const doneTasks = S.tasks.filter(t => t.status === 'done');
  const groups = [...S.sprints].reverse()
    .map(s => ({ name: s.name, t: doneTasks.filter(t => t.sprint === s.id) }))
    .concat([{ name: 'Sem sprint', t: doneTasks.filter(t => !t.sprint || !S.sprints.some(s => s.id === t.sprint)) }])
    .filter(g => g.t.length); // esconde grupos vazios
  const hist = (
    <>
      <div className="section-heading">
        <div>
          <span className="eyebrow">CONCLUÍDAS</span>
          <h2>Histórico</h2>
          <p>Revise o que já foi entregue em cada sprint.</p>
        </div>
      </div>
      {groups.length === 0
        ? <div className="empty">Nada concluído ainda. Tasks marcadas como Feito aparecem aqui.</div>
        : groups.map(g => (
          <div key={g.name} className="history-group">
            <h3 className="h-sprint">{g.name} <span className="muted">{g.t.length} tasks</span></h3>
            <div className="list">
              {[...g.t].sort((a, b) => (b.done_at || '').localeCompare(a.done_at || '')).map(t => (
                <div className="item" key={t.id}>
                  <button type="button" className="list-task-title" onClick={() => setTaskDlg(t)}>{t.title}</button>
                  <span className="muted task-list-meta">
                    {t.tag && <TagBadge tag={t.tag} />}
                    <TaskDate date={t.start_date} />
                    <PriorityFlag priority={t.prio} /> · feito em {br(t.done_at) || '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
    </>
  );

  // Mapa: nome da aba -> conteúdo (as chaves vêm de TABS no utils.js)
  const views = {
    board,
    backlog,
    daily: <Daily S={S} onField={setDailyField} onSave={saveDaily} onDelete={deleteDaily} />,
    prs: <PullRequests prs={S.prs || []} onAdd={addPr} onUpdate={updatePr} onDelete={deletePr} />,
    hist,
  };
  const activeView = views[S.view] ? S.view : 'board';

  // ---------- Tela ----------
  return (
    <div className="wrap">
      <header className="top">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="m8 5-6 7 6 7M16 5l6 7-6 7" /></svg>
          </span>
          <div>
            <h1 className="brand">Sprintbook</h1>
            <p className="brand-caption">Seu espaço de foco e entregas</p>
          </div>
        </div>
        <div className="header-actions row">
          <label className="sprint-picker">
            <span>Sprint atual</span>
            <select aria-label="Sprint atual" value={S.cur}
              onChange={e => setS(p => ({ ...p, cur: e.target.value }))}>
              {S.sprints.map(s => <option key={s.id} value={s.id}>{s.name}{s.closed ? ' (encerrada)' : ''}</option>)}
            </select>
          </label>
          {/* Estado do salvamento na nuvem (passe o mouse para ver o e-mail da conta) */}
          <span className={`save-status save-${status}`} title={user.email}>
            <span className="save-dot" />
            {status === 'saving' ? 'Salvando…' : status === 'error' ? 'Erro ao salvar' : 'Salvo'}
          </span>
          <button className="btn" onClick={onLogout}>Sair</button>
          {/* Alterna entre tema claro e escuro */}
          <button
            type="button"
            className="btn theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
            title={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
          >
            {theme === 'dark' ? '🌙' : '☀️'}
          </button>
          <button className="btn" onClick={() => setSprintDlg({})}>+ Nova sprint</button>
          <button className="btn pri" onClick={() => setTaskDlg({})}>Nova task</button>
        </div>
      </header>

      {/* Resumo e progresso da sprint */}
      <section className="sprintbar">
        {!sprint ? (
          <div className="empty-state">
            <span className="empty-symbol" aria-hidden="true">✦</span>
            <div>
              <span className="eyebrow">TUDO COMEÇA COM UM PLANO</span>
              <h2>Pronto para sua primeira sprint?</h2>
              <p>Defina um objetivo, organize as tasks e acompanhe o progresso em um só lugar.</p>
            </div>
            <button className="btn pri" onClick={() => setSprintDlg({})}>Criar primeira sprint</button>
          </div>
        ) : (
          <>
            <div className="sprint-overview">
              <div className="sprint-copy">
                <span className="eyebrow">SPRINT ATUAL</span>
                <h2>{sprint.name}</h2>
                <p>{sprint.goal || 'Sem objetivo definido'}</p>
              </div>
              <div className="row">
                <button className="btn" onClick={() => setSprintDlg(sprint)}>Editar sprint</button>
                {!sprint.closed && <button className="btn" onClick={closeSprint}>Encerrar sprint</button>}
              </div>
            </div>
            <div className="progress-heading">
              <span>Progresso da sprint</span>
              <strong>{pct}%</strong>
            </div>
            <div className="bar" role="progressbar" aria-label="Progresso da sprint" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
              <i style={{ width: `${total ? (done / total) * 100 : 0}%`, background: 'var(--st-done)' }} />
              <i style={{ width: `${total ? (review / total) * 100 : 0}%`, background: 'var(--st-review)' }} />
              <i style={{ width: `${total ? (doing / total) * 100 : 0}%`, background: 'var(--st-doing)' }} />
            </div>
            <div className="sprint-stats">
              <div><span>Tasks concluídas</span><strong>{done} / {total}</strong></div>
              <div><span>Período</span><strong>{br(sprint.start)} — {br(sprint.end)}</strong></div>
              <div>
                <span>Tempo restante</span>
                <strong style={sprintAlert ? { color: sprintAlert.level === 'danger' ? 'var(--bad)' : 'var(--warn)' } : undefined}>
                  {dayTxt}
                </strong>
              </div>
            </div>
            {sprintAlert && (
              <div className={`sprint-alert sprint-alert-${sprintAlert.level}`} role="status">
                <strong>{sprintAlert.text}</strong>
                <span>{sprintAlert.detail}</span>
              </div>
            )}
          </>
        )}
      </section>

      {/* Abas */}
      <nav className="tabs" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} className="tab" role="tab" aria-selected={activeView === k}
            onClick={() => setS(p => ({ ...p, view: k }))}>{l}</button>
        ))}
      </nav>

      {/* Conteúdo da aba selecionada */}
      <main>{views[activeView]}</main>

      {/* Modais: só existem enquanto estiverem abertos */}
      {taskDlg && (
        <TaskDialog key={taskDlg.id || 'new'} task={taskDlg} sprints={S.sprints} defaultSprint={S.cur || ''}
          onSave={saveTask} onDelete={deleteTask} onClose={() => setTaskDlg(null)} />
      )}
      {sprintDlg && (
        <SprintDialog key={sprintDlg.id || 'new'} sprint={sprintDlg} nextNumber={S.sprints.length + 1}
          onSave={saveSprint} onDelete={deleteSprint} onClose={() => setSprintDlg(null)} />
      )}
      {/* Imagem em tela cheia */}
      {viewer && <ImageViewer src={viewer.src} title={viewer.title} onClose={() => setViewer(null)} />}
    </div>
  );
}

// ---------- Wrapper: carrega os dados da nuvem antes de mostrar o app ----------
// Confere se o dado salvo tem o formato esperado
const isValid = d => Array.isArray(d.sprints) && Array.isArray(d.tasks) && d.dailies && typeof d.dailies === 'object';

export default function App({ user, onLogout }) {
  // Carrega do Supabase; na 1ª vez aproveita o que estava no localStorage (chave KEY) ou usa o seed
  const [S, setS, status, saveNow] = useCloudState(user.id, KEY, seed, isValid);

  // Ainda sem dados: carregando, ou falhou (nesse caso nada é sobrescrito)
  if (!S) {
    return (
      <div className="wrap">
        {status === 'error' ? (
          <div className="panel">
            Não consegui carregar seus dados. Nada foi alterado.
            <div style={{ marginTop: 12 }}>
              <button className="btn pri" onClick={() => window.location.reload()}>Tentar de novo</button>
            </div>
          </div>
        ) : <div className="empty">Carregando…</div>}
      </div>
    );
  }

  return <Sprintbook S={S} setS={setS} status={status} saveNow={saveNow} user={user} onLogout={onLogout} />;
}