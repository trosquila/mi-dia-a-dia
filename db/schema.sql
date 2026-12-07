-- task table
CREATE TABLE task (
    id uuid PRIMARY KEY,
    title text not null,
    notes text,
    status text not null default 'todo' check (status in ('todo','doing','done')),
    priority text not null default 'medium' check (priority in ('low','medium','high')),
    due_date date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- task_subtask table
CREATE TABLE task_subtask (
    id uuid PRIMARY KEY,
    task_id uuid not null references task(id) on delete cascade,
    title text not null,
    position int not null default 0,
    done boolean not null default false
);

-- task_tag table (compuesta PK with cascade)
CREATE TABLE task_tag (
    task_id uuid,
    tag text,
    PRIMARY KEY (task_id, tag),
    FOREIGN KEY (task_id) references task(id) on delete cascade
);

-- time_block table
CREATE TABLE time_block (
    id uuid PRIMARY KEY,
    title text not null,
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    type text check (type in ('study','gym','class','work','other')),
    recurring text check (recurring in ('daily','weekly')),
    source text not null default 'manual' check (source in ('manual','google-calendar')),
    check (ends_at > starts_at)
);

-- study_session table
CREATE TABLE study_session (
    id uuid PRIMARY KEY,
    subject text not null,
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    duration_min int not null check (duration_min > 0),
    method text check (method in ('pomodoro','manual')),
    notes text,
    check (ends_at > starts_at)
);

-- note table
CREATE TABLE note (
    id uuid PRIMARY KEY,
    title text not null,
    content text not null default '',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- note_tag table (compuesta PK with cascade)
CREATE TABLE note_tag (
    note_id uuid,
    tag text,
    PRIMARY KEY (note_id, tag),
    FOREIGN KEY (note_id) references note(id) on delete cascade
);

-- transaction table
CREATE TABLE transaction (
    id uuid PRIMARY KEY,
    kind text not null check (kind in ('income','expense')),
    amount numeric(12,2) not null check (amount > 0),
    currency char(3) not null default 'EUR',
    category text not null,
    occurred_on date not null,
    note text
);

-- holding table
CREATE TABLE holding (
    id uuid PRIMARY KEY,
    symbol text not null,
    asset_type text not null check (asset_type in ('stock','crypto','etf','fund')),
    quantity numeric(18,8) not null check (quantity >= 0),
    avg_buy_price numeric(18,8) not null check (avg_buy_price >= 0)
);

-- simulated_holding table
CREATE TABLE simulated_holding (
    id uuid PRIMARY KEY,
    symbol text not null,
    quantity numeric(18,8) not null check (quantity > 0),
    initial_price numeric(18,8) not null check (initial_price > 0),
    started_at timestamptz not null default now()
);

-- price_point table (compuesta PK)
CREATE TABLE price_point (
    symbol text,
    observed_on date,
    asset_type text not null,
    price numeric(18,8) not null check (price > 0),
    PRIMARY KEY (symbol, observed_on)
);

-- price_cache table
CREATE TABLE price_cache (
    symbol text PRIMARY KEY,
    price numeric(18,8) not null check (price > 0),
    fetched_at timestamptz not null default now()
);

-- Default-indexes (named as expect the test)
create index task_due_date_idx on task(due_date);
create index task_status_idx on task(status);
create index transaction_occurred_on_idx on transaction(occurred_on);
create index transaction_category_idx on transaction(category);
create index study_session_starts_at_idx on study_session(starts_at);
create index time_block_starts_at_idx on time_block(starts_at);