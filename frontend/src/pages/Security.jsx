import { useState } from 'react';
import { api } from '../api';
import CustomerSecure from '../components/CustomerSecure';

const roleNames = {
    admin: 'Адміністратор',
    reader: 'Тільки читання',
    writer: 'Тільки додавання',
    operator: 'Оператор'
};

export default function Security({ user, onChanged }) {

    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    const [showPasswords, setShowPasswords] = useState(false);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    const username =
        user.username || user.user || '—';

    const canManageSecure =
        user.role === 'admin' ||
        user.role === 'operator';

    async function changePassword(event) {

        event.preventDefault();

        setError('');

        if (newPassword.length < 12) {

            setError(
                'Новий пароль повинен містити щонайменше 12 символів'
            );

            return;
        }

        if (newPassword !== confirmPassword) {

            setError('Нові паролі не збігаються');

            return;
        }

        if (currentPassword === newPassword) {

            setError(
                'Новий пароль повинен відрізнятися від поточного'
            );

            return;
        }

        setSaving(true);

        try {

            const result = await api('/password', 'POST', {

                currentPassword,
                newPassword,
                confirmPassword

            });

            clearForm();

            alert(result.message);

            onChanged();

        } catch (error) {

            setError(error.message);

        } finally {

            setSaving(false);

        }
    }

    function clearForm() {

        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setError('');
    }

    const inputType =
        showPasswords ? 'text' : 'password';

    return (

        <div>

            <div className="page-heading">

                <div>

                    <h1>Безпека</h1>

                    <p className="muted">

                        Управління обліковим записом
                        та захист інформації

                    </p>

                </div>

            </div>

            <div
                className="panel"
                style={{
                    maxWidth: 700,
                    marginBottom: 20
                }}
            >

                <h2>Обліковий запис MySQL</h2>

                <div className="request-details">

                    <div>

                        <span>Ім'я користувача</span>
                        <strong>{username}</strong>

                    </div>

                    <div>

                        <span>Роль</span>
                        <strong>{roleNames[user.role]}</strong>

                    </div>

                    <div>

                        <span>Тип авторизації</span>
                        <strong>MySQL</strong>

                    </div>

                </div>

            </div>

            <div
                className="panel crud-form"
                style={{
                    maxWidth: 700,
                    marginBottom: 20
                }}
            >

                <h2>Зміна пароля</h2>

                <p className="muted">

                    Після зміни пароля необхідно
                    повторно увійти до системи.

                </p>

                {error && (
                    <p className="error">{error}</p>
                )}

                <form onSubmit={changePassword}>

                    <div className="security-fields">

                        <label>

                            Поточний пароль

                            <input
                                type={inputType}
                                value={currentPassword}
                                onChange={e =>
                                    setCurrentPassword(e.target.value)
                                }
                                autoComplete="current-password"
                                disabled={saving}
                                required
                            />

                        </label>

                        <label>

                            Новий пароль

                            <input
                                type={inputType}
                                value={newPassword}
                                onChange={e =>
                                    setNewPassword(e.target.value)
                                }
                                autoComplete="new-password"
                                minLength={12}
                                maxLength={128}
                                disabled={saving}
                                required
                            />

                        </label>

                        <label>

                            Підтвердження нового пароля

                            <input
                                type={inputType}
                                value={confirmPassword}
                                onChange={e =>
                                    setConfirmPassword(e.target.value)
                                }
                                autoComplete="new-password"
                                minLength={12}
                                maxLength={128}
                                disabled={saving}
                                required
                            />

                        </label>

                    </div>

                    <label className="security-checkbox">

                        <input
                            type="checkbox"
                            checked={showPasswords}
                            onChange={e =>
                                setShowPasswords(e.target.checked)
                            }
                        />

                        Показати паролі

                    </label>

                    <div className="security-requirements">

                        <strong>Вимоги до пароля</strong>

                        <p style={{
                            color: newPassword.length >= 12
                                ? '#299460'
                                : '#758596'
                        }}>

                            {newPassword.length >= 12 ? '✓' : '○'}

                            {' '}Щонайменше 12 символів

                        </p>

                        <p style={{
                            color:
                                newPassword &&
                                newPassword !== currentPassword
                                    ? '#299460'
                                    : '#758596'
                        }}>

                            {
                                newPassword &&
                                newPassword !== currentPassword
                                    ? '✓'
                                    : '○'
                            }

                            {' '}Відрізняється від поточного пароля

                        </p>

                        <p style={{
                            color:
                                newPassword &&
                                newPassword === confirmPassword
                                    ? '#299460'
                                    : '#758596'
                        }}>

                            {
                                newPassword &&
                                newPassword === confirmPassword
                                    ? '✓'
                                    : '○'
                            }

                            {' '}Паролі збігаються

                        </p>

                    </div>

                    <div className="form-actions">

                        <button
                            type="submit"
                            disabled={
                                saving ||
                                !currentPassword ||
                                newPassword.length < 12 ||
                                newPassword !== confirmPassword ||
                                newPassword === currentPassword
                            }
                        >

                            {saving
                                ? 'Збереження...'
                                : 'Змінити пароль'}

                        </button>

                        <button
                            type="button"
                            className="secondary-button"
                            onClick={clearForm}
                            disabled={saving}
                        >
                            Очистити
                        </button>

                    </div>

                </form>

            </div>

            {canManageSecure && <CustomerSecure />}

        </div>

    );
}