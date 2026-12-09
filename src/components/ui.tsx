/** Primitivas visuais compartilhadas. */
import type { ReactNode } from 'react'
import { Lock } from 'lucide-react'
import type { Atividade, Estado, Organizacao } from '../lib/types'
import { ROTULO_ESTADO, iniciais } from '../lib/derive'

export function EstadoPill({ estado, compacto = false }: { estado: Estado; compacto?: boolean }) {
  return (
    <span className={`pill pill--${estado}${compacto ? ' pill--compacto' : ''}`}>
      <span className="pill__ponto" aria-hidden />
      {ROTULO_ESTADO[estado]}
    </span>
  )
}

export function OrgTag({ org, responsavel }: { org: Organizacao; responsavel?: string | null }) {
  return (
    <span className={`org org--${org === 'LG' ? 'lg' : 'co'}`} title={`${org}${responsavel ? ` · ${responsavel}` : ''}`}>
      <b>{org === 'LG' ? 'LG' : 'Cereal Ouro'}</b>
      {responsavel !== undefined && <span>{responsavel ?? 'a definir'}</span>}
    </span>
  )
}

export function IdChip({ id, onClick, riscado = false }: { id: number; onClick?: () => void; riscado?: boolean }) {
  const conteudo = <span className={`idchip${riscado ? ' idchip--ok' : ''}`}>#{id}</span>
  return onClick ? (
    <button type="button" className="idchip-btn" onClick={onClick} aria-label={`Abrir atividade ${id}`}>
      {conteudo}
    </button>
  ) : (
    conteudo
  )
}

export function Avatar({ nome, editando = false, tamanho = 28 }: { nome: string; editando?: boolean; tamanho?: number }) {
  return (
    <span className={`avatar${editando ? ' avatar--editando' : ''}`} style={{ width: tamanho, height: tamanho }} title={`${nome}${editando ? ' · editando' : ' · vendo'}`}>
      {iniciais(nome) || '?'}
    </span>
  )
}

export function Bloqueio({ ids }: { ids: number[] }) {
  return (
    <span className="bloqueio" title={`Aguarda ${ids.map((i) => `#${i}`).join(', ')}`}>
      <Lock size={12} strokeWidth={2} aria-hidden />
      {ids.map((i) => `#${i}`).join(' ')}
    </span>
  )
}

export function Segmentado<T extends string>({
  valor,
  opcoes,
  onChange,
  rotulo,
}: {
  valor: T
  opcoes: { valor: T; rotulo: ReactNode }[]
  onChange: (v: T) => void
  rotulo: string
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button
          key={o.valor || 'todas'}
          type="button"
          role="radio"
          aria-checked={valor === o.valor}
          className={`seg__opt${valor === o.valor ? ' is-on' : ''}`}
          onClick={() => onChange(o.valor)}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  )
}

export function Vazio({ titulo, texto }: { titulo: string; texto?: string }) {
  return (
    <div className="vazio">
      <strong>{titulo}</strong>
      {texto && <p>{texto}</p>}
    </div>
  )
}

export function tituloCurto(a: Atividade, n = 70): string {
  return a.titulo.length > n ? `${a.titulo.slice(0, n - 1)}…` : a.titulo
}
