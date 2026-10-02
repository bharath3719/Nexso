/**
 * routes/guard.js
 * ───────────────
 * Guard portal authentication and pass verification.
 *
 *   POST /api/guard/login             — guard username+password → JWT
 *   GET  /api/guard/summary           — gate counters for the shift
 *   GET  /api/guard/passes            — pass list by scope (expected|entered|all)
 *   GET  /api/guard/verify/:pass_code — look up a pass (requires guard JWT)
 *   POST /api/guard/passes/:id/use    — mark pass as USED (requires guard JWT)
 */

import express from "express";
import bcrypt  from "bcryptjs";
import jwt     from "jsonwebtoken";
import { dbQuery } from "../db/index.js";
import { jwtSecret as JWT_SECRET } from "../utils/secrets.js";
import { toLimit, toOffset } from "../utils/params.js";

const router = express.Router();

const JWT_EXPIRES = "12h";

/**
 * How far back "entered" looks. A rolling window rather than CURRENT_DATE
 * deliberately: the DB clock is UTC on the deployed instance, so a calendar day
 * would flip at 05:30 IST — in the middle of a night shift, wiping the counter
 * for the guard who is still standing at the gate.
 */
const RECENT_ENTRY_HOURS = 12;

// ── Guard JWT middleware ───────────────────────────────────────────────────────

function requireGuard(req, res, next) {
  const header = req.headers.authorization || "";
  const token  = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "auth_required" });

  try {
    const payload = jwt.verify(token, JWT_SECRET());
    if (payload.role !== "GUARD") {
      return res.status(403).json({ error: "guard_required" });
    }
    req.guard = {
      id:          payload.sub,
      username:    payload.username,
      societyId:   payload.societyId,
      societyName: payload.societyName,
    };
    next();
  } catch {
    return res.status(401).json({ error: "invalid_token" });
  }
}

// ── POST /api/guard/login ─────────────────────────────────────────────────────

router.post("/login", async (req, res) => {
  const { username, password } = req.body || {};

  if (!username?.trim() || !password) {
    return res.status(400).json({ error: "username_password_required" });
  }

  try {
    const result = await dbQuery(
      `SELECT g.id, g.password_hash, g.is_active, g.society_id, s.name AS society_name
       FROM guard_accounts g
       JOIN societies s ON s.id = g.society_id
       WHERE LOWER(g.username) = LOWER($1)
       LIMIT 1`,
      [username.trim()],
    );

    const account = result?.rows?.[0];
    if (!account) {
      return res.status(401).json({ error: "invalid_credentials" });
    }
    if (!account.is_active) {
      return res.status(403).json({ error: "account_inactive" });
    }

    const passwordOk = await bcrypt.compare(password, account.password_hash);
    if (!passwordOk) {
      return res.status(401).json({ error: "invalid_credentials" });
    }

    const payload = {
      sub:         account.id,
      username:    username.trim(),
      role:        "GUARD",
      societyId:   account.society_id,
      societyName: account.society_name,
    };

    const token = jwt.sign(payload, JWT_SECRET(), { expiresIn: JWT_EXPIRES });

    return res.json({
      token,
      societyId:   account.society_id,
      societyName: account.society_name,
      username:    username.trim(),
    });
  } catch (err) {
    console.error("Guard login error:", err);
    return res.status(500).json({ error: "internal_error" });
  }
});

// ── Shared helpers ────────────────────────────────────────────────────────────

/**
 * Flips every ACTIVE pass whose window has closed to EXPIRED.
 *
 * There is no scheduler for this — expiry is applied lazily, on read, so every
 * guard-facing endpoint has to call it first or it will show a pass as ACTIVE
 * hours after it lapsed.
 */
function expireLapsedPasses(societyId) {
  return dbQuery(
    `UPDATE visitor_passes
     SET status = 'EXPIRED', updated_at = NOW()
     WHERE society_id = $1 AND status = 'ACTIVE' AND valid_until < NOW()`,
    [societyId],
  );
}

/** The columns every guard-facing pass view returns, joined to unit and resident. */
const PASS_SELECT = `
  SELECT
    vp.id, vp.visitor_name, vp.visitor_phone, vp.purpose, vp.vehicle,
    vp.valid_from, vp.valid_until, vp.pass_code, vp.status,
    vp.created_at, vp.updated_at,
    u.unit_number,
    t.name AS tower_name,
    r.name AS resident_name
  FROM visitor_passes vp
  JOIN units     u ON u.id = vp.unit_id
  LEFT JOIN towers    t ON t.id = u.tower_id
  LEFT JOIN residents r ON r.id = vp.resident_id
`;

// ── GET /api/guard/summary ────────────────────────────────────────────────────
// The three numbers a guard needs at a glance: who can walk in right now, who is
// still expected, and how many have already come through this shift.

router.get("/summary", requireGuard, async (req, res) => {
  try {
    await expireLapsedPasses(req.guard.societyId);

    const r = await dbQuery(
      `SELECT
         COUNT(*) FILTER (
           WHERE status = 'ACTIVE' AND valid_from <= NOW() AND valid_until >= NOW()
         ) AS valid_now,
         COUNT(*) FILTER (
           WHERE status = 'ACTIVE' AND valid_from > NOW()
         ) AS expected_later,
         COUNT(*) FILTER (
           WHERE status = 'USED' AND updated_at >= NOW() - INTERVAL '${RECENT_ENTRY_HOURS} hours'
         ) AS entered_recently
       FROM visitor_passes
       WHERE society_id = $1`,
      [req.guard.societyId],
    );

    const row = r?.rows?.[0] || {};
    return res.json({
      validNow:        Number(row.valid_now        || 0),
      expectedLater:   Number(row.expected_later   || 0),
      enteredRecently: Number(row.entered_recently || 0),
      recentHours:     RECENT_ENTRY_HOURS,
    });
  } catch (err) {
    console.error("Guard summary error:", err);
    return res.status(500).json({ error: "internal_error" });
  }
});

// ── GET /api/guard/passes ─────────────────────────────────────────────────────
// scope = expected (default) | entered | all
//
//   expected — still usable: valid now, or a window that has not opened yet
//   entered  — came through recently, newest first
//   all      — everything for this society, newest first

const PASS_SCOPES = {
  expected: {
    where: `vp.status = 'ACTIVE'`,
    order: `vp.valid_from ASC`,
  },
  entered: {
    where: `vp.status = 'USED' AND vp.updated_at >= NOW() - INTERVAL '${RECENT_ENTRY_HOURS} hours'`,
    order: `vp.updated_at DESC`,
  },
  all: {
    where: `TRUE`,
    order: `vp.created_at DESC`,
  },
};

router.get("/passes", requireGuard, async (req, res) => {
  // Whitelisted lookup, never interpolation of req.query — these fragments go
  // straight into the SQL text.
  const scope = PASS_SCOPES[req.query.scope] ? req.query.scope : "expected";

  try {
    await expireLapsedPasses(req.guard.societyId);

    const { where, order } = PASS_SCOPES[scope];
    const r = await dbQuery(
      `${PASS_SELECT}
       WHERE vp.society_id = $1 AND ${where}
       ORDER BY ${order}
       LIMIT $2 OFFSET $3`,
      [req.guard.societyId, toLimit(req.query.limit, 50, 200), toOffset(req.query.offset)],
    );

    return res.json({ passes: r?.rows || [], scope });
  } catch (err) {
    console.error("Guard list passes error:", err);
    return res.status(500).json({ error: "internal_error" });
  }
});

// ── GET /api/guard/verify/:pass_code ─────────────────────────────────────────

router.get("/verify/:pass_code", requireGuard, async (req, res) => {
  const { pass_code } = req.params;

  if (!pass_code?.trim()) {
    return res.status(400).json({ error: "pass_code_required" });
  }

  try {
    await expireLapsedPasses(req.guard.societyId);

    const result = await dbQuery(
      `${PASS_SELECT}
       WHERE UPPER(vp.pass_code) = UPPER($1)
         AND vp.society_id = $2
       LIMIT 1`,
      [pass_code.trim(), req.guard.societyId],
    );

    if (!result?.rows?.length) {
      return res.status(404).json({ error: "pass_not_found" });
    }

    const pass = result.rows[0];

    // Determine if the pass is usable right now
    const now = new Date();
    const validFrom  = new Date(pass.valid_from);
    const validUntil = new Date(pass.valid_until);
    const usable = pass.status === "ACTIVE" && now >= validFrom && now <= validUntil;

    return res.json({ pass, usable });
  } catch (err) {
    console.error("Guard verify error:", err);
    return res.status(500).json({ error: "internal_error" });
  }
});

// ── POST /api/guard/passes/:id/use ───────────────────────────────────────────

router.post("/passes/:id/use", requireGuard, async (req, res) => {
  const passId = parseInt(req.params.id, 10);
  if (!passId) return res.status(400).json({ error: "invalid_id" });

  try {
    const result = await dbQuery(
      `UPDATE visitor_passes
       SET status = 'USED', updated_at = NOW()
       WHERE id = $1
         AND society_id = $2
         AND status = 'ACTIVE'
         AND valid_from <= NOW()
         AND valid_until >= NOW()
       RETURNING *`,
      [passId, req.guard.societyId],
    );

    if (!result?.rows?.length) {
      return res.status(409).json({ error: "pass_not_usable" });
    }

    return res.json({ success: true, pass: result.rows[0] });
  } catch (err) {
    console.error("Guard use-pass error:", err);
    return res.status(500).json({ error: "internal_error" });
  }
});

export default router;
