import { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import { api } from './api';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Security from './pages/Security';

import Sidebar from './components/Sidebar';
import Header from './components/Header';
import TransportWorkspace from './components/FlightCargoPanel';

import Customers from './pages/Customers';
import Airports from './pages/Airports';

import Crews from './pages/Crews';
import CrewMembers from './pages/CrewMembers';

import Flights from './pages/Flights';
import FlightLog from './pages/FlightLog';
import FlightMap from './pages/FlightMap';

import Aircraft from './pages/Aircraft';
import AircraftTypes from './pages/AircraftTypes';
import Maintenance from './pages/Maintenance';

import CargoCategories from './pages/CargoCategories';
import TransportRequests from './pages/TransportRequests';
import Cargo from './pages/Cargo';
import CargoRoutes from './pages/CargoRoutes';

export default function App() {

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {

        api('/me')
            .then(data => {

                const currentUser = data?.user?.role
                    ? data.user
                    : data;

                if (currentUser?.role) {
                    setUser(currentUser);
                } else {
                    setUser(null);
                }

            })
            .catch(() => {
                setUser(null);
            })
            .finally(() => {
                setLoading(false);
            });

    }, []);

    async function handleLogin(data) {

        const currentUser = data?.user?.role
            ? data.user
            : data;

        if (currentUser?.role) {

            setUser(currentUser);

        } else {

            try {

                const result = await api('/me');

                const loggedUser = result?.user?.role
                    ? result.user
                    : result;

                setUser(
                    loggedUser?.role ? loggedUser : null
                );

            } catch (error) {
                setUser(null);
            }
        }
    }

    async function logout() {

        try {

            await api('/logout', 'POST');
            setUser(null);

        } catch (error) {
            alert(error.message);
        }
    }

    if (loading) {

        return (
            <div className="loading">
                Завантаження...
            </div>
        );
    }

    if (!user) {

        return (
            <Login onLogin={handleLogin} />
        );
    }

    const canRead = user.role !== 'writer';

    return (

        <div className="layout">

            <Sidebar user={user} />

            <div className="main">

                <Header
                    user={user}
                    onLogout={logout}
                    logout={logout}
                />

                <main className="content">

                    <Routes>

                        <Route
                            path="/"
                            element={
                                canRead
                                    ? <Dashboard user={user} />
                                    : <Navigate to="/customers" replace />
                            }
                        />

                        <Route
                            path="/map"
                            element={
                                canRead
                                    ? <FlightMap user={user} />
                                    : <Navigate to="/customers" replace />
                            }
                        />

                        <Route
                            path="/customers"
                            element={<Customers user={user} />}
                        />

                        <Route
                            path="/airports"
                            element={<Airports user={user} />}
                        />

                        <Route
                            path="/crews"
                            element={<Crews user={user} />}
                        />

                        <Route
                            path="/crew-members"
                            element={<CrewMembers user={user} />}
                        />

                        <Route
                            path="/flights"
                            element={
                                canRead

                                    ? <TransportWorkspace
                                        key="flight"
                                        Page={Flights}
                                        mode="flight"
                                        user={user}
                                    />

                                    : <Navigate
                                        to="/customers"
                                        replace
                                    />
                            }
                        />

                        <Route
                            path="/flight-log"
                            element={
                                canRead
                                    ? <FlightLog user={user} />
                                    : <Navigate to="/customers" replace />
                            }
                        />

                        <Route
                            path="/aircraft"
                            element={<Aircraft user={user} />}
                        />

                        <Route
                            path="/aircraft-types"
                            element={<AircraftTypes user={user} />}
                        />

                        <Route
                            path="/maintenance"
                            element={<Maintenance user={user} />}
                        />

                        <Route
                            path="/transport-requests"
                            element={
                                <TransportWorkspace
                                    key="request"
                                    Page={TransportRequests}
                                    mode="request"
                                    user={user}
                                />
                            }
                        />

                        <Route
                            path="/cargo"
                            element={
                                <TransportWorkspace
                                    key="cargo"
                                    Page={Cargo}
                                    mode="cargo"
                                    user={user}
                                />
                            }
                        />

                        <Route
                            path="/cargo-categories"
                            element={<CargoCategories user={user} />}
                        />

                        <Route
                            path="/cargo-routes"
                            element={
                                canRead
                                    ? <CargoRoutes user={user} />
                                    : <Navigate to="/cargo" replace />
                            }
                        />

                        <Route
                            path="/security"
                            element={
                                <Security
                                    user={user}
                                    onChanged={() => setUser(null)}
                                />
                            }
                        />

                        <Route
                            path="*"
                            element={<Navigate to="/" replace />}
                        />

                    </Routes>

                </main>

            </div>

        </div>

    );
}