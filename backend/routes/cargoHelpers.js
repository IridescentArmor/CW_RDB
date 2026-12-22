const { connect } = require('../db');

function fail(status, message) {
    const error = new Error(message);
    error.httpStatus = status;
    throw error;
}

function positiveId(value) {
    return (
        typeof value === 'string' ||
        typeof value === 'number'
    ) &&
        Number.isSafeInteger(Number(value)) &&
        Number(value) > 0 &&
        Number(value) <= 2147483647;
}

function validText(value, maxLength) {
    return typeof value === 'string' &&
        value.trim().length > 0 &&
        value.trim().length <= maxLength;
}

function validDate(value) {
    if (
        typeof value !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(value + ':00Z');

    return Number(value.slice(0, 4)) >= 1000 &&
        !isNaN(date.getTime()) &&
        date.toISOString().slice(0, 16) === value;
}

async function transaction(req, work) {
    const db = await connect(
        req.session.user.username,
        req.session.user.password
    );

    try {
        await db.query(
            'SET TRANSACTION ISOLATION LEVEL READ COMMITTED'
        );

        await db.beginTransaction();

        const result = await work(db);

        await db.commit();

        return result;

    } catch (error) {
        await db.rollback();
        throw error;

    } finally {
        await db.end();
    }
}

function route(handler) {
    return async (req, res, next) => {
        try {
            await handler(req, res);

        } catch (error) {
            if (error.httpStatus) {
                return res.status(error.httpStatus).json({
                    message: error.message
                });
            }

            if (
                error.code === 'ER_LOCK_DEADLOCK' ||
                error.code === 'ER_LOCK_WAIT_TIMEOUT'
            ) {
                return res.status(409).json({
                    message: 'Повторіть операцію'
                });
            }

            next(error);
        }
    };
}

module.exports = {
    fail,
    positiveId,
    validText,
    validDate,
    transaction,
    route
};