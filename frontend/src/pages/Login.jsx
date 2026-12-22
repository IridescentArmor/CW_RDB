import { useState } from 'react';
import { api } from '../api';

export default function Login({ onLogin }) {
    const [username, setUsername] = useState('air_admin');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    async function handleLogin(event) {
        event.preventDefault();
        setError('');

        try {
            const user = await api('/login', 'POST', {
                username,
                password
            });

            onLogin(user);
        } catch (error) {
            setError(error.message);
        }
    }

    return (
        <div className="login-page">
            <div className="login-info">
                <h1>AirCarrier</h1>
                <h2>Система управління авіакомпанією</h2>
                <span>courseworkDB</span>
            </div>

            <div className="login-content">
                <form className="login-form" onSubmit={handleLogin}>
                    <h2>Вхід до системи</h2>
                    <p>Введіть облікові дані користувача</p>

                    <label>Користувач</label>

                    <select
                        value={username}
                        onChange={e => setUsername(e.target.value)}
                    >
                        <option value="air_admin">
                            Адміністратор
                        </option>
                        <option value="air_reader">
                            Читач
                        </option>
                        <option value="air_writer">
                            Користувач з правом внесення
                        </option>
                        <option value="air_operator">
                            Оператор
                        </option>
                    </select>

                    <label>Пароль</label>

                    <input
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        required
                    />

                    {error && <p className="error">{error}</p>}

                    <button type="submit">
                        Увійти
                    </button>
                </form>
            </div>
        </div>
    );
}