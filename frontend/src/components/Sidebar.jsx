import { NavLink } from 'react-router-dom';

export default function Sidebar({ user }) {

    const canRead = user.role !== 'writer';

    return (
        <aside className="sidebar">

            <div className="sidebar-brand">

                <h2>✈ AirCarrier</h2>

                <p>Система авіаперевезень</p>

            </div>

            <nav className="sidebar-nav">

                <div className="sidebar-section">
                    Основне
                </div>

                {canRead && (
                    <NavLink to="/" end>
                        Головна
                    </NavLink>
                )}

                {canRead && (
                    <NavLink to="/map">
                        Карта авіаперевезень
                    </NavLink>
                )}

                {canRead && (
                    <NavLink to="/flights">
                        Рейси
                    </NavLink>
                )}

                <NavLink to="/transport-requests">
                    Заявки на перевезення
                </NavLink>

                <NavLink to="/cargo">
                    Вантажі
                </NavLink>

                {canRead && (
                    <NavLink to="/cargo-routes">
                        Маршрути вантажів
                    </NavLink>
                )}

                <div className="sidebar-section">
                    Авіапарк
                </div>

                <NavLink to="/aircraft">
                    Літальні апарати
                </NavLink>

                <NavLink to="/aircraft-types">
                    Типи літальних апаратів
                </NavLink>

                <NavLink to="/maintenance">
                    Технічне обслуговування
                </NavLink>

                <div className="sidebar-section">
                    Персонал
                </div>

                <NavLink to="/crews">
                    Екіпажі
                </NavLink>

                <NavLink to="/crew-members">
                    Члени екіпажів
                </NavLink>

                <div className="sidebar-section">
                    Довідники
                </div>

                <NavLink to="/customers">
                    Замовники
                </NavLink>

                <NavLink to="/airports">
                    Аеропорти
                </NavLink>

                <NavLink to="/cargo-categories">
                    Категорії вантажів
                </NavLink>

                <div className="sidebar-section">
                    Система
                </div>

                {canRead && (

                    <NavLink to="/flight-log">
                        Журнал рейсів
                    </NavLink>

                )}

                <NavLink to="/security">
                    Безпека
                </NavLink>

            </nav>

        </aside>
    );
}