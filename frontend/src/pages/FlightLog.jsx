import { useEffect, useState } from 'react';
import { api } from '../api';

const statuses = {
    PLANNED: 'Заплановано',
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження',
    COMPLETED: 'Завершено',
    CANCELLED: 'Скасовано'
};

export default function FlightLog() {
    const [records, setRecords] = useState([]);
    const [search, setSearch] = useState('');
    const [error, setError] = useState('');

    async function loadLog() {
        setError('');

        try {
            const result = await api('/flight-log');
            setRecords(result);
        } catch (error) {
            setError(error.message);
        }
    }

    useEffect(() => {
        loadLog();
    }, []);

    const filteredRecords = records.filter(record =>
        record.FlightNumber.toLowerCase()
            .includes(search.toLowerCase()) ||
        record.ChangedBy.toLowerCase()
            .includes(search.toLowerCase())
    );

    return (
        <div>
            <div className="page-heading">
                <div>
                    <h1>Журнал рейсів</h1>
                    <p className="muted">
                        Історія зміни статусів рейсів
                    </p>
                </div>

                <button onClick={loadLog}>
                    Оновити
                </button>
            </div>

            {error && <p className="error">{error}</p>}

            <div className="panel">
                <div className="table-toolbar">
                    <p>Записів: {filteredRecords.length}</p>

                    <input
                        placeholder="Рейс або користувач..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>

                <div className="table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Номер рейсу</th>
                                <th>Попередній статус</th>
                                <th>Новий статус</th>
                                <th>Дата та час (UTC)</th>
                                <th>Користувач</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredRecords.map(record => (
                                <tr key={record.Id}>
                                    <td>{record.Id}</td>

                                    <td>
                                        <strong>
                                            {record.FlightNumber}
                                        </strong>
                                    </td>

                                    <td>
                                        <span className={
                                            'flight-status ' +
                                            record.OldStatus
                                        }>
                                            {statuses[record.OldStatus]}
                                        </span>
                                    </td>

                                    <td>
                                        <span className={
                                            'flight-status ' +
                                            record.NewStatus
                                        }>
                                            {statuses[record.NewStatus]}
                                        </span>
                                    </td>

                                    <td>{record.ChangedAt}</td>

                                    <td>{record.ChangedBy}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {filteredRecords.length === 0 && !error && (
                        <p className="empty">
                            Записи відсутні
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}