export type LabelValue = string | number | boolean

export class Counter {
  private values = new Map<string, number>()
  constructor(public readonly name: string, public readonly help: string, public readonly labelNames: string[] = []) {}
  inc(labels: Record<string, LabelValue> = {}, value = 1) {
    const key = this.key(labels)
    this.values.set(key, (this.values.get(key) ?? 0) + value)
  }
  collect(lines: string[]) {
    lines.push(`# HELP ${this.name} ${this.help}`)
    lines.push(`# TYPE ${this.name} counter`)
    for (const [k, v] of this.values) lines.push(k ? `${this.name}{${k}} ${v}` : `${this.name} ${v}`)
    if (this.values.size === 0 && this.labelNames.length === 0) lines.push(`${this.name} 0`)
  }
  private key(labels: Record<string, LabelValue>) {
    return this.labelNames.map((n) => `${n}="${String(labels[n] ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/"/g, '\\"')}"`).join(',')
  }
}

export class Gauge {
  private values = new Map<string, number>()
  constructor(public readonly name: string, public readonly help: string, public readonly labelNames: string[] = []) {}
  set(labels: Record<string, LabelValue> = {}, value = 0) { this.values.set(this.key(labels), value) }
  inc(labels: Record<string, LabelValue> = {}, value = 1) { const k = this.key(labels); this.values.set(k, (this.values.get(k) ?? 0) + value) }
  dec(labels: Record<string, LabelValue> = {}, value = 1) { this.inc(labels, -value) }
  collect(lines: string[]) {
    lines.push(`# HELP ${this.name} ${this.help}`)
    lines.push(`# TYPE ${this.name} gauge`)
    for (const [k, v] of this.values) lines.push(k ? `${this.name}{${k}} ${v}` : `${this.name} ${v}`)
    if (this.values.size === 0 && this.labelNames.length === 0) lines.push(`${this.name} 0`)
  }
  private key(labels: Record<string, LabelValue>) {
    return this.labelNames.map((n) => `${n}="${String(labels[n] ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/"/g, '\\"')}"`).join(',')
  }
}

export class Histogram {
  private buckets: number[]
  private counts = new Map<string, number[]>()
  private sums = new Map<string, number>()
  private totals = new Map<string, number>()
  constructor(public readonly name: string, public readonly help: string, public readonly labelNames: string[] = [], buckets: number[] = [0.005,0.01,0.025,0.05,0.1,0.25,0.5,1,2.5,5,10]) {
    this.buckets = [...buckets].sort((a,b)=>a-b)
  }
  observe(labels: Record<string, LabelValue> = {}, value: number) {
    const key = this.key(labels)
    if (!this.counts.has(key)) this.counts.set(key, this.buckets.map(() => 0))
    const arr = this.counts.get(key)!
    for (let i=0;i<this.buckets.length;i++) if (value <= this.buckets[i]) arr[i]++
    this.sums.set(key, (this.sums.get(key) ?? 0) + value)
    this.totals.set(key, (this.totals.get(key) ?? 0) + 1)
  }
  collect(lines: string[]) {
    lines.push(`# HELP ${this.name} ${this.help}`)
    lines.push(`# TYPE ${this.name} histogram`)
    for (const [k, arr] of this.counts) {
      let cumulative = 0
      for (let i=0;i<this.buckets.length;i++) { cumulative += arr[i]; lines.push(`${this.name}_bucket{${this.join(k, `le="${this.buckets[i]}"`)}} ${cumulative}`) }
      lines.push(`${this.name}_bucket{${this.join(k, 'le="+Inf"')}} ${this.totals.get(k) ?? 0}`)
      lines.push(`${this.name}_sum{${k}} ${this.sums.get(k) ?? 0}`)
      lines.push(`${this.name}_count{${k}} ${this.totals.get(k) ?? 0}`)
    }
  }
  private join(base: string, extra: string) { return base ? `${base},${extra}` : extra }
  private key(labels: Record<string, LabelValue>) {
    return this.labelNames.map((n) => `${n}="${String(labels[n] ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/"/g, '\\"')}"`).join(',')
  }
}

export class MetricsRegistry {
  private collectors: Array<Counter | Gauge | Histogram> = []
  register<T extends Counter | Gauge | Histogram>(metric: T): T { this.collectors.push(metric); return metric }
  metrics(): string {
    const lines: string[] = []
    for (const c of this.collectors) c.collect(lines)
    return lines.join('\n') + '\n'
  }
}
