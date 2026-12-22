const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');


function getValues(table, fields, body, id) {
    const values = [];

    body = body || {};

    for (const field of fields) {
        let value = body[field];


        if (field === 'IataCode') {

            if (value === undefined || value === null) {
                value = null;
            } else {
                if (typeof value !== 'string') {
                    return null;
                }

                value = value.trim().toUpperCase() || null;
            }

            if (
                value !== null &&
                !/^[A-Z]{3}$/.test(value)
            ) {
                return null;
            }
        }


        else if (field === 'IcaoCode') {

            if (typeof value !== 'string') {
                return null;
            }

            value = value.trim().toUpperCase();

            if (!/^[A-Z]{4}$/.test(value)) {
                return null;
            }
        }


        else if (
            ['AircraftType', 'CargoCategory'].includes(table) &&
            field === 'Description'
        ) {

            if (value === undefined || value === null) {
                value = null;
            } else {
                if (typeof value !== 'string') {
                    return null;
                }

                value = value.trim() || null;
            }

            if (value !== null && value.length > 500) {
                return null;
            }
        }


        else if (
            (
                table === 'AircraftType' &&
                field === 'ParentTypeId'
            ) ||
            (
                table === 'CargoCategory' &&
                field === 'ParentCategoryId'
            )
        ) {

            if (
                value === undefined ||
                value === null ||
                (
                    typeof value === 'string' &&
                    value.trim() === ''
                )
            ) {
                value = null;

            } else {

                if (
                    typeof value !== 'string' &&
                    typeof value !== 'number'
                ) {
                    return null;
                }

                value = Number(value);

                if (
                    !Number.isSafeInteger(value) ||
                    value <= 0 ||
                    value > 2147483647 ||
                    value === Number(id)
                ) {
                    return null;
                }
            }
        }


        else if (
            ['AircraftType', 'CargoCategory'].includes(table) &&
            field === 'Name'
        ) {

            if (
                typeof value !== 'string' ||
                value.trim() === '' ||
                value.trim().length > 100
            ) {
                return null;
            }

            value = value.trim();
        }


        else if (field === 'RegistrationNumber') {

            if (
                typeof value !== 'string' ||
                value.trim() === '' ||
                value.trim().length > 20
            ) {
                return null;
            }

            value = value.trim().toUpperCase();
        }


        else if (
            ['TypeId', 'BaseAirportId'].includes(field)
        ) {

            if (
                typeof value !== 'string' &&
                typeof value !== 'number'
            ) {
                return null;
            }

            value = Number(value);

            if (
                !Number.isSafeInteger(value) ||
                value <= 0 ||
                value > 2147483647
            ) {
                return null;
            }
        }


        else {

            if (
                typeof value !== 'string' ||
                value.trim() === ''
            ) {
                return null;
            }

            value = value.trim();
        }

        values.push(value);
    }

    return values;
}



function createCrudRouter(table, fields) {

    const router = express.Router();


    router.get('/', allowRoles([
        'admin', 'reader', 'operator'
    ]), async (req, res, next) => {

        try {

            const result = await query(
                req,
                `SELECT * FROM ${table} ORDER BY Id`
            );

            res.json(result);

        } catch (error) {
            next(error);
        }

    });



    router.post('/', allowRoles([
        'admin', 'writer', 'operator'
    ]), async (req, res, next) => {

        try {

            const values = getValues(
                table,
                fields,
                req.body
            );

            if (values === null) {
                return res.status(400).json({
                    message:
                        'Перевірте правильність заповнення полів'
                });
            }

            const placeholders = fields
                .map(() => '?')
                .join(', ');

            const sql = `
                INSERT INTO ${table} (
                    ${fields.join(', ')}
                )
                VALUES (${placeholders})
            `;

            const result = await query(
                req,
                sql,
                values
            );

            res.status(201).json({
                message: 'Запис додано',
                id: result.insertId
            });

        } catch (error) {
            next(error);
        }

    });


    router.put('/:id', allowRoles([
        'admin', 'operator'
    ]), async (req, res, next) => {

        try {

            const id = Number(req.params.id);

            if (
                !Number.isSafeInteger(id) ||
                id <= 0 ||
                id > 2147483647
            ) {
                return res.status(400).json({
                    message: 'Некоректний ID запису'
                });
            }

            const values = getValues(
                table,
                fields,
                req.body,
                id
            );

            if (values === null) {
                return res.status(400).json({
                    message:
                        'Перевірте правильність заповнення полів'
                });
            }

            const columns = fields.map(
                field => field + ' = ?'
            );

            const sql = `
                UPDATE ${table}
                SET ${columns.join(', ')}
                WHERE Id = ?
            `;

            const result = await query(req, sql, [
                ...values,
                id
            ]);

            if (result.affectedRows === 0) {

                const existing = await query(
                    req,
                    `SELECT Id FROM ${table} WHERE Id = ?`,
                    [id]
                );

                if (existing.length === 0) {
                    return res.status(404).json({
                        message: 'Запис не знайдено'
                    });
                }
            }

            res.json({
                message: 'Запис оновлено'
            });

        } catch (error) {
            next(error);
        }

    });



    router.delete('/:id', allowRoles([
        'admin', 'operator'
    ]), async (req, res, next) => {

        try {

            const id = Number(req.params.id);

            if (
                !Number.isSafeInteger(id) ||
                id <= 0 ||
                id > 2147483647
            ) {
                return res.status(400).json({
                    message: 'Некоректний ID запису'
                });
            }

            const result = await query(
                req,
                `DELETE FROM ${table} WHERE Id = ?`,
                [id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: 'Запис не знайдено'
                });
            }

            res.json({
                message: 'Запис видалено'
            });

        } catch (error) {
            next(error);
        }

    });

    return router;
}

module.exports = createCrudRouter;