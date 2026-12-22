const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');
const { fail, positiveId, route } = require('./cargoHelpers');

const router = express.Router();

const readers = ['admin', 'reader', 'operator'];

async function calculateDistance(req, departureId, arrivalId) {

    if (
        !positiveId(departureId) ||
        !positiveId(arrivalId)
    ) {
        fail(400, 'Оберіть аеропорти');
    }

    if (Number(departureId) === Number(arrivalId)) {
        fail(400, 'Аеропорти повинні відрізнятися');
    }

    const [result] = await query(req, `
        SELECT GetAirportDistance(?, ?) AS DistanceKm
    `, [departureId, arrivalId]);

    const distance = Number(result.DistanceKm);

    if (!Number.isFinite(distance) || distance <= 0) {

        fail(
            409,
            'Не вдалося визначити відстань. Перевірте координати аеропортів'
        );
    }

    return distance;
}


router.get('/', allowRoles(readers), route(
    async (req, res) => {

        const distance = await calculateDistance(
            req,
            req.query.DepartureAirportId,
            req.query.ArrivalAirportId
        );

        res.json({
            DistanceKm: distance
        });

    }
));


async function applyDistance(req, res, next) {

    try {

        const body = req.body || {};

        const distance = await calculateDistance(
            req,
            body.DepartureAirportId,
            body.ArrivalAirportId
        );

        req.body = {
            ...body,
            DistanceKm: distance
        };

        next();

    } catch (error) {
        next(error);
    }
}

module.exports = {
    router,
    applyDistance
};