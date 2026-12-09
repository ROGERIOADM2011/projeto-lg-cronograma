/** Marca do produto: medidor (herança do monograma RR) com o ponteiro laranja no "agora". */
export function Marca({ tamanho = 34 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 40 40" aria-hidden className="marca">
      <circle cx="20" cy="20" r="15" fill="none" stroke="var(--border-strong)" strokeWidth="4" />
      <circle
        cx="20"
        cy="20"
        r="15"
        fill="none"
        stroke="var(--sinal)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="75.4 94.2"
        transform="rotate(126 20 20)"
      />
      <line x1="20" y1="20" x2="29.5" y2="11" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="20" cy="20" r="3.2" fill="var(--accent)" />
    </svg>
  )
}
