import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';

import FlightForm from '../components/FlightForm';
import FlightEditForm from '../components/FlightEditForm';

const statuses = {
    PLANNED: 'Заплановано',
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження',
    COMPLETED: 'Завершено',
    CANCELLED: 'Скасовано'
};

const aircraftStatuses = {
    FREE: 'Вільний',
    RESERVED: 'Зарезервований',
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження',
    MAINTENANCE: 'Технічне обслуговування'
};

const transitions = {
    PLANNED: ['LOADING', 'CANCELLED'],
    LOADING: ['IN_FLIGHT', 'CANCELLED'],
    IN_FLIGHT: ['UNLOADING'],
    UNLOADING: ['COMPLETED'],
    COMPLETED: [],
    CANCELLED: []
};

const actionNames = {
    LOADING: 'Почати завантаження',
    IN_FLIGHT: 'Відправити рейс',
    UNLOADING: 'Почати розвантаження',
    COMPLETED: 'Завершити рейс',
    CANCELLED: 'Скасувати рейс'
};

function isAntonov(name) {
    return /antonov|антонов|^(an|ан)[\s\-–—‑]*\d/i
        .test(name || '');
}

export default function Flights({ user }) {

    const [flights, setFlights] = useState([]);

    const [filter, setFilter] = useState('');
    const [search, setSearch] = useState('');

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    const [changingId, setChangingId] = useState(null);

    const canRead = user.role !== 'writer';

    const canEdit =
        user.role === 'admin' ||
        user.role === 'operator';


    const loadFlights = useCallback(async () => {

        if (!canRead) return;

        try {

            const result = await api('/flights');

            setFlights(result);

        } catch (error) {
            setError(error.message);
        }

    }, [canRead]);

    useEffect(() => {
        loadFlights();
    }, [loadFlights]);


    function openCreate() {

        setEditingId(null);
        setError('');
        setMessage('');
        setShowForm(true);
    }


    function openEdit(id) {

        setShowForm(false);
        setError('');
        setMessage('');
        setEditingId(id);

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    }


    async function flightCreated() {

        setShowForm(false);
        setError('');

        setMessage(
            'Рейс успішно створено'
        );

        await loadFlights();
    }


    async function flightUpdated() {

        setEditingId(null);
        setError('');

        setMessage(
            'Рейс успішно оновлено'
        );

        await loadFlights();
    }


    async function changeStatus(id, status) {

        if (!confirm('Змінити статус рейсу?')) {
            return;
        }

        setError('');
        setMessage('');
        setChangingId(id);

        try {

            await api(
                '/flights/' + id + '/status',
                'PATCH',
                { status }
            );

            setMessage(
                'Статус рейсу успішно оновлено'
            );

            await loadFlights();

        } catch (error) {
            setError(error.message);

        } finally {
            setChangingId(null);
        }
    }


    const filteredFlights = flights.filter(flight => {

        if (filter && flight.Status !== filter) {
            return false;
        }

        const values = [
            flight.FlightNumber,
            flight.AircraftType,
            flight.RegistrationNumber,
            flight.CrewName,
            flight.DepartureIata,
            flight.ArrivalIata,
            flight.Departure,
            flight.Arrival,
            flight.DepartureCity,
            flight.ArrivalCity,
            flight.CargoCategories
        ];

        return values.some(value =>
            String(value || '')
                .toLowerCase()
                .includes(search.toLowerCase())
        );
    });

    if (!canRead) {

        return (
            <div className="panel">

                Перегляд рейсів недоступний

            </div>
        );
    }

    return (
        <div>

            <div className="page-heading">

                <div>

                    <h1>Рейси</h1>

                    <p className="muted">
                        Планування та управління авіарейсами
                    </p>

                </div>

                {canEdit && (

                    <button onClick={openCreate}>

                        + Створити рейс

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

            {/* Форма создания рейса */}

            {showForm && (

                <FlightForm
                    onSaved={flightCreated}
                    onCancel={() => setShowForm(false)}
                />

            )}

            {/* Форма редактирования */}

            {editingId !== null && (

                <FlightEditForm
                    key={editingId}
                    flightId={editingId}
                    onSaved={flightUpdated}
                    onCancel={() => setEditingId(null)}
                />

            )}

            {/* Статистика */}

            <div className="request-stats">

                {Object.entries(statuses).map(
                    ([status, label]) => (

                        <div
                            className="request-stat"
                            key={status}
                        >

                            <span>{label}</span>

                            <strong>
                                {flights.filter(
                                    f => f.Status === status
                                ).length}
                            </strong>

                        </div>

                    )
                )}

            </div>

            {/* Поиск и фильтрация */}

            <div className="table-toolbar">

                <input
                    placeholder="Пошук рейсу..."
                    value={search}
                    onChange={e =>
                        setSearch(e.target.value)
                    }
                />

                <select
                    value={filter}
                    onChange={e =>
                        setFilter(e.target.value)
                    }
                >

                    <option value="">
                        Усі статуси
                    </option>

                    {Object.entries(statuses).map(
                        ([key, label]) => (

                            <option
                                key={key}
                                value={key}
                            >
                                {label}
                            </option>

                        )
                    )}

                </select>

                <button
                    className="secondary-button"
                    onClick={loadFlights}
                >
                    Оновити
                </button>

            </div>

            {/* Карточки рейсов */}

            <div className="flights-grid">

                {filteredFlights.map(flight => {

                    const id = flight.FlightId;

                    const allowed =
                        transitions[flight.Status] || [];

                    return (

                        <article
                            className="flight-card"
                            key={id}
                        >

                            <div className="flight-card-header">

                                <div className="flight-identity">

                                    <h2>
                                        {flight.FlightNumber}
                                    </h2>

                                    {isAntonov(
                                        flight.AircraftType
                                    ) && (

                                        <span
                                            className="ukraine-flag"
                                            title="Antonov"
                                        />

                                    )}

                                </div>

                                <span className={
                                    'flight-status ' +
                                    flight.Status
                                }>

                                    {statuses[flight.Status]}

                                </span>

                            </div>

                            {/* Маршрут */}

                            <div className="route-container">

                                <div className="route-airport">

                                    <h2>
                                        {flight.DepartureIata ||
                                            flight.Departure}
                                    </h2>

                                    <p>
                                        {flight.DepartureCity}
                                    </p>

                                    <small>
                                        {flight.Departure}
                                    </small>

                                </div>

                                <div className="route-line">
                                    ✈
                                </div>

                                <div className="route-airport">

                                    <h2>
                                        {flight.ArrivalIata ||
                                            flight.Arrival}
                                    </h2>

                                    <p>
                                        {flight.ArrivalCity}
                                    </p>

                                    <small>
                                        {flight.Arrival}
                                    </small>

                                </div>

                            </div>

                            {/* Основные данные */}

                            <div className="flight-details">

                                <div>

                                    <small>Літальний апарат</small>

                                    <strong>
                                        {flight.AircraftType || '—'}
                                    </strong>

                                    <span className="aircraft-registration">
                                        {flight.RegistrationNumber}
                                    </span>

                                </div>

                                <div>

                                    <small>Екіпаж</small>

                                    <strong>
                                        {flight.CrewName}
                                    </strong>

                                </div>

                                <div>

                                    <small>Статус літака</small>

                                    <strong>
                                        {aircraftStatuses[
                                            flight.AircraftStatus
                                        ] || flight.AircraftStatus}
                                    </strong>

                                </div>

                                <div>

                                    <small>Місцеположення літака</small>

                                    <strong>
                                        {flight.AircraftLocation || '—'}
                                    </strong>

                                    <span className="aircraft-registration">

                                        {flight.LocationSource}

                                    </span>

                                </div>

                                <div>

                                    <small>Відправлення (UTC)</small>

                                    <strong>
                                        {flight.ScheduledDeparture}
                                    </strong>

                                </div>

                                <div>

                                    <small>Прибуття (UTC)</small>

                                    <strong>
                                        {flight.ScheduledArrival}
                                    </strong>

                                </div>

                                <div>

                                    <small>Фактичне відправлення</small>

                                    <strong>
                                        {flight.ActualDeparture || '—'}
                                    </strong>

                                </div>

                                <div>

                                    <small>Фактичне прибуття</small>

                                    <strong>
                                        {flight.ActualArrival || '—'}
                                    </strong>

                                </div>

                                <div>

                                    <small>Відстань</small>

                                    <strong>
                                        {flight.DistanceKm} км
                                    </strong>

                                </div>

                                <div>

                                    <small>Вартість перевезення</small>

                                    <strong>
                                        {Number(
                                            flight.FlightCost || 0
                                        ).toFixed(2)}
                                    </strong>

                                </div>

                                <div>

                                    <small>Маса вантажів</small>

                                    <strong>
                                        {flight.TotalWeightTonnes} т
                                    </strong>

                                </div>

                                <div>

                                    <small>Об’єм вантажів</small>

                                    <strong>
                                        {flight.TotalVolumeM3} м³
                                    </strong>

                                </div>

                                <div>

                                    <small>Категорії вантажів</small>

                                    <strong>
                                        {flight.CargoCategories || '—'}
                                    </strong>

                                </div>

                            </div>

                            {/* Управление рейсом */}

                            {canEdit && (
                                flight.Status === 'PLANNED' ||
                                allowed.length > 0
                            ) && (

                                <div className="status-control">

                                    <div className="flight-actions">

                                        {flight.Status ===
                                            'PLANNED' && (

                                            <button
                                                className="edit-button"
                                                disabled={
                                                    changingId !== null
                                                }
                                                onClick={() =>
                                                    openEdit(id)
                                                }
                                            >

                                                Редагувати рейс

                                            </button>

                                        )}

                                        {allowed.map(status => (

                                            <button
                                                key={status}
                                                disabled={
                                                    changingId !== null
                                                }

                                                className={
                                                    status === 'CANCELLED'
                                                        ? 'delete-button'
                                                        : ''
                                                }

                                                onClick={() =>
                                                    changeStatus(id, status)
                                                }
                                            >

                                                {actionNames[status]}

                                            </button>

                                        ))}

                                    </div>

                                </div>

                            )}

                        </article>

                    );
                })}

            </div>

            {filteredFlights.length === 0 && (

                <p className="empty">
                    Рейси відсутні
                </p>

            )}

        </div>
    );
}