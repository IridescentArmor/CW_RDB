import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';

const statuses = {
    NEW: 'Нова',
    CONFIRMED: 'Підтверджено',
    IN_PROGRESS: 'Виконується',
    COMPLETED: 'Завершено',
    CANCELLED: 'Скасовано',

    PLANNED: 'Заплановано',
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження',

    WAITING_LOADING: 'Очікує завантаження',
    WAITING_UNLOADING: 'Очікує розвантаження',
    WAITING_CUSTOMER: 'Очікує замовника',
    DELIVERED: 'Доставлено'
};

function same(a, b) {
    return a != null &&
        b != null &&
        String(a) === String(b);
}

function milli(value) {
    return Math.round(Number(value) * 1000);
}

function routeName(item) {
    return item.Departure + ' → ' + item.Arrival;
}


function LoadBar({ title, value, max, unit }) {

    const percent = Number(max) > 0
        ? Number(value) / Number(max) * 100
        : 0;

    return (
        <div className="fc-load">

            <div className="fc-row">

                <span>{title}</span>

                <strong>
                    {value} / {max} {unit}
                </strong>

            </div>

            <div className="fc-load-track">

                <div style={{
                    width: Math.min(100, percent) + '%',
                    background: percent > 100
                        ? '#b74747'
                        : '#176f93'
                }} />

            </div>

            <small>{percent.toFixed(1)}%</small>

        </div>
    );
}

export function FlightCargoPanel({
    user,
    mode,
    onChanged
}) {

    const [data, setData] = useState({
        requests: [],
        cargo: [],
        flights: [],
        links: []
    });

    const [params, setParams] = useSearchParams();

    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);

    const canRead = user.role !== 'writer';

    const canEdit =
        user.role === 'admin' ||
        user.role === 'operator';


    const loadData = useCallback(async () => {

        if (!canRead) return;

        try {

            const result = await api('/flight-cargo');

            setData(result);
            setError('');

        } catch (error) {

            setError(error.message);

        } finally {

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


    function getCargo(id) {
        return data.cargo.find(c =>
            same(c.Id, id)
        );
    }

    function getFlight(id) {
        return data.flights.find(f =>
            same(f.Id, id)
        );
    }

    function cargoLegs(id) {

        return data.links
            .filter(link => same(link.CargoId, id))
            .sort((a, b) => a.LegOrder - b.LegOrder);
    }

    function flightCargo(id) {

        return data.links
            .filter(link => same(link.FlightId, id))
            .map(link => getCargo(link.CargoId))
            .filter(Boolean);
    }


    function isSuitable(cargo, flight) {

        if (!cargo || !flight) return false;

        return (

            flight.Status === 'PLANNED' &&

            cargo.Status === 'WAITING_LOADING' &&

            ['CONFIRMED', 'IN_PROGRESS']
                .includes(cargo.RequestStatus) &&

            cargoLegs(cargo.Id).length === 0 &&

            same(
                cargo.DepartureAirportId,
                flight.DepartureAirportId
            ) &&

            same(
                cargo.ArrivalAirportId,
                flight.ArrivalAirportId
            ) &&

            flight.ScheduledArrival <=
                cargo.DeliveryDeadline &&

            milli(flight.TotalWeightTonnes) +
                milli(cargo.WeightTonnes) <=
                milli(flight.PayloadTonnes) &&

            milli(flight.TotalVolumeM3) +
                milli(cargo.VolumeM3) <=
                milli(flight.CargoVolumeM3)

        );
    }


    const requestId = params.get('requestId');

    const cargoOptions = requestId && mode === 'cargo'

        ? data.cargo.filter(c =>
            same(c.RequestId, requestId)
        )

        : data.cargo;

    const options = mode === 'flight'

        ? data.flights

        : mode === 'cargo'

            ? cargoOptions

            : data.requests;

    const paramName = mode === 'flight'

        ? 'flightId'

        : mode === 'cargo'

            ? 'cargoId'

            : 'requestId';

    const selected = options.find(item =>
        same(item.Id, params.get(paramName))
    ) || options[0];

    function selectItem(id) {

        const next = new URLSearchParams(params);

        next.set(paramName, id);

        setParams(next, { replace: true });

        setError('');
        setMessage('');
    }


    async function assign(flightId, cargoId) {

        setBusy(true);
        setError('');
        setMessage('');

        try {

            const result = await api(
                '/flight-cargo',
                'POST',
                {
                    FlightId: flightId,
                    CargoId: cargoId
                }
            );

            await loadData();

            setMessage(result.message);

            onChanged?.();

        } catch (error) {

            setError(error.message);

        } finally {

            setBusy(false);

        }
    }


    async function remove(flightId, cargoId) {

        if (!confirm('Зняти вантаж з рейсу?')) {
            return;
        }

        setBusy(true);
        setError('');
        setMessage('');

        try {

            const result = await api(
                '/flight-cargo/' +
                flightId + '/' + cargoId,
                'DELETE'
            );

            await loadData();

            setMessage(result.message);

            onChanged?.();

        } catch (error) {

            setError(error.message);

        } finally {

            setBusy(false);

        }
    }


    function renderLegs(cargo) {

        const legs = cargoLegs(cargo.Id);

        const completed = legs.filter(link =>
            getFlight(link.FlightId)?.Status ===
            'COMPLETED'
        ).length;

        if (!legs.length) {

            return (
                <p className="fc-unassigned">

                    {cargo.RequestStatus === 'CANCELLED'
                        ? 'Заявку скасовано'
                        : 'Рейс не призначено'}

                </p>
            );
        }

        return (

            <div className="fc-leg-list">

                <p className="muted">

                    Завершено етапів:
                    {' '}
                    {completed} / {legs.length}

                </p>

                <div className="fc-load-track">

                    <div style={{
                        width:
                            completed / legs.length * 100 + '%',
                        background: '#299460'
                    }} />

                </div>

                {legs.map(link => {

                    const flight = getFlight(link.FlightId);

                    if (!flight) return null;

                    return (

                        <div
                            className="fc-leg"
                            key={link.FlightId}
                        >

                            <span className="fc-leg-number">
                                {link.LegOrder}
                            </span>

                            <div className="fc-grow">

                                <Link
                                    className="fc-link"
                                    to={
                                        '/flights?flightId=' +
                                        flight.Id
                                    }
                                >
                                    {flight.FlightNumber}
                                </Link>

                                <h4>{routeName(flight)}</h4>

                                <small>
                                    {flight.AircraftType}
                                    {' · '}
                                    {flight.RegistrationNumber}
                                </small>

                                <p className="muted">
                                    {flight.ScheduledDeparture}
                                    {' UTC'}
                                </p>

                            </div>

                            <span className={
                                'request-status ' + flight.Status
                            }>
                                {statuses[flight.Status]}
                            </span>

                        </div>

                    );
                })}

                {legs.length > 1 && (

                    <Link
                        className="fc-link"
                        to="/cargo-routes"
                    >
                        Переглянути багатоетапні маршрути
                    </Link>

                )}

            </div>

        );
    }

    if (!canRead) return null;

    const titles = {

        flight: 'Вантажі рейсу',
        cargo: 'Перевезення вантажу',
        request: 'Виконання заявки'

    };

    return (

        <section className="panel fc-panel">

            <div className="fc-row">

                <div>

                    <h2>{titles[mode]}</h2>

                    <p className="muted">
                        Заявки, вантажі та пов’язані рейси
                    </p>

                </div>

                <button
                    className="secondary-button"
                    onClick={loadData}
                    disabled={busy}
                >
                    Оновити
                </button>

            </div>

            {error && (
                <p className="error">{error}</p>
            )}

            {message && (
                <p className="success-message">{message}</p>
            )}

            {loading && (
                <p className="muted">Завантаження...</p>
            )}

            <label>

                {mode === 'flight'
                    ? 'Оберіть рейс'
                    : mode === 'cargo'
                        ? 'Оберіть вантаж'
                        : 'Оберіть заявку'}

                <select
                    value={selected?.Id || ''}
                    onChange={e => selectItem(e.target.value)}
                    disabled={busy || !options.length}
                >

                    {!options.length && (
                        <option value="">
                            Записи відсутні
                        </option>
                    )}

                    {options.map(item => (

                        <option key={item.Id} value={item.Id}>

                            {mode === 'flight'

                                ? item.FlightNumber +
                                    ' — ' +
                                    routeName(item) +
                                    ' — ' +
                                    statuses[item.Status]

                                : mode === 'cargo'

                                    ? item.Name +
                                        ' — ' +
                                        item.RequestNumber

                                    : item.RequestNumber +
                                        ' — ' +
                                        item.CustomerName}

                        </option>

                    ))}

                </select>

            </label>

            {/* Режим рейса */}

            {selected && mode === 'flight' && (

                <>

                    <div className="fc-summary">

                        <div className="fc-row">

                            <h3>{selected.FlightNumber}</h3>

                            <span className={
                                'request-status ' + selected.Status
                            }>
                                {statuses[selected.Status]}
                            </span>

                        </div>

                        <h2>{routeName(selected)}</h2>

                        <p>
                            {selected.AircraftType}
                            {' · '}
                            {selected.RegistrationNumber}
                        </p>

                        <p className="muted">
                            {selected.ScheduledDeparture}
                            {' — '}
                            {selected.ScheduledArrival} UTC
                        </p>

                        <LoadBar
                            title="Завантаження за масою"
                            value={selected.TotalWeightTonnes}
                            max={selected.PayloadTonnes}
                            unit="т"
                        />

                        <LoadBar
                            title="Заповнення за об'ємом"
                            value={selected.TotalVolumeM3}
                            max={selected.CargoVolumeM3}
                            unit="м³"
                        />

                    </div>

                    <h3>

                        Призначені вантажі
                        {' ('}
                        {flightCargo(selected.Id).length}
                        {')'}

                    </h3>

                    {flightCargo(selected.Id).map(cargo => (

                        <div
                            className="fc-item"
                            key={cargo.Id}
                        >

                            <div className="fc-grow">

                                <Link
                                    className="fc-link"
                                    to={
                                        '/cargo?requestId=' +
                                        cargo.RequestId +
                                        '&cargoId=' +
                                        cargo.Id
                                    }
                                >
                                    {cargo.Name}
                                </Link>

                                <p>
                                    {cargo.CustomerName}
                                </p>

                                <Link
                                    className="fc-link"
                                    to={
                                        '/transport-requests?requestId=' +
                                        cargo.RequestId
                                    }
                                >
                                    {cargo.RequestNumber}
                                </Link>

                                <p className="muted">
                                    {cargo.WeightTonnes} т
                                    {' · '}
                                    {cargo.VolumeM3} м³
                                    {' · '}
                                    {statuses[cargo.Status]}
                                </p>

                            </div>

                            {canEdit &&
                                selected.Status === 'PLANNED' &&
                                cargo.Status === 'WAITING_LOADING' &&
                                cargoLegs(cargo.Id).length === 1 &&
                                Number(
                                    cargoLegs(cargo.Id)[0].LegOrder
                                ) === 1 && (

                                    <button
                                        className="delete-button"
                                        disabled={busy}
                                        onClick={() =>
                                            remove(selected.Id, cargo.Id)
                                        }
                                    >
                                        Зняти з рейсу
                                    </button>

                                )}

                        </div>

                    ))}

                    {!flightCargo(selected.Id).length && (

                        <p className="muted">
                            Рейс поки не містить вантажів.
                        </p>

                    )}

                    {canEdit && selected.Status === 'PLANNED' && (

                        <>

                            <h3>Доступні вантажі для рейсу</h3>

                            {data.cargo.filter(c =>
                                isSuitable(c, selected)
                            ).map(cargo => (

                                <div
                                    className="fc-item"
                                    key={cargo.Id}
                                >

                                    <div className="fc-grow">

                                        <strong>{cargo.Name}</strong>

                                        <p>{cargo.CustomerName}</p>

                                        <p className="muted">

                                            {cargo.RequestNumber}
                                            {' · '}
                                            {cargo.WeightTonnes} т
                                            {' · '}
                                            {cargo.VolumeM3} м³

                                        </p>

                                        <small>

                                            Доставка до:
                                            {' '}
                                            {cargo.DeliveryDeadline} UTC

                                        </small>

                                    </div>

                                    <button
                                        disabled={busy}
                                        onClick={() =>
                                            assign(selected.Id, cargo.Id)
                                        }
                                    >
                                        + Додати до рейсу
                                    </button>

                                </div>

                            ))}

                            {!data.cargo.some(c =>
                                isSuitable(c, selected)
                            ) && (

                                <p className="muted">

                                    Немає вільних вантажів,
                                    що відповідають маршруту,
                                    терміну доставки та місткості літака.

                                </p>

                            )}

                        </>

                    )}

                </>

            )}

            {/* Режим груза */}

            {selected && mode === 'cargo' && (

                <>

                    <div className="fc-summary">

                        <h3>{selected.Name}</h3>

                        <h2>{routeName(selected)}</h2>

                        <p>{selected.CustomerName}</p>

                        <Link
                            className="fc-link"
                            to={
                                '/transport-requests?requestId=' +
                                selected.RequestId
                            }
                        >
                            {selected.RequestNumber}
                        </Link>

                        <p>

                            {selected.WeightTonnes} т
                            {' · '}
                            {selected.VolumeM3} м³
                            {' · '}
                            {statuses[selected.Status]}

                        </p>

                        <p className="muted">

                            Термін доставки:
                            {' '}
                            {selected.DeliveryDeadline} UTC

                        </p>

                    </div>

                    <h3>Маршрут перевезення</h3>

                    {renderLegs(selected)}

                    {canEdit && cargoLegs(selected.Id).length === 0 && (

                        <>

                            <h3>Відповідні рейси</h3>

                            {data.flights.filter(f =>
                                isSuitable(selected, f)
                            ).map(flight => (

                                <div
                                    className="fc-item"
                                    key={flight.Id}
                                >

                                    <div className="fc-grow">

                                        <Link
                                            className="fc-link"
                                            to={
                                                '/flights?flightId=' +
                                                flight.Id
                                            }
                                        >
                                            {flight.FlightNumber}
                                        </Link>

                                        <h4>{routeName(flight)}</h4>

                                        <p>{flight.AircraftType}</p>

                                        <p className="muted">
                                            {flight.ScheduledDeparture}
                                            {' — '}
                                            {flight.ScheduledArrival}
                                            {' UTC'}
                                        </p>

                                        <small>

                                            Вільна місткість:
                                            {' '}
                                            {(
                                                Number(flight.PayloadTonnes) -
                                                Number(flight.TotalWeightTonnes)
                                            ).toFixed(3)} т
                                            {' / '}
                                            {(
                                                Number(flight.CargoVolumeM3) -
                                                Number(flight.TotalVolumeM3)
                                            ).toFixed(3)} м³

                                        </small>

                                    </div>

                                    <button
                                        disabled={busy}
                                        onClick={() =>
                                            assign(flight.Id, selected.Id)
                                        }
                                    >
                                        Призначити рейс
                                    </button>

                                </div>

                            ))}

                            {!data.flights.some(f =>
                                isSuitable(selected, f)
                            ) && (

                                <p className="muted">

                                    {selected.RequestStatus === 'NEW'

                                        ? 'Спочатку підтвердьте заявку.'

                                        : selected.RequestStatus === 'CANCELLED'

                                            ? 'Заявку скасовано.'

                                            : 'Відповідних прямих рейсів немає.'}

                                </p>

                            )}

                            {['CONFIRMED', 'IN_PROGRESS']
                                .includes(selected.RequestStatus) &&
                                selected.Status === 'WAITING_LOADING' && (

                                    <div className="fc-actions">

                                        <Link
                                            className="fc-link"
                                            to="/flights"
                                        >
                                            Перейти до планування рейсів
                                        </Link>

                                        <Link
                                            className="fc-link"
                                            to="/cargo-routes"
                                        >
                                            Сформувати багатоетапний маршрут
                                        </Link>

                                    </div>

                                )}

                        </>

                    )}

                </>

            )}

            {/* Режим заявки */}

            {selected && mode === 'request' && (

                <>

                    <div className="fc-summary">

                        <h3>{selected.RequestNumber}</h3>

                        <h2>{selected.CustomerName}</h2>

                        <span className={
                            'request-status ' + selected.Status
                        }>
                            {statuses[selected.Status]}
                        </span>

                        <p>

                            Призначено маршрути:
                            {' '}
                            {
                                data.cargo.filter(c =>
                                    same(c.RequestId, selected.Id) &&
                                    cargoLegs(c.Id).length > 0
                                ).length
                            }
                            {' / '}
                            {
                                data.cargo.filter(c =>
                                    same(c.RequestId, selected.Id)
                                ).length
                            }

                        </p>

                    </div>

                    {data.cargo.filter(c =>
                        same(c.RequestId, selected.Id)
                    ).map(cargo => (

                        <div
                            className="fc-request-cargo"
                            key={cargo.Id}
                        >

                            <div className="fc-row">

                                <div>

                                    <h3>{cargo.Name}</h3>

                                    <p className="muted">
                                        {routeName(cargo)}
                                        {' · '}
                                        {cargo.WeightTonnes} т
                                        {' · '}
                                        {cargo.VolumeM3} м³
                                    </p>

                                </div>

                                <span className={
                                    'request-status ' + cargo.Status
                                }>

                                    {statuses[cargo.Status]}

                                </span>

                            </div>

                            {renderLegs(cargo)}

                            <Link
                                className="fc-link"
                                to={
                                    '/cargo?requestId=' +
                                    cargo.RequestId +
                                    '&cargoId=' +
                                    cargo.Id
                                }
                            >

                                {cargoLegs(cargo.Id).length

                                    ? 'Переглянути перевезення'

                                    : 'Перейти до вантажу'}

                            </Link>

                        </div>

                    ))}

                    {!data.cargo.some(c =>
                        same(c.RequestId, selected.Id)
                    ) && (

                        <p className="muted">
                            Заявка не містить вантажів.
                        </p>

                    )}

                </>

            )}

        </section>

    );
}


export default function TransportWorkspace({
    Page,
    user,
    mode
}) {

    const [version, setVersion] = useState(0);

    const [expanded, setExpanded] = useState(true);

    return (

        <div>

            {user.role !== 'writer' && (

                <div className="fc-workspace">

                    <button
                        type="button"
                        className="secondary-button"
                        onClick={() =>
                            setExpanded(old => !old)
                        }
                    >

                        {expanded

                            ? '▲ Приховати зв’язки перевезень'

                            : '▼ Показати зв’язки перевезень'}

                    </button>

                    {expanded && (

                        <FlightCargoPanel
                            user={user}
                            mode={mode}
                            onChanged={() =>
                                setVersion(old => old + 1)
                            }
                        />

                    )}

                </div>

            )}

            <Page
                key={version}
                user={user}
            />

        </div>

    );
}