import { useEffect, useRef, useState } from 'react';
import { today, addDays, uid } from './utils';

export default function SprintDialog({ sprint, nextNumber, onSave, onDelete, onClose }) {
  const ref = useRef(null);
  const editing = !!sprint?.id;
  const [f, setF] = useState({
    name: sprint?.name ?? `Sprint ${nextNumber}`,
    goal: sprint?.goal ?? '',
    start: sprint?.start ?? today(),
    end: sprint?.end ?? addDays(today(), 13),
  });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  useEffect(() => { ref.current.showModal(); }, []);

  return (
    <dialog ref={ref} onClose={onClose}>
      <div className="dialog-heading">
        <span className="eyebrow">{editing ? 'ATUALIZE A SPRINT' : 'NOVO CICLO DE TRABALHO'}</span>
        <h2>{editing ? 'Editar sprint' : 'Nova sprint'}</h2>
        <p>{editing ? 'Atualize o nome, objetivo ou período da sprint.' : 'Escolha um objetivo e o período para sua próxima entrega.'}</p>
      </div>
      <label>Nome</label><input value={f.name} onChange={set('name')} autoFocus />
      <label>Objetivo</label><textarea style={{ minHeight: 60 }} value={f.goal} onChange={set('goal')} />
      <div className="two">
        <div><label>Início</label><input type="date" value={f.start} onChange={set('start')} /></div>
        <div><label>Fim</label><input type="date" value={f.end} onChange={set('end')} /></div>
      </div>
      <div className="row" style={{ marginTop: 18, justifyContent: 'space-between' }}>
        {editing ? (
          <button type="button" className="btn danger"
            onClick={() => confirm('Excluir esta sprint? As tasks não concluídas voltarão para o backlog.') && onDelete(sprint.id)}>
            Excluir
          </button>
        ) : <span />}
        <div className="row">
          <button type="button" className="btn" onClick={() => ref.current.close()}>Cancelar</button>
          <button type="button" className="btn pri" onClick={() => f.name.trim() && onSave({ ...sprint, ...f, name: f.name.trim(), id: sprint?.id || uid(), closed: sprint?.closed ?? false })}>
            {editing ? 'Salvar alterações' : 'Criar sprint'}
          </button>
        </div>
      </div>
    </dialog>
  );
}