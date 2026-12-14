import { useRef, useState } from 'react';
import { today, addDays, br } from './utils';

// Lista de sugestões (tasks) com botão "Inserir"
function Suggestions({ items, onInsert }) {
  if (!items.length) return <div className="muted" style={{ fontSize: 14 }}>Nada por aqui.</div>;
  return items.map(t => (
    <div className="sug" key={t.id}>
      <span>{t.title}</span>
      <button type="button" className="btn" style={{ flexShrink: 0 }} onClick={() => onInsert(t.title)}>Inserir</button>
    </div>
  ));
}

export default function Daily({ S, onField, onSave, onDelete }) {
  const [date, setDate] = useState(today()); // data da daily em edição
  const [saveState, setSaveState] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const editorRef = useRef(null);
  const entry = S.dailies[date] || {};
  const hasSaved = Boolean(S.dailies[date]);
  const doneYesterday = S.tasks.filter(t => t.done_at === addDays(date, -1));
  const doing = S.tasks.filter(t => t.status === 'doing');
  const past = Object.keys(S.dailies).filter(k => k !== date).sort().reverse();

  const editDaily = k => {
    setDate(k);
    setSaveState('idle');
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Acrescenta "- título" no final do campo
  const insert = (field, text) => {
    const cur = entry[field] || '';
    setSaveState('idle');
    onField(date, field, cur + (cur && !cur.endsWith('\n') ? '\n' : '') + '- ' + text + '\n');
  };

  const handleField = (field, value) => {
    setSaveState('idle');
    onField(date, field, value);
  };

  const handleSave = async () => {
    setSaveState('saving');
    const ok = await onSave(date);
    setSaveState(ok ? 'saved' : 'error');
  };

  return (
    <>
      <div className="grid2" ref={editorRef}>
        <div className="panel">
          <h3>Daily de {br(date)}</h3>
          <input type="date" value={date} onChange={e => { setDate(e.target.value || today()); setSaveState('idle'); }} style={{ width: 'auto' }} />
          <label>O que fiz ontem</label>
          <textarea value={entry.yesterday || ''} onChange={e => handleField('yesterday', e.target.value)} />
          <label>O que fiz hoje</label>
          <textarea value={entry.today || entry.done || ''} onChange={e => handleField('today', e.target.value)} />
          <div className="row" style={{ marginTop: 12 }}>
            <button type="button" className="btn pri" disabled={saveState === 'saving'} onClick={handleSave}>
              {saveState === 'saving' ? 'Salvando…' : 'Salvar daily'}
            </button>
            {hasSaved && (
              <button type="button" className="btn danger"
                onClick={() => confirm(`Excluir a daily de ${br(date)}?`) && onDelete(date)}>
                Excluir daily
              </button>
            )}
            {saveState === 'saved' && <span style={{ color: 'var(--ok)', fontSize: 13, fontWeight: 600 }}>Daily salva!</span>}
            {saveState === 'error' && <span role="alert" style={{ color: 'var(--bad)', fontSize: 13, fontWeight: 600 }}>Erro ao salvar. Tente novamente.</span>}
            {saveState === 'idle' && <span className="muted" style={{ fontSize: 13 }}>As alterações também são salvas automaticamente.</span>}
          </div>
        </div>
        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <div className="panel"><h3>Concluídas ontem</h3><Suggestions items={doneYesterday} onInsert={t => insert('yesterday', t)} /></div>
          <div className="panel"><h3>Em andamento</h3><Suggestions items={doing} onInsert={t => insert('today', t)} /></div>
        </div>
      </div>

      {past.length > 0 && (
        <>
          <h3 style={{ margin: '22px 0 10px' }}>Dailies anteriores</h3>
          <div className="list">
            {past.map(k => {
              const x = S.dailies[k];
              const yesterdayText = x.yesterday?.trim();
              const todayText = (x.today || x.done)?.trim();
              return (
                <div className="panel" key={k}>
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                    <b>{br(k)}</b>
                    <div className="row">
                      <button type="button" className="btn" onClick={() => editDaily(k)}>Editar</button>
                      <button type="button" className="btn danger"
                        onClick={() => confirm(`Excluir a daily de ${br(k)}?`) && onDelete(k)}>
                        Excluir
                      </button>
                    </div>
                  </div>
                  <div className="muted" style={{ whiteSpace: 'pre-wrap', fontSize: 14 }}>
                    {yesterdayText && <div><strong>Ontem:</strong> {yesterdayText}</div>}
                    {todayText && <div><strong>Hoje:</strong> {todayText}</div>}
                    {!yesterdayText && !todayText && '(vazio)'}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}