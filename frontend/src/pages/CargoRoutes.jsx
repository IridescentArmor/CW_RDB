import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';

const flightStatuses = {
    PLANNED: 'Заплановано',
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження',
    COMPLETED: 'Завершено',
    CANCELLED: 'Скасовано'
};

const cargoStatuses = {
    WAITING_LOADING: 'Очікує завантаження',
    IN_FLIGHT: 'У польоті',
    WAITING_UNLOADING: 'Очікує розвантаження',
    WAITING_CUSTOMER: 'Очікує замовника',
    DELIVERED: 'Доставлено'
};

export default function CargoRoutes({ user }) {

    const [cargo, setCargo] = useState([]);
    const [flights, setFlights] = useState([]);
    const [legs, setLegs] = useState([]);
    const [airports, setAirports] = useState([]);

    const [cargoId, setCargoId] = useState('');
    const [flightId, setFlightId] = useState('');

    const [selectedIds, setSelectedIds] = useState([]);

    const [showForm, setShowForm] = useState(false);
    const [search, setSearch] = useState('');

    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);

    const canRead = user.role !== 'writer';

    const canEdit =
        user.role === 'admin' ||
        user.role === 'operator';


    const loadRecords = useCallback(async () => {

        if (!canRead) return;

        try {

            const result = await api('/cargo-routes');

            setCargo(result.cargo);
            setFlights(result.flights);
            setLegs(result.legs);
            setAirports(result.airports);

        } catch (error) {
            setError(error.message);
        }

    }, [canRead]);

    useEffect(() => {
        loadRecords();
    }, [loadRecords]);


    function airportName(id) {

        const airport = airports.find(a =>
            Number(a.Id) === Number(id)
        );

        if (!airport) {
            return String(id);
        }

        return airport.IataCode || airport.IcaoCode;
    }


    function getFlight(id) {

        return flights.find(f =>
            Number(f.Id) === Number(id)
        );
    }


    function getLegs(id) {

        return legs.filter(l =>
            Number(l.CargoId) === Number(id)
        ).sort((a, b) =>
            a.LegOrder - b.LegOrder
        );
    }


    const availableCargo = cargo.filter(c =>

        c.Status === 'WAITING_LOADING' &&

        ['CONFIRMED', 'IN_PROGRESS']
            .includes(c.RequestStatus) &&

        getLegs(c.Id).length === 0
    );

    const selectedCargo = availableCargo.find(c =>
        String(c.Id) === cargoId
    );

    const selectedFlights = selectedIds
        .map(getFlight)
        .filter(Boolean);

    const lastFlight =
        selectedFlights[selectedFlights.length - 1];


    const routeFinished = Boolean(
        selectedCargo &&
        lastFlight &&
        Number(lastFlight.ArrivalAirportId) ===
        Number(selectedCargo.ArrivalAirportId)
    );


    const availableFlights = flights.filter(f => {

        if (
            !selectedCargo ||
            routeFinished ||
            f.Status !== 'PLANNED' ||
            selectedIds.includes(String(f.Id))
        ) {
            return false;
        }

        const departureAirport = lastFlight
            ? lastFlight.ArrivalAirportId
            : selectedCargo.DepartureAirportId;

        if (
            Number(f.DepartureAirportId) !==
            Number(departureAirport)
        ) {
            return false;
        }

        if (
            lastFlight &&
            f.ScheduledDeparture <
            lastFlight.ScheduledArrival
        ) {
            return false;
        }

        if (
            f.ScheduledArrival >
            selectedCargo.DeliveryDeadline
        ) {
            return false;
        }

        const weight =
            Math.round(Number(f.TotalWeightTonnes) * 1000) +
            Math.round(Number(selectedCargo.WeightTonnes) * 1000);

        const volume =
            Math.round(Number(f.TotalVolumeM3) * 1000) +
            Math.round(Number(selectedCargo.VolumeM3) * 1000);

        return (
            weight <=
                Math.round(Number(f.PayloadTonnes) * 1000) &&

            volume <=
                Math.round(Number(f.CargoVolumeM3) * 1000)
        );
    });


    function openForm() {

        setCargoId('');
        setFlightId('');
        setSelectedIds([]);
        setError('');
        setMessage('');
        setShowForm(true);
    }

    function changeCargo(event) {

        setCargoId(event.target.value);
        setSelectedIds([]);
        setFlightId('');
    }


    function addLeg() {

        if (
            !availableFlights.some(f =>
                String(f.Id) === flightId
            )
        ) {
            return;
        }

        setSelectedIds(old => [
            ...old,
            flightId
        ]);

        setFlightId('');
    }


    function removeLastLeg() {

        setSelectedIds(old =>
            old.slice(0, -1)
        );

        setFlightId('');
    }


    async function saveRoute() {

        setError('');
        setMessage('');

        if (
            !selectedCargo ||
            selectedIds.length < 2 ||
            !routeFinished
        ) {
            setError(
                'Сформуйте повний маршрут щонайменше з двох рейсів'
            );
            return;
        }

        setSaving(true);

        try {

            await api('/cargo-routes', 'POST', {

                CargoId: selectedCargo.Id,

                FlightIds: selectedIds.map(Number)

            });

            setShowForm(false);

            setMessage(
                'Маршрут вантажу успішно сформовано'
            );

            await loadRecords();

        } catch (error) {
            setError(error.message);

        } finally {
            setSaving(false);
        }
    }


    async function deleteRoute(id) {

        if (!confirm('Видалити маршрут вантажу?')) {
            return;
        }

        setError('');
        setMessage('');

        try {

            await api(
                '/cargo-routes/' + id,
                'DELETE'
            );

            setMessage('Маршрут видалено');

            await loadRecords();

        } catch (error) {
            setError(error.message);
        }
    }


    const routes = cargo.filter(c =>

        getLegs(c.Id).length > 0 &&

        (
            c.Name.toLowerCase()
                .includes(search.toLowerCase()) ||

            c.RequestNumber.toLowerCase()
                .includes(search.toLowerCase())
        )
    );

    if (!canRead) {

        return (
            <div className="panel">
                Перегляд маршрутів недоступний
            </div>
        );
    }

    return (
        <div>

            <div className="page-heading">

                <div>

                    <h1>Маршрути вантажів</h1>

                    <p className="muted">
                        Планування прямих та багатоетапних перевезень
                    </p>

                </div>

                {canEdit && (
                    <button onClick={openForm}>
                        + Сформувати маршрут
                    </button>
                )}

            </div>

            {error && (
                <p className="error">{error}</p>
            )}

            {message && (
                <p className="success-message">
                    {message}
                </p>
            )}

            {/* Форма создания маршрута */}

            {showForm && (

                <div className="panel crud-form">

                    <h2>Новий маршрут вантажу</h2>

                    <label>
                        Вантаж

                        <select
                            value={cargoId}
                            onChange={changeCargo}
                            disabled={saving}
                        >

                            <option value="">
                                Оберіть вантаж
                            </option>

                            {availableCargo.map(c => (

                                <option
                                    key={c.Id}
                                    value={c.Id}
                                >

                                    {c.Name}
                                    {' — '}
                                    {c.RequestNumber}
                                    {' — '}
                                    {airportName(
                                        c.DepartureAirportId
                                    )}
                                    {' → '}
                                    {airportName(
                                        c.ArrivalAirportId
                                    )}

                                </option>

                            ))}

                        </select>
                    </label>

                    {selectedCargo && (

                        <>

                            <div className="request-details">

                                <div>

                                    <span>Маса</span>

                                    <strong>
                                        {selectedCargo.WeightTonnes} т
                                    </strong>

                                </div>

                                <div>

                                    <span>Об’єм</span>

                                    <strong>
                                        {selectedCargo.VolumeM3} м³
                                    </strong>

                                </div>

                                <div>

                                    <span>Відправлення</span>

                                    <strong>
                                        {airportName(
                                            selectedCargo.DepartureAirportId
                                        )}
                                    </strong>

                                </div>

                                <div>

                                    <span>Призначення</span>

                                    <strong>
                                        {airportName(
                                            selectedCargo.ArrivalAirportId
                                        )}
                                    </strong>

                                </div>

                                <div>

                                    <span>Термін доставки (UTC)</span>

                                    <strong>
                                        {selectedCargo.DeliveryDeadline}
                                    </strong>

                                </div>

                            </div>

                            <h3>Етапи маршруту</h3>

                            {selectedFlights.map((f, index) => (

                                <div
                                    className="cargo-route-leg"
                                    key={f.Id}
                                >

                                    <div className="cargo-leg-number">
                                        {index + 1}
                                    </div>

                                    <div>

                                        <strong>
                                            {f.FlightNumber}
                                            {' — '}
                                            {airportName(
                                                f.DepartureAirportId
                                            )}
                                            {' → '}
                                            {airportName(
                                                f.ArrivalAirportId
                                            )}
                                        </strong>

                                        <p className="muted">
                                            {f.ScheduledDeparture}
                                            {' — '}
                                            {f.ScheduledArrival}
                                        </p>

                                        <small>
                                            {f.AircraftType}
                                            {' / '}
                                            {f.RegistrationNumber}
                                        </small>

                                    </div>

                                </div>

                            ))}

                            {!routeFinished && (

                                <div className="cargo-route-select">

                                    <select
                                        value={flightId}
                                        onChange={e =>
                                            setFlightId(e.target.value)
                                        }
                                        disabled={saving}
                                    >

                                        <option value="">
                                            Оберіть наступний рейс
                                        </option>

                                        {availableFlights.map(f => (

                                            <option
                                                key={f.Id}
                                                value={f.Id}
                                            >

                                                {f.FlightNumber}

                                                {' — '}

                                                {airportName(
                                                    f.DepartureAirportId
                                                )}

                                                {' → '}

                                                {airportName(
                                                    f.ArrivalAirportId
                                                )}

                                                {' — '}

                                                {f.ScheduledDeparture}

                                            </option>

                                        ))}

                                    </select>

                                    <button
                                        type="button"
                                        onClick={addLeg}
                                        disabled={
                                            !flightId || saving
                                        }
                                    >
                                        + Додати етап
                                    </button>

                                </div>

                            )}

                            {!routeFinished &&
                                availableFlights.length === 0 && (

                                <p className="muted">
                                    Немає відповідних наступних рейсів.
                                    Створіть потрібний рейс у розділі «Рейси».
                                </p>

                            )}

                            {routeFinished && (
                                <p className="success-message">
                                    Кінцевого аеропорту досягнуто
                                </p>
                            )}

                            {routeFinished &&
                                selectedIds.length === 1 && (

                                <p className="error">
                                    Для прямого перевезення використовуйте
                                    звичайну форму створення рейсу.
                                </p>

                            )}

                            {selectedIds.length > 0 && (

                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={removeLastLeg}
                                    disabled={saving}
                                >
                                    Видалити останній етап
                                </button>

                            )}

                        </>

                    )}

                    <div className="form-actions">

                        <button
                            onClick={saveRoute}
                            disabled={
                                !routeFinished ||
                                selectedIds.length < 2 ||
                                saving
                            }
                        >
                            {saving
                                ? 'Збереження...'
                                : 'Зберегти маршрут'}
                        </button>

                        <button
                            className="secondary-button"
                            onClick={() => setShowForm(false)}
                            disabled={saving}
                        >
                            Скасувати
                        </button>

                    </div>

                </div>

            )}

            {/* Статистика */}

            <div className="request-stats">

                <div className="request-stat">
                    <span>Усього маршрутів</span>
                    <strong>
                        {cargo.filter(c =>
                            getLegs(c.Id).length > 0
                        ).length}
                    </strong>
                </div>

                <div className="request-stat">
                    <span>Прямі перевезення</span>
                    <strong>
                        {cargo.filter(c =>
                            getLegs(c.Id).length === 1
                        ).length}
                    </strong>
                </div>

                <div className="request-stat">
                    <span>Багатоетапні</span>
                    <strong>
                        {cargo.filter(c =>
                            getLegs(c.Id).length > 1
                        ).length}
                    </strong>
                </div>

            </div>

            <div className="table-toolbar">

                <input
                    placeholder="Пошук вантажу..."
                    value={search}
                    onChange={e =>
                        setSearch(e.target.value)
                    }
                />

                <button
                    className="secondary-button"
                    onClick={loadRecords}
                >
                    Оновити
                </button>

            </div>

            {/* Существующие маршруты */}

            <div className="request-grid">

                {routes.map(c => {

                    const cargoLegs = getLegs(c.Id);

                    const canDelete =
                        canEdit &&
                        cargoLegs.length > 1 &&
                        c.Status === 'WAITING_LOADING' &&
                        cargoLegs.every(l =>
                            getFlight(l.FlightId)?.Status ===
                            'PLANNED'
                        );

                    const completedCount =
                        cargoLegs.filter(l =>
                            getFlight(l.FlightId)?.Status ===
                            'COMPLETED'
                        ).length;

                    const progress =
                        completedCount /
                        cargoLegs.length * 100;

                    return (

                        <article
                            className="request-card"
                            key={c.Id}
                        >

                            <div className="request-heading">

                                <h2>{c.Name}</h2>

                                <span className={
                                    'request-status ' + c.Status
                                }>
                                    {cargoStatuses[c.Status]}
                                </span>

                            </div>

                            <p className="muted">
                                Заявка: {c.RequestNumber}
                            </p>

                            <h3>
                                {airportName(
                                    c.DepartureAirportId
                                )}

                                {' → '}

                                {airportName(
                                    c.ArrivalAirportId
                                )}
                            </h3>

                            <div className="request-details">

                                <div>
                                    <span>Етапів</span>
                                    <strong>
                                        {cargoLegs.length}
                                    </strong>
                                </div>

                                <div>
                                    <span>Маса вантажу</span>
                                    <strong>
                                        {c.WeightTonnes} т
                                    </strong>
                                </div>

                            </div>

                            <p className="muted">
                                Завершено етапів:
                                {' '}
                                {completedCount}
                                {' / '}
                                {cargoLegs.length}
                            </p>

                            <div className="cargo-progress">

                                <div
                                    style={{
                                        width: progress + '%'
                                    }}
                                />

                            </div>

                            {cargoLegs.map(l => {

                                const flight = getFlight(
                                    l.FlightId
                                );

                                if (!flight) return null;

                                return (

                                    <div
                                        className="cargo-route-leg"
                                        key={l.FlightId}
                                    >

                                        <div className={
                                            'cargo-leg-number ' +

                                            (
                                                flight.Status ===
                                                'COMPLETED'
                                                    ? 'done'
                                                    : ''
                                            )
                                        }>
                                            {l.LegOrder}
                                        </div>

                                        <div>

                                            <strong>
                                                {airportName(
                                                    flight.DepartureAirportId
                                                )}

                                                {' → '}

                                                {airportName(
                                                    flight.ArrivalAirportId
                                                )}
                                            </strong>

                                            <p className="muted">
                                                {flight.FlightNumber}
                                            </p>

                                            <small>
                                                {flight.ScheduledDeparture}
                                            </small>

                                            <p>

                                                <span className={
                                                    'flight-status ' +
                                                    flight.Status
                                                }>

                                                    {flightStatuses[
                                                        flight.Status
                                                    ]}

                                                </span>

                                            </p>

                                        </div>

                                    </div>

                                );
                            })}

                            {canDelete && (

                                <button
                                    className="delete-button"
                                    onClick={() =>
                                        deleteRoute(c.Id)
                                    }
                                >
                                    Видалити маршрут
                                </button>

                            )}

                        </article>

                    );
                })}

            </div>

            {routes.length === 0 && (
                <p className="empty">
                    Маршрути відсутні
                </p>
            )}

        </div>
    );
}