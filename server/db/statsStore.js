/**
 * Persistencia de estadísticas e historial de partidas.
 *
 * Usa SQLite integrado en Node (módulo `node:sqlite`, Node >= 22.5), así no
 * hace falta compilar dependencias nativas. Si no está disponible, guarda los
 * datos en un archivo JSON. En modo test se usa solo memoria.
 */
const fs = require('fs');
const path = require('path');

function createStatsStore({ dir, memory } = {}) {
  dir = dir || path.join(__dirname, '..', '..', 'data');

  if (memory) return createJsonStore(null);

  try {
    // eslint-disable-next-line global-require
    const { DatabaseSync } = require('node:sqlite');
    fs.mkdirSync(dir, { recursive: true });
    const db = new DatabaseSync(path.join(dir, 'hunted.db'));
    db.exec(`
      CREATE TABLE IF NOT EXISTS games (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_code TEXT,
        ended_at TEXT,
        duration_ms INTEGER,
        winner TEXT,
        reason TEXT,
        player_count INTEGER
      );
      CREATE TABLE IF NOT EXISTS game_players (
        game_id INTEGER,
        name TEXT,
        initial_role TEXT,
        final_role TEXT,
        captures INTEGER,
        survived INTEGER
      );
    `);
    const insGame = db.prepare(
      'INSERT INTO games (room_code, ended_at, duration_ms, winner, reason, player_count) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const insPlayer = db.prepare(
      'INSERT INTO game_players (game_id, name, initial_role, final_role, captures, survived) VALUES (?, ?, ?, ?, ?, ?)'
    );
    return {
      kind: 'sqlite',
      saveGame(summary) {
        const r = insGame.run(
          summary.code,
          new Date().toISOString(),
          summary.durationMs,
          summary.winner,
          summary.reason,
          summary.players.length
        );
        const id = Number(r.lastInsertRowid);
        for (const p of summary.players) {
          insPlayer.run(id, p.name, p.initialRole, p.role, p.captures, p.role === 'survivor' ? 1 : 0);
        }
      },
      getSummary() {
        const totals = db
          .prepare(
            `SELECT COUNT(*) AS games,
                    SUM(CASE WHEN winner='monsters' THEN 1 ELSE 0 END) AS monsterWins,
                    SUM(CASE WHEN winner='survivors' THEN 1 ELSE 0 END) AS survivorWins,
                    AVG(duration_ms) AS avgDuration
             FROM games`
          )
          .get();
        const recent = db
          .prepare('SELECT room_code AS code, ended_at AS endedAt, duration_ms AS durationMs, winner, player_count AS players FROM games ORDER BY id DESC LIMIT 8')
          .all();
        const hunters = db
          .prepare('SELECT name, SUM(captures) AS captures FROM game_players GROUP BY name ORDER BY captures DESC LIMIT 5')
          .all()
          .filter((h) => h.captures > 0);
        return {
          games: totals.games || 0,
          monsterWins: totals.monsterWins || 0,
          survivorWins: totals.survivorWins || 0,
          avgDurationMs: Math.round(totals.avgDuration || 0),
          recent,
          topHunters: hunters,
        };
      },
    };
  } catch (err) {
    console.warn('[stats] SQLite no disponible, se usa JSON:', err.message);
    return createJsonStore(path.join(dir, 'stats.json'));
  }
}

function createJsonStore(file) {
  let data = { games: [] };
  if (file && fs.existsSync(file)) {
    try {
      data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      data = { games: [] };
    }
  }
  return {
    kind: file ? 'json' : 'memory',
    saveGame(summary) {
      data.games.push({
        code: summary.code,
        endedAt: new Date().toISOString(),
        durationMs: summary.durationMs,
        winner: summary.winner,
        players: summary.players.map((p) => ({ name: p.name, role: p.role, captures: p.captures })),
      });
      if (data.games.length > 500) data.games.shift();
      if (file) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, JSON.stringify(data));
      }
    },
    getSummary() {
      const g = data.games;
      const caps = {};
      g.forEach((x) => x.players.forEach((p) => (caps[p.name] = (caps[p.name] || 0) + p.captures)));
      return {
        games: g.length,
        monsterWins: g.filter((x) => x.winner === 'monsters').length,
        survivorWins: g.filter((x) => x.winner === 'survivors').length,
        avgDurationMs: g.length ? Math.round(g.reduce((a, x) => a + x.durationMs, 0) / g.length) : 0,
        recent: g.slice(-8).reverse().map((x) => ({ code: x.code, endedAt: x.endedAt, durationMs: x.durationMs, winner: x.winner, players: x.players.length })),
        topHunters: Object.entries(caps)
          .map(([name, captures]) => ({ name, captures }))
          .filter((h) => h.captures > 0)
          .sort((a, b) => b.captures - a.captures)
          .slice(0, 5),
      };
    },
  };
}

module.exports = { createStatsStore };
