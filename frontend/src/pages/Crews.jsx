import { useState } from 'react';
import { Link } from 'react-router-dom';
import CrudPage from '../components/CrudPage';

const flightStatuses = {
    LOADING: 'Завантаження',
    IN_FLIGHT: 'У польоті',
    UNLOADING: 'Розвантаження'
};

export default function Crews({ user }) {

    const [crews, setCrews] = useState([]);

    const canRead = user.role !== 'writer';

    const canEdit =
        user.role === 'admin' ||
        user.role === 'operator';

    const fields = [
        {
            name: 'Name',
            label: 'Назва екіпажу',
            maxLength: 80
        }
    ];

    return (
        <div>

            {canRead && (

                <div>

                    <h2>Склад екіпажів</h2>

                    <div className="request-stats">

                        <div className="request-stat">
                            <span>Усього екіпажів</span>
                            <strong>{crews.length}</strong>
                        </div>

                        <div className="request-stat">
                            <span>Вільні та укомплектовані</span>

                            <strong>
                                {crews.filter(c =>
                                    !c.ActiveFlight &&
                                    c.MemberCount >= 2
                                ).length}
                            </strong>
                        </div>

                        <div className="request-stat">
                            <span>Виконують рейси</span>

                            <strong>
                                {crews.filter(c =>
                                    c.ActiveFlight
                                ).length}
                            </strong>
                        </div>

                        <div className="request-stat">
                            <span>Не укомплектовані</span>

                            <strong>
                                {crews.filter(c =>
                                    c.MemberCount < 2
                                ).length}
                            </strong>
                        </div>

                    </div>

                    <div className="crew-grid">

                        {crews.map(crew => (

                            <article
                                className="crew-card"
                                key={crew.Id}
                            >

                                <div className="request-heading">

                                    <h2>{crew.Name}</h2>

                                    <span className={
                                        'request-status ' +

                                        (
                                            crew.ActiveFlight
                                                ? 'IN_PROGRESS'
                                                : crew.MemberCount < 2
                                                    ? 'CANCELLED'
                                                    : 'COMPLETED'
                                        )
                                    }>

                                        {crew.ActiveFlight
                                            ? flightStatuses[
                                                crew.ActiveFlightStatus
                                            ]
                                            : crew.MemberCount < 2
                                                ? 'Не укомплектований'
                                                : 'Вільний'}

                                    </span>

                                </div>

                                {crew.ActiveFlight && (
                                    <p>
                                        Поточний рейс: {' '}
                                        <strong>
                                            {crew.ActiveFlight}
                                        </strong>
                                    </p>
                                )}

                                <p className="muted">
                                    Членів екіпажу: {crew.MemberCount}
                                </p>

                                <div className="crew-member-list">

                                    {crew.Members.map(member => (

                                        <div
                                            className="crew-member"
                                            key={member.Id}
                                        >

                                            <div className="crew-avatar">
                                                {member.FullName.charAt(0)}
                                            </div>

                                            <div>

                                                <strong>
                                                    {member.FullName}
                                                </strong>

                                                <span>
                                                    {member.Position}
                                                </span>

                                                <small>
                                                    {member.Qualification}
                                                </small>

                                            </div>

                                        </div>

                                    ))}

                                    {crew.Members.length === 0 && (
                                        <p className="muted">
                                            Екіпаж не має співробітників
                                        </p>
                                    )}

                                </div>

                                <div className="request-actions">

                                    <Link
                                        className="request-link"
                                        to="/crew-members"
                                    >
                                        {canEdit && !crew.ActiveFlight
                                            ? 'Управління складом'
                                            : 'Переглянути співробітників'}
                                    </Link>

                                </div>

                            </article>

                        ))}

                    </div>

                </div>

            )}

            <CrudPage
                title="Екіпажі"
                endpoint="/crews"
                fields={fields}
                user={user}
                onRecordsLoaded={setCrews}
            />

        </div>
    );
}