/** Graue Platzhalter in Form der echten Inhalte, solange geladen wird. */
const B = ({ w = '100%', h = 14, r = 8, className = '' }: { w?: string | number; h?: number; r?: number; className?: string }) =>
  <span className={`sk ${className}`} style={{ width: w, height: h, borderRadius: r }} />

export function HomeSkeleton() {
  return (
    <div className="sk-wrap" role="status" aria-label="Deine Daten werden geladen">
      <div className="sk-row sk-top"><B w={40} h={40} r={12} /><B w={88} h={20} /><span className="grow" /><B w={50} h={50} r={25} /></div>
      <B w="72%" h={34} r={10} className="sk-gap" /><B w="48%" h={16} />
      <div className="card sk-card sk-gap"><div className="sk-row"><B w={34} h={34} r={17} /><B w="40%" h={22} /></div><B h={8} r={4} className="sk-gap-s" /><div className="sk-row sk-gap-s"><B w={90} h={28} r={14} /><B w={90} h={28} r={14} /></div></div>
      <B w="50%" h={20} className="sk-gap" />
      <div className="card sk-card sk-row"><B w={48} h={48} r={24} /><div className="grow sk-col"><B w="60%" h={16} /><B w="30%" h={12} /></div><B w={36} h={30} /></div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="card sk-card sk-row"><B w={28} h={28} r={14} /><div className="grow sk-col"><B w={`${70 - i * 12}%`} h={16} /><B w="35%" h={12} /></div></div>
      ))}
      <span className="sr-only">Deine Daten werden geladen …</span>
    </div>
  )
}

export function PageSkeleton() {
  return (
    <div className="sk-wrap sk-page" role="status" aria-label="Wird geladen">
      <B w={40} h={40} r={20} />
      <B w="55%" h={34} r={10} className="sk-gap" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="card sk-card sk-row"><B w={40} h={40} r={12} /><div className="grow sk-col"><B w={`${68 - i * 10}%`} h={16} /><B w="40%" h={12} /></div></div>
      ))}
    </div>
  )
}
