export function safeDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s||'') && !Number.isNaN(new Date(s+'T12:00:00Z').getTime())}
export function txt(s,max=200){return typeof s==='string'?s.trim().slice(0,max):''}
export function now(){return new Date().toISOString()}
export function makeId(prefix=''){return prefix+crypto.randomUUID()}
