
import React, { useEffect, useMemo, useState } from 'react';
import {
    Plane, MapPin, Users, Wallet, Sparkles, MessageCircle,
    Plus, LogOut, Lock, Send, CalendarDays, Compass,
    CheckCircle2
} from 'lucide-react';

import './style.css';

const API = 'http://localhost:8084';

const req = async (path, token, options = {}) => {
    const r = await fetch(API + path, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(options.headers || {})
        }
    });

    const data = await r.json().catch(() => ({}));

    if (!r.ok) {
        throw new Error(data.error || 'Request failed');
    }

    return data;
};

export default function App() {

    const [token, setToken] = useState(
        localStorage.getItem('trip_token') || ''
    );

    const [user, setUser] = useState(
        JSON.parse(localStorage.getItem('trip_user') || 'null')
    );

    const [authMode, setAuthMode] = useState('login');

    const [authForm, setAuthForm] = useState({
        name: '',
        email: '',
        password: ''
    });

    const [error, setError] = useState('');
    const [trips, setTrips] = useState([]);
    const [trip, setTrip] = useState(null);
    const [items, setItems] = useState([]);
    const [venues, setVenues] = useState([]);
    const [chat, setChat] = useState([]);

    const [tab, setTab] = useState('board');
    const [message, setMessage] = useState('');
    const [question, setQuestion] = useState('');
    const [answer, setAnswer] = useState(null);

    const [budget, setBudget] = useState(25);
    const [diet, setDiet] = useState('vegetarian');

    const [newTrip, setNewTrip] = useState({
        destination: 'Lisbon, Portugal',
        startDate: '2027-01-15',
        endDate: '2027-01-19',
        totalBudget: 1200,
        maxParticipants: 8
    });

    const [showCreate, setShowCreate] = useState(false);

    // Join trip states
    const [showJoin, setShowJoin] = useState(false);
    const [inviteCode, setInviteCode] = useState('');

    const [splitAmount, setSplitAmount] = useState(120);
    const [split, setSplit] = useState(null);

    const [socketStatus, setSocketStatus] = useState('offline');


    // Load all trips belonging to the logged-in user
    const refreshTrips = async () => {
        if (!token) return;

        try {
            const data = await req('/api/trips', token);
            setTrips(data);
        } catch (e) {
            setError(e.message);
        }
    };


    // Load selected trip details
    const loadTrip = async (t) => {
        try {
            const d = await req(`/api/trips/${t.id}`, token);

            setTrip(d.trip);
            setItems(d.items || []);
            setChat(d.chat || []);
            setVenues(d.venues || []);
            setAnswer(null);
            setTab('board');

        } catch (e) {
            setError(e.message);
        }
    };


    // Refresh trips after login
    useEffect(() => {
        if (token) {
            refreshTrips();
        }
    }, [token]);


    // WebSocket connection for live room updates
    useEffect(() => {
        if (!trip) return;

        const ws = new WebSocket(
            `ws://localhost:8084/ws?tripId=${trip.id}`
        );

        ws.onopen = () => setSocketStatus('live');

        ws.onclose = () => setSocketStatus('offline');

        ws.onmessage = (e) => {
            try {
                const m = JSON.parse(e.data);

                if (
                    m.event === 'trip.board.update' ||
                    m.event === 'trip.board.conflict'
                ) {
                    loadTrip(trip);
                }

                if (m.event === 'trip.chat.message') {
                    setChat(c => [...c, m.payload]);
                }

            } catch (err) {
                console.error('WebSocket message error:', err);
            }
        };

        return () => ws.close();

    }, [trip?.id]);


    // Login and registration
    const authSubmit = async (e) => {
        e.preventDefault();
        setError('');

        try {
            const d = await req(
                `/api/auth/${authMode}`,
                null,
                {
                    method: 'POST',
                    body: JSON.stringify(authForm)
                }
            );

            setToken(d.token);
            setUser(d.user);

            localStorage.setItem('trip_token', d.token);
            localStorage.setItem('trip_user', JSON.stringify(d.user));

        } catch (e) {
            setError(e.message);
        }
    };


    // Logout
    const logout = () => {
        localStorage.clear();

        setToken('');
        setUser(null);
        setTrip(null);
        setTrips([]);
        setChat([]);
    };


    // Create a new trip room
    const createTrip = async (e) => {
        e.preventDefault();
        setError('');

        try {
            const t = await req(
                '/api/trips',
                token,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        ...newTrip,
                        totalBudget: Number(newTrip.totalBudget),
                        maxParticipants: Number(newTrip.maxParticipants)
                    })
                }
            );

            setShowCreate(false);

            await refreshTrips();
            await loadTrip(t);

        } catch (e) {
            setError(e.message);
        }
    };


    // Join an existing trip using invite code
    const joinTrip = async (e) => {
        e.preventDefault();
        setError('');

        const code = inviteCode.trim().toUpperCase();

        if (!code) {
            setError('Please enter a valid invite code.');
            return;
        }

        try {
            const joinedTrip = await req(
                '/api/trips/join',
                token,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        inviteCode: code
                    })
                }
            );

            setShowJoin(false);
            setInviteCode('');

            await refreshTrips();
            await loadTrip(joinedTrip);

        } catch (e) {
            setError(e.message);
        }
    };


    // Pin venue to itinerary
    const pin = async (venue) => {
        try {
            await req(
                `/api/trips/${trip.id}/items`,
                token,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        venueId: venue.id,
                        dayIndex: 0,
                        startTime: '10:00',
                        endTime: '11:00'
                    })
                }
            );

            await loadTrip(trip);

        } catch (e) {
            setError(e.message);
        }
    };


    // Move an itinerary activity
    const move = async (item) => {
        const start = prompt(
            'New start time (HH:MM)',
            item.startTime
        );

        if (!start) return;

        try {
            await req(
                `/api/trips/${trip.id}/items/${item.id}/move`,
                token,
                {
                    method: 'PATCH',
                    body: JSON.stringify({
                        dayIndex: item.dayIndex,
                        startTime: start,
                        endTime: item.endTime,
                        expectedVersion: item.positionVersion
                    })
                }
            );

            await loadTrip(trip);

        } catch (e) {
            setError(e.message);
        }
    };


    // Lock itinerary activity
    const lock = async (item) => {
        try {
            await req(
                `/api/trips/${trip.id}/items/${item.id}/lock`,
                token,
                {
                    method: 'POST'
                }
            );

            await loadTrip(trip);

        } catch (e) {
            setError(e.message);
        }
    };


    // Send room chat message
    const sendChat = async (e) => {
        e.preventDefault();

        if (!message.trim()) return;

        try {
            await req(
                `/api/trips/${trip.id}/chat`,
                token,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        body: message.trim()
                    })
                }
            );

            setMessage('');

        } catch (e) {
            setError(e.message);
        }
    };


    // AI concierge
    const ask = async (e) => {
        e.preventDefault();

        try {
            const d = await req(
                `/api/trips/${trip.id}/ai/ask`,
                token,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        question,
                        budgetCeiling: Number(budget),
                        dietaryTags: diet ? [diet] : [],
                        time: '19:00'
                    })
                }
            );

            setAnswer(d);

        } catch (e) {
            setError(e.message);
        }
    };


    // Budget split
    const calcSplit = async (mode) => {
        try {
            setSplit(
                await req(
                    `/api/trips/${trip.id}/budget/split`,
                    token,
                    {
                        method: 'POST',
                        body: JSON.stringify({
                            amount: Number(splitAmount),
                            mode
                        })
                    }
                )
            );

        } catch (e) {
            setError(e.message);
        }
    };


    const days = useMemo(
        () => [...new Set(items.map(i => i.dayIndex))]
            .sort((a, b) => a - b),
        [items]
    );


    // Registration and login page
    if (!token) {
        return (
            <div className="auth-shell">
                <div className="auth-card">

                    <div className="brand">
                        <span className="brand-icon">
                            <Plane />
                        </span>

                        <span>
                            trip<span className="brand-light">warroom</span>
                        </span>
                    </div>

                    <p className="eyebrow">GROUP TRAVEL, IN SYNC</p>

                    <h1>
                        {authMode === 'login'
                            ? 'Welcome back'
                            : 'Plan your next adventure'}
                    </h1>

                    <p className="muted">
                        One shared space for every decision, detail and destination.
                    </p>

                    <form onSubmit={authSubmit} className="stack">

                        {authMode === 'register' && (
                            <input
                                id="registerName"
                                name="name"
                                placeholder="Your name"
                                value={authForm.name}
                                onChange={e =>
                                    setAuthForm({
                                        ...authForm,
                                        name: e.target.value
                                    })
                                }
                                required
                            />
                        )}

                        <input
                            id="authEmail"
                            name="email"
                            type="email"
                            placeholder="Email address"
                            value={authForm.email}
                            onChange={e =>
                                setAuthForm({
                                    ...authForm,
                                    email: e.target.value
                                })
                            }
                            required
                        />

                        <input
                            id="authPassword"
                            name="password"
                            type="password"
                            placeholder="Password (6+ characters)"
                            value={authForm.password}
                            onChange={e =>
                                setAuthForm({
                                    ...authForm,
                                    password: e.target.value
                                })
                            }
                            required
                        />

                        <button className="primary">
                            {authMode === 'login'
                                ? 'Sign in'
                                : 'Create account'}
                        </button>

                    </form>

                    {error && <p className="error">{error}</p>}

                    <p className="muted center">
                        {authMode === 'login'
                            ? 'New to Trip War Room?'
                            : 'Already have an account?'}

                        {' '}

                        <button
                            className="link"
                            onClick={() =>
                                setAuthMode(
                                    authMode === 'login'
                                        ? 'register'
                                        : 'login'
                                )
                            }
                        >
                            {authMode === 'login'
                                ? 'Create account'
                                : 'Sign in'}
                        </button>
                    </p>

                </div>
            </div>
        );
    }


    // Main application
    return (
        <div className="app">

            {/* SIDEBAR */}
            <aside className="sidebar">

                <div className="brand">
                    <span className="brand-icon">
                        <Plane />
                    </span>

                    <span>
                        trip<span className="brand-light">warroom</span>
                    </span>
                </div>

                <div className="side-label">WORKSPACE</div>

                <button
                    className={`nav ${!trip ? 'active' : ''}`}
                    onClick={() => setTrip(null)}
                >
                    <Compass size={17} />
                    My trips
                </button>

                {trips.map(t => (
                    <button
                        key={t.id}
                        className="nav trip-nav"
                        onClick={() => loadTrip(t)}
                    >
                        <MapPin size={16} />
                        <span>{t.destination}</span>
                    </button>
                ))}

                <button
                    className="new-trip"
                    onClick={() => setShowCreate(true)}
                >
                    <Plus size={16} />
                    New trip room
                </button>

                {/* NEW JOIN TRIP BUTTON */}
                <button
                    className="new-trip"
                    onClick={() => {
                        setError('');
                        setInviteCode('');
                        setShowJoin(true);
                    }}
                >
                    <Users size={16} />
                    Join existing trip
                </button>

                <div className="sidebar-bottom">

                    <div className="avatar">
                        {user?.name?.[0] || 'U'}
                    </div>

                    <div className="user-meta">
                        <b>{user?.name}</b>
                        <small>{user?.role}</small>
                    </div>

                    <button
                        className="icon-btn"
                        onClick={logout}
                        title="Sign out"
                    >
                        <LogOut size={17} />
                    </button>

                </div>

            </aside>


            {/* MAIN CONTENT */}
            <main className="main">

                <header className="topbar">

                    <div>
                        <span className="crumb">Workspace</span>
                        <span className="slash"> / </span>
                        <b>{trip ? trip.destination : 'My trips'}</b>
                    </div>

                    <div className="top-right">
                        <span
                            className={`live-dot ${
                                socketStatus === 'live' ? 'on' : ''
                            }`}
                        ></span>

                        <small>
                            {trip
                                ? socketStatus === 'live'
                                    ? 'Room live'
                                    : 'Connecting'
                                : 'Personal dashboard'}
                        </small>
                    </div>

                </header>


                {error && (
                    <div
                        className="alert"
                        onClick={() => setError('')}
                    >
                        {error} <b>×</b>
                    </div>
                )}


                {/* MY TRIPS PAGE */}
                {!trip ? (

                    <section className="content">

                        <div className="hero">

                            <div>
                                <p className="eyebrow">
                                    YOUR NEXT CHAPTER STARTS HERE
                                </p>

                                <h1>
                                    Make plans.<br />
                                    <em>Make memories.</em>
                                </h1>

                                <p className="muted">
                                    Bring your people, ideas and itineraries
                                    together in one live trip room.
                                </p>

                                <button
                                    className="primary hero-btn"
                                    onClick={() => setShowCreate(true)}
                                >
                                    <Plus size={17} />
                                    Create a trip room
                                </button>
                            </div>

                            <div className="hero-art">
                                <div className="sun"></div>

                                <div className="art-card">
                                    <span>✦ YOUR NEXT ESCAPE</span>
                                    <strong>
                                        Somewhere<br />wonderful.
                                    </strong>
                                    <small>
                                        Shared plans, better journeys.
                                    </small>
                                </div>

                                <div className="art-pin">
                                    <MapPin />
                                </div>
                            </div>

                        </div>


                        <div className="section-head">

                            <div>
                                <p className="eyebrow">YOUR WORKSPACE</p>
                                <h2>Recent trip rooms</h2>
                            </div>

                            <span className="count">
                                {trips.length} trips
                            </span>

                        </div>


                        {trips.length === 0 ? (

                            <div className="empty">
                                <Compass size={30} />
                                <h3>Your first trip starts here</h3>
                                <p>
                                    Create a room and invite your travel crew
                                    to plan together.
                                </p>
                            </div>

                        ) : (

                            <div className="trip-grid">

                                {trips.map(t => (

                                    <button
                                        className="trip-card"
                                        key={t.id}
                                        onClick={() => loadTrip(t)}
                                    >

                                        <div className="trip-cover">
                                            <span>✦ TRIP ROOM</span>
                                            <MapPin size={24} />
                                        </div>

                                        <div className="trip-card-body">

                                            <h3>{t.destination}</h3>

                                            <p>
                                                <CalendarDays size={14} />
                                                {t.startDate} — {t.endDate}
                                            </p>

                                            <div className="trip-card-foot">

                                                <span>
                                                    <Users size={14} />
                                                    {t.participants?.length || 1}
                                                    {' '}travellers
                                                </span>

                                                <b>Open room →</b>

                                            </div>

                                        </div>

                                    </button>

                                ))}

                            </div>

                        )}

                    </section>

                ) : (

                    /* TRIP ROOM */
                    <section className="content room-content">

                        <div className="room-heading">

                            <div>

                                <p className="eyebrow">
                                    TRIP ROOM · {trip.id}
                                </p>

                                <h1>{trip.destination}</h1>

                                <p className="muted">

                                    <CalendarDays size={15} />
                                    {trip.startDate} — {trip.endDate}

                                    <span className="sep">·</span>

                                    <Users size={15} />
                                    {trip.participants?.length || 1} travellers

                                </p>

                            </div>


                            <div className="invite">

                                <small>INVITE CODE</small>

                                <b>{trip.inviteCode}</b>

                                <button
                                    onClick={() =>
                                        navigator.clipboard.writeText(
                                            trip.inviteCode
                                        )
                                    }
                                >
                                    Copy
                                </button>

                            </div>

                        </div>


                        {/* TABS */}
                        <div className="tabs">

                            <button
                                className={tab === 'board' ? 'selected' : ''}
                                onClick={() => setTab('board')}
                            >
                                Itinerary board
                            </button>

                            <button
                                className={tab === 'venues' ? 'selected' : ''}
                                onClick={() => setTab('venues')}
                            >
                                Explore venues
                            </button>

                            <button
                                className={tab === 'concierge' ? 'selected' : ''}
                                onClick={() => setTab('concierge')}
                            >
                                AI concierge
                            </button>

                            <button
                                className={tab === 'budget' ? 'selected' : ''}
                                onClick={() => setTab('budget')}
                            >
                                Budget
                            </button>

                        </div>


                        {/* ITINERARY BOARD */}
                        {tab === 'board' && (

                            <div className="board-layout">

                                <div className="board-main">

                                    <div className="section-head compact">

                                        <div>
                                            <p className="eyebrow">
                                                THE SHARED CANVAS
                                            </p>
                                            <h2>Your itinerary</h2>
                                        </div>

                                        <button
                                            className="outline"
                                            onClick={() => setTab('venues')}
                                        >
                                            <Plus size={15} />
                                            Add activity
                                        </button>

                                    </div>


                                    {days.length === 0 ? (

                                        <div className="empty">
                                            <CalendarDays size={26} />
                                            <h3>Your canvas is ready</h3>
                                            <p>
                                                Pin venues from Explore venues
                                                to start building your itinerary.
                                            </p>

                                            <button
                                                className="link"
                                                onClick={() => setTab('venues')}
                                            >
                                                Explore venues →
                                            </button>
                                        </div>

                                    ) : (

                                        days.map(day => (

                                            <div className="day" key={day}>

                                                <div className="day-label">
                                                    <span>DAY {day + 1}</span>
                                                    <small>{trip.startDate}</small>
                                                </div>

                                                {items
                                                    .filter(i => i.dayIndex === day)
                                                    .map(item => (

                                                        <div
                                                            className="activity"
                                                            key={item.id}
                                                        >

                                                            <div className="time">
                                                                {item.startTime}
                                                                <small>
                                                                    {item.endTime}
                                                                </small>
                                                            </div>

                                                            <div className="activity-info">
                                                                <b>
                                                                    {item.venue?.name || item.venueId}
                                                                </b>
                                                                <span>
                                                                    {item.venue?.category}
                                                                    {' · '}
                                                                    {item.venue?.pricePerPerson}
                                                                    {' per person'}
                                                                </span>
                                                                <small>
                                                                    {item.venue?.description}
                                                                </small>
                                                            </div>

                                                            <span
                                                                className={`status ${item.lifecycleStage}`}
                                                            >
                                                                {item.lifecycleStage}
                                                            </span>

                                                            <button
                                                                className="tiny"
                                                                onClick={() => move(item)}
                                                            >
                                                                Move
                                                            </button>

                                                            {item.lifecycleStage !== 'locked' && (
                                                                <button
                                                                    className="tiny"
                                                                    onClick={() => lock(item)}
                                                                >
                                                                    <Lock size={13} />
                                                                </button>
                                                            )}

                                                        </div>

                                                    ))}

                                            </div>

                                        ))

                                    )}

                                </div>


                                {/* RIGHT SIDE */}
                                <aside className="right-rail">

                                    {/* BUDGET */}
                                    <div className="panel">

                                        <div className="panel-title">
                                            <Wallet size={17} />
                                            Trip budget
                                        </div>

                                        <strong className="budget-big">
                                            {trip.totalBudget.toLocaleString()}
                                        </strong>

                                        <small>
                                            Group budget · {trip.participants?.length || 1} travellers
                                        </small>

                                        <div className="progress">
                                            <span
                                                style={{
                                                    width: `${
                                                        Math.min(
                                                            100,
                                                            items.reduce(
                                                                (s, i) =>
                                                                    s + (i.venue?.pricePerPerson || 0),
                                                                0
                                                            ) / trip.totalBudget * 100
                                                        )
                                                    }%`
                                                }}
                                            />
                                        </div>

                                        <small>
                                            {items.reduce(
                                                (s, i) =>
                                                    s + (i.venue?.pricePerPerson || 0),
                                                0
                                            ).toFixed(2)}
                                            {' '}planned per-person item cost total
                                        </small>

                                    </div>


                                    {/* ROOM CHAT */}
                                    <div className="panel">

                                        <div className="panel-title">
                                            <MessageCircle size={17} />
                                            Room chat
                                        </div>

                                        <div className="chat-list">

                                            {chat.slice(-8).map(m => (

                                                <div
                                                    className="chat-msg"
                                                    key={m.id}
                                                >
                                                    <b>{m.name || m.userId}</b>
                                                    <p>{m.body}</p>
                                                </div>

                                            ))}

                                        </div>


                                        <form
                                            className="chat-form"
                                            onSubmit={sendChat}
                                        >

                                            <input
                                                id="chatMessage"
                                                name="message"
                                                value={message}
                                                onChange={e =>
                                                    setMessage(e.target.value)
                                                }
                                                placeholder="Message your crew…"
                                            />

                                            <button type="submit">
                                                <Send size={15} />
                                            </button>

                                        </form>

                                    </div>

                                </aside>

                            </div>

                        )}


                        {/* EXPLORE VENUES */}
                        {tab === 'venues' && (

                            <>

                                <div className="section-head compact">

                                    <div>
                                        <p className="eyebrow">
                                            LOCAL DISCOVERY
                                        </p>
                                        <h2>Find your next stop</h2>
                                    </div>

                                    <span className="count">
                                        {venues.length} curated options
                                    </span>

                                </div>


                                <div className="venue-grid">

                                    {venues.map(v => (

                                        <div
                                            className="venue-card"
                                            key={v.id}
                                        >

                                            <div className="venue-image">
                                                <MapPin size={22} />
                                                <span>{v.category}</span>
                                            </div>

                                            <div className="venue-body">

                                                <div className="venue-title">
                                                    <h3>{v.name}</h3>
                                                    <b>★ {v.rating}</b>
                                                </div>

                                                <p>{v.description}</p>

                                                <div className="tags">
                                                    {v.dietaryTags?.map(t => (
                                                        <span key={t}>{t}</span>
                                                    ))}
                                                </div>

                                                <div className="venue-foot">

                                                    <b>
                                                        {v.pricePerPerson === 0
                                                            ? 'Free'
                                                            : `${v.pricePerPerson} / person`}
                                                    </b>

                                                    <button
                                                        className="primary small"
                                                        onClick={() => pin(v)}
                                                    >
                                                        Pin to board
                                                    </button>

                                                </div>

                                            </div>

                                        </div>

                                    ))}

                                </div>

                            </>

                        )}


                        {/* AI CONCIERGE */}
                        {tab === 'concierge' && (

                            <div className="concierge-wrap">

                                <div className="concierge-intro">

                                    <div className="ai-icon">
                                        <Sparkles />
                                    </div>

                                    <p className="eyebrow">
                                        YOUR GROUP'S TRAVEL ASSISTANT
                                    </p>

                                    <h2>Ask the Concierge.</h2>

                                    <p className="muted">
                                        Recommendations are checked against
                                        the local venue dataset, your budget,
                                        dietary needs and opening hours.
                                    </p>

                                </div>


                                <form
                                    className="ask-card"
                                    onSubmit={ask}
                                >

                                    <label>What are you looking for?</label>

                                    <textarea
                                        value={question}
                                        onChange={e => setQuestion(e.target.value)}
                                        placeholder="Suggest a dinner spot near our evening plans…"
                                        required
                                    />

                                    <div className="ask-controls">

                                        <div>
                                            <label>Budget per person</label>
                                            <input
                                                type="number"
                                                value={budget}
                                                onChange={e => setBudget(e.target.value)}
                                            />
                                        </div>

                                        <div>
                                            <label>Dietary requirement</label>
                                            <select
                                                value={diet}
                                                onChange={e => setDiet(e.target.value)}
                                            >
                                                <option value="">No restriction</option>
                                                <option value="vegetarian">Vegetarian</option>
                                                <option value="vegan">Vegan</option>
                                                <option value="halal">Halal</option>
                                                <option value="gluten-free">Gluten-free</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label>Time</label>
                                            <input value="19:00" disabled />
                                        </div>

                                    </div>

                                    <button className="primary">
                                        <Sparkles size={16} />
                                        Find matching places
                                    </button>

                                </form>


                                {answer && (

                                    <div className="answer">

                                        <div className="panel-title">
                                            <CheckCircle2 size={18} />
                                            Grounded recommendation
                                        </div>

                                        <p>{answer.answer}</p>

                                        <small>
                                            Dataset sources:
                                            {' '}
                                            {answer.sourceEvents?.join(', ') || 'No matching venue'}
                                        </small>

                                        {answer.candidates?.map(v => (

                                            <div
                                                className="candidate"
                                                key={v.id}
                                            >
                                                <b>{v.name}</b>
                                                <span>
                                                    {v.pricePerPerson} / person ·
                                                    {' '}{v.open}–{v.close}
                                                </span>
                                            </div>

                                        ))}

                                    </div>

                                )}

                            </div>

                        )}


                        {/* BUDGET PAGE */}
                        {tab === 'budget' && (

                            <div className="budget-page">

                                <div>
                                    <p className="eyebrow">
                                        FAIR SHARES, CLEAR NUMBERS
                                    </p>

                                    <h2>Split the group spend</h2>

                                    <p className="muted">
                                        Calculate even or weighted shares
                                        across the room's travellers.
                                    </p>
                                </div>


                                <div className="panel split-panel">

                                    <label>Total amount</label>

                                    <input
                                        type="number"
                                        value={splitAmount}
                                        onChange={e => setSplitAmount(e.target.value)}
                                    />

                                    <div className="split-actions">

                                        <button
                                            className="primary"
                                            onClick={() => calcSplit('EVEN')}
                                        >
                                            Split evenly
                                        </button>

                                        <button
                                            className="outline"
                                            onClick={() => calcSplit('WEIGHTED')}
                                        >
                                            Weighted split
                                        </button>

                                    </div>


                                    {split && (

                                        <div className="split-result">

                                            <div className="panel-title">
                                                Per-person breakdown
                                                <span className="count">
                                                    {split.mode}
                                                </span>
                                            </div>

                                            {Object.entries(split.splits).map(
                                                ([id, amt]) => (

                                                    <div
                                                        className="split-row"
                                                        key={id}
                                                    >
                                                        <span>
                                                            {id === user.id
                                                                ? `${user.name} (you)`
                                                                : id}
                                                        </span>

                                                        <b>{amt.toFixed(2)}</b>
                                                    </div>

                                                )
                                            )}

                                            <div className="split-row total">
                                                <span>Reconciled total</span>
                                                <b>{split.total.toFixed(2)}</b>
                                            </div>

                                        </div>

                                    )}

                                </div>

                            </div>

                        )}

                    </section>

                )}


            </main>


            {/* CREATE TRIP MODAL */}
            {showCreate && (

                <div className="modal-backdrop">

                    <form
                        className="modal"
                        onSubmit={createTrip}
                    >

                        <button
                            type="button"
                            className="close"
                            onClick={() => setShowCreate(false)}
                        >
                            ×
                        </button>

                        <p className="eyebrow">
                            START A NEW ADVENTURE
                        </p>

                        <h2>Create trip room</h2>

                        <label>Destination</label>

                        <input
                            value={newTrip.destination}
                            onChange={e =>
                                setNewTrip({
                                    ...newTrip,
                                    destination: e.target.value
                                })
                            }
                        />

                        <div className="two">

                            <div>
                                <label>Start date</label>
                                <input
                                    type="date"
                                    value={newTrip.startDate}
                                    onChange={e =>
                                        setNewTrip({
                                            ...newTrip,
                                            startDate: e.target.value
                                        })
                                    }
                                />
                            </div>

                            <div>
                                <label>End date</label>
                                <input
                                    type="date"
                                    value={newTrip.endDate}
                                    onChange={e =>
                                        setNewTrip({
                                            ...newTrip,
                                            endDate: e.target.value
                                        })
                                    }
                                />
                            </div>

                        </div>


                        <div className="two">

                            <div>
                                <label>Group budget</label>
                                <input
                                    type="number"
                                    value={newTrip.totalBudget}
                                    onChange={e =>
                                        setNewTrip({
                                            ...newTrip,
                                            totalBudget: e.target.value
                                        })
                                    }
                                />
                            </div>

                            <div>
                                <label>Max travellers</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="8"
                                    value={newTrip.maxParticipants}
                                    onChange={e =>
                                        setNewTrip({
                                            ...newTrip,
                                            maxParticipants: e.target.value
                                        })
                                    }
                                />
                            </div>

                        </div>

                        <button className="primary" type="submit">
                            Create room
                        </button>

                    </form>

                </div>

            )}


            {/* NEW JOIN EXISTING TRIP MODAL */}
            {showJoin && (

                <div className="modal-backdrop">

                    <form
                        className="modal"
                        onSubmit={joinTrip}
                    >

                        <button
                            type="button"
                            className="close"
                            onClick={() => setShowJoin(false)}
                        >
                            ×
                        </button>

                        <p className="eyebrow">
                            JOIN YOUR TRAVEL CREW
                        </p>

                        <h2>Join existing trip</h2>

                        <p className="muted">
                            Enter the invite code shared by your trip leader.
                        </p>

                        <label htmlFor="inviteCode">
                            Trip invite code
                        </label>

                        <input
                            type="text"
                            id="inviteCode"
                            name="inviteCode"
                            placeholder="Example: 6D13E8"
                            value={inviteCode}
                            onChange={e => setInviteCode(e.target.value)}
                            required
                        />

                        <button
                            className="primary"
                            type="submit"
                        >
                            <Users size={16} />
                            Join trip
                        </button>

                    </form>

                </div>

            )}

        </div>
    );
}
