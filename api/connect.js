const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SECRET_SALT = "kinghuma";
const BASE_EPOCH = 1735689600;

global.customKeysStore = global.customKeysStore || {};
global.revokedKeysSet = global.revokedKeysSet || new Set();

function parseUrlEncoded(bodyStr) {
    const params = {};
    if (!bodyStr) return params;
    const pairs = bodyStr.split('&');
    for (const pair of pairs) {
        const [key, val] = pair.split('=');
        if (key) {
            params[decodeURIComponent(key.trim())] = decodeURIComponent((val || '').replace(/\+/g, ' ').trim());
        }
    }
    return params;
}

function verify12CharKey(key) {
    try {
        if (!key) return null;
        const cleanKey = key.replace(/[^A-Z0-9]/gi, '').toUpperCase();

        if (cleanKey.length === 12) {
            const expHex = cleanKey.substring(2, 8);
            const receivedHmac = cleanKey.substring(8, 12);

            const offset10Sec = parseInt(expHex, 16);
            if (isNaN(offset10Sec)) return null;

            const expSec = BASE_EPOCH + (offset10Sec * 10);
            const nowSec = Math.floor(Date.now() / 1000);

            for (let maxDev of [500, 1000, 2000, 100, 50, 10, 5, 2, 1]) {
                const payload = `${maxDev}_${offset10Sec}`;
                const expectedHmac = crypto.createHmac('sha256', SECRET_SALT)
                                           .update(payload)
                                           .digest('hex')
                                           .toUpperCase()
                                           .substring(0, 4);
                if (expectedHmac === receivedHmac) {
                    if (nowSec > expSec) {
                        return { isValidSig: true, isExpired: true, expSec: expSec };
                    }
                    const expDateStr = new Date(expSec * 1000).toISOString().replace('T', ' ').substring(0, 19);
                    return { isValidSig: true, isExpired: false, expSec: expSec, expired_date: expDateStr, maxDevices: maxDev };
                }
            }
        }
        return null;
    } catch (e) {
        return null;
    }
}

module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
    res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version');
    res.setHeader('Content-Type', 'application/json');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ status: false, reason: "Method Not Allowed. Use POST method." });
    }

    try {
        let body = {};
        if (typeof req.body === 'object' && req.body !== null) {
            body = req.body;
        } else if (typeof req.body === 'string') {
            try { body = JSON.parse(req.body); } catch (e) { body = parseUrlEncoded(req.body); }
        }

        const userKey = (body.user_key || body.key || body.license_key || '').trim();
        const game = (body.game || '').trim();
        const serial = (body.serial || '').trim();

        console.log(`[Validation Request] Key: "${userKey}", Game: "${game}", Serial: "${serial}"`);

        if (!userKey) {
            return res.status(200).json({ status: false, reason: "INVALID" });
        }

        // Check if key was explicitly deleted / revoked by admin
        if (global.revokedKeysSet.has(userKey)) {
            console.log(`[Validation Blocked] Key "${userKey}" is in revoked set.`);
            return res.status(200).json({ status: false, reason: "INVALID" });
        }

        const nowSec = Math.floor(Date.now() / 1000);

        // 1. Check in customKeysStore
        const keyInfo = global.customKeysStore[userKey];
        if (keyInfo) {
            if (keyInfo.status && keyInfo.status !== 'ACTIVE') {
                return res.status(200).json({ status: false, reason: "BLOCKED" });
            }
            if (keyInfo.expired_epoch && nowSec > keyInfo.expired_epoch) {
                // Key is expired -> Automatic deletion from store & return EXPIRED
                delete global.customKeysStore[userKey];
                return res.status(200).json({ status: false, reason: "EXPIRED" });
            }

            const token = "SENTINEL_" + crypto.randomBytes(16).toString('hex').toUpperCase();
            return res.status(200).json({
                status: true,
                data: {
                    token: token,
                    expired_date: keyInfo.expired_date || "2030-12-31 23:59:59",
                    game: game || keyInfo.game || "PUBG"
                }
            });
        }

        // 2. Check 12-char signed key (Secret: "kinghuma")
        const resSig = verify12CharKey(userKey);
        if (resSig) {
            if (resSig.isExpired) {
                return res.status(200).json({ status: false, reason: "EXPIRED" });
            }
            if (resSig.isValidSig) {
                const token = "SENTINEL_" + crypto.randomBytes(16).toString('hex').toUpperCase();
                return res.status(200).json({
                    status: true,
                    data: {
                        token: token,
                        expired_date: resSig.expired_date || "2030-12-31 23:59:59",
                        game: game || "PUBG"
                    }
                });
            }
        }

        return res.status(200).json({ status: false, reason: "INVALID" });

    } catch (err) {
        console.error("Server Error:", err);
        return res.status(200).json({ status: false, reason: "SERVER_ERROR" });
    }
};
