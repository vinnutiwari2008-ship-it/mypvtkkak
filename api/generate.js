const crypto = require('crypto');

// Hardcoded secret key requested by user (No .env required)
const SECRET_SALT = "kinghuma";
const BASE_EPOCH = 1735689600; // 2025-01-01

// Function to generate signed key of EXACTLY 10 to 12 characters
function generate12CharKey(maxDevices, durationHours, prefix = "KH") {
    // 2-character uppercase prefix (default "KH")
    const p = (prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase() + "KH").substring(0, 2);
    const nowSec = Math.floor(Date.now() / 1000);
    const expSec = nowSec + Math.round(durationHours * 3600);

    // Convert timestamp offset to 10-second units -> 6 hex chars
    const offset10Sec = Math.floor(Math.max(0, expSec - BASE_EPOCH) / 10);
    const expHex = offset10Sec.toString(16).padStart(6, '0').toUpperCase().substring(0, 6);

    // Create HMAC signature using secret "kinghuma"
    const payload = `${maxDevices}_${offset10Sec}`;
    const hmacHex = crypto.createHmac('sha256', SECRET_SALT)
                          .update(payload)
                          .digest('hex')
                          .toUpperCase()
                          .substring(0, 4); // 4 hex chars

    // Key format: 2 (prefix) + 6 (expHex) + 4 (hmacHex) = EXACTLY 12 CHARACTERS!
    const key = `${p}${expHex}${hmacHex}`;
    const expDate = new Date(expSec * 1000).toISOString().replace('T', ' ').substring(0, 19);

    return {
        key: key,
        length: key.length, // 12
        max_devices: maxDevices,
        duration_hours: durationHours,
        expired_date: expDate,
        expired_epoch: expSec
    };
}

module.exports = async (req, res) => {
    // Enable CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Content-Type', 'application/json');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    try {
        let params = {};
        if (req.method === 'POST') {
            params = req.body || {};
            if (typeof params === 'string') {
                try { params = JSON.parse(params); } catch (e) {}
            }
        } else {
            params = req.query || {};
        }

        const count = parseInt(params.count || 1, 10);
        const maxDevices = parseInt(params.max_devices || params.devices || 500, 10);
        const durationHours = parseFloat(params.duration_hours || params.hours || 5);
        const prefix = (params.prefix || "KH").toUpperCase().replace(/[^A-Z0-9]/g, '');

        if (count < 1 || count > 100) {
            return res.status(400).json({ status: false, error: "Count must be between 1 and 100" });
        }

        const generatedKeys = [];
        for (let i = 0; i < count; i++) {
            const item = generate12CharKey(maxDevices, durationHours, prefix);
            generatedKeys.push(item);
        }

        return res.status(200).json({
            status: true,
            message: `Successfully generated ${count} key(s) [Length: 12 chars]`,
            secret: "kinghuma",
            count: count,
            keys: generatedKeys
        });

    } catch (err) {
        console.error("Generator Error:", err);
        return res.status(500).json({ status: false, error: err.message });
    }
};
