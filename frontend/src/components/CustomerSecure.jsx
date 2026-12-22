import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';

const statuses = {
    EMPTY: 'Дані відсутні',
    LEGACY: 'Запис зі старим ключем',
    ENCRYPTED: 'Дані зашифровані'
};

export default function CustomerSecure() {

    const [customers, setCustomers] = useState([]);
    const [customerId, setCustomerId] = useState('');

    const [note, setNote] = useState('');
    const [decrypted, setDecrypted] = useState(null);

    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);


    const loadCustomers = useCallback(async () => {

        try {

            const result = await api('/customer-secure');

            setCustomers(result);

        } catch (error) {

            setError(error.message);

        }

    }, []);

    useEffect(() => {
        loadCustomers();
    }, [loadCustomers]);

    const selected = customers.find(c =>
        String(c.Id) === customerId
    );

    function changeCustomer(event) {

        setCustomerId(event.target.value);

        setNote('');
        setDecrypted(null);
        setError('');
        setMessage('');
    }


    async function encrypt() {

        if (!selected || !note.trim()) return;

        if (
            selected.SecureStatus !== 'EMPTY' &&
            !confirm('Замінити існуючі конфіденційні дані?')
        ) {
            return;
        }

        setBusy(true);
        setError('');
        setMessage('');
        setDecrypted(null);

        try {

            const result = await api(
                '/customer-secure/' + customerId + '/encrypt',
                'POST',
                {
                    note,
                    replace: selected.SecureStatus !== 'EMPTY'
                }
            );

            setMessage(result.message);
            setNote('');

            await loadCustomers();

        } catch (error) {

            setError(error.message);

        } finally {

            setBusy(false);

        }
    }


    async function decrypt() {

        setBusy(true);
        setError('');
        setMessage('');
        setDecrypted(null);

        try {

            const result = await api(
                '/customer-secure/' + customerId + '/decrypt',
                'POST'
            );

            setDecrypted(result.note);

        } catch (error) {

            setError(error.message);

        } finally {

            setBusy(false);

        }
    }


    async function remove() {

        if (!confirm('Видалити конфіденційні дані замовника?')) {
            return;
        }

        setBusy(true);
        setError('');
        setMessage('');
        setDecrypted(null);

        try {

            const result = await api(
                '/customer-secure/' + customerId,
                'DELETE'
            );

            setMessage(result.message);
            setNote('');

            await loadCustomers();

        } catch (error) {

            setError(error.message);

        } finally {

            setBusy(false);

        }
    }


    useEffect(() => {

        if (decrypted === null) return;

        const timer = setTimeout(() => {
            setDecrypted(null);
        }, 60000);

        return () => clearTimeout(timer);

    }, [decrypted]);

    return (

        <section className="panel secure-panel">

            <div className="secure-heading">

                <div>

                    <h2>Конфіденційні дані замовників</h2>

                    <p className="muted">
                        Шифрування та розшифрування інформації
                    </p>

                </div>

                <span className="secure-algorithm">
                    AES-256-CBC
                </span>

            </div>

            {error && (
                <p className="error">{error}</p>
            )}

            {message && (
                <p className="success-message">{message}</p>
            )}

            <label>

                Замовник

                <select
                    value={customerId}
                    onChange={changeCustomer}
                    disabled={busy}
                >

                    <option value="">
                        Оберіть замовника
                    </option>

                    {customers.map(c => (

                        <option key={c.Id} value={c.Id}>

                            {c.Name} — {statuses[c.SecureStatus]}

                        </option>

                    ))}

                </select>

            </label>

            {selected && (

                <>

                    <div className={
                        'secure-state ' + selected.SecureStatus
                    }>

                        <span>

                            {selected.SecureStatus === 'ENCRYPTED'
                                ? '🔒'
                                : 'ⓘ'}

                        </span>

                        <strong>

                            {statuses[selected.SecureStatus]}

                        </strong>

                    </div>

                    {selected.SecureStatus === 'LEGACY' && (

                        <p className="map-warning">

                            Інформацію створено під час
                            лабораторної роботи зі старим ключем.
                            Її можна замінити новим записом.

                        </p>

                    )}

                    <label>

                        Нова конфіденційна інформація

                        <textarea
                            value={note}
                            onChange={e =>
                                setNote(e.target.value)
                            }
                            rows={5}
                            maxLength={200}
                            disabled={busy}
                            autoComplete="off"
                            placeholder="Введіть конфіденційні дані..."
                        />

                    </label>

                    <p className="secure-counter">
                        {note.length} / 200
                    </p>

                    <div className="form-actions">

                        <button
                            onClick={encrypt}
                            disabled={busy || !note.trim()}
                        >
                            Зашифрувати та зберегти
                        </button>

                        <button
                            className="secondary-button"
                            onClick={decrypt}
                            disabled={
                                busy ||
                                selected.SecureStatus !== 'ENCRYPTED'
                            }
                        >
                            Розшифрувати
                        </button>

                        <button
                            className="delete-button"
                            onClick={remove}
                            disabled={
                                busy ||
                                selected.SecureStatus === 'EMPTY'
                            }
                        >
                            Видалити
                        </button>

                    </div>

                    {decrypted !== null && (

                        <div className="secure-result">

                            <div className="secure-heading">

                                <strong>

                                    Розшифрована інформація

                                </strong>

                                <button
                                    className="secondary-button"
                                    onClick={() =>
                                        setDecrypted(null)
                                    }
                                >
                                    Приховати
                                </button>

                            </div>

                            <p>{decrypted}</p>

                            <small>

                                Інформація автоматично
                                приховається через 60 секунд.

                            </small>

                        </div>

                    )}

                </>

            )}

            <p className="muted secure-description">

                Дані зберігаються у двійковому зашифрованому
                вигляді. Ключ шифрування зберігається
                окремо від бази даних.

            </p>

        </section>

    );
}