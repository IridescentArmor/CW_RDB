import { useEffect, useState } from 'react';
import { api } from '../api';
import './aircarrier-flights.css';

const initialForm = {
    FlightNumber: '',
    AircraftId: '',
    CrewId: '',
    DepartureAirportId: '',
    ArrivalAirportId: '',
    ScheduledDeparture: '',
    ScheduledArrival: ''
};

const statuses = {
    FREE: 'Вільний',
    RESERVED: 'Зарезервований',
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження',
    MAINTENANCE: 'Обслуговування'
};

function same(a, b) {
    return String(a) === String(b);
}

function formatPrice(value) {
    return Number(value).toLocaleString('uk-UA', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

export default function FlightForm({
    flightId,
    onSaved,
    onCancel
}) {

    const editing = flightId != null;

    const [form, setForm] = useState(initialForm);

    const [aircraft, setAircraft] = useState([]);
    const [crews, setCrews] = useState([]);
    const [airports, setAirports] = useState([]);
    const [cargo, setCargo] = useState([]);
    const [categories, setCategories] = useState([]);

    const [cargoIds, setCargoIds] = useState([]);
    const [categoryId, setCategoryId] = useState('');

    const [originalFlight, setOriginalFlight] = useState(null);

    const [distanceResult, setDistanceResult] = useState(null);
    const [distanceError, setDistanceError] = useState('');

    const [availability, setAvailability] = useState(null);
    const [availabilityError, setAvailabilityError] = useState('');

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);


    useEffect(() => {

        let cancelled = false;

        Promise.all([

            api('/flights/aircraft-state'),
            api('/crews'),
            api('/airports'),

            editing
                ? Promise.resolve({ cargo: [], categories: [] })
                : api('/flights/cargo-options'),

            editing
                ? api('/flight-planning/' + flightId)
                : Promise.resolve(null)

        ]).then(([planes, teams, ports, goods, record]) => {

            if (cancelled) return;

            setAircraft(planes);
            setCrews(teams);
            setAirports(ports);
            setCargo(goods.cargo);
            setCategories(goods.categories);

            if (record) {

                setOriginalFlight(record);

                setForm({

                    FlightNumber: record.FlightNumber,
                    AircraftId: String(record.AircraftId),
                    CrewId: String(record.CrewId),

                    DepartureAirportId:
                        String(record.DepartureAirportId),

                    ArrivalAirportId:
                        String(record.ArrivalAirportId),

                    ScheduledDeparture:
                        String(record.ScheduledDeparture)
                            .replace(' ', 'T')
                            .slice(0, 16),

                    ScheduledArrival:
                        String(record.ScheduledArrival)
                            .replace(' ', 'T')
                            .slice(0, 16)

                });
            }

            setLoading(false);

        }).catch(error => {

            if (!cancelled) {
                setError(error.message);
                setLoading(false);
            }
        });

        return () => {
            cancelled = true;
        };

    }, [editing, flightId]);


    const validRoute = Boolean(
        form.DepartureAirportId &&
        form.ArrivalAirportId &&
        form.DepartureAirportId !== form.ArrivalAirportId
    );

    const routeKey = new URLSearchParams({

        DepartureAirportId: form.DepartureAirportId,

        ArrivalAirportId: form.ArrivalAirportId

    }).toString();


    useEffect(() => {

        if (!validRoute) return;

        let cancelled = false;

        api('/flight-distance?' + routeKey)

            .then(result => {

                if (cancelled) return;

                setDistanceResult({
                    key: routeKey,
                    value: Number(result.DistanceKm)
                });

                setDistanceError('');

            })

            .catch(error => {

                if (!cancelled) {
                    setDistanceError(error.message);
                }
            });

        return () => {
            cancelled = true;
        };

    }, [routeKey, validRoute]);

    const distance =
        validRoute && distanceResult?.key === routeKey
            ? distanceResult.value
            : null;


    const validPeriod = Boolean(

        form.ScheduledDeparture &&
        form.ScheduledArrival &&

        form.ScheduledArrival >
            form.ScheduledDeparture &&

        distance > 0

    );

    const periodKey = new URLSearchParams({

        ScheduledDeparture: form.ScheduledDeparture,
        ScheduledArrival: form.ScheduledArrival,
        DistanceKm: distance || ''

    }).toString();


    useEffect(() => {

        if (!validPeriod || editing) return;

        let cancelled = false;

        api('/flights/availability?' + periodKey)

            .then(result => {

                if (!cancelled) {

                    setAvailability({
                        key: periodKey,
                        ...result
                    });

                    setAvailabilityError('');
                }

            })

            .catch(error => {

                if (!cancelled) {
                    setAvailabilityError(error.message);
                }
            });

        return () => {
            cancelled = true;
        };

    }, [periodKey, validPeriod, editing]);

    const checked = validPeriod && (

        editing ||

        availability?.key === periodKey

    );

    const availablePlanes = checked && !editing
        ? availability.aircraft
        : [];

    const availableCrews = checked && !editing
        ? availability.crews
        : [];

    const selectedPlane = aircraft.find(a =>
        same(a.Id, form.AircraftId)
    );

    const selectedCrew = crews.find(c =>
        same(c.Id, form.CrewId)
    );


    function planeReason(plane) {

        if (!plane || !checked) {
            return 'Спочатку вкажіть маршрут та розклад';
        }

        if (editing) {

            if (!['FREE', 'RESERVED'].includes(plane.Status)) {
                return 'Літак недоступний';
            }

            if (distance > Number(plane.FlightRangeKm)) {
                return 'Недостатня дальність польоту';
            }

            return '';
        }

        const option = availablePlanes.find(a =>
            same(a.Id, plane.Id)
        );

        return option
            ? option.Reason || ''
            : 'Літак недоступний';
    }

    function crewReason(crew) {

        if (!crew || !checked) {
            return 'Екіпаж недоступний';
        }

        if (
            crew.MemberCount != null &&
            Number(crew.MemberCount) < 2
        ) {
            return 'Недостатньо членів екіпажу';
        }

        if (editing) return '';

        const option = availableCrews.find(c =>
            same(c.Id, crew.Id)
        );

        return option
            ? option.Reason || ''
            : 'Екіпаж недоступний';
    }


    const routeCargo = cargo.filter(c =>

        same(
            c.DepartureAirportId,
            form.DepartureAirportId
        ) &&

        same(
            c.ArrivalAirportId,
            form.ArrivalAirportId
        )

    );

    const visibleCargo = categoryId

        ? routeCargo.filter(c =>

            String(c.CategoryIds || '')
                .split(',')
                .includes(categoryId)

        )

        : routeCargo;

    const selectedCargo = routeCargo.filter(c =>
        cargoIds.includes(c.Id)
    );


    const weight = editing

        ? Number(originalFlight?.TotalWeightTonnes || 0)

        : selectedCargo.reduce(

            (sum, c) =>
                sum + Math.round(
                    Number(c.WeightTonnes) * 1000
                ),

            0

        ) / 1000;


    const volume = editing

        ? Number(originalFlight?.TotalVolumeM3 || 0)

        : selectedCargo.reduce(

            (sum, c) =>
                sum + Math.round(
                    Number(c.VolumeM3) * 1000
                ),

            0

        ) / 1000;

    const overloaded = Boolean(

        selectedPlane && (

            weight > Number(selectedPlane.PayloadTonnes) ||

            volume > Number(selectedPlane.CargoVolumeM3)

        )

    );


    function deadlineExceeded(item) {

        if (!form.ScheduledArrival || !item.DeliveryDeadline) {
            return false;
        }

        const arrival = form.ScheduledArrival
            .replace('T', ' ') + ':00';

        return arrival >
            String(item.DeliveryDeadline).replace('T', ' ');
    }

    const lateCargo = selectedCargo.some(deadlineExceeded);


    const tariff = Number(selectedPlane?.CostPerTonneKm);

    const priceAvailable = Boolean(

        selectedPlane &&
        distance > 0 &&
        Number.isFinite(tariff) &&
        tariff > 0

    );

    const flightCost = priceAvailable
        ? weight * distance * tariff
        : null;


    function change(event) {

        const { name, value } = event.target;

        setForm(old => ({
            ...old,
            [name]: value
        }));

        if ([
            'DepartureAirportId',
            'ArrivalAirportId'
        ].includes(name)) {

            setDistanceResult(null);
            setDistanceError('');
            setAvailability(null);
            setAvailabilityError('');

            setCargoIds([]);
            setCategoryId('');
        }

        if ([
            'ScheduledDeparture',
            'ScheduledArrival'
        ].includes(name)) {

            setAvailability(null);
            setAvailabilityError('');
        }
    }

    function toggleCargo(id) {

        setCargoIds(old =>

            old.includes(id)

                ? old.filter(x => x !== id)

                : [...old, id]

        );
    }

    const canSave = Boolean(

        !saving &&
        !loading &&
        checked &&
        (!editing || originalFlight) &&

        selectedPlane &&
        !planeReason(selectedPlane) &&

        selectedCrew &&
        !crewReason(selectedCrew) &&

        !overloaded &&
        !lateCargo

    );


    async function save(event) {

        event.preventDefault();

        if (!canSave) {

            setError(
                'Перевірте маршрут, розклад та завантаження'
            );

            return;
        }

        setError('');
        setSaving(true);

        try {

            const body = {
                ...form,
                DistanceKm: distance
            };

            if (editing) {

                await api(
                    '/flight-planning/' + flightId,
                    'PUT',
                    body
                );

            } else {

                await api('/flights', 'POST', {

                    ...body,

                    CargoIds:
                        selectedCargo.map(c => c.Id)

                });
            }

        } catch (error) {

            setError(error.message);
            setSaving(false);
            return;
        }

        setSaving(false);
        onSaved();
    }

    return (

        <div className="ac-flight-overlay">

            <form className="ac-flight-form" onSubmit={save}>

                <div className="ac-flight-heading">

                    <h2>
                        {editing
                            ? 'Редагування рейсу'
                            : 'Створення рейсу'}
                    </h2>

                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={saving}
                    >
                        Закрити
                    </button>

                </div>

                {loading && (
                    <p>Завантаження довідників...</p>
                )}

                {error && (
                    <p className="error">{error}</p>
                )}

                <div className="ac-flight-grid">

                    <label>

                        Номер рейсу

                        <input
                            name="FlightNumber"
                            value={form.FlightNumber}
                            onChange={change}
                            maxLength={20}
                            required
                        />

                    </label>

                    <label>

                        Відстань (км)

                        <input
                            value={distance == null
                                ? ''
                                : distance.toFixed(2)}
                            placeholder="Розраховується автоматично"
                            readOnly
                        />

                    </label>

                    <label>

                        Аеропорт відправлення

                        <select
                            name="DepartureAirportId"
                            value={form.DepartureAirportId}
                            onChange={change}
                            required
                        >

                            <option value="">
                                Оберіть аеропорт
                            </option>

                            {airports.map(a => (

                                <option
                                    key={a.Id}
                                    value={a.Id}
                                    disabled={same(
                                        a.Id,
                                        form.ArrivalAirportId
                                    )}
                                >

                                    {a.IataCode || a.IcaoCode}
                                    {' — '}
                                    {a.City}

                                </option>

                            ))}

                        </select>

                    </label>

                    <label>

                        Аеропорт прибуття

                        <select
                            name="ArrivalAirportId"
                            value={form.ArrivalAirportId}
                            onChange={change}
                            required
                        >

                            <option value="">
                                Оберіть аеропорт
                            </option>

                            {airports.map(a => (

                                <option
                                    key={a.Id}
                                    value={a.Id}
                                    disabled={same(
                                        a.Id,
                                        form.DepartureAirportId
                                    )}
                                >

                                    {a.IataCode || a.IcaoCode}
                                    {' — '}
                                    {a.City}

                                </option>

                            ))}

                        </select>

                    </label>

                    <label>

                        Планове відправлення (UTC)

                        <input
                            type="datetime-local"
                            name="ScheduledDeparture"
                            value={form.ScheduledDeparture}
                            onChange={change}
                            required
                        />

                    </label>

                    <label>

                        Планове прибуття (UTC)

                        <input
                            type="datetime-local"
                            name="ScheduledArrival"
                            value={form.ScheduledArrival}
                            onChange={change}
                            required
                        />

                    </label>

                    <label>

                        Літальний апарат

                        <select
                            name="AircraftId"
                            value={form.AircraftId}
                            onChange={change}
                            disabled={!checked}
                            required
                        >

                            <option value="">
                                Оберіть літак
                            </option>

                            {aircraft.map(a => {

                                const reason = planeReason(a);

                                return (

                                    <option
                                        key={a.Id}
                                        value={a.Id}
                                        disabled={Boolean(reason)}
                                    >

                                        {a.AircraftType}
                                        {' — '}
                                        {a.RegistrationNumber}

                                        {reason
                                            ? ' (' + reason + ')'
                                            : ''}

                                    </option>

                                );
                            })}

                        </select>

                    </label>

                    <label>

                        Екіпаж

                        <select
                            name="CrewId"
                            value={form.CrewId}
                            onChange={change}
                            disabled={!checked}
                            required
                        >

                            <option value="">
                                Оберіть екіпаж
                            </option>

                            {crews.map(c => {

                                const reason = crewReason(c);

                                return (

                                    <option
                                        key={c.Id}
                                        value={c.Id}
                                        disabled={Boolean(reason)}
                                    >

                                        {c.Name}

                                        {reason
                                            ? ' (' + reason + ')'
                                            : ''}

                                    </option>

                                );
                            })}

                        </select>

                    </label>

                </div>

                {validRoute && distance == null &&
                    !distanceError && (

                    <p className="muted">
                        Розрахунок відстані...
                    </p>

                )}

                {distanceError && (
                    <p className="error">{distanceError}</p>
                )}

                {distance != null && (

                    <div className="ac-distance-info">

                        <strong>
                            ✓ Відстань розраховано автоматично
                        </strong>

                        <p>

                            {distance.toFixed(2)} км
                            {' — '}
                            географічна відстань між аеропортами.

                        </p>

                    </div>

                )}

                {!validPeriod && (

                    <p className="muted">
                        Спочатку вкажіть маршрут та розклад.
                    </p>

                )}

                {validPeriod && !checked &&
                    !availabilityError && (

                    <p>Перевірка доступності...</p>

                )}

                {availabilityError && (
                    <p className="error">
                        {availabilityError}
                    </p>
                )}

                {checked && !editing &&
                    availablePlanes.every(a => a.Reason) && (

                    <p className="error">
                        Немає доступних літаків.
                    </p>

                )}

                {checked && selectedPlane &&
                    planeReason(selectedPlane) && (

                    <p className="error">
                        {planeReason(selectedPlane)}
                    </p>

                )}

                {checked && selectedCrew &&
                    crewReason(selectedCrew) && (

                    <p className="error">
                        {crewReason(selectedCrew)}
                    </p>

                )}

                {selectedPlane && (

                    <div className="ac-distance-info">

                        <strong>
                            {selectedPlane.AircraftType}
                        </strong>

                        <p>

                            Максимальна дальність:
                            {' '}
                            {selectedPlane.FlightRangeKm} км

                        </p>

                        <p>

                            {
                                statuses[
                                    selectedPlane.ActiveFlightStatus ||
                                    selectedPlane.Status
                                ]
                            }

                            {' · '}

                            {selectedPlane.AircraftLocation}

                        </p>

                    </div>

                )}

                {/* Выбор грузов */}

                <section className="ac-cargo-section">

                    <h3>Вантажі рейсу</h3>

                    {!editing && (

                        <>

                            <label>

                                Категорія вантажу

                                <select
                                    value={categoryId}
                                    onChange={e =>
                                        setCategoryId(e.target.value)
                                    }
                                >

                                    <option value="">
                                        Усі категорії
                                    </option>

                                    {categories.map(c => (

                                        <option
                                            key={c.Id}
                                            value={c.Id}
                                        >
                                            {c.Name}
                                        </option>

                                    ))}

                                </select>

                            </label>

                            <p>
                                Обрано вантажів: {selectedCargo.length}
                            </p>

                            {!validRoute ? (

                                <p>Оберіть маршрут.</p>

                            ) : !routeCargo.length ? (

                                <p className="muted">

                                    Немає вільних вантажів за цим
                                    маршрутом. Можна створити
                                    порожній рейс.

                                </p>

                            ) : !visibleCargo.length ? (

                                <p className="muted">

                                    Немає вантажів у цій категорії.

                                </p>

                            ) : visibleCargo.map(c => (

                                <label
                                    className="ac-cargo-row"
                                    key={c.Id}
                                >

                                    <input
                                        type="checkbox"
                                        checked={cargoIds.includes(c.Id)}
                                        onChange={() => toggleCargo(c.Id)}
                                        disabled={
                                            saving ||
                                            (
                                                deadlineExceeded(c) &&
                                                !cargoIds.includes(c.Id)
                                            )
                                        }
                                    />

                                    <span>

                                        <strong>{c.Name}</strong>

                                        <small>

                                            {c.RequestNumber}
                                            {' · '}
                                            {c.Categories || 'Без категорії'}

                                        </small>

                                        {deadlineExceeded(c) && (

                                            <small className="error">

                                                Рейс прибуде
                                                пізніше терміну доставки

                                            </small>

                                        )}

                                        {priceAvailable && (

                                            <small>

                                                Вартість:
                                                {' '}
                                                {formatPrice(
                                                    Number(c.WeightTonnes) *
                                                    distance *
                                                    tariff
                                                )}
                                                {' г. о.'}

                                            </small>

                                        )}

                                    </span>

                                    <span>

                                        {c.WeightTonnes} т
                                        {' / '}
                                        {c.VolumeM3} м³

                                    </span>

                                </label>

                            ))}

                        </>

                    )}

                    {editing && (

                        <p className="muted">

                            Призначено вантажів:
                            {' '}
                            {originalFlight?.CargoCount || 0}.
                            Склад вантажів можна змінювати
                            у розділі «Вантажі рейсу».

                        </p>

                    )}

                    <p>

                        Маса: {weight.toFixed(3)}

                        {selectedPlane
                            ? ' / ' + selectedPlane.PayloadTonnes
                            : ''}

                        {' т'}

                    </p>

                    <p>

                        Об'єм: {volume.toFixed(3)}

                        {selectedPlane
                            ? ' / ' + selectedPlane.CargoVolumeM3
                            : ''}

                        {' м³'}

                    </p>

                    {overloaded && (

                        <p className="error">
                            Перевищено місткість літака
                        </p>

                    )}

                    {lateCargo && (

                        <p className="error">

                            Термін доставки одного або
                            декількох вантажів порушено.

                        </p>

                    )}

                </section>

                {/* Стоимость рейса */}

                {priceAvailable && (

                    <div className="ac-price-summary">

                        <h3>Розрахункова вартість рейсу</h3>

                        <div className="ac-price-grid">

                            <div>
                                <span>Відстань</span>
                                <strong>{distance.toFixed(2)} км</strong>
                            </div>

                            <div>
                                <span>Маса вантажів</span>
                                <strong>{weight.toFixed(3)} т</strong>
                            </div>

                            <div>
                                <span>Тариф за тонно-кілометр</span>
                                <strong>{tariff} г. о.</strong>
                            </div>

                        </div>

                        <p>Загальна розрахункова вартість</p>

                        <h2>{formatPrice(flightCost)} г. о.</h2>

                        <small>

                            Вартість розраховується
                            за масою вантажів, відстанню
                            та тарифом обраного літака.

                        </small>

                    </div>

                )}

                <div className="ac-flight-heading">

                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={saving}
                    >
                        Скасувати
                    </button>

                    <button
                        type="submit"
                        disabled={!canSave}
                    >

                        {saving

                            ? 'Збереження...'

                            : editing

                                ? 'Зберегти зміни'

                                : 'Створити рейс'}

                    </button>

                </div>

            </form>

        </div>

    );
}