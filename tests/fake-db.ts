/**
 * Tiny in-memory stand-in for the parts of the Supabase query builder the auth code uses.
 * Good enough to test OTP/session logic end to end without a network database.
 */
type Row = Record<string, unknown>;
type Filter = (r: Row) => boolean;

export class FakeDb {
  tables: Record<string, Row[]> = {};
  rpcs: Record<string, (args: Row) => unknown> = {};
  /** Column defaults per table, like the real schema's DEFAULT clauses. */
  defaults: Record<string, Row> = {};
  private seq = 0;

  from(table: string) {
    this.tables[table] ??= [];
    return new Query(this, table);
  }
  rpc(name: string, args: Row) {
    return Promise.resolve({ data: this.rpcs[name]?.(args) ?? null, error: null });
  }
  id() {
    return `00000000-0000-4000-8000-${String(++this.seq).padStart(12, "0")}`;
  }
}

class Query implements PromiseLike<{ data: unknown; error: null; count?: number }> {
  private filters: Filter[] = [];
  private op: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private payload: Row | Row[] | null = null;
  private orderBy: { col: string; asc: boolean } | null = null;
  private max: number | null = null;
  private mode: "many" | "single" | "maybe" = "many";
  private from_ = 0;
  private total = 0;

  constructor(
    private db: FakeDb,
    private table: string,
  ) {}

  select() {
    return this;
  }
  insert(p: Row | Row[]) {
    this.op = "insert";
    this.payload = p;
    return this;
  }
  upsert(p: Row | Row[]) {
    this.op = "upsert";
    this.payload = p;
    return this;
  }
  update(p: Row) {
    this.op = "update";
    this.payload = p;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(col: string, v: unknown) {
    this.filters.push((r) => r[col] === v);
    return this;
  }
  neq(col: string, v: unknown) {
    this.filters.push((r) => r[col] !== v);
    return this;
  }
  is(col: string, v: unknown) {
    this.filters.push((r) => (r[col] ?? null) === v);
    return this;
  }
  ilike(col: string, v: string) {
    this.filters.push((r) => String(r[col] ?? "").toLowerCase() === v.toLowerCase());
    return this;
  }
  in(col: string, vs: unknown[]) {
    this.filters.push((r) => vs.includes(r[col]));
    return this;
  }
  range(from: number, to: number) {
    this.from_ = from;
    this.max = to - from + 1;
    return this;
  }
  lt(col: string, v: string) {
    this.filters.push((r) => String(r[col]) < v);
    return this;
  }
  lte(col: string, v: string) {
    this.filters.push((r) => String(r[col]) <= v);
    return this;
  }
  gt(col: string, v: number) {
    this.filters.push((r) => Number(r[col]) > v);
    return this;
  }
  order(col: string, o?: { ascending?: boolean }) {
    this.orderBy = { col, asc: o?.ascending ?? true };
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  single() {
    this.mode = "single";
    return this;
  }
  maybeSingle() {
    this.mode = "maybe";
    return this;
  }

  private run() {
    const rows = this.db.tables[this.table];
    let result: Row[];
    if (this.op === "insert" || this.op === "upsert") {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload!];
      result = list.map((p) => {
        const row = { id: this.db.id(), created_at: new Date().toISOString(), attempts: 0, consumed_at: null, revoked_at: null, updated_at: new Date().toISOString(), ...this.db.defaults[this.table], ...p };
        rows.push(row);
        return row;
      });
    } else {
      result = rows.filter((r) => this.filters.every((f) => f(r)));
      if (this.op === "update") result.forEach((r) => Object.assign(r, this.payload));
      if (this.op === "delete") this.db.tables[this.table] = rows.filter((r) => !result.includes(r));
      if (this.orderBy) {
        const { col, asc } = this.orderBy;
        result = [...result].sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : 1) * (asc ? 1 : -1));
      }
      this.total = result.length;
      if (this.max !== null) result = result.slice(this.from_, this.from_ + this.max);
    }
    const data = this.mode === "many" ? result : (result[0] ?? null);
    return { data, error: null, count: this.total };
  }

  then<T1, T2>(ok?: ((v: { data: unknown; error: null; count?: number }) => T1 | PromiseLike<T1>) | null, err?: ((e: unknown) => T2 | PromiseLike<T2>) | null) {
    return Promise.resolve(this.run()).then(ok, err);
  }
}
