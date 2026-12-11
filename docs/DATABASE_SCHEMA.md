# Persistence and future migration

MVP key `pilar-sunda:profile`, single versioned envelope; optional backup key `pilar-sunda:profile:backup` before migration. Repository uses async facade but synchronous LocalStorage writes, with typed success/error results and one in-tab operation queue. Cross-tab sync via storage event/reload or notify and prevent stale saves; true atomic cross-tab transactions are not guaranteed with LocalStorage, document single-tab play assumption. No competitive trust.

```ts
interface ProfileV1 {
  schemaVersion: 1;
  revision: number;
  coins: number;
  ownedSkinIds: string[];
  ownedTechniqueIds: string[];
  equippedTechniqueByFighter: Record<string,string>;
  equippedSkinByFighter: Record<string,string>;
  stats: { wins: number; losses: number; draws: number };
  history: MatchReceipt[]; // newest first, max 100
  settledMatchIds: string[]; // bounded 500; current-session guard; local-only
  settings: { master: number; music: number; sfx: number; mute: boolean;
    reducedMotion: boolean; crt: boolean; touchScale: number;
    bindings: Record<string,string> };
}
interface MatchReceipt {
  matchId: string; mode: 'quick'|'versus'|'training';
  p1: string; p2: string; winner: 1|2|'draw';
  rounds: [number,number]; roundCount?: number; reason?: 'ko'|'timeout';
  coinsAwarded: number; endedAt: string;
}
```

The repository requires the round count and ending reason on newly submitted results. It accepts a first-to-two score or the five-round limit, checks the winner against the score and rejects early results. Older v1 receipts can omit the two fields. Version 0 migrates the coin balance and valid owned skins. A future-version envelope is protected. A failed write keeps the pending session revision in memory. Save retry compares the durable baseline with the current stored value before writing, so a concurrent tab's changes survive a stale retry.

Older v1 saves can omit the technique fields. Reading the profile grants the free starter per fighter, drops unknown entitlements and restores the starter for any invalid equipped selection. A technique purchase uses the same serialized balance check and single-envelope write as a skin purchase. Selection validates ownership and fighter affinity. The match keeps independent picks for both sides, including mirror matches. The last choice for each fighter is the default for the next match.

New profiles start with 150 coins and three equipped starter costumes: `kdm:default`, `zeus:default` and `prabu:default`. Loading a two-fighter save grants Prabu's starter costume and technique. Fighters/stages unlocked from registry, not user-editable save flags in v1. Validate schema, bounds and finite integers, dedupe IDs, reconcile removed skins, reject negative balances. If invalid JSON or schema, retain raw backup if possible, inform user and use safe defaults; do not silently overwrite unknown future schema. Handle disabled storage/quota errors with in-memory session fallback and visible persistence warning. `purchaseSkin` reads current revision, validates catalog and price, refuses duplicate/unavailable/insufficient balance, applies debit+owned in same envelope write; if write fails do not claim durable purchase. `equipSkin` ownership and fighter validated. `settleMatch` unique match ID and terminal result only; quick win +100, loss +25, draw +40, quit zero; other modes zero, no stats inflation. Receipt reused on retry. Ensure no double rewards from scene remount. Bounded history means old receipts can expire; server migration requires durable unique constraints.

Future PostgreSQL schema (not implemented): users(id), profiles(user_id, coin_balance, revision), fighters(id), skins(id,fighter_id,price), stages(id), inventory(user_id,skin_id PK pair), equipped_skins(user_id,fighter_id PK pair,skin_id), matches(id,user_id,mode,result,...), currency_ledger(id,user_id,match_id nullable,delta,reason,idempotency_key UNIQUE), settings(user_id,payload JSONB). Server owns prices, balance, entitlement, trusted results and ledger transaction; auth and migration plan needed. REST adapter can implement same repository interface. Never treat client LocalStorage imported coins as verified. No DB/API scaffolding beyond interfaces in MVP.
