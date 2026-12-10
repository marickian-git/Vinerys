// 1.2: verificarea datelor după migrații (doar citire). Rulează interogări care trebuie să întoarcă 0 rânduri.
//   local:       node scripts/verify-data.mjs              (DATABASE_URL din .env sau din mediu)
//   producție:   docker exec vinerys-app node scripts/verify-data.mjs
// Ieșire: 0 = fără erori (atenționările nu opresc), 1 = date de verificat, 2 = verificarea nu a putut rula.
import pg from 'pg';

try {
  process.loadEnvFile?.();
} catch {
  // fără .env: folosim variabilele din mediu (containerul)
}

// Erori: date care nu ar trebui să existe niciodată (sticle pierdute, legături între conturi)
const ERRORS = [
  {
    name: 'Vinuri al căror stoc diferă de suma loturilor (D14)',
    sql: `SELECT w.id, w.name, w.quantity, COALESCE(SUM(l.quantity), 0)::int AS lots
          FROM "Wine" w LEFT JOIN wine_lot l ON l."wineId" = w.id
          GROUP BY w.id HAVING w.quantity <> COALESCE(SUM(l.quantity), 0)`,
  },
  {
    name: 'Vinuri cu stoc negativ',
    sql: `SELECT id, name, quantity FROM "Wine" WHERE quantity < 0`,
  },
  {
    name: 'Loturi cu sticle negative sau mai multe decât au fost cumpărate',
    sql: `SELECT id, "wineId", quantity, "initialQuantity" FROM wine_lot WHERE quantity < 0 OR quantity > "initialQuantity"`,
  },
  {
    name: 'Loturi ale altui cont decât vinul',
    sql: `SELECT l.id, l."wineId" FROM wine_lot l JOIN "Wine" w ON w.id = l."wineId" WHERE l."userId" <> w."userId"`,
  },
  {
    name: 'Degustări ale altui cont decât vinul',
    sql: `SELECT t.id, t."wineId" FROM tasting t JOIN "Wine" w ON w.id = t."wineId" WHERE t."userId" <> w."userId"`,
  },
  {
    name: 'Locașuri de pe hartă cu vinul altui cont',
    sql: `SELECT s.id, s."wineId" FROM rack_slot s JOIN cellar_rack r ON r.id = s."rackId" JOIN "Wine" w ON w.id = s."wineId"
          WHERE r."userId" <> w."userId"`,
  },
  {
    name: 'Locașuri în afara raftului (rând / coloană)',
    sql: `SELECT s.id, s.row, s.col, r.rows, r.columns FROM rack_slot s JOIN cellar_rack r ON r.id = s."rackId"
          WHERE s.row < 0 OR s.col < 0 OR s.row >= r.rows OR s.col >= r.columns`,
  },
  {
    name: 'Locașuri cu mai puțin de o sticlă',
    sql: `SELECT id, bottles FROM rack_slot WHERE bottles < 1`,
  },
  {
    name: 'Membri ai propriei pivnițe (proprietarul e membru implicit)',
    sql: `SELECT m.id, m."userId" FROM cellar_member m JOIN cellar c ON c.id = m."cellarId" WHERE c."ownerId" = m."userId"`,
  },
];

// Atenționări: stări posibile, dar de privit (ex. editări vechi, înainte de sincronizarea hărții)
const WARNINGS = [
  {
    name: 'Vinuri cu mai multe sticle pe hartă decât în stoc',
    sql: `SELECT w.id, w.name, w.quantity, SUM(s.bottles)::int AS "onMap"
          FROM "Wine" w JOIN rack_slot s ON s."wineId" = w.id
          GROUP BY w.id HAVING SUM(s.bottles) > w.quantity`,
  },
  {
    name: 'Vinuri „în pivniță” fără nicio sticlă',
    sql: `SELECT id, name FROM "Wine" WHERE status = 'IN_CELLAR' AND quantity = 0`,
  },
  {
    name: 'Pivniță activă în care utilizatorul nu mai e membru (se întoarce singur în pivnița lui)',
    sql: `SELECT u.id, u."activeCellarId" FROM "user" u
          WHERE u."activeCellarId" IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM cellar_member m WHERE m."cellarId" = u."activeCellarId" AND m."userId" = u.id)
            AND NOT EXISTS (SELECT 1 FROM cellar c WHERE c.id = u."activeCellarId" AND c."ownerId" = u.id)`,
  },
];

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL lipsește');
  process.exit(2);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
let errors = 0;
try {
  await client.connect();
  // Doar citire: orice scriere din greșeală ar fi refuzată de Postgres
  await client.query('BEGIN TRANSACTION READ ONLY');
  const run = async (checks, label) => {
    let found = 0;
    for (const check of checks) {
      const { rows } = await client.query(check.sql);
      const mark = rows.length ? `${label} ${rows.length}` : 'ok';
      console.log(`${mark.padEnd(14)} ${check.name}`);
      for (const row of rows.slice(0, 5)) console.log(`               ${JSON.stringify(row)}`);
      if (rows.length > 5) console.log(`               … încă ${rows.length - 5}`);
      found += rows.length;
    }
    return found;
  };
  const { rows: [totals] } = await client.query(
    `SELECT (SELECT count(*) FROM "user")::int AS users, (SELECT count(*) FROM "Wine")::int AS wines,
            (SELECT COALESCE(sum(quantity), 0) FROM "Wine" WHERE status = 'IN_CELLAR')::int AS bottles`,
  );
  console.log(`Utilizatori: ${totals.users} · vinuri: ${totals.wines} · sticle în pivnițe: ${totals.bottles}\n`);
  errors = await run(ERRORS, 'EROARE');
  console.log('');
  const warnings = await run(WARNINGS, 'atenție');
  console.log(`\n${errors ? `${errors} rânduri cu erori` : 'Fără erori'}${warnings ? ` · ${warnings} atenționări` : ''}`);
  await client.query('ROLLBACK');
} catch (error) {
  console.error(`Verificarea nu a putut rula: ${error.message}`);
  process.exit(2);
} finally {
  await client.end().catch(() => {});
}
process.exit(errors ? 1 : 0);
