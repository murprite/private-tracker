CREATE TABLE telegram (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    session TEXT NOT NULL,
    token TEXT NOT NULL,
    username TEXT NOT NULL,
    chat INTEGER,
    pending TEXT,
    next_update INTEGER NOT NULL DEFAULT 0,
    issue TEXT
);
