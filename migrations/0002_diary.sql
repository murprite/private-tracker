CREATE TABLE products (
    id INTEGER PRIMARY KEY,
    code TEXT UNIQUE,
    details TEXT NOT NULL CHECK (json_valid(details))
);

CREATE TABLE diary (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day TEXT NOT NULL,
    snapshot TEXT NOT NULL CHECK (json_valid(snapshot))
);
CREATE INDEX diary_by_day ON diary(day, id);

CREATE TABLE preferences (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    settings TEXT NOT NULL CHECK (json_valid(settings))
);
