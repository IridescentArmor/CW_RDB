const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');

const router = express.Router();

router.get('/', allowRoles([
    'admin', 'reader', 'operator'
]), async (req, res, next) => {
    try {
        const result = await query(req, `
            SELECT
                l.Id,
                l.FlightId,
                f.FlightNumber,
                l.OldStatus,
                l.NewStatus,
                l.ChangedAt,
                l.ChangedBy
            FROM FlightLog l
            JOIN Flight f ON f.Id = l.FlightId
            ORDER BY l.ChangedAt DESC, l.Id DESC
        `);

        res.json(result);

    } catch (error) {
        next(error);
    }
});

module.exports = router;