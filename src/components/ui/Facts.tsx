export function Facts({ items }: { items: [string, string][] }) {
  return (
    <dl className="mt-5 grid gap-3 rounded-xl bg-[#EAF0FF] p-4 text-sm sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="font-bold">{label}</dt>
          <dd className="break-words capitalize">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
