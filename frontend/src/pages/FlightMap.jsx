import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from 'react';

import { api } from '../api';
import AirMap from '../components/AirMap';

const statuses = {
    PLANNED: 'Заплановано',
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження',
    COMPLETED: 'Завершено',
    CANCELLED: 'Скасовано'
};

const colors = {
    PLANNED: '#c18b26',
    LOADING: '#d97706',
    IN_FLIGHT: '#176f93',
    UNLOADING: '#8b5cf6',
    COMPLETED: '#299460',
    CANCELLED: '#b74747'
};

const activeStatuses = [
    'PLANNED',
    'LOADING',
    'IN_FLIGHT',
    'UNLOADING'
];

export default function FlightMap({ user }) {

    const [data, setData] = useState({
        airports: [],
        flights: [],
        aircraft: [],
        serverTime: null
    });

    const [filter, setFilter] = useState('ACTIVE');
    const [search, setSearch] = useState('');
    const [selectedId, setSelectedId] = useState(null);

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    const requestRunning = useRef(false);

    const canRead = user.role !== 'writer';


    const loadData = useCallback(async () => {

        if (!canRead || requestRunning.current) return;

        requestRunning.current = true;

        try {

            const result = await api('/map');

            setData(result);
            setError('');

        } catch (error) {

            setError(error.message);

        } finally {

            requestRunning.current = false;
            setLoading(false);
        }

    }, [canRead]);


    useEffect(() => {

        if (!canRead) return;

        loadData();

        const timer = setInterval(
            loadData,
            15000
        );

        return () => clearInterval(timer);

    }, [loadData, canRead]);

    function getAirport(id) {

        return data.airports.find(a =>
            Number(a.Id) === Number(id)
        );
    }

    function getAirportCode(id) {

        const airport = getAirport(id);

        return airport
            ? airport.IataCode || airport.IcaoCode
            : '—';
    }


    const filteredFlights = useMemo(() => {

        return data.flights.filter(flight => {

            if (
                filter === 'ACTIVE' &&
                !activeStatuses.includes(flight.Status)
            ) {
                return false;
            }

            if (
                filter !== 'ACTIVE' &&
                filter !== 'ALL' &&
                flight.Status !== filter
            ) {
                return false;
            }

            const from = data.airports.find(a =>
                Number(a.Id) ===
                Number(flight.DepartureAirportId)
            );

            const to = data.airports.find(a =>
                Number(a.Id) ===
                Number(flight.ArrivalAirportId)
            );

            const values = [
                flight.FlightNumber,
                flight.AircraftType,
                flight.RegistrationNumber,
                from?.IataCode,
                from?.IcaoCode,
                from?.City,
                to?.IataCode,
                to?.IcaoCode,
                to?.City
            ];

            return values.some(value =>
                String(value || '')
                    .toLowerCase()
                    .includes(search.toLowerCase())
            );
        });

    }, [data.flights, data.airports, filter, search]);

    const selected = filteredFlights.find(f =>
        Number(f.Id) === Number(selectedId)
    );

    const mappedAirports = data.airports.filter(a =>
        a.Latitude != null &&
        a.Longitude != null
    );

    const stats = [
        {
            label: 'Аеропортів на карті',
            value: mappedAirports.length
        },
        {
            label: 'Літальних апаратів',
            value: data.aircraft.length
        },
        {
            label: 'У польоті',
            value: data.flights.filter(f =>
                f.Status === 'IN_FLIGHT'
            ).length
        },
        {
            label: 'Заплановано',
            value: data.flights.filter(f =>
                f.Status === 'PLANNED'
            ).length
        }
    ];

    if (!canRead) {
        return (
            <div className="panel">
                Перегляд карти недоступний
            </div>
        );
    }

    return (
        <div className="flight-map-page">

            <div className="page-heading">

                <div>

                    <h1>Карта авіаперевезень</h1>

                    <p className="muted">
                        AirCarrier Flight Control
                    </p>

                </div>

                <div className="map-update-control">

                    <span className="map-live-indicator">

                        <span className={
                            error
                                ? 'map-live-dot offline'
                                : 'map-live-dot'
                        } />

                        {loading
                            ? 'Завантаження'
                            : error
                                ? 'Помилка оновлення'
                                : 'Автооновлення'}

                    </span>

                    <button
                        className="secondary-button"
                        onClick={loadData}
                    >
                        Оновити
                    </button>

                </div>

            </div>

            {error && (
                <p className="error">{error}</p>
            )}

            <div className="request-stats">

                {stats.map(stat => (

                    <div
                        className="request-stat"
                        key={stat.label}
                    >

                        <span>{stat.label}</span>

                        <strong>{stat.value}</strong>

                    </div>

                ))}

            </div>

            {data.airports.length >
                mappedAirports.length && (

                <p className="map-warning">

                    Аеропортів без координат: {
                        data.airports.length -
                        mappedAirports.length
                    }.

                    {' '}Вони не відображаються на карті.

                </p>
            )}

            <div className="flight-map-workspace">

                {/* Основная карта */}

                <section className="flight-map-panel">

                    <div className="flight-map-heading">

                        <div>
                            <strong>Повітряний простір</strong>

                            <small>
                                Аеропорти та маршрути з бази даних
                            </small>
                        </div>

                        <span>UTC</span>

                    </div>

                    <AirMap
                        airports={data.airports}
                        aircraft={data.aircraft}
                        flights={filteredFlights}
                        allFlights={data.flights}
                        serverTime={data.serverTime}
                        onSelectFlight={setSelectedId}
                    />

                    <div className="map-legend">

                        {Object.entries(statuses).map(
                            ([key, label]) => (

                                <div
                                    className="map-legend-item"
                                    key={key}
                                >

                                    <span style={{
                                        background: colors[key]
                                    }} />

                                    {label}

                                </div>

                            )
                        )}

                    </div>

                    <div className="map-disclaimer">

                        ⓘ Положення літаків у польоті
                        є розрахунковим, а не фактичним GPS.

                    </div>

                </section>

                {/* Список рейсов */}

                <aside className="flight-map-list">

                    <div className="flight-map-list-header">

                        <h2>Рейси</h2>

                        <input
                            placeholder="Номер, аеропорт, літак..."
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

                            <option value="ACTIVE">
                                Активні та заплановані
                            </option>

                            <option value="ALL">
                                Усі рейси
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

                        <small className="muted">
                            Знайдено: {filteredFlights.length}
                        </small>

                    </div>

                    <div className="map-flight-items">

                        {filteredFlights.map(f => (

                            <button
                                type="button"
                                key={f.Id}

                                className={
                                    'map-flight-item ' +

                                    (
                                        Number(selectedId) === Number(f.Id)
                                            ? 'selected'
                                            : ''
                                    )
                                }

                                onClick={() =>
                                    setSelectedId(f.Id)
                                }
                            >

                                <div className="map-flight-number">

                                    <strong>{f.FlightNumber}</strong>

                                    <span style={{
                                        color: colors[f.Status]
                                    }}>

                                        {statuses[f.Status]}

                                    </span>

                                </div>

                                <div className="map-flight-route">

                                    {getAirportCode(
                                        f.DepartureAirportId
                                    )}

                                    <span>✈</span>

                                    {getAirportCode(
                                        f.ArrivalAirportId
                                    )}

                                </div>

                                <small>
                                    {f.AircraftType}
                                    {' · '}
                                    {f.RegistrationNumber}
                                </small>

                            </button>

                        ))}

                        {filteredFlights.length === 0 && (

                            <p className="empty">
                                Рейси відсутні
                            </p>

                        )}

                    </div>

                </aside>

            </div>

            {/* Информация о выбранном рейсе */}

            {selected && (

                <section className="map-selected-flight">

                    <div className="request-heading">

                        <div>

                            <h2>{selected.FlightNumber}</h2>

                            <p className="muted">
                                Інформація про рейс
                            </p>

                        </div>

                        <button
                            className="secondary-button"
                            onClick={() => setSelectedId(null)}
                        >
                            Закрити
                        </button>

                    </div>

                    <div className="route-container">

                        <div className="route-airport">

                            <h2>
                                {getAirportCode(
                                    selected.DepartureAirportId
                                )}
                            </h2>

                            <p>
                                {getAirport(
                                    selected.DepartureAirportId
                                )?.City}
                            </p>

                        </div>

                        <div className="route-line">✈</div>

                        <div className="route-airport">

                            <h2>
                                {getAirportCode(
                                    selected.ArrivalAirportId
                                )}
                            </h2>

                            <p>
                                {getAirport(
                                    selected.ArrivalAirportId
                                )?.City}
                            </p>

                        </div>

                    </div>

                    <div className="map-selected-details">

                        {[
                            ['Статус', statuses[selected.Status]],

                            ['Літальний апарат',
                                selected.AircraftType],

                            ['Реєстраційний номер',
                                selected.RegistrationNumber],

                            ['Екіпаж', selected.CrewName],

                            ['Відправлення (UTC)',
                                selected.ScheduledDeparture],

                            ['Прибуття (UTC)',
                                selected.ScheduledArrival],

                            ['Фактичне відправлення',
                                selected.ActualDeparture || '—'],

                            ['Фактичне прибуття',
                                selected.ActualArrival || '—'],

                            ['Кількість вантажів',
                                selected.CargoCount],

                            ['Загальна маса',
                                selected.TotalWeightTonnes + ' т'],

                            ['Відстань',
                                selected.DistanceKm + ' км']

                        ].map(([label, value]) => (

                            <div key={label}>

                                <span>{label}</span>

                                <strong>{value}</strong>

                            </div>

                        ))}

                    </div>

                </section>

            )}

            {data.serverTime && (

                <p className="map-last-updated">

                    Останнє оновлення: {
                        new Date(data.serverTime)
                            .toISOString()
                            .slice(0, 19)
                            .replace('T', ' ')
                    } UTC

                </p>

            )}

        </div>
    );
}