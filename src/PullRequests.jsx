import { useState } from 'react';
import { today, uid } from './utils';

const isUrl = value => /^https?:\/\//i.test(value.trim());

export default function PullRequests({ prs, onAdd, onUpdate, onDelete }) {
  const [label, setLabel] = useState('');

  const add = () => {
    const trimmed = label.trim();
    if (!trimmed) return;
    onAdd({
      id: uid(),
      label: trimmed,
      approved: false,
      approved_at: '',
      created: today(),
    });
    setLabel('');
  };

  const toggleApproved = pr => {
    const approved = !pr.approved;
    onUpdate(pr.id, {
      approved,
      approved_at: approved ? (pr.approved_at || today()) : '',
    });
  };

  const approvedCount = prs.filter(pr => pr.approved).length;

  return (
    <>
      <div className="section-heading">
        <div>
          <span className="eyebrow">REVISÃO DE CÓDIGO</span>
          <h2>Pull Requests</h2>
          <p>Adicione PRs pelo nome ou link, marque quando forem aprovados e registre a data.</p>
        </div>
        <span className="count-pill">{approvedCount}/{prs.length} {approvedCount === 1 ? 'aprovado' : 'aprovados'}</span>
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <label htmlFor="pr-input">Nome ou link do PR</label>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input
            id="pr-input"
            value={label}
            onChange={e => setLabel(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && add()}
            placeholder="ex: feat: tela de login ou https://github.com/..."
          />
          <button type="button" className="btn pri" onClick={add} style={{ flexShrink: 0 }}>
            Adicionar PR
          </button>
        </div>
      </div>

      <div className="list">
        {prs.length === 0 && <div className="empty">Nenhum PR adicionado ainda.</div>}
        {prs.map(pr => (
          <div className="item" key={pr.id}>
            <div className="row" style={{ gap: 10, minWidth: 0, flex: '1 1 260px' }}>
              <input
                type="checkbox"
                style={{ width: 'auto', flexShrink: 0 }}
                aria-label={`Marcar ${pr.label} como aprovado`}
                checked={!!pr.approved}
                onChange={() => toggleApproved(pr)}
              />
              {isUrl(pr.label) ? (
                <a
                  href={pr.label}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    color: 'var(--accent)',
                    fontWeight: 500,
                    wordBreak: 'break-all',
                    textDecoration: pr.approved ? 'line-through' : 'underline',
                  }}
                >
                  {pr.label}
                </a>
              ) : (
                <span
                  style={{
                    fontWeight: 500,
                    wordBreak: 'break-word',
                    textDecoration: pr.approved ? 'line-through' : 'none',
                    color: pr.approved ? 'var(--muted)' : 'inherit',
                  }}
                >
                  {pr.label}
                </span>
              )}
              {pr.approved && (
                <span className="count-pill" style={{ fontSize: 12, padding: '2px 8px' }}>
                  Aprovado
                </span>
              )}
            </div>

            <div className="row" style={{ gap: 10, flexShrink: 0 }}>
              <label className="row" style={{ margin: 0, gap: 6, fontSize: 13 }}>
                <span className="muted">Data da aprovação</span>
                <input
                  type="date"
                  aria-label={`Data da aprovação de ${pr.label}`}
                  style={{ width: 'auto' }}
                  value={pr.approved_at || ''}
                  onChange={e => onUpdate(pr.id, { approved_at: e.target.value })}
                />
              </label>
              <button
                type="button"
                className="btn danger"
                onClick={() => confirm(`Excluir o PR "${pr.label}"?`) && onDelete(pr.id)}
              >
                Excluir
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
