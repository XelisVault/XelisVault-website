import { formatXel, minRelayerFeeForRing, RING_SIZE_OPTIONS } from '@/lib/mixer/protocol'

export function RelaySize({ available, size, onChange }: {
  available: number
  size: number
  onChange: (size: number) => void
}) {
  const options = [...RING_SIZE_OPTIONS.filter(n => n < available), available]
  if (options.length === 1) return null
  return (
    <label className="block space-y-2 text-sm">
      <span>Relay reward and privacy</span>
      <select
        className="block min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base"
        value={size}
        onChange={event => onChange(Number(event.target.value))}
      >
        {options.map(n => (
          <option value={n} key={n}>
            {formatXel(minRelayerFeeForRing(n))} XEL · {n} notes{n === available ? ' (largest ring)' : ''}
          </option>
        ))}
      </select>
      <span className="block text-xs leading-relaxed text-muted-foreground">
        A smaller ring costs less but provides fewer decoys. This proof includes your deposit and {size - 1} other notes.
      </span>
    </label>
  )
}
