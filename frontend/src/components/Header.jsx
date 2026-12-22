export default function Header({ user, onLogout }) {
    const roles = {
        admin: 'Адміністратор',
        reader: 'Читач',
        writer: 'Внесення даних',
        operator: 'Оператор'
    };

    return (
        <header className="header">
            <span>AirCarrier Management System</span>

            <div className="user-info">
                <div>
                    <strong>{user.username}</strong>
                    <small>{roles[user.role]}</small>
                </div>

                <button onClick={onLogout}>
                    Вийти
                </button>
            </div>
        </header>
    );
}