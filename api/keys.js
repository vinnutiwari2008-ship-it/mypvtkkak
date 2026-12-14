const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SECRET_SALT = "kinghuma";
const BASE_EPOCH = 1735689600;

// Global in-memory storage for Vercel instances
global.customKeysStore = global.customKeysStore || {};
global.revokedKeysSet = global.revokedKeysSet || new Set();

// Load static keys from keys.json initially
function loadInitialKeys() {
    try {
        const dbPath = path.join(process.cwd(), 'keys.json');
        if (fs.existsSync(dbPath)) {
            const raw = fs.readFileSync(dbPath, 'utf8');
            const data = JSON.parse(raw);
            for (const [k, v] of Object.entries(data)) {
                if (!global.customKeysStore[k]) {
                    const expTime = new Date(v.expired_date || "2030-12-31 23:59:59").getTime();
                    global.customKeysStore[k] = {
                        key: k,
                        game: v.game || "PUBG",
                        max_devices: v.max_devices || 500,
                        expired_date: v.expired_date || "2030-12-31 23:59:59",
                        expired_epoch: Math.floor(expTime / 1000),
                        status: v.status || "ACTIVE",
                        created_at: new Date().toISOString()
                    };
                }
            }
        }
    } catch (e) {
        console.error("Error loading initial keys:", e);
    }
}

loadInitialKeys();

// Auto-clean expired keys
function cleanExpiredKeys() {
    const nowSec = Math.floor(Date.now() / 1000);
    for (const [k, v] of Object.entries(global.customKeysStore)) {
        if (v.expired_epoch && nowSec > v.expired_epoch) {
            delete global.customKeysStore[k];
        }
    }
}

module.exports = async (req, res) => {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Content-Type', 'application/json');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    try {
        cleanExpiredKeys();

        // GET /api/keys -> List all keys
        if (req.method === 'GET') {
            const keysList = Object.values(global.customKeysStore);
            return res.status(200).json({
                status: true,
                count: keysList.length,
                keys: keysList
            });
        }

        // POST /api/keys -> Actions: create, delete, clear_expired
        if (req.method === 'POST') {
            let body = req.body || {};
            if (typeof body === 'string') {
                try { body = JSON.parse(body); } catch (e) {}
            }

            const action = (body.action || 'create').toLowerCase();

            // 1. DELETE / REMOVE KEY
            if (action === 'delete' || action === 'remove') {
                const keyToDelete = (body.key || body.key_name || '').trim();
                if (!keyToDelete) {
                    return res.status(400).json({ status: false, error: "Key name required for deletion" });
                }

                global.revokedKeysSet.add(keyToDelete);
                delete global.customKeysStore[keyToDelete];

                console.log(`[Admin Action] Deleted & Revoked Key: ${keyToDelete}`);
                return res.status(200).json({
                    status: true,
                    message: `Key "${keyToDelete}" successfully deleted & revoked!`
                });
            }

            // 2. CLEAR EXPIRED KEYS
            if (action === 'clear_expired') {
                cleanExpiredKeys();
                return res.status(200).json({
                    status: true,
                    message: "All expired keys cleared successfully"
                });
            }

            // 3. CREATE / GENERATE KEY (Custom Name or 12-Digit)
            const customName = (body.key_name || body.custom_name || '').trim();
            const maxDevices = parseInt(body.max_devices || 500, 10);
            const durationHours = parseFloat(body.duration_hours || 5);
            const game = (body.game || "PUBG").trim();

            const nowSec = Math.floor(Date.now() / 1000);
            const expSec = nowSec + Math.round(durationHours * 3600);
            const expDateStr = new Date(expSec * 1000).toISOString().replace('T', ' ').substring(0, 19);

            let finalKey = customName;

            // If no custom name provided, generate 12-digit signed key
            if (!finalKey) {
                const p = (body.prefix || "KH").toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 2);
                const offset10Sec = Math.floor(Math.max(0, expSec - BASE_EPOCH) / 10);
                const expHex = offset10Sec.toString(16).padStart(6, '0').toUpperCase().substring(0, 6);
                const payload = `${maxDevices}_${offset10Sec}`;
                const hmacHex = crypto.createHmac('sha256', SECRET_SALT)
                                      .update(payload)
                                      .digest('hex')
                                      .toUpperCase()
                                      .substring(0, 4);
                finalKey = `${p}${expHex}${hmacHex}`;
            }

            // Un-revoke if previously revoked
            global.revokedKeysSet.delete(finalKey);

            // Store in active keys database
            const keyRecord = {
                key: finalKey,
                game: game,
                max_devices: maxDevices,
                duration_hours: durationHours,
                expired_date: expDateStr,
                expired_epoch: expSec,
                status: "ACTIVE",
                created_at: new Date().toISOString()
            };

            global.customKeysStore[finalKey] = keyRecord;

            console.log(`[Admin Action] Created Key: ${finalKey} (Exp: ${expDateStr}, Dev: ${maxDevices})`);

            return res.status(200).json({
                status: true,
                message: `Key "${finalKey}" successfully created!`,
                key: keyRecord
            });
        }

        return res.status(400).json({ status: false, error: "Invalid Request Method" });

    } catch (err) {
        console.error("Keys API Error:", err);
        return res.status(500).json({ status: false, error: err.message });
    }
};
