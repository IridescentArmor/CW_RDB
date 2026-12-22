import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

const statuses = {

    PLANNED: 'Заплановано',
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження',
    COMPLETED: 'Завершено',
    CANCELLED: 'Скасовано',

    FREE: 'Вільний',
    RESERVED: 'Зарезервований',
    MAINTENANCE: 'Обслуговування',

    NEW: 'Нова',
    CONFIRMED: 'Підтверджено',
    IN_PROGRESS: 'Виконується',

    WAITING_LOADING: 'Очікує завантаження',
    WAITING_UNLOADING: 'Очікує розвантаження',
    WAITING_CUSTOMER: 'Очікує замовника',
    DELIVERED: 'Доставлено'

};

const colors = {

    PLANNED: '#c18b26',
    LOADING: '#d97706',
    IN_FLIGHT: '#176f93',
    UNLOADING: '#8b5cf6',
    COMPLETED: '#299460',
    CANCELLED: '#b74747',

    FREE: '#299460',
    RESERVED: '#c18b26',
    MAINTENANCE: '#758596',

    NEW: '#758596',
    CONFIRMED: '#176f93',
    IN_PROGRESS: '#d97706'

};

const reportNames = {

    overdue: 'Прострочені вантажі',
    planned: 'Заплановані рейси',
    completed: 'Виконані заявки',
    flights: 'Усі рейси та їх вартість',
    aircraft: 'Стан авіапарку',
    available: 'Пошук вільних літальних апаратів'

};


function number(value, digits = 2) {

    return Number(value || 0).toLocaleString('uk-UA', {

        maximumFractionDigits: digits

    });
}


function overdueTime(minutes) {

    const total = Math.max(0, Number(minutes));

    const days = Math.floor(total / 1440);

    const hours = Math.floor(
        total % 1440 / 60
    );

    const mins = total % 60;

    return (
        (days ? days + ' д. ' : '') +
        hours + ' год. ' +
        mins + ' хв.'
    );
}


function StatCard({ title, value, icon, danger }) {

    return (

        <div className={
            'dashboard-stat ' +
            (danger ? 'danger' : '')
        }>

            <div className="dashboard-stat-top">

                <span>{title}</span>

                <div className="dashboard-stat-icon">
                    {icon}
                </div>

            </div>

            <strong>{value}</strong>

        </div>

    );
}


function StatusChart({ title, records }) {

    const total = records.reduce(
        (sum, item) => sum + Number(item.Total),
        0
    );

    return (

        <div className="dashboard-chart">

            <div className="dashboard-chart-heading">

                <h3>{title}</h3>

                <span>{total}</span>

            </div>

            {records.map(item => {

                const percent = total
                    ? Number(item.Total) / total * 100
                    : 0;

                return (

                    <div
                        className="dashboard-bar-item"
                        key={item.Status}
                    >

                        <div className="dashboard-bar-label">

                            <span>
                                {statuses[item.Status] ||
                                    item.Status}
                            </span>

                            <strong>{item.Total}</strong>

                        </div>

                        <div className="dashboard-bar-track">

                            <div
                                className="dashboard-bar-fill"
                                style={{
                                    width: percent + '%',

                                    background:
                                        colors[item.Status] ||
                                        '#176f93'
                                }}
                            />

                        </div>

                    </div>

                );
            })}

            {!records.length && (
                <p className="empty">
                    Дані відсутні
                </p>
            )}

        </div>
    );
}


const flightColumns = [

    ['FlightNumber', 'Номер рейсу'],
    ['Departure', 'Звідки'],
    ['Arrival', 'Куди'],
    ['AircraftType', 'Тип ЛА'],
    ['RegistrationNumber', 'Реєстрація'],
    ['CrewName', 'Екіпаж'],
    ['ScheduledDeparture', 'Відправлення UTC'],
    ['ScheduledArrival', 'Прибуття UTC'],
    ['ActualDeparture', 'Фактичний виліт UTC'],
    ['ActualArrival', 'Фактичне прибуття UTC'],
    ['Status', 'Статус'],
    ['DistanceKm', 'Відстань, км'],
    ['TotalWeightTonnes', 'Маса, т'],
    ['TotalVolumeM3', 'Об’єм, м³'],
    ['WeightLoad', 'Завантаження, %'],
    ['VolumeLoad', 'Заповнення об’єму, %'],
    ['FlightCost', 'Розрахункова вартість']

];

const overdueColumns = [

    ['Name', 'Вантаж'],
    ['RequestNumber', 'Заявка'],
    ['CustomerName', 'Замовник'],
    ['Departure', 'Звідки'],
    ['Arrival', 'Куди'],
    ['DeliveryDeadline', 'Термін доставки UTC'],
    ['OverdueMinutes', 'Прострочення'],
    ['Status', 'Статус'],
    ['WeightTonnes', 'Маса, т'],
    ['FlightNumbers', 'Рейси']

];

const requestColumns = [

    ['RequestNumber', 'Номер заявки'],
    ['CustomerName', 'Замовник'],
    ['CreatedAt', 'Створено UTC'],
    ['Status', 'Статус'],
    ['CargoCount', 'Вантажів'],
    ['TotalWeight', 'Загальна маса, т'],
    ['TotalVolume', 'Загальний об’єм, м³']

];

const aircraftColumns = [

    ['RegistrationNumber', 'Реєстрація'],
    ['AircraftType', 'Тип ЛА'],
    ['AircraftGroup', 'Категорія'],
    ['BaseAirport', 'База'],
    ['Status', 'Статус'],
    ['PayloadTonnes', 'Вантажопідйомність, т'],
    ['CargoVolumeM3', 'Місткість, м³'],
    ['FlightRangeKm', 'Дальність, км'],
    ['CostPerTonneKm', 'Вартість т·км'],
    ['EntryIntoServiceDate', 'Введено в експлуатацію'],
    ['ServiceYears', 'Років експлуатації'],
    ['CompletedFlights', 'Виконано рейсів'],
    ['TotalDistanceKm', 'Загальна відстань, км']

];


function cellValue(record, key) {

    const value = record[key];

    if (value == null || value === '') {
        return '—';
    }

    if (key === 'Status') {
        return statuses[value] || value;
    }

    if (key === 'OverdueMinutes') {
        return overdueTime(value);
    }

    return value;
}


function csvValue(value) {

    let text = String(value ?? '');

    if (/^[\s]*[=+\-@]/.test(text)) {
        text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
}

export default function Dashboard({ user }) {

    const [data, setData] = useState(null);

    const [report, setReport] = useState('overdue');
    const [search, setSearch] = useState('');

    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');

    const [aircraftType, setAircraftType] = useState('');
    const [minPayload, setMinPayload] = useState('');
    const [minRange, setMinRange] = useState('');

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    const canRead = user.role !== 'writer';


    const loadData = useCallback(async () => {

        if (!canRead) return;

        setLoading(true);

        try {

            const result = await api('/dashboard');

            setData(result);
            setError('');

        } catch (error) {

            setError(error.message);

        } finally {

            setLoading(false);

        }

    }, [canRead]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    function changeReport(event) {

        setReport(event.target.value);

        setSearch('');
        setDateFrom('');
        setDateTo('');
        setAircraftType('');
        setMinPayload('');
        setMinRange('');
    }

    if (!canRead) {

        return (
            <div className="panel">
                Перегляд статистики недоступний
            </div>
        );
    }

    if (!data) {

        return (

            <div className="panel">

                {error ? (

                    <>

                        <p className="error">{error}</p>

                        <button onClick={loadData}>
                            Повторити
                        </button>

                    </>

                ) : (

                    <p>Завантаження статистики...</p>

                )}

            </div>

        );
    }

    let rows = [];
    let columns = [];

    switch (report) {

        case 'overdue':

            rows = data.overdueCargo;
            columns = overdueColumns;

            break;

        case 'planned':

            rows = data.flightReport.filter(f =>
                f.Status === 'PLANNED'
            );

            columns = flightColumns;

            break;

        case 'completed':

            rows = data.completedRequestReport;
            columns = requestColumns;

            break;

        case 'flights':

            rows = data.flightReport;
            columns = flightColumns;

            break;

        case 'aircraft':

            rows = data.aircraftReport;
            columns = aircraftColumns;

            break;

        case 'available':

            rows = data.aircraftReport.filter(a =>
                a.Status === 'FREE'
            );

            columns = aircraftColumns;

            break;

        default:
            break;
    }


    const hasDateFilter = [
        'planned',
        'flights',
        'completed'
    ].includes(report);

    if (hasDateFilter) {

        rows = rows.filter(row => {

            const date = String(
                report === 'completed'
                    ? row.CreatedAt
                    : row.ScheduledDeparture
            ).slice(0, 10);

            return (

                (!dateFrom || date >= dateFrom) &&

                (!dateTo || date <= dateTo)

            );

        });
    }


    const types = new Map();

    for (const plane of data.aircraftReport) {

        types.set(
            String(plane.TypeId),
            plane.AircraftType
        );

        if (plane.ParentTypeId != null) {

            types.set(
                String(plane.ParentTypeId),
                plane.AircraftGroup
            );
        }
    }


    if (report === 'available' ||
        report === 'aircraft') {

        rows = rows.filter(a => {

            const matchesType =
                !aircraftType ||

                String(a.TypeId) === aircraftType ||

                String(a.ParentTypeId) === aircraftType;

            const matchesPayload =
                !minPayload ||

                Number(a.PayloadTonnes) >=
                Number(minPayload);

            const matchesRange =
                !minRange ||

                Number(a.FlightRangeKm) >=
                Number(minRange);

            return (
                matchesType &&
                matchesPayload &&
                matchesRange
            );

        });
    }

    rows = rows.filter(row =>

        columns.some(([key]) =>

            String(cellValue(row, key))
                .toLowerCase()
                .includes(
                    search.trim().toLowerCase()
                )

        )

    );


    function exportCsv() {

        const header = columns.map(
            ([, title]) => csvValue(title)
        ).join(';');

        const lines = rows.map(row =>

            columns.map(([key]) =>

                csvValue(cellValue(row, key))

            ).join(';')

        );

        const content =
            '\uFEFF' +
            [header, ...lines].join('\r\n');

        const blob = new Blob(
            [content],
            { type: 'text/csv;charset=utf-8;' }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');

        link.href = url;

        link.download =
            'AirCarrier_' +
            report +
            '_' +
            new Date().toISOString().slice(0, 10) +
            '.csv';

        document.body.appendChild(link);

        link.click();
        link.remove();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);
    }

    return (

        <div className="dashboard-page">

            {/* Заголовок */}

            <div className="dashboard-hero">

                <div>

                    <small>
                        AIRCARRIER · OPERATIONS CENTER
                    </small>

                    <h1>Огляд авіаперевезень</h1>

                    <p>
                        Оперативна статистика підприємства
                        та аналітичні звіти
                    </p>

                </div>

                <div className="dashboard-hero-actions">

                    <Link to="/map">
                        ✈ Карта авіаперевезень
                    </Link>

                    <button
                        onClick={loadData}
                        disabled={loading}
                    >

                        {loading
                            ? 'Оновлення...'
                            : 'Оновити дані'}

                    </button>

                </div>

            </div>

            {error && (
                <p className="error">{error}</p>
            )}

            {/* Основные показатели */}

            <div className="dashboard-stats">

                <StatCard
                    title="Літальних апаратів"
                    value={data.aircraft}
                    icon="✈"
                />

                <StatCard
                    title="Вільних літаків"
                    value={data.freeAircraft}
                    icon="✓"
                />

                <StatCard
                    title="Активних рейсів"
                    value={data.activeFlights}
                    icon="↗"
                />

                <StatCard
                    title="Доставлено вантажів"
                    value={data.deliveredCargo}
                    icon="▣"
                />

                <StatCard
                    title="Прострочено вантажів"
                    value={data.overdueCount}
                    icon="!"
                    danger={Number(data.overdueCount) > 0}
                />

                <StatCard
                    title="Виконано заявок"
                    value={data.completedRequests}
                    icon="☑"
                />

                <StatCard
                    title="Замовників"
                    value={data.customers}
                    icon="♙"
                />

                <StatCard
                    title="Аеропортів"
                    value={data.airports}
                    icon="◎"
                />

            </div>

            {/* Просроченные грузы */}

            {Number(data.overdueCount) > 0 && (

                <div className="dashboard-alert">

                    <div>

                        <strong>
                            Увага: прострочені вантажі
                        </strong>

                        <p>
                            Вантажів із порушеним
                            терміном доставки: {data.overdueCount}.
                        </p>

                    </div>

                    <button onClick={() => {

                        changeReport({
                            target: { value: 'overdue' }
                        });

                        document.getElementById(
                            'dashboard-reports'
                        )?.scrollIntoView({
                            behavior: 'smooth'
                        });

                    }}>

                        Переглянути

                    </button>

                </div>

            )}

            {/* Диаграммы */}

            <div className="dashboard-charts">

                <StatusChart
                    title="Стан рейсів"
                    records={data.flightStatuses}
                />

                <StatusChart
                    title="Стан заявок"
                    records={data.requestStatuses}
                />

                <StatusChart
                    title="Стан авіапарку"
                    records={data.aircraftStatuses}
                />

            </div>

            {/* Финансовая и операционная статистика */}

            <h2 className="dashboard-section-title">
                Показники перевезень
            </h2>

            <div className="dashboard-stats">

                <StatCard
                    title="Розрахункова вартість виконаних рейсів"
                    value={
                        number(data.finance.CompletedCost) +
                        ' г. о.'
                    }
                    icon="₴"
                />

                <StatCard
                    title="Розрахункова вартість запланованих рейсів"
                    value={
                        number(data.finance.PlannedCost) +
                        ' г. о.'
                    }
                    icon="≋"
                />

                <StatCard
                    title="Маса за виконаними етапами"
                    value={
                        number(
                            data.finance.TransportedWeight,
                            3
                        ) + ' т'
                    }
                    icon="▣"
                />

                <StatCard
                    title="Загальна відстань виконаних рейсів"
                    value={
                        number(
                            data.finance.CompletedDistance
                        ) + ' км'
                    }
                    icon="↔"
                />

                <StatCard
                    title="Завантаження виконаних рейсів за масою"
                    value={
                        number(data.finance.FleetLoad) + '%'
                    }
                    icon="%"
                />

            </div>

            <p className="muted dashboard-note">

                Вартість визначається за тарифом за тонно-кілометр.
                Маса вантажу враховується окремо для кожного
                виконаного етапу перевезення.

            </p>

            {/* Отчётность */}

            <section
                className="dashboard-report"
                id="dashboard-reports"
            >

                <div className="dashboard-report-heading">

                    <div>

                        <h2>Звіти та аналітика</h2>

                        <p className="muted">
                            Формування звітів за даними MySQL
                        </p>

                    </div>

                    <button
                        onClick={exportCsv}
                        disabled={!rows.length}
                    >

                        ↓ Експорт CSV

                    </button>

                </div>

                <div className="dashboard-filters">

                    <label>

                        Тип звіту

                        <select
                            value={report}
                            onChange={changeReport}
                        >

                            {Object.entries(reportNames).map(
                                ([value, label]) => (

                                    <option
                                        key={value}
                                        value={value}
                                    >
                                        {label}
                                    </option>

                                )
                            )}

                        </select>

                    </label>

                    <label>

                        Пошук

                        <input
                            value={search}
                            onChange={e =>
                                setSearch(e.target.value)
                            }
                            placeholder="Пошук у звіті..."
                        />

                    </label>

                    {hasDateFilter && (

                        <>

                            <label>

                                Дата з

                                <input
                                    type="date"
                                    value={dateFrom}
                                    max={dateTo || undefined}
                                    onChange={e =>
                                        setDateFrom(e.target.value)
                                    }
                                />

                            </label>

                            <label>

                                Дата до

                                <input
                                    type="date"
                                    value={dateTo}
                                    min={dateFrom || undefined}
                                    onChange={e =>
                                        setDateTo(e.target.value)
                                    }
                                />

                            </label>

                        </>

                    )}

                    {(report === 'available' ||
                        report === 'aircraft') && (

                        <>

                            <label>

                                Тип або категорія ЛА

                                <select
                                    value={aircraftType}
                                    onChange={e =>
                                        setAircraftType(e.target.value)
                                    }
                                >

                                    <option value="">
                                        Усі типи
                                    </option>

                                    {Array.from(types.entries()).map(
                                        ([id, name]) => (

                                            <option key={id} value={id}>
                                                {name}
                                            </option>

                                        )
                                    )}

                                </select>

                            </label>

                            <label>

                                Мін. вантажопідйомність, т

                                <input
                                    type="number"
                                    min="0"
                                    step="0.1"
                                    value={minPayload}
                                    onChange={e =>
                                        setMinPayload(e.target.value)
                                    }
                                />

                            </label>

                            <label>

                                Мін. дальність, км

                                <input
                                    type="number"
                                    min="0"
                                    value={minRange}
                                    onChange={e =>
                                        setMinRange(e.target.value)
                                    }
                                />

                            </label>

                        </>

                    )}

                </div>

                {report === 'completed' && (

                    <p className="muted dashboard-note">

                        Період фільтрується за датою
                        створення заявки.

                    </p>

                )}

                {report === 'available' && (

                    <p className="muted dashboard-note">

                        Пошук виконується серед літальних
                        апаратів зі статусом «Вільний».
                        Доступність на конкретну дату
                        перевіряється під час планування рейсу.

                    </p>

                )}

                <div className="dashboard-report-info">

                    <strong>{reportNames[report]}</strong>

                    <span>Записів: {rows.length}</span>

                </div>

                <div className="dashboard-table-wrapper">

                    <table>

                        <thead>

                            <tr>

                                {columns.map(([key, title]) => (

                                    <th key={key}>
                                        {title}
                                    </th>

                                ))}

                            </tr>

                        </thead>

                        <tbody>

                            {rows.map(record => (

                                <tr key={record.Id}>

                                    {columns.map(([key]) => (

                                        <td key={key}>

                                            {key === 'Status' ? (

                                                <span
                                                    className="dashboard-table-status"
                                                    style={{

                                                        color:
                                                            colors[record.Status] ||
                                                            '#52677b'

                                                    }}
                                                >

                                                    {cellValue(record, key)}

                                                </span>

                                            ) : key === 'OverdueMinutes' ? (

                                                <strong className="dashboard-overdue">

                                                    {cellValue(record, key)}

                                                </strong>

                                            ) : (

                                                cellValue(record, key)

                                            )}

                                        </td>

                                    ))}

                                </tr>

                            ))}

                        </tbody>

                    </table>

                    {!rows.length && (

                        <p className="empty">
                            Записи за обраними параметрами
                            відсутні
                        </p>

                    )}

                </div>

            </section>

            <p className="dashboard-updated">

                Останнє оновлення: {

                    new Date(data.updatedAt)
                        .toISOString()
                        .slice(0, 19)
                        .replace('T', ' ')

                } UTC

            </p>

        </div>

    );
}