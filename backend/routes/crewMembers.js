const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');

const {
    fail,
    positiveId,
    validText,
    route
} = require('./cargoHelpers');

const router = express.Router();

const readers = ['admin', 'reader', 'operator'];
const writers = ['admin', 'writer', 'operator'];
const editors = ['admin', 'operator'];


function getValues(body) {

    const {
        CrewId,
        FullName,
        Position,
        Qualification,
        Phone
    } = body || {};

    if (
        !validText(FullName, 150) ||
        !validText(Position, 80) ||
        !validText(Qualification, 200) ||
        !validText(Phone, 32)
    ) {
        fail(400, 'Перевірте заповнення полів');
    }

    let crewId = null;

    if (
        CrewId !== '' &&
        CrewId !== null &&
        CrewId !== undefined
    ) {

        if (!positiveId(CrewId)) {
            fail(400, 'Некоректний екіпаж');
        }

        crewId = Number(CrewId);
    }

    return [
        crewId,
        FullName.trim(),
        Position.trim(),
        Qualification.trim(),
        Phone.trim()
    ];
}


router.get('/', allowRoles(readers), route(
    async (req, res) => {

        const result = await query(req, `
            SELECT
                cm.*,
                c.Name AS CrewName
            FROM CrewMember cm

            LEFT JOIN Crew c
                ON c.Id = cm.CrewId

            ORDER BY cm.FullName
        `);

        res.json(result);
    }
));


router.post('/', allowRoles(writers), route(
    async (req, res) => {

        const values = getValues(req.body);

        const result = await query(req, `
            INSERT INTO CrewMember (
                CrewId,
                FullName,
                Position,
                Qualification,
                Phone
            )
            VALUES (?, ?, ?, ?, ?)
        `, values);

        res.status(201).json({
            message: 'Співробітника додано',
            id: result.insertId
        });
    }
));

router.put('/:id', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;

        if (!positiveId(id)) {
            fail(400, 'Некоректний ID співробітника');
        }

        const values = getValues(req.body);

        const result = await query(req, `
            UPDATE CrewMember
            SET
                CrewId = ?,
                FullName = ?,
                Position = ?,
                Qualification = ?,
                Phone = ?
            WHERE Id = ?
        `, [...values, id]);

        if (!result.affectedRows) {

            const existing = await query(req, `
                SELECT Id
                FROM CrewMember
                WHERE Id = ?
            `, [id]);

            if (!existing.length) {
                fail(404, 'Співробітника не знайдено');
            }
        }

        res.json({
            message: 'Дані співробітника оновлено'
        });
    }
));


router.delete('/:id', allowRoles(editors), route(
    async (req, res) => {

        const id = req.params.id;

        if (!positiveId(id)) {
            fail(400, 'Некоректний ID співробітника');
        }

        const result = await query(req, `
            DELETE FROM CrewMember
            WHERE Id = ?
        `, [id]);

        if (!result.affectedRows) {
            fail(404, 'Співробітника не знайдено');
        }

        res.json({
            message: 'Співробітника видалено'
        });
    }
));

module.exports = router;